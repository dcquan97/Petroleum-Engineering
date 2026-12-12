module VisualPageLayout
  HOME_SECTIONS = %w[stats banner body competencies pathways].freeze

  def self.valid?(slug, value)
    return false unless slug == "home" || (slug.is_a?(String) && !slug.empty? && WebsiteConfig::ROUTES.include?("/#{slug}"))

    if slug != "home"
      return exact?(value, %w[version bodyVisible]) && value["version"].eql?(1) && boolean?(value["bodyVisible"])
    end

    return false unless exact?(value, %w[version home]) && value["version"].eql?(1)

    home = value["home"]
    return false unless exact?(home, %w[sections heroLabel heroImage heroAlt actions competencyTitle competencyIntro cards])

    sections = home["sections"]
    image = home["heroImage"]
    actions = home["actions"]
    cards = home["cards"]
    sections.is_a?(Array) && sections.size == HOME_SECTIONS.size &&
      sections.all? { |entry| exact?(entry, %w[kind visible]) && HOME_SECTIONS.include?(entry["kind"]) && boolean?(entry["visible"]) } &&
      sections.map { |entry| entry["kind"] }.uniq.size == HOME_SECTIONS.size &&
      text?(home["heroLabel"], 70, optional: true) &&
      image.is_a?(String) && (image.empty? || WebsiteConfig::KEY.match?(image)) &&
      text?(home["heroAlt"], 180, optional: image.empty?) &&
      text?(home["competencyTitle"], 100) && text?(home["competencyIntro"], 350, optional: true) &&
      actions.is_a?(Array) && actions.size <= 3 && actions.all? { |entry| valid_action?(entry) } &&
      cards.is_a?(Array) && cards.size == 6 && cards.all? { |entry| valid_card?(entry) }
  end

  def self.image_key(layout)
    layout&.dig("home", "heroImage").to_s
  end

  def self.valid_action?(entry)
    exact?(entry, %w[label target]) && text?(entry["label"], 70) &&
      (WebsiteConfig::ROUTES.include?(entry["target"]) || WebsiteConfig.https?(entry["target"]))
  end

  def self.valid_card?(entry)
    exact?(entry, %w[title description]) && text?(entry["title"], 100) && text?(entry["description"], 350)
  end

  def self.text?(value, limit, optional: false)
    value.is_a?(String) && value.length <= limit && !value.match?(/[\x00-\x1f\x7f]/) &&
      (optional || !value.strip.empty?)
  end

  def self.boolean?(value)
    value.equal?(true) || value.equal?(false)
  end

  def self.exact?(value, keys)
    value.is_a?(Hash) && value.size == keys.size && keys.all? { |key| value.key?(key) }
  end

  private_class_method :valid_action?, :valid_card?, :text?, :boolean?, :exact?
end
