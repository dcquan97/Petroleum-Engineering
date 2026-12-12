module Api
  module V1
    class PublicWebsiteController < ApplicationController
      before_action { response.headers["Cache-Control"] = "no-store" }

      def show
        settings = public_site&.website_setting&.public_settings.presence
        render json: { state: settings ? "published" : "empty", settings: settings }
      end

      def media
        key = params[:key]
        asset = public_site&.media_assets&.publicly_visible&.find_by(public_key: key) if WebsiteConfig::KEY.match?(key.to_s)
        bytes = asset&.download_bytes
        return head :not_found unless bytes

        response.headers["X-Content-Type-Options"] = "nosniff"
        response.headers["Content-Security-Policy"] = "sandbox; default-src 'none'"
        send_data bytes, type: "image/png", disposition: "inline", filename: "image.png"
      end
    end
  end
end
