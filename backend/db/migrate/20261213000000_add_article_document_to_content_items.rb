class AddArticleDocumentToContentItems < ActiveRecord::Migration[8.1]
  def up
    add_column :content_items, :article_document, :jsonb
    add_check_constraint :content_items,
      "article_document IS NULL OR (kind = 'post' AND jsonb_typeof(article_document) = 'object')",
      name: "content_items_article_document"
  end

  def down
    raise ActiveRecord::IrreversibleMigration, "Keep stored article documents during application rollback"
  end
end
