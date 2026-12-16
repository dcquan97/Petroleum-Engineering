require "json"

# Version 1 is text-only. Version 2 adds site media references and SEO overrides.
module ArticleDocument
  MAX_NODES = 600
  MAX_DEPTH = 10
  MAX_BYTES = 64 * 1024
  BLOCKS = %w[paragraph heading bulletList orderedList].freeze
  MEDIA_BLOCKS = (BLOCKS + ["articleImage"]).freeze
  MAX_MEDIA = 12
  INLINE = %w[text hardBreak].freeze
  MARKS = %w[bold italic underline link].freeze
  HTTPS_AUTHORITY = %r{\Ahttps://(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z](?:[a-z0-9-]*[a-z0-9])?(?::[0-9]+)?(?=[/?#]|\z)}i

  # Returns the compatibility body, including the empty string for an empty draft.
  # Invalid input has no body. The walk bounds work before JSON serialization.
  def self.body(value)
    return unless value.is_a?(Hash)

    rich_media = value["version"].eql?(2)
    if rich_media
      return unless exact_keys?(value, %w[version doc], %w[cover seo])
      return if value.key?("cover") && !valid_image?(value["cover"])
      return if value.key?("seo") && !valid_seo?(value["seo"])
    else
      return unless value["version"].eql?(1) && exact_keys?(value, %w[version doc])
    end

    paragraphs = []
    budget = [MAX_NODES]
    return unless walk(value["doc"], ["doc"], 1, budget, paragraphs, rich_media: rich_media)
    return if rich_media && media_references(value).length > MAX_MEDIA

    text = paragraphs.join("\n\n")
    return if text.length > 24_000

    # Account for Rails JSON escaping when setting the wire-size budget.
    json = JSON.generate(value).gsub(/[<>&\u2028\u2029]/) { |char| "\\u%04x" % char.ord }
    text if json.bytesize <= MAX_BYTES
  end

  # Call only after validating the document with body.
  def self.media_references(value)
    return [] unless value && value["version"] == 2

    images = value["doc"]["content"].filter_map { |node| node["attrs"] if node["type"] == "articleImage" }
    images << value["cover"] if value.key?("cover")
    images.map { |image| image.fetch("key") }
  end

  def self.valid_image?(value)
    exact_keys?(value, %w[key alt caption]) &&
      value["key"].is_a?(String) && WebsiteConfig::KEY.match?(value["key"]) &&
      bounded_text?(value["alt"], 180, required: true) && bounded_text?(value["caption"], 300)
  end

  def self.valid_seo?(value)
    exact_keys?(value, %w[title description]) &&
      bounded_text?(value["title"], 70) && bounded_text?(value["description"], 160)
  end

  def self.bounded_text?(text, limit, required: false)
    text.is_a?(String) && text.valid_encoding? && text.length <= limit &&
      !text.match?(/[[:cntrl:]<>]/) && (!required || text.match?(/[^[:space:]]/))
  end

  def self.walk(node, allowed, depth, budget, paragraphs, rich_media: false)
    return false if depth > MAX_DEPTH || (budget[0] -= 1).negative? || !node.is_a?(Hash)

    type = node["type"]
    return false unless allowed.include?(type)

    case type
    when "text"
      exact_keys?(node, %w[type text], ["marks"]) &&
        node["text"].is_a?(String) && node["text"].valid_encoding? &&
        node["text"].length.between?(1, 3000) && !node["text"].include?("\x00") && valid_marks?(node.fetch("marks", []))
    when "articleImage"
      exact_keys?(node, %w[type attrs]) && valid_image?(node["attrs"])
    when "hardBreak"
      exact_keys?(node, ["type"])
    when "paragraph", "heading"
      if type == "heading"
        return false unless exact_keys?(node, %w[type attrs], ["content"]) &&
          exact_keys?(node["attrs"], ["level"]) && [2, 3, 4].any? { |level| level.eql?(node["attrs"]["level"]) }
      else
        return false unless exact_keys?(node, ["type"], ["content"])
      end

      children = node.fetch("content", [])
      return false unless valid_children?(children, INLINE, depth, budget, paragraphs, minimum: 0)

      text = children.map { |child| child["type"] == "hardBreak" ? "\n" : child["text"] }.join
      return false if text.length > 3000

      paragraphs << text
      true
    when "doc", "bulletList", "orderedList", "listItem"
      if type == "orderedList"
        return false unless exact_keys?(node, %w[type content], ["attrs"])
        if node.key?("attrs")
          attrs = node["attrs"]
          return false unless exact_keys?(attrs, ["start"]) && attrs["start"].is_a?(Integer) &&
            attrs["start"].between?(1, 999)
        end
      else
        return false unless exact_keys?(node, %w[type content])
      end

      children = node["content"]
      if type == "listItem"
        return false unless children.is_a?(Array) && children.first.is_a?(Hash) && children.first["type"] == "paragraph"
      end
      allowed_children = case type
      when "bulletList", "orderedList" then ["listItem"]
      when "doc" then rich_media ? MEDIA_BLOCKS : BLOCKS
      else BLOCKS
      end
      valid_children?(children, allowed_children, depth, budget, paragraphs)
    end
  end

  def self.valid_children?(children, allowed, depth, budget, paragraphs, minimum: 1)
    children.is_a?(Array) && children.length.between?(minimum, budget[0]) &&
      children.all? { |child| walk(child, allowed, depth + 1, budget, paragraphs) }
  end

  def self.valid_marks?(marks)
    return false unless marks.is_a?(Array) && marks.length <= MARKS.length

    seen = []
    marks.all? do |mark|
      next false unless mark.is_a?(Hash)

      type = mark["type"]
      next false unless MARKS.include?(type) && !seen.include?(type)

      seen << type
      if type == "link"
        exact_keys?(mark, %w[type attrs]) && exact_keys?(mark["attrs"], ["href"]) &&
          safe_href?(mark["attrs"]["href"])
      else
        exact_keys?(mark, ["type"])
      end
    end
  end

  def self.safe_href?(href)
    WebsiteConfig.https?(href) && HTTPS_AUTHORITY.match?(href) && !href.match?(/["<>^`{|}]|%(?![0-9a-f]{2})/i)
  end

  def self.exact_keys?(object, required, optional = [])
    object.is_a?(Hash) && required.all? { |key| object.key?(key) } &&
      (object.keys - required - optional).empty?
  end
  private_class_method :walk, :valid_children?, :valid_marks?, :safe_href?, :exact_keys?,
    :valid_image?, :valid_seo?, :bounded_text?
end
