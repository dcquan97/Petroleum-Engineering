class AdminSession < ApplicationRecord
  COOKIE = "__Host-cms-session".freeze
  LIFETIME = 8.hours
  TOKEN_FORMAT = /\A[A-Za-z0-9_-]{43}\z/

  belongs_to :membership

  def self.issue!(membership, previous_token)
    transaction do
      revoke(previous_token)
      token = SecureRandom.urlsafe_base64(32)
      create!(membership: membership, token_digest: digest(token), expires_at: LIFETIME.from_now)
      token
    end
  end

  def self.lookup(token)
    return unless valid_token?(token)

    where("expires_at > ?", Time.current).includes(membership: [:site, :user])
      .find_by(token_digest: digest(token))
  end

  def self.revoke(token)
    where(token_digest: digest(token)).delete_all if valid_token?(token)
  end

  def self.valid_token?(token)
    token.is_a?(String) && TOKEN_FORMAT.match?(token)
  end

  def self.digest(token)
    Digest::SHA256.hexdigest(token)
  end
end
