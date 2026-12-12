require "base64"

module RasterFixtures
  # Synthetic 4x3 red pixels. No user files are involved.
  JPEG = Base64.strict_decode64(
    "/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAMCAgICAgMCAgIDAwMDBAYEBAQEBAgGBgUGCQgKCgkICQkKDA8MCg" \
    "sOCwkJDRENDg8QEBEQCgwSExIQEw8QEBD/2wBDAQMDAwQDBAgEBAgQCwkLEBAQEBAQEBAQEBAQEBAQEBAQEBAQ" \
    "EBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBD/wAARCAADAAQDAREAAhEBAxEB/8QAFAABAAAAAAAAAAAAAA" \
    "AAAAAACP/EABQQAQAAAAAAAAAAAAAAAAAAAAD/xAAVAQEBAAAAAAAAAAAAAAAAAAAHCf/EABQRAQAAAAAAAAAA" \
    "AAAAAAAAAAD/2gAMAwEAAhEDEQA/ADoDFU3/2Q=="
  ).freeze
  WEBP = Base64.strict_decode64("UklGRjwAAABXRUJQVlA4IDAAAADQAQCdASoEAAMAAgA0JaACdLoB+AADsAD+8MQL/yC5YXXI1/8gP+QH/ID/+PIAAAA=").freeze

  def self.webp_chunk(name, data)
    name.b + [data.bytesize].pack("V") + data + (data.bytesize.odd? ? "\0".b : "".b)
  end

  def self.webp_container(chunks)
    "RIFF".b + [chunks.bytesize + 4].pack("V") + "WEBP".b + chunks
  end
end
