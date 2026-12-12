class AddAcademicReview < ActiveRecord::Migration[8.1]
  def change
    remove_check_constraint :content_items, "kind IN ('page', 'post')", name: "content_items_kind"
    add_check_constraint :content_items,
      "kind IN ('page', 'post', 'faculty', 'programme', 'research_theme', 'publication')",
      name: "content_items_kind"

    change_table :content_items, bulk: true do |t|
      t.string :academic_detail, null: false, default: ""
      t.string :evidence_source, null: false, default: ""
      t.text :source_url, null: false, default: ""
      t.string :review_state, null: false, default: "draft"
      t.datetime :reviewed_at
      t.references :reviewer, foreign_key: { to_table: :users }
    end
    add_check_constraint :content_items, <<~SQL.squish, name: "content_items_review_state"
      (review_state = 'approved' AND reviewed_at IS NOT NULL AND reviewer_id IS NOT NULL)
      OR (review_state IN ('draft', 'pending') AND reviewed_at IS NULL AND reviewer_id IS NULL)
    SQL

    add_check_constraint :content_items, <<~SQL.squish, name: "content_items_academic_snapshot"
      kind IN ('page', 'post') OR status <> 'published' OR
      COALESCE(
        published_payload ->> 'academicKind' = kind AND
        published_payload ->> 'verificationStatus' = 'approved' AND
        length(published_payload ->> 'sourceUrl') > 0 AND
        length(published_payload ->> 'evidenceSource') > 0 AND
        length(published_payload ->> 'reviewedAt') > 0,
        FALSE
      )
    SQL
  end
end
