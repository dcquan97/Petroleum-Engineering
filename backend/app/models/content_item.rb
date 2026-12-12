class ContentItem < ApplicationRecord
  SLUG = /\A[a-z0-9]+(?:-[a-z0-9]+)*\z/
  EDITABLE = %w[title summary body].freeze
  EVIDENCE_FIELDS = %w[academic_detail evidence_source source_url].freeze
  ACADEMIC_KINDS = %w[faculty programme research_theme publication impact_indicator].freeze
  PAGE_SLUGS = %w[home about programme study research people global alumni news impact contact].freeze

  belongs_to :site
  belongs_to :reviewer, class_name: "User", optional: true
  has_many :content_revisions
  scope :active, -> { where(archived_at: nil) }
  scope :published, -> { active.where(status: "published") }

  normalizes :summary, :body, :academic_detail, :evidence_source, :source_url,
    with: ->(value) { value.to_s }, apply_to_nil: true

  validates :kind, inclusion: { in: %w[page post] + ACADEMIC_KINDS }
  validates :slug, presence: true, format: { with: SLUG }, length: { maximum: 100 },
    uniqueness: { scope: %i[site_id kind] }
  validates :slug, inclusion: { in: PAGE_SLUGS }, if: -> { kind == "page" }
  validates :title, presence: true, length: { maximum: 180 }
  validates :summary, length: { maximum: 700 }
  validates :body, length: { maximum: 24_000 }
  validates :body, length: { maximum: 3000 }, if: :academic?
  validates :academic_detail, :evidence_source, length: { maximum: 180 }
  validates :source_url, length: { maximum: 2048 }
  validate :validate_evidence_url, if: :academic?
  validate :public_paragraph_limits
  validate :validate_visual_layout
  validates :title, :summary, :body, format: { without: /\x00/ }, if: -> { kind == "page" }

  def academic?
    ACADEMIC_KINDS.include?(kind)
  end

  def draft_fields
    return EDITABLE + EVIDENCE_FIELDS if academic?
    return EDITABLE + ["visual_layout"] if kind == "page"

    EDITABLE
  end

  def edit_draft!(changes)
    assign_attributes(changes)
    if academic? && draft_fields.any? { |field| will_save_change_to_attribute?(field) }
      self.review_state = "draft"
      self.reviewer = nil
      self.reviewed_at = nil
    end
    save!
  end

  def revise!(user, action)
    snapshot = attributes.slice(*draft_fields, "status", "review_state", "reviewer_id", "reviewed_at")
    content_revisions.create!(user: user, action: action, snapshot: snapshot)
  end

  def submit_review!
    require_review_state!("draft")
    validate_public_fields!
    update!(review_state: "pending")
  end

  def approve_review!(user)
    require_review_state!("pending")
    validate_public_fields!
    update!(review_state: "approved", reviewer: user, reviewed_at: Time.current)
  end

  def return_review!
    require_review_state!("pending")
    update!(review_state: "draft")
  end

  def publish!
    require_review_state!("approved") if academic?
    validate_public_fields!

    now = Time.current.utc.iso8601(3)
    payload = {
      slug: slug, title: title, summary: summary, paragraphs: paragraphs, status: "published",
      verificationStatus: "approved", publishedAt: now, reviewedAt: now
    }
    if academic?
      payload.merge!(academicKind: kind, academicDetail: academic_detail, evidenceSource: evidence_source,
        sourceUrl: source_url, reviewedAt: reviewed_at.utc.iso8601(3))
    end
    if kind == "page" && visual_layout
      key = VisualPageLayout.image_key(visual_layout)
      if key.present? && !site.media_assets.publicly_visible.exists?(public_key: key)
        errors.add(:visual_layout, "requires a published hero image before publishing the page.")
        raise ActiveRecord::RecordInvalid.new(self)
      end
      payload[:visualLayout] = visual_layout
    end
    update!(status: "published", published_payload: payload)
  end

  def paragraphs
    body.to_s.split(/\r?\n[[:blank:]]*\r?\n/).map(&:strip).reject(&:blank?)
  end

  private

  def require_review_state!(expected)
    return if academic? && review_state == expected

    errors.add(:base, "This action requires an academic draft in the #{expected} review state.")
    raise ActiveRecord::RecordInvalid.new(self)
  end

  def validate_public_fields!
    if summary.blank? || (visual_layout.nil? && paragraphs.empty?)
      errors.add(:base, "A summary and body are required.")
    end
    if academic? && (source_url.blank? || evidence_source.blank?)
      errors.add(:base, "Enter the evidence source and its HTTPS URL.")
    end
    if kind == "impact_indicator" && academic_detail.blank?
      errors.add(:academic_detail, "must include the value, unit and reporting period.")
    end
    raise ActiveRecord::RecordInvalid.new(self) if errors.any?
  end

  def validate_visual_layout
    return if visual_layout.nil?

    unless kind == "page" && VisualPageLayout.valid?(slug, visual_layout)
      return errors.add(:visual_layout, "has an invalid visual page configuration.")
    end

    key = VisualPageLayout.image_key(visual_layout)
    if will_save_change_to_visual_layout? && key.present? && !site.media_assets.exists?(media_type: "image/png", public_key: key)
      errors.add(:visual_layout, "requires a PNG from this site.")
    end
  end

  def validate_evidence_url
    return if source_url.blank?

    return if WebsiteConfig.https?(source_url)

    errors.add(:source_url, "must be an absolute HTTPS URL without credentials")
  end

  def public_paragraph_limits
    if paragraphs.size > 30 || paragraphs.any? { |paragraph| paragraph.length > 3000 }
      errors.add(:body, "Use at most 30 paragraphs of up to 3,000 characters each.")
    end
  end
end
