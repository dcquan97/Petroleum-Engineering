module Api
  module V1
    module Admin
      class BaseController < ApplicationController
        include ActionController::Cookies
        include Pundit::Authorization

        CSRF_COOKIE = "__Host-cms-csrf".freeze

        before_action :disable_caching
        before_action :verify_browser_request
        before_action :require_session

        rescue_from Pundit::NotAuthorizedError do
          render json: { error: "forbidden" }, status: :forbidden
        end
        rescue_from ActiveRecord::RecordNotFound do
          render json: { error: "not_found" }, status: :not_found
        end
        rescue_from ActionController::ParameterMissing, ActionDispatch::Http::Parameters::ParseError do
          render json: { error: "invalid_request" }, status: :bad_request
        end

        private

        def disable_caching
          response.headers["Cache-Control"] = "private, no-store"
          response.headers["X-Robots-Tag"] = "noindex, nofollow"
        end

        def verify_browser_request
          origin = ENV["CMS_ADMIN_ORIGIN"].to_s
          origin_header = request.headers["Origin"]
          fetch_site = request.headers["Sec-Fetch-Site"]
          configured = origin.match?(/\Ahttps:\/\/[a-z0-9.-]+(?::[0-9]{1,5})?\z/i)
          valid = configured && request.ssl? &&
            (origin_header.nil? || origin_header == origin) &&
            (fetch_site.nil? || fetch_site == "same-origin")

          unless request.get? || request.head?
            valid &&= origin_header == origin && accepted_media_type? && valid_csrf?
          end
          render json: { error: "request_rejected" }, status: :forbidden unless valid
        end

        def accepted_media_type?
          request.media_type == "application/json"
        end

        def valid_csrf?
          token = request.headers["X-CSRF-Token"]
          expected = cookies[CSRF_COOKIE]
          AdminSession.valid_token?(token) && AdminSession.valid_token?(expected) &&
            ActiveSupport::SecurityUtils.secure_compare(token, expected)
        end

        def csrf_token(rotate: false)
          token = cookies[CSRF_COOKIE]
          return token if !rotate && AdminSession.valid_token?(token)

          SecureRandom.urlsafe_base64(32).tap do |value|
            set_private_cookie(CSRF_COOKIE, value)
          end
        end

        def set_private_cookie(name, value)
          cookies[name] = { value: value, secure: true, httponly: true, same_site: :lax,
            path: "/", expires: AdminSession::LIFETIME.from_now }
        end

        def current_session
          return @current_session if defined?(@current_session)

          @current_session = AdminSession.lookup(cookies[AdminSession::COOKIE])
        end

        def require_session
          render json: { error: "unauthenticated" }, status: :unauthorized unless current_session
        end

        def pundit_user
          current_session&.membership
        end
      end
    end
  end
end
