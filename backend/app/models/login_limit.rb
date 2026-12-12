class LoginLimit < ApplicationRecord
  def self.allow?(site_slug, email)
    slot = 1 + Digest::SHA256.hexdigest("#{site_slug}\0#{email}").to_i(16) % 256
    consume(0, 120) && consume(slot, 8)
  end

  def self.consume(slot, maximum)
    window = Time.current.beginning_of_minute
    limit = create_or_find_by!(slot: slot) { |record| record.window_start = window }
    limit.with_lock do
      if limit.window_start < window
        limit.window_start = window
        limit.attempts = 0
      end
      return false if limit.attempts >= maximum

      limit.update!(attempts: limit.attempts + 1)
      true
    end
  end
  private_class_method :consume
end
