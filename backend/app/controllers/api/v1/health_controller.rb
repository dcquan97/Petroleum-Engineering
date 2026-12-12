module Api
  module V1
    class HealthController < ApplicationController
      before_action :disable_caching

      def live
        render json: { status: "ok" }
      end

      def ready
        ActiveRecord::Base.connection_pool.with_connection do |connection|
          connection.select_value("SELECT 1")
        end
        render json: { status: "ok" }
      rescue ActiveRecord::ConnectionNotEstablished, ActiveRecord::ConnectionTimeoutError,
             ActiveRecord::StatementInvalid, PG::Error
        render json: { status: "unavailable" }, status: :service_unavailable
      end

      private

      def disable_caching
        response.headers["Cache-Control"] = "no-store"
      end
    end
  end
end
