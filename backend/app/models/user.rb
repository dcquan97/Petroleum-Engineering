require "uri"

class User < ApplicationRecord
  has_many :memberships

  has_secure_password

  normalizes :email, with: ->(email) { email.strip.downcase }
  validates :email, format: { with: URI::MailTo::EMAIL_REGEXP }, length: { maximum: 254 }
  validates :password, length: { minimum: 12 }, if: -> { password.present? }
end
