class AddCmsWorkflow < ActiveRecord::Migration[8.1]
  def change
    add_column :users, :password_digest, :string
    create_table :admin_sessions do |t|
      t.references :membership, null: false, foreign_key: { on_delete: :cascade }
      t.string :token_digest, null: false, index: { unique: true }
      t.datetime :expires_at, null: false
      t.timestamps
    end
    add_index :admin_sessions, :expires_at

    create_table :login_limits do |t|
      t.integer :slot, null: false, index: { unique: true }
      t.datetime :window_start, null: false
      t.integer :attempts, null: false, default: 0
    end
    add_check_constraint :login_limits, "slot BETWEEN 0 AND 256", name: "login_limits_slot"

    remove_check_constraint :content_items, "status = 'draft'", name: "content_items_draft_only"
    change_table :content_items, bulk: true do |t|
      t.text :summary, null: false, default: ""
      t.text :body, null: false, default: ""
      t.jsonb :published_payload
      t.datetime :archived_at
      t.integer :lock_version, null: false, default: 0
    end
    add_check_constraint :content_items,
      "(status = 'draft' AND published_payload IS NULL) OR " \
      "(status = 'published' AND published_payload IS NOT NULL AND archived_at IS NULL)",
      name: "content_items_publication_state"

    create_table :content_revisions do |t|
      t.references :content_item, null: false, foreign_key: true
      t.references :user, null: false, foreign_key: true
      t.string :action, null: false
      t.jsonb :snapshot, null: false
      t.timestamps
    end
  end
end
