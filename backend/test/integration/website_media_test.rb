require "test_helper"
require "zlib"
require_relative "../support/raster_fixtures"

class WebsiteMediaRequestTest < ActionDispatch::IntegrationTest
  ORIGIN = "https://portal.example.test"
  API = "/api/v1/admin"

  setup do
    https!
    @old_origin = ENV["CMS_ADMIN_ORIGIN"]
    @old_site = ENV["CMS_PUBLIC_SITE_SLUG"]
    ENV["CMS_ADMIN_ORIGIN"] = ORIGIN
    ENV["CMS_PUBLIC_SITE_SLUG"] = "website-request-site"
    @site = Site.create!(slug: "website-request-site", name: "Fixture site")
    @other = Site.create!(slug: "website-request-other", name: "Other fixture site")
    @passphrase = SecureRandom.hex(18)
    @admin = add_member(@site, "site_admin")
    @editor = add_member(@site, "editor")
    @other_admin = add_member(@other, "site_admin")
  end

  teardown do
    @site.media_assets.each { |asset| asset.file.purge if asset.file.attached? }
    @other.media_assets.each { |asset| asset.file.purge if asset.file.attached? }
    ENV["CMS_ADMIN_ORIGIN"] = @old_origin
    ENV["CMS_PUBLIC_SITE_SLUG"] = @old_site
  end

  test "settings require site admin, save a private draft and publish ordered visible destinations" do
    csrf = login(@editor, @site)
    get "#{API}/website"
    assert_response :forbidden
    csrf = login(@admin, @site)
    invalid = { name: "Fixture website", menu: [{ label: "Unsafe", target: "/admin", visible: true }] }
    patch "#{API}/website", params: { settings: invalid, version: 0 }, as: :json, headers: headers_for(csrf)
    assert_response :unprocessable_entity

    draft = { name: "Fixture website", description: "Fixture SEO", banner_title: "Fixture banner", menu: [
      { label: "Research", target: "/research", visible: true },
      { label: "Hidden entry", target: "/people", visible: false },
      { label: "Programme", target: "/programme", visible: true }
    ] }
    patch "#{API}/website", params: { settings: draft, version: 0 }, as: :json, headers: headers_for(csrf)
    assert_response :ok
    version = response.parsed_body.fetch("version")
    get "/api/v1/public/website"
    assert_nil response.parsed_body["settings"]
    post "#{API}/website/publish", params: { version: version }, as: :json, headers: headers_for(csrf)
    assert_response :ok
    get "/api/v1/public/website"
    settings = response.parsed_body.fetch("settings")
    assert_equal "Fixture website", settings.fetch("name")
    assert_equal %w[Research Programme], settings.fetch("menu").pluck("label")

    login(@other_admin, @other)
    get "#{API}/website"
    assert_empty response.parsed_body.fetch("draft")
  end

  test "private PNG cannot be downloaded outside the site or embedded before publication" do
    editor_csrf = login(@editor, @site)
    asset = upload_png(editor_csrf)
    key = asset.fetch("key")
    media_url = "/api/v1/public/media/#{key}"
    get media_url
    assert_response :not_found
    get "#{API}/media/#{asset['id']}/file"
    assert_response :ok
    assert_equal "image/png", response.media_type
    assert_match(/attachment/, response.headers.fetch("Content-Disposition"))
    post "#{API}/media/#{asset['id']}/publish", params: {}, as: :json, headers: headers_for(editor_csrf)
    assert_response :forbidden

    other_csrf = login(@other_admin, @other)
    get "#{API}/media/#{asset['id']}/file"
    assert_response :not_found
    patch "#{API}/website", params: { settings: { name: "Wrong site", logo_key: key }, version: 0 },
      as: :json, headers: headers_for(other_csrf)
    assert_response :unprocessable_entity

    admin_csrf = login(@admin, @site)
    patch "#{API}/website", params: { settings: { name: "Fixture site", logo_key: key }, version: 0 },
      as: :json, headers: headers_for(admin_csrf)
    assert_response :ok
    version = response.parsed_body.fetch("version")
    post "#{API}/website/publish", params: { version: version }, as: :json, headers: headers_for(admin_csrf)
    assert_response :unprocessable_entity
    post "#{API}/media/#{asset['id']}/publish", params: {}, as: :json, headers: headers_for(admin_csrf)
    assert_response :ok
    post "#{API}/website/publish", params: { version: version }, as: :json, headers: headers_for(admin_csrf)
    assert_response :ok
    get media_url
    assert_response :ok
    assert_equal "nosniff", response.headers.fetch("X-Content-Type-Options")

    ENV["CMS_PUBLIC_SITE_SLUG"] = @other.slug
    get media_url
    assert_response :not_found
    ENV["CMS_PUBLIC_SITE_SLUG"] = @site.slug

    post "#{API}/media/#{asset['id']}/unpublish", params: {}, as: :json, headers: headers_for(admin_csrf)
    assert_response :ok
    get media_url
    assert_response :not_found
    get "/api/v1/public/website"
    assert_not response.parsed_body.fetch("settings").key?("logo_key")
  end

  test "upload rejects CSRF failures spoofed MIME and oversized bodies" do
    csrf = login(@admin, @site)
    upload_raw("invalid", nil, "image/png")
    assert_response :forbidden
    upload_raw("invalid", csrf, "image/png")
    assert_response :unprocessable_entity
    upload_raw("x" * (MediaUpload::MAX_BYTES + 1), csrf, "image/png")
    assert_response 413
    assert_empty @site.media_assets
  end

  test "PDF is a private attachment and never has a public PNG route" do
    csrf = login(@admin, @site)
    prefix = "%PDF-1.4\n"
    pdf = "#{prefix}xref\n0 1\n0000000000 65535 f \ntrailer\n<< /Size 1 >>\nstartxref\n#{prefix.bytesize}\n%%EOF\n"
    upload_raw(pdf, csrf, "application/pdf")
    assert_response :created
    asset = response.parsed_body.fetch("asset")
    get "#{API}/media/#{asset['id']}/file"
    assert_response :ok
    assert_equal "application/pdf", response.media_type
    assert_match(/attachment/, response.headers.fetch("Content-Disposition"))
    post "#{API}/media/#{asset['id']}/publish", params: {}, headers: headers_for(csrf), as: :json
    assert_response :forbidden
    get "/api/v1/public/media/#{asset['key']}"
    assert_response :not_found
    get "/rails/active_storage/blobs/redirect/not-a-signed-id/file.pdf"
    assert_response :not_found
  end

  test "JPEG and WebP uploads normalize to site-private PNG under the existing publish policy" do
    csrf = login(@editor, @site)
    { "image/jpeg" => RasterFixtures::JPEG, "image/webp" => RasterFixtures::WEBP }.each do |kind, fixture|
      upload_raw(fixture, csrf, kind)
      assert_response :created
      asset = response.parsed_body.fetch("asset")
      assert_equal "image/png", asset.fetch("mediaType")
      refute asset.fetch("published")
      get "/api/v1/public/media/#{asset.fetch('key')}"
      assert_response :not_found
      get "#{API}/media/#{asset.fetch('id')}/file"
      assert_response :ok
      assert_equal "image/png", response.media_type
      assert response.body.b.start_with?(MediaUpload::PNG_SIGNATURE)
      post "#{API}/media/#{asset.fetch('id')}/publish", params: {}, headers: headers_for(csrf), as: :json
      assert_response :forbidden
    end
    upload_raw(RasterFixtures::JPEG, csrf, "image/webp")
    assert_response :unprocessable_entity
  end

  test "a visual homepage can reference a private site image without publishing it" do
    token = login(@admin, @site)
    asset = upload_png(token)
    layout = { version: 1, home: {
      sections: VisualPageLayout::HOME_SECTIONS.map { |kind| { kind: kind, visible: true } },
      heroLabel: "", heroImage: asset.fetch("key"), heroAlt: "Illustrative PNG",
      actions: [], competencyTitle: "Engineering", competencyIntro: "",
      cards: Array.new(6) { { title: "Subject", description: "Illustrative description" } }
    } }
    fields = { kind: "page", slug: "home", title: "Private page", summary: "Summary", visual_layout: layout }
    post "#{API}/content", params: { item: fields }, as: :json, headers: headers_for(token)
    assert_response :created
    item = response.parsed_body.fetch("item")
    get "#{API}/pages/home"
    assert_equal asset.fetch("key"), response.parsed_body.dig("item", "visualLayout", "home", "heroImage")
    get "/api/v1/public/pages/home"
    assert_response :not_found
    get "/api/v1/public/media/#{asset.fetch('key')}"
    assert_response :not_found

    publication = "#{API}/content/#{item.fetch('id')}/publish"
    post publication, params: { version: item.fetch("version") }, as: :json, headers: headers_for(token)
    assert_response :unprocessable_entity
    other_token = login(@other_admin, @other)
    post "#{API}/content", params: { item: fields }, as: :json, headers: headers_for(other_token)
    assert_response :unprocessable_entity

    token = login(@admin, @site)
    post "#{API}/media/#{asset.fetch('id')}/publish", params: {}, as: :json, headers: headers_for(token)
    assert_response :ok
    post publication, params: { version: item.fetch("version") }, as: :json, headers: headers_for(token)
    assert_response :ok
    get "/api/v1/public/pages/home"
    assert_equal asset.fetch("key"), response.parsed_body.dig("record", "visualLayout", "home", "heroImage")
    post "#{API}/media/#{asset.fetch('id')}/unpublish", params: {}, as: :json, headers: headers_for(token)
    assert_response :ok
    get "/api/v1/public/pages/home"
    assert_equal "", response.parsed_body.dig("record", "visualLayout", "home", "heroImage")
  end

  private

  def add_member(site, role)
    user = User.create!(email: "#{site.slug}-#{role}@example.test", password: @passphrase)
    Membership.create!(site: site, user: user, role: role)
    user
  end

  def headers_for(csrf)
    { "Origin" => ORIGIN, "X-CSRF-Token" => csrf }.compact
  end

  def login(user, site)
    get "#{API}/session"
    csrf = response.parsed_body.fetch("csrfToken")
    post "#{API}/session", params: { email: user.email, site: site.slug, password: @passphrase },
      as: :json, headers: headers_for(csrf)
    assert_response :ok
    response.parsed_body.fetch("csrfToken")
  end

  def upload_raw(content, csrf, type)
    post "#{API}/media", params: content, headers: headers_for(csrf).merge("CONTENT_TYPE" => type, "X-Media-Label" => "Test%20file")
  end

  def upload_png(csrf)
    ihdr = [1, 1, 8, 0, 0, 0, 0].pack("NNCCCCC")
    chunks = { "IHDR" => ihdr, "IDAT" => Zlib.deflate("\0\0"), "IEND" => "".b }.map do |type, data|
      [data.bytesize].pack("N") + type.b + data + [Zlib.crc32(type.b + data)].pack("N")
    end
    upload_raw(MediaUpload::PNG_SIGNATURE + chunks.join, csrf, "image/png")
    assert_response :created
    response.parsed_body.fetch("asset")
  end
end
