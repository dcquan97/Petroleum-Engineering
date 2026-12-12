class ContentRevision < ApplicationRecord
  belongs_to :content_item
  belongs_to :user
end
