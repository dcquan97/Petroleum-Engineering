class MediaAsset < ApplicationRecord
  belongs_to :site
  belongs_to :uploader, class_name: "User"
  belongs_to :publisher, class_name: "User", optional: true
  has_one_attached :file

  scope :publicly_visible, -> { where.not(published_at: nil).where(media_type: "image/png") }

  validates :label, presence: true, length: { maximum: 100 }, format: { without: /[\x00-\x1f\x7f]/ }

  def download_bytes
    blob = file.blob
    return unless blob && blob.byte_size == byte_size && blob.content_type == media_type &&
      byte_size.between?(1, MediaUpload::MAX_BYTES)

    bytes = +"".b
    blob.download do |chunk|
      return if bytes.bytesize + chunk.bytesize > byte_size

      bytes << chunk
    end
    bytes if bytes.bytesize == byte_size
  rescue ActiveStorage::FileNotFoundError
    nil
  end
end
