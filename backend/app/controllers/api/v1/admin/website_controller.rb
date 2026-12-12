module Api
  module V1
    module Admin
      class WebsiteController < BaseController
        after_action :verify_authorized

        rescue_from ActiveRecord::RecordInvalid do |error|
          render json: { error: "invalid_website", messages: error.record.errors.full_messages }, status: :unprocessable_entity
        end

        def show
          record = site.website_setting || WebsiteSetting.new(site: site)
          authorize record
          render json: serialize(record)
        end

        def update
          change(:update) do |record|
            input = params[:settings]
            draft = WebsiteConfig.normalize(input.to_unsafe_h) if input.is_a?(ActionController::Parameters)
            if !draft || !valid_images?(draft)
              return render json: { error: "invalid_website", messages: ["Check the fields, menu destinations and site image selections."] }, status: :unprocessable_entity
            end
            record.update!(draft: draft)
          end
        end

        def publish
          change(:publish) do |record|
            if !valid_images?(record.draft, public_only: true)
              return render json: { error: "invalid_website", messages: ["Publish the selected images before publishing the website settings."] }, status: :unprocessable_entity
            end
            record.publish!(current_session.membership.user)
          end
        end

        private

        def site
          current_session.membership.site
        end

        def change(action)
          authorize WebsiteSetting.new(site: site), :"#{action}?"
          record = WebsiteSetting.create_or_find_by!(site_id: site.id)
          record.with_lock do
            if !params[:version].is_a?(Integer) || record.lock_version != params[:version]
              return render json: { error: "version_conflict" }, status: :conflict
            end
            yield record
          end
          render json: serialize(record)
        end

        def valid_images?(draft, public_only: false)
          keys = draft.values_at(*WebsiteSetting::IMAGE_KEYS).compact.reject(&:empty?).uniq
          scope = site.media_assets.where(media_type: "image/png")
          scope = scope.publicly_visible if public_only
          scope.where(public_key: keys).count == keys.size
        end

        def serialize(record)
          { draft: record.draft, published: record.published_at.present?, version: record.lock_version,
            publishedSettings: record.published_at ? record.public_settings : nil }
        end
      end
    end
  end
end
