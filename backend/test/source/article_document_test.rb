require "minitest/autorun"
require_relative "../../app/services/website_config"
require_relative "../../app/services/article_document"

class ArticleDocumentTest < Minitest::Test
  def test_plain_text_and_lists_preserve_order_without_interpreting_markup
    heading = block("Tiêu đề", type: "heading").merge("attrs" => { "level" => 4 })
    link = { "type" => "link", "attrs" => { "href" => "https://example.test/r%C3%A9sum%C3%A9?a=1&b=2" } }
    literal = block("<script>alert(1)</script>")
    literal["content"][0]["marks"] = [{ "type" => "bold" }, { "type" => "italic" }, { "type" => "underline" }, link]
    literal["content"] << { "type" => "hardBreak" } << { "type" => "text", "text" => "dòng sau" }
    list = { "type" => "orderedList", "attrs" => { "start" => 3 },
      "content" => [{ "type" => "listItem", "content" => [literal] }] }
    assert_equal "Tiêu đề\n\n<script>alert(1)</script>\ndòng sau", ArticleDocument.body(document(heading, list))
    assert_equal "", ArticleDocument.body(document({ "type" => "paragraph" }))
  end

  def test_rejects_remote_and_same_site_images_unknown_fields_and_invalid_structure
    invalid = [
      { "type" => "image", "attrs" => { "src" => "https://tracker.example.test/pixel" } },
      { "type" => "image", "attrs" => { "mediaId" => 42 } },
      { "type" => "html", "content" => [] },
      block("Text").merge("attrs" => { "style" => "display:none" }),
      block("Text", type: "heading").merge("attrs" => { "level" => 1 }),
      { "type" => "bulletList", "content" => [block("Wrong parent")] },
      { "type" => "listItem", "content" => [block("No parent list")] },
      { "type" => "paragraph", "content" => [nil] },
      { "type" => "paragraph", "content" => [{ "type" => "text", "text" => "x\0" }] }
    ]
    invalid.each { |node| assert_nil ArticleDocument.body(document(node)) }
    assert_nil ArticleDocument.body(document(block("Valid")).merge("version" => 3))
    assert_nil ArticleDocument.body(document(block("Valid")).merge("version" => 1.0))
  end

  def test_rejects_unsafe_links_and_attributes
    urls = ["javascript:alert(1)", "data:text/html,hi", "//example.test", "/private",
      "https://name@example.test", "https://example.test\\path", "https://example.test/a b",
      "https://example.test:0", "https://example.test:65536", "https://example.test/%"]
    urls.each do |href|
      node = block("Click")
      node["content"][0]["marks"] = [{ "type" => "link", "attrs" => { "href" => href } }]
      assert_nil ArticleDocument.body(document(node)), href
    end
    node = block("Click")
    node["content"][0]["marks"] = [{ "type" => "link", "attrs" => { "href" => "https://example.test", "target" => "_blank" } }]
    assert_nil ArticleDocument.body(document(node))
    node["content"][0]["marks"] = [{ "type" => "bold" }, { "type" => "bold" }]
    assert_nil ArticleDocument.body(document(node))
  end

  def test_enforces_size_node_and_depth_budgets
    assert_nil ArticleDocument.body(document(block("x" * 3001)))
    assert_nil ArticleDocument.body(document(*Array.new(9) { block("x" * 3000) }))
    assert_nil ArticleDocument.body(document(*Array.new(6) { block("<" * 3000) }))
    assert_nil ArticleDocument.body(document(*Array.new(600) { { "type" => "paragraph" } }))
    child = block("Nested")
    6.times do
      child = { "type" => "bulletList", "content" => [{ "type" => "listItem", "content" => [block("Parent"), child] }] }
    end
    assert_nil ArticleDocument.body(document(child))
  end

  def test_media_and_seo_use_a_closed_bounded_v2_schema
    attrs = { "key" => "11111111-1111-4111-8111-111111111111", "alt" => "Ảnh minh họa", "caption" => "Chú thích" }
    image = { "type" => "articleImage", "attrs" => attrs }
    v2 = document(block("Before"), image, block("After")).merge("version" => 2, "cover" => attrs,
      "seo" => { "title" => "Tiêu đề riêng", "description" => "Mô tả riêng" })
    assert_equal "Before\n\nAfter", ArticleDocument.body(v2)
    assert_equal [attrs["key"], attrs["key"]], ArticleDocument.media_references(v2)
    assert_nil ArticleDocument.body(document(image))
    assert_nil ArticleDocument.body(v2.merge("cover" => nil))
    assert_nil ArticleDocument.body(v2.merge("seo" => { "title" => "a" * 71, "description" => "" }))
    assert_nil ArticleDocument.body(v2.merge("seo" => { "title" => "", "description" => "x\u0085y" }))
    assert_nil ArticleDocument.body(v2.merge("seo" => { "title" => "", "description" => "", "url" => "/news" }))
    [{ "alt" => " " }, { "alt" => "a" * 181 }, { "caption" => "<img>" }, { "caption" => "x" * 301 },
      { "src" => "/api/v1/public/media/1" }, { "key" => "https://example.test/pixel" }].each do |change|
      assert_nil ArticleDocument.body(v2.merge("cover" => attrs.merge(change)))
      assert_nil ArticleDocument.body(document(image.merge("attrs" => attrs.merge(change))).merge("version" => 2))
    end
    list = { "type" => "bulletList", "content" => [{ "type" => "listItem", "content" => [block("Text"), image] }] }
    assert_nil ArticleDocument.body(document(list).merge("version" => 2))
    assert_nil ArticleDocument.body(document(*Array.new(12, image)).merge("version" => 2, "cover" => attrs))
  end

  private

  def document(*nodes)
    { "version" => 1, "doc" => { "type" => "doc", "content" => nodes } }
  end

  def block(text, type: "paragraph")
    { "type" => type, "content" => [{ "type" => "text", "text" => text }] }
  end
end
