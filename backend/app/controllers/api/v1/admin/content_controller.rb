module Api
  module V1
    module Admin
      class ContentController < BaseController
        after_action :verify_authorized
        before_action :load_item, except: %i[index create page_registry fixed_page recover_page]

        rescue_from ActiveRecord::RecordInvalid do |error|
          if error.record.errors.of_kind?(:slug, :taken)
            render json: { error: "slug_conflict" }, status: :conflict
          else
            render json: { error: "invalid_content", messages: error.record.errors.full_messages }, status: :unprocessable_entity
          end
        end
        rescue_from ActiveRecord::RecordNotUnique do
          render json: { error: "slug_conflict" }, status: :conflict
        end

        def index
          authorize ContentItem, :index?
          offset = params[:offset].to_s
          return render json: { error: "invalid_request" }, status: :bad_request unless offset.match?(/\A\d{0,8}\z/)

          scope = site.content_items.active
          if params[:scope] == "academic"
            scope = scope.where(kind: ContentItem::ACADEMIC_KINDS)
          elsif params[:scope] == "general"
            scope = scope.where(kind: %w[page post])
          elsif params[:scope].present?
            return render json: { error: "invalid_request" }, status: :bad_request
          end

          items = scope.order(updated_at: :desc, id: :desc).offset(offset.to_i).limit(51).to_a
          render json: { items: items.first(50).map { |item| serialize(item, body: false) }, hasMore: items.length > 50 }
        end

        def page_registry
          authorize ContentItem, :index?
          pages = site.content_items.where(kind: "page", slug: ContentItem::PAGE_SLUGS).pluck(:slug, :status, :archived_at)
          render json: { pages: pages.to_h { |slug, status, archived_at| [slug, archived_at ? "archived" : status] } }
        end

        def fixed_page
          slug = fixed_slug
          item = site.content_items.find_by(kind: "page", slug: slug)
          authorize(item || site.content_items.build(kind: "page", slug: slug), :show?)
          setting = site.website_setting
          render json: {
            item: item && serialize(item), archived: item&.archived_at.present?,
            published: { record: PublishedContent.snapshot(item) },
            website: setting&.published_at ? { state: "published", settings: setting.public_settings } : nil,
            collection: PublishedContent::COLLECTION_KINDS.key?(slug) ? { records: PublishedContent.list(site, slug) } : nil
          }
        end

        def recover_page
          @item = site.content_items.find_by!(kind: "page", slug: fixed_slug)
          change(:update, archived: true, revision_action: "recover_archive") do
            @item.archived_at = nil
            @item.save!
          end
        end

        def show
          authorize @item
          render json: { item: serialize(@item) }
        end

        def create
          fields = params.expect(item: [:kind, :slug, *ContentItem::EDITABLE, *ContentItem::EVIDENCE_FIELDS])
          item = site.content_items.build(fields.slice(:kind, :slug))
          authorize item
          draft = with_visual_layout(item, fields.slice(*item.draft_fields).to_h)
          item.assign_attributes(with_article_document(item, draft))
          ContentItem.transaction do
            item.save!
            item.revise!(actor, "create")
          end
          render json: { item: serialize(item) }, status: :created
        end

        def update
          change(:update) do
            input = params[:item]
            raise ActionController::ParameterMissing.new(:item) unless input.is_a?(ActionController::Parameters)

            fields = input.permit(*(@item.draft_fields - %w[visual_layout article_document])).to_h
            fields = with_article_document(@item, with_visual_layout(@item, fields))
            raise ActionController::ParameterMissing.new(:item) if fields.empty?

            @item.edit_draft!(fields)
          end
        end

        def destroy
          change(:destroy) { @item.update!(archived_at: Time.current) }
        end

        def preview
          authorize @item
          render json: { item: serialize(@item) }
        end

        def submit_review
          change(:submit_review) { @item.submit_review! }
        end

        def approve_review
          change(:approve_review) { @item.approve_review!(actor) }
        end

        def return_review
          change(:return_review) { @item.return_review! }
        end

        def publish
          change(:publish) { @item.publish! }
        end

        def unpublish
          change(:unpublish) { @item.update!(status: "draft", published_payload: nil) }
        end

        def revisions
          authorize @item
          revisions = @item.content_revisions.order(id: :desc).limit(30).map do |revision|
            { id: revision.id, action: revision.action, actorId: revision.user_id,
              createdAt: revision.created_at, snapshot: revision.snapshot }
          end
          render json: { revisions: revisions }
        end

        def restore
          change(:restore) do
            revision = @item.content_revisions.find(params[:revision_id])
            fields = revision.snapshot.slice(*@item.draft_fields)
            fields["visual_layout"] = revision.snapshot["visual_layout"] if @item.kind == "page"
            fields["article_document"] = revision.snapshot["article_document"] if @item.kind == "post"
            @item.edit_draft!(fields)
          end
        end

        private

        def site
          current_session.membership.site
        end

        def actor
          current_session.membership.user
        end

        def load_item
          @item = site.content_items.active.find(params[:id])
        end

        def fixed_slug
          slug = params[:slug]
          raise ActiveRecord::RecordNotFound unless ContentItem::PAGE_SLUGS.include?(slug)

          slug
        end

        def with_visual_layout(item, fields)
          input = params[:item]
          return fields unless input.key?(:visual_layout)

          value = input[:visual_layout]
          value = value.to_unsafe_h if value.is_a?(ActionController::Parameters)
          unless item.kind == "page" && value.is_a?(Hash) && VisualPageLayout.valid?(item.slug, value)
            item.errors.add(:visual_layout, "has an invalid visual page configuration.")
            raise ActiveRecord::RecordInvalid.new(item)
          end
          fields.merge("visual_layout" => value)
        end

        def with_article_document(item, fields)
          input = params[:item]
          return fields unless input.key?(:article_document)

          # Read the original JSON here because Rails parameter normalization can
          # remove null entries from arrays before the closed schema sees them.
          raw = request.raw_post
          if raw.bytesize > 150_000
            raise ActionController::ParameterMissing.new(:item)
          end
          payload = JSON.parse(raw)
          submitted_item = payload["item"] if payload.is_a?(Hash)
          value = submitted_item["article_document"] if submitted_item.is_a?(Hash)
          body = ArticleDocument.body(value) if item.kind == "post"
          if body.nil? || (input.key?(:body) && input[:body] != body)
            item.errors.add(:article_document, "must be a valid post document with matching plain text.")
            raise ActiveRecord::RecordInvalid.new(item)
          end

          fields.merge("article_document" => value, "body" => body)
        rescue JSON::ParserError
          raise ActionController::ParameterMissing.new(:item)
        end

        def change(action, archived: false, revision_action: action.to_s)
          @item.with_lock do
            authorize @item, :"#{action}?"
            version = params[:version]
            if !version.is_a?(Integer) || version != @item.lock_version || @item.archived_at? != archived
              return render json: { error: "version_conflict" }, status: :conflict
            end

            yield
            @item.revise!(actor, revision_action)
          end
          render json: { item: serialize(@item) }
        end

        def serialize(item, body: true)
          result = { id: item.id, kind: item.kind, slug: item.slug, title: item.title, summary: item.summary,
            status: item.status, version: item.lock_version, updatedAt: item.updated_at }
          if item.academic?
            result.merge!(academicDetail: item.academic_detail, evidenceSource: item.evidence_source,
              sourceUrl: item.source_url, reviewState: item.review_state,
              reviewedAt: item.reviewed_at, reviewerId: item.reviewer_id)
          end
          if body
            result[:body] = item.body
            result[:articleDocument] = item.article_document if item.kind == "post"
            result[:visualLayout] = item.visual_layout if item.kind == "page"
          end
          result
        end
      end
    end
  end
end
