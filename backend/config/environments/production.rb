Rails.application.configure do
  config.enable_reloading = false
  config.eager_load = true
  config.consider_all_requests_local = false
  config.force_ssl = true
  config.ssl_options = { hsts: { subdomains: false } }
  config.log_level = :info
  config.logger = ActiveSupport::TaggedLogging.logger($stdout)
  config.secret_key_base = ENV.fetch("SECRET_KEY_BASE")

  allowed_hosts = ENV.fetch("CMS_ALLOWED_HOSTS").split(",").map(&:strip)
  if allowed_hosts.empty? || allowed_hosts.any? { |host| !host.match?(/\A[a-z0-9](?:[a-z0-9.-]*[a-z0-9])?\z/i) }
    raise ArgumentError, "CMS_ALLOWED_HOSTS must list explicit hostnames"
  end
  config.hosts = allowed_hosts
end
