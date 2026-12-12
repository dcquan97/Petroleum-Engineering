require "test_helper"

class ActiveStorageSchemaTest < ActiveSupport::TestCase
  test "variant records require a blob and unique variation digest per blob" do
    ActiveRecord::Base.connection_pool.with_connection do |connection|
      table = :active_storage_variant_records
      columns = connection.columns(table).index_by(&:name)

      refute columns.fetch("blob_id").null
      refute columns.fetch("variation_digest").null
      assert connection.indexes(table).any? { |index| index.unique && index.columns == %w[blob_id variation_digest] }
      assert connection.foreign_key_exists?(table, :active_storage_blobs, column: :blob_id)
    end
  end

  test "destroying a tracked blob removes its variant records without public storage routes" do
    assert ActiveStorage.track_variants
    refute Rails.application.config.active_storage.draw_routes

    blob = ActiveStorage::Blob.create_before_direct_upload!(
      filename: "test-image.png", byte_size: 1, checksum: "DMF1ucDxtqgxw5niaXcmYQ==", content_type: "image/png"
    )
    variant = blob.variant_records.create!(variation_digest: "fixture-digest")

    blob.destroy!

    refute ActiveStorage::VariantRecord.exists?(variant.id)
  end
end
