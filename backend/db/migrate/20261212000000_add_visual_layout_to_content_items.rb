class AddVisualLayoutToContentItems < ActiveRecord::Migration[8.1]
  def change
    add_column :content_items, :visual_layout, :jsonb
    add_check_constraint :content_items,
      "visual_layout IS NULL OR (kind = 'page' AND jsonb_typeof(visual_layout) = 'object')",
      name: "content_items_visual_layout"
  end
end
