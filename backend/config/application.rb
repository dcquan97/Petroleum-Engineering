require_relative "boot"

require "rails"
require "active_model/railtie"
require "active_record/railtie"
require "active_job/railtie"
require "active_storage/engine"
require "action_controller/railtie"
require "rails/test_unit/railtie"

Bundler.require(*Rails.groups)

module PetroleumCms
  class Application < Rails::Application
    config.load_defaults 8.1
    config.api_only = true
    config.middleware.use ActionDispatch::Cookies
    config.active_storage.draw_routes = false
    config.active_storage.service = :local
    config.active_record.schema_format = :ruby
    config.filter_parameters += %i[passw email token secret credential authorization cookie]
  end
end
