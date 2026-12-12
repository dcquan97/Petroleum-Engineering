require "minitest/autorun"
require_relative "../../app/services/website_config"
require_relative "../../app/services/visual_page_layout"
require_relative "../../app/services/published_content"

class VisualPageLayoutTest < Minitest::Test
  SnapshotItem = Struct.new(:kind, :slug, :status, :archived_at, :published_payload, :site, keyword_init: true)

  def home_layout
    {
      "version" => 1,
      "home" => {
        "sections" => VisualPageLayout::HOME_SECTIONS.map { |kind| { "kind" => kind, "visible" => true } },
        "heroLabel" => "", "heroImage" => "", "heroAlt" => "",
        "actions" => [{ "label" => "Read", "target" => "/study" }],
        "competencyTitle" => "Engineering", "competencyIntro" => "",
        "cards" => Array.new(6) { { "title" => "Subject", "description" => "Illustrative description" } }
      }
    }
  end

  def test_layout_kind_and_version_are_exact
    assert VisualPageLayout.valid?("home", home_layout)
    assert VisualPageLayout.valid?("about", { "version" => 1, "bodyVisible" => false })
    refute VisualPageLayout.valid?("about", home_layout)
    refute VisualPageLayout.valid?("about", { "version" => 2, "bodyVisible" => false })
    refute VisualPageLayout.valid?("home", home_layout.merge("version" => 1.0))
    refute VisualPageLayout.valid?("home", home_layout.merge("html" => "<p>injected</p>"))
  end

  def test_home_rejects_duplicate_or_unrecognized_sections_and_unbounded_cards
    layout = home_layout
    layout["home"]["sections"].reverse!
    assert VisualPageLayout.valid?("home", layout)
    layout["home"]["sections"][0] = layout["home"]["sections"][1]
    refute VisualPageLayout.valid?("home", layout)
    layout["home"]["sections"][0] = { "kind" => "markup", "visible" => true }
    refute VisualPageLayout.valid?("home", layout)
    layout = home_layout
    layout["home"]["cards"] << layout["home"]["cards"].first
    refute VisualPageLayout.valid?("home", layout)
  end

  def test_image_requires_a_uuid_and_alternative_text
    layout = home_layout
    layout["home"]["heroImage"] = "https://example.test/image.png"
    refute VisualPageLayout.valid?("home", layout)
    layout["home"]["heroImage"] = "00000000-0000-4000-8000-000000000000"
    refute VisualPageLayout.valid?("home", layout)
    layout["home"]["heroAlt"] = "Illustrative PNG"
    assert VisualPageLayout.valid?("home", layout)
    assert_equal layout["home"]["heroImage"], VisualPageLayout.image_key(layout)
  end

  def test_action_target_requires_an_approved_route_or_https
    layout = home_layout
    action = layout.dig("home", "actions").first
    %w[/admin //example.test http://example.test javascript:alert(1) https://user@example.test].each do |target|
      action["target"] = target
      refute VisualPageLayout.valid?("home", layout)
    end
    action["target"] = "https://example.test/research"
    assert VisualPageLayout.valid?("home", layout)
  end

  def test_snapshot_requires_an_active_published_record
    payload = { "title" => "Published title" }
    item = SnapshotItem.new(kind: "page", slug: "about", status: "draft", published_payload: payload)
    assert_nil PublishedContent.snapshot(nil)
    assert_nil PublishedContent.snapshot(item)
    item.status = "published"
    assert_equal payload, PublishedContent.snapshot(item)
    item.archived_at = Time.now
    assert_nil PublishedContent.snapshot(item)
  end

  def test_snapshot_filters_an_unpublished_hero_without_mutating_the_stored_layout
    key = "00000000-0000-4000-8000-000000000000"
    layout = home_layout
    layout["home"].merge!("heroImage" => key, "heroAlt" => "Illustrative PNG")
    published_assets = Object.new
    published_assets.define_singleton_method(:exists?) { |public_key:| public_key == "different-key" }
    assets = Struct.new(:publicly_visible).new(published_assets)
    site = Struct.new(:media_assets).new(assets)
    item = SnapshotItem.new(kind: "page", slug: "home", status: "published",
      published_payload: { "visualLayout" => layout }, site: site)

    assert_equal "", PublishedContent.snapshot(item).dig("visualLayout", "home", "heroImage")
    assert_equal key, item.published_payload.dig("visualLayout", "home", "heroImage")
  end
end
