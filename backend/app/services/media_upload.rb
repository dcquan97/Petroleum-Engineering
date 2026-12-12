require "stringio"
require "zlib"
require "marcel"

module MediaUpload
  MAX_BYTES = 2 * 1024 * 1024
  TYPES = %w[image/png image/jpeg image/webp application/pdf].freeze
  PNG_SIGNATURE = "\x89PNG\r\n\x1a\n".b.freeze

  def self.validate(bytes, type)
    return unless TYPES.include?(type) && bytes.bytesize.between?(1, MAX_BYTES)
    return unless Marcel::MimeType.for(StringIO.new(bytes)) == type

    case type
    when "image/png"
      sanitize_png(bytes)
    when "application/pdf"
      bytes if pdf?(bytes)
    else
      input = RasterInput.sanitize(bytes, type)
      output = RasterDecoder.png(input, type, MAX_BYTES) if input
      sanitize_png(output) if output
    end
  end

  def self.storage_type(type)
    type == "application/pdf" ? type : "image/png"
  end

  def self.sanitize_png(bytes)
    return unless bytes.start_with?(PNG_SIGNATURE)

    offset = PNG_SIGNATURE.bytesize
    output = PNG_SIGNATURE.dup
    compressed = +"".b
    header = nil
    palette = nil
    transparency = false
    data_seen = false
    data_end = false
    while offset + 12 <= bytes.bytesize
      size, type = bytes.byteslice(offset, 8).unpack("Na4")
      return if offset + size + 12 > bytes.bytesize

      frame = bytes.byteslice(offset + 4, size + 4)
      expected = bytes.byteslice(offset + 8 + size, 4).unpack1("N")
      return unless Zlib.crc32(frame) == expected

      data = frame.byteslice(4, size)
      return unless header || type == "IHDR"

      case type
      when "IHDR"
        return if header || size != 13
        header = png_header(data)
        return unless header
      when "PLTE"
        return if palette || data_seen || !size.between?(3, 768) || size % 3 != 0 || [0, 4].include?(header[2])
        palette = size / 3
        return if header[2] == 3 && palette > (1 << header[3])
      when "tRNS"
        return if transparency || data_seen || !valid_transparency?(header[2], size, palette)
        transparency = true
      when "IDAT"
        return if data_end || (header[2] == 3 && !palette)
        data_seen = true
        compressed << data
      when "IEND"
        return unless size.zero? && offset + 12 == bytes.bytesize && valid_pixels?(compressed, header)
        return output << bytes.byteslice(offset, 12)
      else
        return unless /\A[a-z][A-Za-z]{3}\z/.match?(type)
        # Remove optional metadata instead of serving unchecked ancillary data.
        data_end = true if data_seen
        offset += size + 12
        next
      end
      output << bytes.byteslice(offset, size + 12)
      offset += size + 12
    end
    nil
  end
  private_class_method :sanitize_png

  def self.png_header(data)
    width, height, depth, colour, compression, filter, interlace = data.unpack("NNCCCCC")
    return unless width.between?(1, 4096) && height.between?(1, 4096) && width * height <= 4_000_000
    return unless [compression, filter, interlace] == [0, 0, 0]
    return unless { 0 => [1, 2, 4, 8, 16], 2 => [8, 16], 3 => [1, 2, 4, 8], 4 => [8, 16], 6 => [8, 16] }[colour]&.include?(depth)

    channels = { 0 => 1, 2 => 3, 3 => 1, 4 => 2, 6 => 4 }.fetch(colour)
    [((width * depth * channels + 7) / 8) + 1, height, colour, depth]
  end
  private_class_method :png_header

  def self.valid_transparency?(colour, size, palette)
    return palette && size.between?(1, palette) if colour == 3
    (colour == 0 && size == 2) || (colour == 2 && size == 6)
  end
  private_class_method :valid_transparency?

  def self.valid_pixels?(compressed, header)
    row, height = header
    decoded = 0
    stream = Zlib::Inflate.new
    stream.inflate(compressed) do |chunk|
      return false if decoded + chunk.bytesize > row * height

      first_row = (row - decoded % row) % row
      first_row.step(chunk.bytesize - 1, row) { |index| return false if chunk.getbyte(index) > 4 }
      decoded += chunk.bytesize
    end
    stream.finished? && stream.total_in == compressed.bytesize && decoded == row * height
  rescue Zlib::Error
    false
  ensure
    stream&.close
  end
  private_class_method :valid_pixels?

  def self.pdf?(bytes)
    return false unless bytes.match?(/\A%PDF-(?:1\.[0-7]|2\.0)[\r\n]/n)

    ending = /startxref[\r\n]+([0-9]{1,9})[\r\n]+%%EOF[\x09\x0a\x0d\x20]*\z/n.match(bytes)
    return false unless ending

    offset = ending[1].to_i
    offset < ending.begin(0) && bytes.byteslice(offset, 64).match?(/\A(?:xref\b|\d+\s+\d+\s+obj\b)/n)
  end
  private_class_method :pdf?
end
