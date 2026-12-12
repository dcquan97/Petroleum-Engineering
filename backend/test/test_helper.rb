require_relative "support/runner_preflight"

begin
  RunnerPreflight.validate!(ENV)
rescue ArgumentError => error
  abort error.message
end

require_relative "../config/environment"
require "rails/test_help"
require "minitest/mock"
