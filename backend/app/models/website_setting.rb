class WebsiteSetting < ApplicationRecord
  belongs_to :site
  belongs_to :publisher, class_name: "User", optional: true

  IMAGE_KEYS = %w[logo_key banner_key].freeze

  def publish!(user)
    if draft["name"].blank?
      errors.add(:base, "Enter a site name before publishing.")
    end
    if draft["banner_key"].present? && draft.values_at("banner_title", "banner_text", "banner_alt").all?(&:blank?)
      errors.add(:base, "Describe the banner in visible text or alternative text.")
    end
    raise ActiveRecord::RecordInvalid.new(self) if errors.any?

    update!(published: draft, publisher: user, published_at: Time.current)
  end

  def public_settings
    settings = published.dup
    image_keys = settings.values_at(*IMAGE_KEYS).compact.reject(&:empty?)
    available = site.media_assets.publicly_visible.where(media_type: "image/png", public_key: image_keys).pluck(:public_key)
    IMAGE_KEYS.each { |field| settings.delete(field) unless available.include?(settings[field]) }
    settings["menu"] = settings["menu"].select { |entry| entry["visible"] } if settings["menu"]
    settings
  end
end
