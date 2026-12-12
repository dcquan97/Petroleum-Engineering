require "minitest/autorun"
require_relative "../support/raster_fixtures"
require_relative "../../app/services/media_upload"
require_relative "../../app/services/raster_input"
require_relative "../../app/services/raster_decoder"

class RasterDecoderTest < Minitest::Test
  def test_synthetic_jpeg_and_webp_store_as_valid_png
    { "image/jpeg" => RasterFixtures::JPEG, "image/webp" => RasterFixtures::WEBP }.each do |type, fixture|
      result = MediaUpload.validate(fixture, type)
      assert result&.start_with?(MediaUpload::PNG_SIGNATURE), "#{type} did not decode through the restricted converter"
      assert_equal result, MediaUpload.validate(result, "image/png")
      assert_equal [4, 3], result.byteslice(16, 8).unpack("NN")
      assert_equal "image/png", MediaUpload.storage_type(type)
    end
  end

  def test_jpeg_removes_metadata_and_rejects_oversized_or_trailing_data
    jpeg = RasterFixtures::JPEG
    metadata = "private fixture note".b
    with_comment = jpeg.byteslice(0, 2) + "\xff\xfe".b + [metadata.bytesize + 2].pack("n") + metadata + jpeg.byteslice(2..)
    sanitized = RasterInput.sanitize(with_comment, "image/jpeg")
    refute_includes sanitized, metadata
    assert_equal MediaUpload.validate(jpeg, "image/jpeg"), MediaUpload.validate(with_comment, "image/jpeg")
    assert_nil MediaUpload.validate(jpeg + "tail", "image/jpeg")
    assert_nil MediaUpload.validate(jpeg, "image/webp")

    huge = jpeg.dup
    frame = huge.index("\xff\xc0".b)
    huge[frame + 7, 2] = [5000].pack("n")
    assert_nil MediaUpload.validate(huge, "image/jpeg")
    truncated = jpeg.byteslice(0, jpeg.bytesize - 4) + "\xff\xd9".b
    assert_nil MediaUpload.validate(truncated, "image/jpeg")
  end

  def test_webp_removes_metadata_and_rejects_animation_spoofing_and_bad_lengths
    webp = RasterFixtures::WEBP
    vp8 = webp.byteslice(12..)
    extended = RasterFixtures.webp_chunk("VP8X", "\x08\0\0\0\x03\0\0\x02\0\0".b)
    metadata = RasterFixtures.webp_chunk("EXIF", "private fixture note")
    with_exif = RasterFixtures.webp_container(extended + vp8 + metadata)
    assert_equal webp, RasterInput.sanitize(with_exif, "image/webp")
    assert_equal MediaUpload.validate(webp, "image/webp"), MediaUpload.validate(with_exif, "image/webp")
    assert_nil MediaUpload.validate(webp + "tail", "image/webp")
    assert_nil MediaUpload.validate(webp, "image/png")

    animated = RasterFixtures.webp_chunk("VP8X", "\x02\0\0\0\x03\0\0\x02\0\0".b)
    assert_nil MediaUpload.validate(RasterFixtures.webp_container(animated + vp8), "image/webp")
    enormous = webp.dup
    enormous[26, 2] = [5000].pack("v")
    assert_nil MediaUpload.validate(enormous, "image/webp")
    invalid_frame = webp.dup
    invalid_frame[20, 3] = "\xe0\xff\xff".b
    assert_nil MediaUpload.validate(invalid_frame, "image/webp")
  end

  def test_binary_type_and_resource_limits_remain_fixed
    assert_nil MediaUpload.validate(RasterFixtures::WEBP.ljust(MediaUpload::MAX_BYTES + 1, "\0"), "image/webp")
    assert_nil MediaUpload.validate("<svg/>", "image/webp")
    assert_nil RasterDecoder.png(RasterFixtures::WEBP, "image/webp", 12)
    assert_equal "application/pdf", MediaUpload.storage_type("application/pdf")
  end
end
