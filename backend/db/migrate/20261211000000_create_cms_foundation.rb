class CreateCmsFoundation < ActiveRecord::Migration[8.1]
  def change
    create_table :sites do |table|
      table.string :slug, null: false
      table.string :name, null: false
      table.timestamps
      table.index :slug, unique: true
    end

    create_table :users do |table|
      table.string :email, null: false
      table.timestamps
    end
    add_index :users, "lower(email)", unique: true, name: "index_users_on_lower_email"

    create_table :memberships do |table|
      table.references :site, null: false, foreign_key: true, index: false
      table.references :user, null: false, foreign_key: true
      table.string :role, null: false
      table.timestamps
      table.index %i[site_id user_id], unique: true
      table.check_constraint "role IN ('site_admin', 'editor', 'publisher')", name: "memberships_role"
    end

    create_table :content_items do |table|
      table.references :site, null: false, foreign_key: true, index: false
      table.string :kind, null: false
      table.string :slug, null: false
      table.string :title, null: false
      table.string :status, null: false, default: "draft"
      table.timestamps
      table.index %i[site_id kind slug], unique: true
      table.check_constraint "kind IN ('page', 'post')", name: "content_items_kind"
      table.check_constraint "status = 'draft'", name: "content_items_draft_only"
    end
  end
end
