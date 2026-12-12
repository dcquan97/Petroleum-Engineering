class CreateWebsiteManagement < ActiveRecord::Migration[8.1]
  def change
    remove_check_constraint :content_items,
      "kind IN ('page', 'post', 'faculty', 'programme', 'research_theme', 'publication')",
      name: "content_items_kind"
    add_check_constraint :content_items,
      "kind IN ('page', 'post', 'faculty', 'programme', 'research_theme', 'publication', 'impact_indicator')",
      name: "content_items_kind"

    create_table :website_settings do |t|
      t.references :site, null: false, foreign_key: true, index: { unique: true }
      t.jsonb :draft, null: false, default: {}
      t.jsonb :published, null: false, default: {}
      t.references :publisher, foreign_key: { to_table: :users }
      t.datetime :published_at
      t.integer :lock_version, null: false, default: 0
      t.timestamps
    end

    add_check_constraint :website_settings, "jsonb_typeof(draft) = 'object' AND jsonb_typeof(published) = 'object'",
      name: "website_settings_objects"
    add_check_constraint :website_settings, "(published_at IS NULL) = (publisher_id IS NULL)",
      name: "website_settings_publish_actor"

    create_table :active_storage_blobs do |t|
      t.string :key, null: false, index: { unique: true }
      t.string :filename, null: false
      t.string :content_type
      t.text :metadata
      t.string :service_name, null: false
      t.bigint :byte_size, null: false
      t.string :checksum
      t.datetime :created_at, null: false
    end

    create_table :active_storage_attachments do |t|
      t.string :name, null: false
      t.references :record, null: false, polymorphic: true, index: false
      t.references :blob, null: false, index: false, foreign_key: { to_table: :active_storage_blobs }
      t.datetime :created_at, null: false
      t.index %i[record_type record_id name blob_id], unique: true, name: "index_active_storage_attachments_uniqueness"
      t.index :blob_id, unique: true, name: "index_cms_attachment_exclusive_blob"
    end

    create_table :media_assets do |t|
      t.references :site, null: false, foreign_key: true
      t.references :uploader, null: false, foreign_key: { to_table: :users }
      t.references :publisher, foreign_key: { to_table: :users }
      t.string :public_key, null: false, index: { unique: true }
      t.string :label, null: false
      t.string :media_type, null: false
      t.integer :byte_size, null: false
      t.datetime :published_at
      t.timestamps
    end
    add_check_constraint :media_assets, "media_type IN ('image/png', 'application/pdf') AND byte_size BETWEEN 1 AND 2097152",
      name: "media_assets_type_and_size"
    add_check_constraint :media_assets, "(published_at IS NULL) = (publisher_id IS NULL)", name: "media_assets_publish_actor"
  end
end
