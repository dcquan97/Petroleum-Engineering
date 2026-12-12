Rails.application.configure do
  config.enable_reloading = true
  config.eager_load = false
  config.consider_all_requests_local = false
  config.hosts.concat(ENV.fetch("CMS_ALLOWED_HOSTS", "").split(",").map(&:strip).reject(&:empty?))
end
