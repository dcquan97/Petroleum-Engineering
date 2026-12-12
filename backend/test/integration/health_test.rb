require "test_helper"

class HealthTest < ActionDispatch::IntegrationTest
  test "liveness does not query the database" do
    unexpected_checkout = ->(*) { flunk "liveness attempted a database checkout" }

    ActiveRecord::Base.stub(:connection_pool, unexpected_checkout) do
      get "/api/v1/health/live"
    end

    assert_response :ok
    assert_equal({ "status" => "ok" }, response.parsed_body)
    assert_equal "no-store", response.headers["Cache-Control"]
  end

  test "readiness checks PostgreSQL" do
    get "/api/v1/health/ready"

    assert_response :ok
    assert_equal({ "status" => "ok" }, response.parsed_body)
    assert_equal "no-store", response.headers["Cache-Control"]
  end

  test "readiness returns a generic response when PostgreSQL is unavailable" do
    unavailable = ->(*) { raise ActiveRecord::ConnectionNotEstablished, "diagnostic detail" }

    ActiveRecord::Base.stub(:connection_pool, unavailable) do
      get "/api/v1/health/ready"
    end

    assert_response :service_unavailable
    assert_equal({ "status" => "unavailable" }, response.parsed_body)
    assert_equal "no-store", response.headers["Cache-Control"]
  end

  test "admin and public content API routes are absent" do
    %w[/api/v1/admin /api/v1/pages /api/v1/posts].each do |path|
      get path
      assert_response :not_found
    end
  end
end
