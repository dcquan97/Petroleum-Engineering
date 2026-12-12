require "minitest/autorun"
require_relative "../support/runner_preflight"

class RunnerPreflightTest < Minitest::Test
  def test_accepts_the_two_exact_test_database_hosts
    assert_nil RunnerPreflight.validate!(settings("postgresql://db/petroleum_cms_test"))
    assert_nil RunnerPreflight.validate!(settings("postgresql://runner@db:5432/petroleum_cms_m5_test"))
    assert_nil RunnerPreflight.validate!(settings("postgresql://petroleum-test-db/petroleum_cms_test"))
    assert_nil RunnerPreflight.validate!(settings("postgresql://runner@petroleum-test-db:5432/petroleum_cms_m5_test"))
  end

  def test_rejects_other_hosts_and_unapproved_url_shapes
    %w[
      https://db/petroleum_cms_test
      postgres://petroleum-test-db/petroleum_cms_test
      postgresql://external.example.test/petroleum_cms_test
      postgresql://production/petroleum_cms_test
      postgresql://petroleum-test-db.example.test/petroleum_cms_test
      postgresql://petroleum-test-db-extra/petroleum_cms_test
      postgresql://127.0.0.1/petroleum_cms_test
      postgresql://db/petroleum_cms
      postgresql://db/other_test
      postgresql://petroleum-test-db/petroleum_cms_production
      postgresql://db/petroleum_cms_test?host=external.example.test
      postgresql://db/petroleum_cms_test#fragment
      postgresql://petroleum-test-db/petroleum_cms_test?
      postgresql://petroleum-test-db/petroleum_cms_test#
      postgresql:///petroleum_cms_test
      postgresql://db:0/petroleum_cms_test
      postgresql://db/
      postgresql:relative
    ].each { |url| assert_raises(ArgumentError) { RunnerPreflight.validate!(settings(url)) } }
    assert_raises(ArgumentError) { RunnerPreflight.validate!({ "RAILS_ENV" => "test" }) }
  end

  def test_malformed_url_is_rejected_without_echoing_input
    error = assert_raises(ArgumentError) do
      RunnerPreflight.validate!(settings("postgresql://petroleum-test-db:invalid/petroleum_cms_test"))
    end
    assert_equal "RunnerPreflight E_URL_MALFORMED", error.message
    assert_nil error.cause
  end

  def test_requires_explicit_environment_and_rejects_target_overrides
    env = settings("postgresql://db/petroleum_cms_test")
    assert_raises(ArgumentError) { RunnerPreflight.validate!(env.reject { |key| key == "RAILS_ENV" }) }
    assert_raises(ArgumentError) { RunnerPreflight.validate!(env.merge("RAILS_ENV" => "production")) }
    assert_raises(ArgumentError) { RunnerPreflight.validate!(env.merge("RACK_ENV" => "development")) }
    %w[DATABASE_URL CMS_DATABASE_URL PGHOSTADDR PGSERVICE PGOPTIONS].each do |key|
      assert_raises(ArgumentError) { RunnerPreflight.validate!(env.merge(key => "")) }
    end
  end

  def test_reports_fixed_categories_for_each_host_family
    {
      "db" => "alias_db",
      "petroleum-test-db" => "alias_petroleum_test_db",
      "petroleum-test-db.example.test" => "other_dns",
      "private_fixture" => "other_host",
      "10.1.2.3" => "ipv4_private",
      "127.1.2.3" => "ipv4_loopback",
      "192.0.2.1" => "ipv4_other",
      "[::1]" => "ipv6",
      "" => "absent"
    }.each do |host, category|
      code = %w[db petroleum-test-db].include?(host) ? "E_SCHEME" : "E_SCHEME,E_HOST"
      assert_message("postgres://#{host}/petroleum_cms_test", "#{code} scheme=postgres host=#{category} db_name=test_pattern")
    end
  end

  def test_reports_missing_url_and_precise_categories_for_parsed_failures
    assert_message(nil, "E_URL_MISSING")
    assert_message("", "E_URL_MISSING")
    assert_message("//db/petroleum_cms_test", "E_SCHEME scheme=absent host=alias_db db_name=test_pattern")
    assert_message("https://db/", "E_SCHEME,E_DB_NAME scheme=other host=alias_db db_name=absent")
    assert_message("postgresql://db:65536/petroleum_cms_test", "E_PORT scheme=postgresql host=alias_db db_name=test_pattern")
    assert_message("postgresql://db/#{'a' * 64}", "E_DB_NAME scheme=postgresql host=alias_db db_name=too_long")
    assert_message("postgresql://petroleum-test-db/private-db?#",
      "E_DB_NAME,E_QUERY,E_FRAGMENT scheme=postgresql host=alias_petroleum_test_db db_name=other")
  end

  def test_reports_only_fixed_diagnostics_even_with_malicious_values
    marker = "NeverEchoFixture"
    assert_message("custom-#{marker.downcase}://#{marker}:#{marker}@#{marker}.test/#{marker}?#{marker}=1##{marker}",
      "E_SCHEME,E_HOST,E_DB_NAME,E_QUERY,E_FRAGMENT scheme=other host=other_dns db_name=other")
    assert_message("postgresql://#{marker}:#{marker}@db:bad/#{marker}\n#{marker}", "E_URL_MALFORMED")

    env = settings("postgresql://db/#{marker}")
    override = assert_raises(ArgumentError) { RunnerPreflight.validate!(env.merge("PGOPTIONS" => marker)) }
    assert_equal "RunnerPreflight E_OVERRIDES", override.message
    invalid_environment = assert_raises(ArgumentError) { RunnerPreflight.validate!(env.merge("RAILS_ENV" => marker)) }
    assert_equal "RunnerPreflight E_ENV", invalid_environment.message
  end

  private

  def assert_message(url, expected)
    error = assert_raises(ArgumentError) { RunnerPreflight.validate!(settings(url)) }
    assert_equal "RunnerPreflight #{expected}", error.message
    assert_nil error.cause
  end

  def settings(url)
    { "RAILS_ENV" => "test", "CMS_TEST_DATABASE_URL" => url }
  end
end
