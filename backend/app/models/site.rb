class Site < ApplicationRecord
  has_many :memberships
  has_many :content_items
  has_many :media_assets
  has_one :website_setting
end
