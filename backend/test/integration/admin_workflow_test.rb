require "test_helper"

class AdminWorkflowTest < ActionDispatch::IntegrationTest
  ORIGIN = "https://portal.example.test".freeze
  API = "/api/v1/admin".freeze

  setup do
    https!
    @old_origin = ENV["CMS_ADMIN_ORIGIN"]
    @old_site = ENV["CMS_PUBLIC_SITE_SLUG"]
    ENV["CMS_ADMIN_ORIGIN"] = ORIGIN
    ENV["CMS_PUBLIC_SITE_SLUG"] = "primary"
    @site = Site.create!(slug: "primary", name: "Primary test site")
    @other = Site.create!(slug: "secondary", name: "Secondary test site")
    @passphrase = SecureRandom.hex(18)
    @editor = add_member(@site, "editor")
    @publisher = add_member(@site, "publisher")
    @foreign = @other.content_items.create!(slug: "separate", kind: "post", title: "Other site")
  end

  teardown do
    ENV["CMS_ADMIN_ORIGIN"] = @old_origin
    ENV["CMS_PUBLIC_SITE_SLUG"] = @old_site
  end

  test "login requires first-party origin and CSRF and does not enumerate accounts" do
    get "#{API}/content"
    assert_response :unauthorized
    get "#{API}/session", headers: { "Sec-Fetch-Site" => "cross-site" }
    assert_response :forbidden
    get "#{API}/session"
    assert_response :ok
    anonymous = response.parsed_body
    assert_nil anonymous["identity"]

    post "#{API}/session", params: credentials(@editor), as: :json, headers: { "Origin" => ORIGIN }
    assert_response :forbidden
    post "#{API}/session", params: credentials(@editor), as: :json,
      headers: { "Origin" => "https://elsewhere.example.test", "X-CSRF-Token" => anonymous["csrfToken"] }
    assert_response :forbidden

    first = reject_credentials(credentials(@editor).merge(password: SecureRandom.hex(18)), anonymous["csrfToken"])
    second = reject_credentials(credentials(@editor).merge(email: "unknown@example.test"), anonymous["csrfToken"])
    assert_equal first, second
  end

  test "login rotates the session, and logout revokes it" do
    token = login(@editor)
    first = cookies[AdminSession::COOKIE]
    assert first.present?
    assert_not AdminSession.exists?(token_digest: first)
    assert AdminSession.lookup(first)
    headers = Array(response.headers["Set-Cookie"]).join("\n")
    assert_match(/#{Regexp.escape(AdminSession::COOKIE)}=.*secure.*httponly/i, headers)
    assert_match(/samesite=lax/i, headers)
    refute_match(/domain=/i, headers)

    token = login(@editor)
    second = cookies[AdminSession::COOKIE]
    refute_equal first, second
    assert_nil AdminSession.lookup(first)
    delete "#{API}/session", params: {}, headers: unsafe_headers(token), as: :json
    assert_response :ok
    assert_nil AdminSession.lookup(second)
    get "#{API}/content"
    assert_response :unauthorized
  end

  test "editors can save but cannot publish, change role, or access another site" do
    token = login(@editor)
    item = write_draft(token, kind: "post", slug: "revision-test")
    get "#{API}/content/#{@foreign.id}/preview"
    assert_response :not_found
    patch "#{API}/content/#{@foreign.id}", params: { item: { title: "Changed" }, version: 0 },
      headers: unsafe_headers(token), as: :json
    assert_response :not_found
    post "#{API}/content/#{item['id']}/publish", params: { version: item["version"] },
      headers: unsafe_headers(token), as: :json
    assert_response :forbidden
    patch "#{API}/content/#{item['id']}", params: { item: { title: "Edited", role: "site_admin", site_id: @other.id },
      version: item["version"] }, headers: unsafe_headers(token), as: :json
    assert_response :ok
    assert_equal "editor", @editor.memberships.first.reload.role
    assert_equal @site.id, ContentItem.find(item["id"]).site_id
  end

  test "expiry and membership removal revoke access" do
    login(@editor)
    first = cookies[AdminSession::COOKIE]
    AdminSession.lookup(first).update!(expires_at: 1.minute.ago)
    get "#{API}/content"
    assert_response :unauthorized
    login(@editor)
    @editor.memberships.first.destroy!
    get "#{API}/content"
    assert_response :unauthorized
  end

  test "public routes see only the published snapshot, and revision restore affects only the draft" do
    token = login(@publisher)
    item = write_draft(token, kind: "post", slug: "workflow")
    id = item["id"]
    get "/api/v1/public/news/workflow"
    assert_response :not_found
    get "/api/v1/public/news"
    assert_empty response.parsed_body["records"]
    get "#{API}/content/#{id}/preview"
    assert_response :ok
    post "#{API}/content/#{id}/publish", params: { version: item["version"] }, headers: unsafe_headers(token), as: :json
    assert_response :ok
    version = response.parsed_body.fetch("item").fetch("version")
    patch "#{API}/content/#{id}", params: { version: version, item: { title: "Private change" } },
      headers: unsafe_headers(token), as: :json
    assert_response :ok
    edited = response.parsed_body.fetch("item")
    get "/api/v1/public/news/workflow"
    assert_equal "Reviewed article", response.parsed_body.dig("record", "title")
    get "#{API}/content/#{id}/revisions"
    latest = response.parsed_body.fetch("revisions")
    assert_equal %w[update publish create], latest.map { |revision| revision.fetch("action") }
    post "#{API}/content/#{id}/revisions/#{latest.last['id']}/restore", params: { version: edited["version"] },
      headers: unsafe_headers(token), as: :json
    assert_response :ok
    restored = response.parsed_body.fetch("item")
    assert_equal "Reviewed article", restored["title"]
    post "#{API}/content/#{id}/unpublish", params: { version: restored["version"] }, headers: unsafe_headers(token), as: :json
    assert_response :ok
    get "/api/v1/public/news/workflow"
    assert_response :not_found
  end

  test "CMS pages and articles use separate publication endpoints" do
    token = login(@publisher)
    item = write_draft(token, kind: "page", slug: "about")
    get "/api/v1/public/pages/about"
    assert_response :not_found
    post "#{API}/content/#{item['id']}/publish", params: { version: item["version"] }, headers: unsafe_headers(token), as: :json
    assert_response :ok
    get "/api/v1/public/pages/about"
    assert_response :ok
    assert_equal "approved", response.parsed_body.dig("record", "verificationStatus")
    get "/api/v1/public/news/about"
    assert_response :not_found
  end

  test "repeated invalid logins are bounded across the fixed database buckets" do
    travel_to Time.current.beginning_of_minute + 1.second do
      get "#{API}/session"
      token = response.parsed_body["csrfToken"]
      8.times { reject_credentials(credentials(@editor).merge(password: SecureRandom.hex(18)), token) }
      post "#{API}/session", params: credentials(@editor), headers: unsafe_headers(token), as: :json
      assert_response :too_many_requests
      assert_equal "60", response.headers["Retry-After"]
      assert_equal 2, LoginLimit.count
    end
  end

  test "CSRF-valid logout clears a cookie for a session that has already been revoked" do
    csrf = login(@editor)
    AdminSession.revoke(cookies[AdminSession::COOKIE])
    delete "#{API}/session", params: {}, headers: unsafe_headers(csrf), as: :json
    assert_response :ok
    assert_nil response.parsed_body["identity"]
    assert_match(/__Host-cms-session=;.*max-age=0/i, Array(response.headers["Set-Cookie"]).join("\n"))
  end

  test "malformed content container returns a bad request" do
    token = login(@editor)
    post "#{API}/content", params: { item: "invalid" }, headers: unsafe_headers(token), as: :json
    assert_response :bad_request
  end

  test "academic submission approval and publication are separate and site-scoped" do
    token = login(@editor)
    draft = create_academic(token, kind: "faculty", slug: "offline-test-profile")
    get "/api/v1/public/people"
    assert_empty response.parsed_body.fetch("records")
    review_action(draft, "publish", token, :forbidden)
    pending = review_action(draft, "submit_review", token)
    assert_equal "pending", pending.fetch("reviewState")
    review_action(pending, "approve_review", token, :forbidden)
    get "#{API}/content?scope=general"
    assert_empty response.parsed_body.fetch("items")
    get "#{API}/content?scope=academic"
    assert_equal [draft.fetch("id")], response.parsed_body.fetch("items").pluck("id")

    token = login(@publisher)
    review_action(pending, "publish", token, :unprocessable_entity)
    approved = review_action(pending, "approve_review", token)
    assert_equal @publisher.id, approved.fetch("reviewerId")
    assert approved.fetch("reviewedAt").present?
    get "/api/v1/public/people"
    assert_empty response.parsed_body.fetch("records")
    published = review_action(approved, "publish", token)
    get "/api/v1/public/people"
    record = response.parsed_body.fetch("records").sole
    assert_equal "faculty", record.fetch("academicKind")
    assert_equal "approved", record.fetch("verificationStatus")
    assert_equal "Test evidence", record.fetch("evidenceSource")
    assert_not record.key?("reviewerId")

    patch "#{API}/content/#{published['id']}", params: {
      version: published["version"], item: { title: "Changed privately", review_state: "approved", reviewer_id: @editor.id }
    }, headers: unsafe_headers(token), as: :json
    assert_response :ok
    edited = response.parsed_body.fetch("item")
    assert_equal "draft", edited["reviewState"]
    assert_nil edited["reviewerId"]
    review_action(edited, "publish", token, :unprocessable_entity)
    get "/api/v1/public/people"
    assert_equal record, response.parsed_body.fetch("records").sole

    get "#{API}/content/#{edited['id']}/revisions"
    revisions = response.parsed_body.fetch("revisions")
    assert_equal %w[update publish approve_review submit_review create], revisions.pluck("action")
    assert_equal @publisher.id, revisions.find { |revision| revision["action"] == "approve_review" }.dig("snapshot", "reviewer_id")

    ENV["CMS_PUBLIC_SITE_SLUG"] = @other.slug
    get "/api/v1/public/people"
    assert_empty response.parsed_body.fetch("records")
  end

  test "academic review rejects unsafe or omitted evidence and may return work to draft" do
    token = login(@publisher)
    create_academic(token, kind: "publication", slug: "unsafe", source_url: "javascript:alert(1)", expected: :unprocessable_entity)
    create_academic(token, kind: "publication", slug: "userinfo", source_url: "https://account@example.test", expected: :unprocessable_entity)
    draft = create_academic(token, kind: "programme", slug: "no-evidence", source_url: "")
    review_action(draft, "submit_review", token, :unprocessable_entity)
    ready = create_academic(token, kind: "research_theme", slug: "returned")
    pending = review_action(ready, "submit_review", token)
    returned = review_action(pending, "return_review", token)
    assert_equal "draft", returned.fetch("reviewState")
    assert_nil returned["reviewerId"]
    get "/api/v1/public/research"
    assert_empty response.parsed_body.fetch("records")
  end

  test "fixed route registry is scoped and creates one real draft per route" do
    get "#{API}/pages"
    assert_response :unauthorized
    token = login(@editor)
    get "#{API}/pages"
    assert_empty response.parsed_body.fetch("pages")
    ContentItem::PAGE_SLUGS.each do |slug|
      get "#{API}/pages/#{slug}"
      assert_response :ok
      assert_nil response.parsed_body["item"]
      cache_directives = response.headers.fetch("Cache-Control").split(/,\s*/)
    assert_includes cache_directives, "private"
    assert_includes cache_directives, "no-store"
      assert_match(/noindex/, response.headers["X-Robots-Tag"])
      draft = write_draft(token, kind: "page", slug: slug)
      get "#{API}/pages/#{slug}"
      assert_equal draft["id"], response.parsed_body.dig("item", "id")
      get "/api/v1/public/pages/#{slug}"
      assert_response :not_found
    end
    get "#{API}/pages"
    assert_equal ContentItem::PAGE_SLUGS.sort, response.parsed_body.fetch("pages").keys.sort
    post "#{API}/content", params: { item: { kind: "page", slug: "home", title: "Duplicate page" } },
      headers: unsafe_headers(token), as: :json
    assert_response :conflict
    get "#{API}/pages/not-public"
    assert_response :not_found

    Membership.create!(site: @other, user: @editor, role: "editor")
    get "#{API}/session"
    csrf = response.parsed_body.fetch("csrfToken")
    post "#{API}/session", params: credentials(@editor).merge(site: @other.slug),
      headers: unsafe_headers(csrf), as: :json
    assert_response :ok
    get "#{API}/pages/home"
    assert_nil response.parsed_body["item"]
    assert_nil response.parsed_body.dig("published", "record")
  end

  test "legacy page conversion and restoration retain the published snapshot until explicitly published" do
    token = login(@publisher)
    item = write_draft(token, kind: "page", slug: "about")
    prior = review_action(item, "publish", token)
    get "#{API}/content/#{item['id']}/revisions"
    legacy = response.parsed_body.fetch("revisions").last.fetch("id")
    path = "#{API}/content/#{item['id']}"
    layout = { version: 1, bodyVisible: false }
    patch path, params: { item: { title: "Private visual heading", visual_layout: layout }, version: prior["version"] },
      headers: unsafe_headers(token), as: :json
    assert_response :ok
    changed = response.parsed_body.fetch("item")
    patch path, params: { item: { title: "Stale" }, version: prior["version"] }, headers: unsafe_headers(token), as: :json
    assert_response :conflict
    get "/api/v1/public/pages/about"
    assert_equal prior["title"], response.parsed_body.dig("record", "title")
    assert_not response.parsed_body.fetch("record").key?("visualLayout")
    get "#{API}/pages/about"
    assert_equal "Private visual heading", response.parsed_body.dig("item", "title")
    assert_equal prior["title"], response.parsed_body.dig("published", "record", "title")

    published = review_action(changed, "publish", token)
    post "#{path}/revisions/#{legacy}/restore", params: { version: published["version"] },
      headers: unsafe_headers(token), as: :json
    assert_response :ok
    assert_nil response.parsed_body.dig("item", "visualLayout")
    get "/api/v1/public/pages/about"
    assert_equal "Private visual heading", response.parsed_body.dig("record", "title")
    assert_equal false, response.parsed_body.dig("record", "visualLayout", "bodyVisible")
  end

  test "recovering an archived page reuses its id and rejects stale versions" do
    token = login(@editor)
    item = write_draft(token, kind: "page", slug: "contact")
    delete "#{API}/content/#{item['id']}", params: { version: item["version"] }, headers: unsafe_headers(token), as: :json
    assert_response :ok
    version = response.parsed_body.dig("item", "version")
    get "#{API}/pages/contact"
    assert response.parsed_body.fetch("archived")
    post "#{API}/pages/contact/recover", params: { version: item["version"] },
      headers: unsafe_headers(token), as: :json
    assert_response :conflict
    post "#{API}/pages/contact/recover", params: { version: version }, headers: unsafe_headers(token), as: :json
    assert_response :ok
    assert_equal item["id"], response.parsed_body.dig("item", "id")
    get "#{API}/pages/contact"
    assert_not response.parsed_body.fetch("archived")
  end

  test "rich post edits and legacy restore leave the published document immutable" do
    token = login(@publisher)
    legacy = write_draft(token, kind: "post", slug: "article-rich")
    path = "#{API}/content/#{legacy['id']}"
    get "#{path}/revisions"
    legacy_id = response.parsed_body.fetch("revisions").last.fetch("id")
    original = rich_document("Published text")
    patch "#{path}", params: { version: legacy["version"], item: { article_document: original } },
      headers: unsafe_headers(token), as: :json
    assert_response :ok
    draft = response.parsed_body.fetch("item")
    assert_equal "Published text", draft["body"]
    assert_equal original, draft["articleDocument"]
    get "/api/v1/public/news/article-rich"
    assert_response :not_found
    published = review_action(draft, "publish", token)

    changed = rich_document("Private text")
    patch "#{path}", params: { version: published["version"], item: { article_document: changed } },
      headers: unsafe_headers(token), as: :json
    assert_response :ok
    edited = response.parsed_body.fetch("item")
    get "#{path}/preview"
    assert_equal changed, response.parsed_body.dig("item", "articleDocument")
    cache_directives = response.headers.fetch("Cache-Control").split(/,\s*/)
    assert_includes cache_directives, "private"
    assert_includes cache_directives, "no-store"
    patch "#{path}", params: { version: published["version"], item: { article_document: changed } },
      headers: unsafe_headers(token), as: :json
    assert_response :conflict
    patch "#{path}", params: { version: edited["version"], item: { body: "Plain writer" } },
      headers: unsafe_headers(token), as: :json
    assert_response :unprocessable_entity

    get "/api/v1/public/news/article-rich"
    assert_equal original, response.parsed_body.dig("record", "articleDocument")
    assert_equal ["Published text"], response.parsed_body.dig("record", "paragraphs")
    get "/api/v1/public/news"
    refute response.parsed_body.fetch("records").first.key?("articleDocument")
    get "#{path}/revisions"
    rich_id = response.parsed_body.fetch("revisions").first.fetch("id")
    post "#{path}/revisions/#{legacy_id}/restore", params: { version: edited["version"] },
      headers: unsafe_headers(token), as: :json
    assert_response :ok
    restored = response.parsed_body.fetch("item")
    assert_nil restored["articleDocument"]
    assert_equal "First paragraph.", restored["body"]
    post "#{path}/revisions/#{rich_id}/restore", params: { version: restored["version"] },
      headers: unsafe_headers(token), as: :json
    assert_response :ok
    assert_equal changed, response.parsed_body.dig("item", "articleDocument")
    get "/api/v1/public/news/article-rich"
    assert_equal original, response.parsed_body.dig("record", "articleDocument")
  end

  test "rich creation, editor role and site scope use the normal admin boundary" do
    token = login(@editor)
    attributes = { kind: "post", slug: "editor-rich", title: "Test", summary: "Summary" }
    hostile = { "version" => 1, "doc" => { "type" => "doc", "content" => [{ "type" => "image",
      "attrs" => { "src" => "https://tracker.example.test/pixel", "mediaId" => 1 } }] } }
    document = rich_document("Text")
    invalid = rich_document("Text")
    invalid["doc"]["content"].first["content"].first["marks"] << nil
    [hostile, invalid, nil].each do |value|
      post "#{API}/content", params: { item: attributes.merge(article_document: value) },
        headers: unsafe_headers(token), as: :json
      assert_response :unprocessable_entity
    end
    post "#{API}/content", params: { item: attributes.merge(kind: "page", slug: "about", article_document: document) },
      headers: unsafe_headers(token), as: :json
    assert_response :unprocessable_entity
    post "#{API}/content", params: { item: attributes.merge(article_document: document) },
      headers: unsafe_headers(token), as: :json
    assert_response :created
    editor_post = response.parsed_body.fetch("item")
    review_action(editor_post, "publish", token, :forbidden)
    patch "#{API}/content/#{@foreign.id}", params: { version: @foreign.lock_version, item: { article_document: document } },
      headers: unsafe_headers(token), as: :json
    assert_response :not_found
    delete "#{API}/session", params: {}, headers: unsafe_headers(token), as: :json
    get "#{API}/content/#{editor_post['id']}/preview"
    assert_response :unauthorized
  end

  private

  def rich_document(text)
    { "version" => 1, "doc" => { "type" => "doc", "content" => [{ "type" => "heading",
      "attrs" => { "level" => 2 }, "content" => [{ "type" => "text", "text" => text, "marks" => [{ "type" => "bold" }] }] }] } }
  end

  def add_member(site, role)
    user = User.create!(email: "#{role}@example.test", password: @passphrase)
    Membership.create!(site: site, user: user, role: role)
    user
  end

  def credentials(user)
    { site: @site.slug, email: user.email, password: @passphrase }
  end

  def unsafe_headers(csrf)
    { "Origin" => ORIGIN, "X-CSRF-Token" => csrf }
  end

  def login(user)
    get "#{API}/session"
    token = response.parsed_body["csrfToken"]
    post "#{API}/session", params: credentials(user), headers: unsafe_headers(token), as: :json
    assert_response :ok
    response.parsed_body.fetch("csrfToken")
  end

  def reject_credentials(params, token)
    post "#{API}/session", params: params, headers: unsafe_headers(token), as: :json
    assert_response :unauthorized
    response.parsed_body
  end

  def write_draft(token, kind:, slug:)
    post "#{API}/content", params: { item: { kind: kind, slug: slug, title: "Reviewed article",
      summary: "Summary", body: "First paragraph." } }, headers: unsafe_headers(token), as: :json
    assert_response :created
    response.parsed_body.fetch("item")
  end
  def create_academic(token, kind:, slug:, source_url: "https://source.example.test/reference", expected: :created)
    post "#{API}/content", params: { item: { kind: kind, slug: slug, title: "Private test record",
      summary: "Summary", body: "First paragraph.", evidence_source: "Test evidence", source_url: source_url } },
      headers: unsafe_headers(token), as: :json
    assert_response expected
    response.parsed_body["item"]
  end

  def review_action(item, action, token, expected = :ok)
    post "#{API}/content/#{item['id']}/#{action}", params: { version: item["version"] },
      headers: unsafe_headers(token), as: :json
    assert_response expected
    response.parsed_body["item"]
  end

end
