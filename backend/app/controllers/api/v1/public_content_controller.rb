module Api
  module V1
    class PublicContentController < ApplicationController
      before_action { response.headers["Cache-Control"] = "no-store" }

      def news
        collection
      end

      alias_method :people, :news
      alias_method :programme, :news
      alias_method :research, :news
      alias_method :impact, :news

      def post
        show_published("post")
      end

      def page
        show_published("page")
      end

      private

      def collection
        render json: { records: PublishedContent.list(public_site, action_name) }
      end

      def show_published(kind)
        item = public_site&.content_items&.published&.find_by(kind: kind, slug: params[:slug])
        if item
          render json: { record: PublishedContent.snapshot(item) }
        else
          render json: { error: "not_found" }, status: :not_found
        end
      end
    end
  end
end
