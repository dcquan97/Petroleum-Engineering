require "minitest/autorun"
require_relative "../../app/services/website_config"
require_relative "../../app/services/media_upload"
require_relative "../../app/policies/website_setting_policy"
require_relative "../../app/policies/media_asset_policy"

class WebsiteMediaTest < Minitest::Test
  Member = Struct.new(:role, :site_id)
  Record = Struct.new(:site_id, :media_type)

  def test_settings_keep_order_and_hidden_entries_in_private_draft
    menu = [entry("/research"), entry("https://docs.example.test/path", false)]
    assert_equal menu, WebsiteConfig.normalize({ "name" => "Site", "menu" => menu }).fetch("menu")
    assert_nil WebsiteConfig.normalize({ "name" => "Site" }).fetch("menu")
  end

  def test_settings_reject_unsafe_links_bad_image_keys_and_unknown_fields
    %w[//bad.example.test javascript:alert(1) /admin /news?preview=1 https://name@example.test https://%65xample.test].each do |url|
      assert_nil WebsiteConfig.normalize({ "menu" => [entry(url)] })
    end
    assert_nil WebsiteConfig.normalize({ "logo_key" => "signed-blob" })
    assert_nil WebsiteConfig.normalize({ "site_id" => 8 })
    assert_nil WebsiteConfig.normalize({ "contact_url" => "mailto:test@example.test" })
  end

  def test_site_roles_protect_settings_and_media
    admin, editor, publisher = %w[site_admin editor publisher].map { |role| Member.new(role, 1) }
    png = Record.new(1, "image/png")
    pdf = Record.new(1, "application/pdf")
    foreign = Record.new(2, "image/png")
    assert WebsiteSettingPolicy.new(admin, png).publish?
    refute WebsiteSettingPolicy.new(editor, png).update?
    refute WebsiteSettingPolicy.new(publisher, png).publish?
    refute WebsiteSettingPolicy.new(admin, foreign).show?
    assert MediaAssetPolicy.new(editor, png).create?
    refute MediaAssetPolicy.new(editor, png).publish?
    assert MediaAssetPolicy.new(publisher, png).publish?
    refute MediaAssetPolicy.new(publisher, pdf).publish?
    refute MediaAssetPolicy.new(admin, foreign).download?
    refute MediaAssetPolicy.new(nil, png).create?
  end

  def test_png_validation_checks_pixels_crc_size_and_mime_and_strips_metadata
    png = valid_png
    assert_equal png, MediaUpload.validate(png, "image/png")
    encoded = valid_png(extra: chunk("tEXt", "private\0example"))
    assert_equal png, MediaUpload.validate(encoded, "image/png")
    assert_nil MediaUpload.validate(png + "untrusted", "image/png")
    assert_nil MediaUpload.validate(valid_png(pixels: "\x05\x00".b), "image/png")
    assert_nil MediaUpload.validate(valid_png(pixels: "\x00".b * 4096), "image/png")
    assert_nil MediaUpload.validate(valid_png(width: 5000), "image/png")
    assert_nil MediaUpload.validate(png, "application/pdf")
    assert_nil MediaUpload.validate("a" * (MediaUpload::MAX_BYTES + 1), "image/png")
  end

  def test_private_pdf_requires_magic_and_a_bounded_trailer
    prefix = "%PDF-1.4\n"
    pdf = "#{prefix}xref\n0 1\n0000000000 65535 f \ntrailer\n<< /Size 1 >>\nstartxref\n#{prefix.bytesize}\n%%EOF\n"
    assert_equal pdf, MediaUpload.validate(pdf, "application/pdf")
    assert_nil MediaUpload.validate("%PDF-1.4\nonly a header", "application/pdf")
    assert_nil MediaUpload.validate(pdf.sub("startxref\n9", "startxref\n9999999"), "application/pdf")
  end

  private

  def entry(target, visible = true)
    { "label" => "Test link", "target" => target, "visible" => visible }
  end

  def chunk(type, bytes)
    data = type.b + bytes
    [bytes.bytesize].pack("N") + data + [Zlib.crc32(data)].pack("N")
  end

  def valid_png(extra: "".b, pixels: "\x00\x00".b, width: 1)
    MediaUpload::PNG_SIGNATURE + chunk("IHDR", [width, 1, 8, 0, 0, 0, 0].pack("NNCCCCC")) +
      extra + chunk("IDAT", Zlib.deflate(pixels)) + chunk("IEND", "".b)
  end
end
