require "uri"

module WebsiteConfig
  ROUTES = %w[/ /about /programme /study /research /people /global /alumni /news /impact /contact].freeze
  FIELDS = { "name" => 100, "banner_title" => 100, "banner_text" => 350, "description" => 180,
    "banner_alt" => 180, "contact_text" => 500, "contact_url" => 2048, "logo_key" => 36, "banner_key" => 36 }.freeze
  KEY = /\A[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\z/

  def self.https?(value)
    return false unless value.is_a?(String) && value.bytesize <= 2048 && value.start_with?("https://") &&
      !value.match?(/[[:space:][:cntrl:]\\]/)

    uri = URI.parse(value)
    uri.is_a?(URI::HTTPS) && uri.host && uri.userinfo.nil? &&
      uri.host.match?(/\A(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\z/i) &&
      uri.port.between?(1, 65_535)
  rescue URI::InvalidURIError
    false
  end

  def self.normalize(value)
    return unless value.is_a?(Hash) && (value.keys - (FIELDS.keys + ["menu"])).empty?

    result = FIELDS.each_with_object({}) do |(field, limit), settings|
      text = value.fetch(field, "")
      return unless text.is_a?(String) && text.length <= limit && !text.match?(/[\x00-\x1f\x7f]/)

      settings[field] = text.strip
    end
    contact = result.fetch("contact_url")
    return unless contact.empty? || https?(contact)
    return unless %w[logo_key banner_key].all? { |field| result[field].empty? || KEY.match?(result[field]) }

    menu = value["menu"]
    return unless menu.nil? || (menu.is_a?(Array) && menu.size <= 16 && menu.all? { |entry| valid_entry?(entry) })

    result.merge("menu" => menu)
  end

  def self.valid_entry?(entry)
    return false unless entry.is_a?(Hash) && entry.keys.sort == %w[label target visible]
    label = entry["label"]
    target = entry["target"]
    label.is_a?(String) && label.strip.length.between?(1, 70) && !label.match?(/[\x00-\x1f\x7f]/) &&
      target.is_a?(String) && (ROUTES.include?(target) || https?(target)) && [true, false].include?(entry["visible"])
  end
  private_class_method :valid_entry?
end
