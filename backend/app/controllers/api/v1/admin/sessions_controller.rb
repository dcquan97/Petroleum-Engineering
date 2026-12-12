module Api
  module V1
    module Admin
      class SessionsController < BaseController
        skip_before_action :require_session, only: %i[show create destroy]

        def show
          render json: { csrfToken: csrf_token, identity: identity(current_session&.membership) }
        end

        def create
          site_slug = params[:site]
          email = params[:email]
          password = params[:password]
          return invalid_login unless valid_credentials?(site_slug, email, password)

          email = email.strip.downcase
          unless LoginLimit.allow?(site_slug, email)
            response.headers["Retry-After"] = "60"
            return render json: { error: "rate_limited" }, status: :too_many_requests
          end

          site = Site.find_by(slug: site_slug)
          user = User.find_by("lower(email) = ?", email)
          # Check a bcrypt password on the absent-account path as well.
          authenticated = if user&.password_digest.present?
            user.authenticate(password)
          else
            BCrypt::Password.create(password)
            false
          end
          membership = Membership.find_by(site: site, user: user) if authenticated && site
          return invalid_login unless membership

          token = AdminSession.issue!(membership, cookies[AdminSession::COOKIE])
          set_private_cookie(AdminSession::COOKIE, token)
          render json: { csrfToken: csrf_token(rotate: true), identity: identity(membership) }
        end

        def destroy
          AdminSession.revoke(cookies[AdminSession::COOKIE])
          cookies.delete(AdminSession::COOKIE, secure: true, httponly: true, same_site: :lax, path: "/")
          render json: { csrfToken: csrf_token(rotate: true), identity: nil }
        end

        private

        def valid_credentials?(site, email, password)
          site.is_a?(String) && site.bytesize <= 100 && ContentItem::SLUG.match?(site) &&
            email.is_a?(String) && email.bytesize.between?(1, 254) && !email.include?("\0") &&
            password.is_a?(String) && password.bytesize.between?(1, 72) && !password.include?("\0")
        end

        def identity(membership)
          return unless membership

          { role: membership.role, site: { slug: membership.site.slug, name: membership.site.name } }
        end

        def invalid_login
          render json: { error: "invalid_login" }, status: :unauthorized
        end
      end
    end
  end
end
