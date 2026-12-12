Rails.application.configure do
  config.enable_reloading = false
  config.eager_load = ENV["CI"] == "true"
  config.consider_all_requests_local = true
  config.action_dispatch.show_exceptions = :rescuable
  config.active_storage.service = :test
  config.active_record.dump_schema_after_migration = false
end
