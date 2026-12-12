module PublishedContent
  COLLECTION_KINDS = {
    "news" => "post", "people" => "faculty", "programme" => "programme",
    "research" => %w[research_theme publication], "impact" => "impact_indicator"
  }.freeze

  def self.list(site, collection)
    kinds = COLLECTION_KINDS[collection]
    return [] unless site && kinds

    records = site.content_items.published.where(kind: kinds)
      .order(Arel.sql("published_payload ->> 'publishedAt' DESC"), id: :desc)
      .limit(collection == "news" ? 100 : 20).pluck(:published_payload)
    collection == "news" ? records.map { |record| record.except("paragraphs") } : records
  end

  def self.snapshot(item)
    return unless item && item.status == "published" && item.archived_at.nil?

    payload = item.published_payload
    return payload unless item.kind == "page" && payload

    layout = payload["visualLayout"]
    return payload.except("visualLayout") unless VisualPageLayout.valid?(item.slug, layout)

    key = VisualPageLayout.image_key(layout)
    return payload if key.empty? || item.site.media_assets.publicly_visible.exists?(public_key: key)

    payload.merge("visualLayout" => layout.merge("home" => layout["home"].merge("heroImage" => "")))
  end
end
