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
    collection == "news" ? records.map { |record| record.except("paragraphs", "articleDocument") } : records
  end

  def self.references_article_media?(site, key)
    cover = { articleDocument: { version: 2, cover: { key: key } } }
    inline = { articleDocument: { version: 2, doc: { content: [{ type: "articleImage", attrs: { key: key } }] } } }
    site.content_items.published.where(kind: "post")
      .where("(published_payload @> ?::jsonb OR published_payload @> ?::jsonb)", cover.to_json, inline.to_json).exists?
  end

  def self.snapshot(item)
    return unless item && item.status == "published" && item.archived_at.nil?

    payload = item.published_payload
    return unless payload
    return article_snapshot(item.site, payload) if item.kind == "post"
    return payload unless item.kind == "page"

    layout = payload["visualLayout"]
    return payload.except("visualLayout") unless VisualPageLayout.valid?(item.slug, layout)

    key = VisualPageLayout.image_key(layout)
    return payload if key.empty? || item.site.media_assets.publicly_visible.exists?(public_key: key)

    payload.merge("visualLayout" => layout.merge("home" => layout["home"].merge("heroImage" => "")))
  end

  def self.article_snapshot(site, payload)
    document = payload["articleDocument"]
    return payload if document.nil?
    return payload.except("articleDocument") if ArticleDocument.body(document).nil?

    keys = ArticleDocument.media_references(document).uniq
    return payload if keys.empty? || site.media_assets.publicly_visible.where(public_key: keys).count == keys.size

    payload.except("articleDocument")
  end
  private_class_method :article_snapshot
end
