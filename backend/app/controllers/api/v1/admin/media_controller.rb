require "uri"

module Api
  module V1
    module Admin
      class MediaController < BaseController
        after_action :verify_authorized
        before_action :load_asset, only: %i[download publish unpublish]

        rescue_from ActiveRecord::RecordInvalid do |error|
          render json: { error: "invalid_media", messages: error.record.errors.full_messages }, status: :unprocessable_entity
        end

        def index
          authorize MediaAsset, :index?
          render json: { assets: site.media_assets.order(id: :desc).limit(200).map { |asset| serialize(asset) } }
        end

        def create
          asset = site.media_assets.build(label: decoded_label,
            uploader: current_session.membership.user, media_type: request.media_type, public_key: SecureRandom.uuid)
          authorize asset
          length = request.content_length.to_i
          return media_error(413) if length > MediaUpload::MAX_BYTES

          raw = request.body.read(MediaUpload::MAX_BYTES + 1).to_s
          return media_error(413) if raw.bytesize > MediaUpload::MAX_BYTES

          bytes = MediaUpload.validate(raw.b, asset.media_type)
          return media_error(:unprocessable_entity) unless bytes

          asset.media_type = MediaUpload.storage_type(asset.media_type)
          asset.byte_size = bytes.bytesize
          render json: { asset: serialize(store(asset, bytes)) }, status: :created
        end

        def download
          authorize @asset
          bytes = @asset.download_bytes
          raise ActiveRecord::RecordNotFound unless bytes

          response.headers["X-Content-Type-Options"] = "nosniff"
          response.headers["Content-Security-Policy"] = "sandbox; default-src 'none'"
          send_data bytes, type: @asset.media_type, disposition: "attachment",
            filename: @asset.media_type == "image/png" ? "image.png" : "document.pdf"
        end

        def publish
          change_publication(:publish) do
            raise ActiveRecord::RecordNotFound unless @asset.download_bytes

            @asset.update!(publisher: current_session.membership.user, published_at: Time.current)
          end
        end

        def unpublish
          change_publication(:unpublish) do
            if PublishedContent.references_article_media?(site, @asset.public_key)
              @asset.errors.add(:base, "This image is used by a published article. Replace it and republish the article, or unpublish the article first.")
              raise ActiveRecord::RecordInvalid.new(@asset)
            end
            @asset.update!(publisher: nil, published_at: nil)
          end
        end

        private

        def decoded_label
          label = request.headers["X-Media-Label"].to_s
          return "" unless label.bytesize.between?(1, 1200)

          decoded = URI.decode_www_form_component(label).strip
          decoded.valid_encoding? ? decoded : ""
        rescue ArgumentError
          ""
        end

        def accepted_media_type?
          action_name == "create" ? MediaUpload::TYPES.include?(request.media_type) : super
        end

        def site
          current_session.membership.site
        end

        def load_asset
          @asset = site.media_assets.find(params[:id])
        end

        def change_publication(action)
          @asset.with_lock do
            authorize @asset, :"#{action}?"
            yield
          end
          render json: { asset: serialize(@asset) }
        end

        def store(asset, bytes)
          key = nil
          site.with_lock do
            asset.validate!
            if site.media_assets.count >= 200 || site.media_assets.sum(:byte_size) + bytes.bytesize > 50.megabytes
              asset.errors.add(:base, "The site media quota has been reached.")
              raise ActiveRecord::RecordInvalid.new(asset)
            end

            key = SecureRandom.hex(24)
            blob = ActiveStorage::Blob.create_and_upload!(key: key, io: StringIO.new(bytes),
              filename: asset.media_type == "image/png" ? "image.png" : "document.pdf",
              content_type: asset.media_type, identify: false, metadata: { analyzed: true })
            asset.file.attach(blob)
            asset.save!
          end
          asset
        rescue StandardError
          remove_orphaned_file(key) if key
          raise
        end

        def remove_orphaned_file(key)
          ActiveStorage::Blob.service.delete(key) unless ActiveStorage::Blob.exists?(key: key)
        rescue StandardError
          Rails.logger.warn("CMS storage cleanup failed")
        end

        def media_error(status)
          render json: { error: "invalid_media" }, status: status
        end

        def serialize(asset)
          { id: asset.id, key: asset.public_key, label: asset.label, mediaType: asset.media_type,
            byteSize: asset.byte_size, published: asset.published_at.present? }
        end
      end
    end
  end
end
