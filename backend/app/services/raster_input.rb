module RasterInput
  JPEG_CODINGS = [0xc0, 0xc2].freeze
  JPEG_TABLES = [0xc4, 0xdb, 0xdd].freeze

  def self.sanitize(bytes, type)
    case type
    when "image/jpeg" then jpeg(bytes)
    when "image/webp" then webp(bytes)
    end
  end

  def self.dimensions?(width, height)
    width.between?(1, 4096) && height.between?(1, 4096) && width * height <= 4_000_000
  end
  private_class_method :dimensions?

  def self.jpeg(bytes)
    return unless bytes.start_with?("\xff\xd8".b)

    output = bytes.byteslice(0, 2).dup
    offset = 2
    frame = false
    scans = 0
    while offset + 2 <= bytes.bytesize
      start = offset
      return unless bytes.getbyte(offset) == 0xff
      offset += 1 while bytes.getbyte(offset) == 0xff
      marker = bytes.getbyte(offset)
      offset += 1
      if marker == 0xd9
        return output << "\xff\xd9".b if scans.positive? && offset == bytes.bytesize
        return
      end
      return unless marker && offset + 2 <= bytes.bytesize

      size = bytes.byteslice(offset, 2).unpack1("n")
      stop = offset + size
      return unless size >= 2 && stop <= bytes.bytesize
      segment = bytes.byteslice(offset + 2, size - 2)
      case marker
      when *JPEG_CODINGS
        return if frame || segment.bytesize < 6
        depth, height, width, components = segment.unpack("CnnC")
        return unless depth == 8 && [1, 3].include?(components) && segment.bytesize == 6 + 3 * components &&
          dimensions?(width, height)
        frame = true
      when *JPEG_TABLES
        # The native decoder validates table contents.
      when 0xda
        scans += 1
        return unless frame && scans <= 32
        entropy_end = jpeg_entropy_end(bytes, stop)
        return unless entropy_end && entropy_end > stop
        stop = entropy_end
      when 0xe0..0xef, 0xfe
        # Discard comment, EXIF, thumbnail and other application data before decoding.
        offset = stop
        next
      else
        return
      end
      output << bytes.byteslice(start, stop - start)
      offset = stop
    end
    nil
  end
  private_class_method :jpeg

  def self.jpeg_entropy_end(bytes, offset)
    while (marker = bytes.index("\xff".b, offset))
      value = marker + 1
      value += 1 while bytes.getbyte(value) == 0xff
      code = bytes.getbyte(value)
      return marker unless code == 0 || (0xd0..0xd7).cover?(code)

      offset = value + 1
    end
    nil
  end
  private_class_method :jpeg_entropy_end

  def self.webp(bytes)
    return unless bytes.bytesize >= 20 && bytes.start_with?("RIFF".b) && bytes.byteslice(8, 4) == "WEBP" &&
      bytes.byteslice(4, 4).unpack1("V") == bytes.bytesize - 8

    offset = 12
    canvas = nil
    alpha = nil
    frame = nil
    flags = 0
    while offset + 8 <= bytes.bytesize
      type, size = bytes.byteslice(offset, 8).unpack("a4V")
      stop = offset + 8 + size + (size % 2)
      return if stop > bytes.bytesize || (size.odd? && bytes.getbyte(stop - 1) != 0)

      data = bytes.byteslice(offset + 8, size)
      case type
      when "VP8X"
        return unless offset == 12 && size == 10
        flags = data.getbyte(0)
        return unless (flags & 0xc3).zero? && data.byteslice(1, 3) == "\0\0\0".b
        canvas = [webp_uint24(data, 4) + 1, webp_uint24(data, 7) + 1]
      when "ALPH"
        return if !canvas || alpha || frame || size < 2 || (flags & 0x10).zero?
        alpha = data
      when "VP8 ", "VP8L"
        return if frame || (type == "VP8L" && alpha)
        dimensions = webp_frame_dimensions(type, data)
        return unless dimensions && dimensions?(*dimensions) && (!canvas || dimensions == canvas)
        frame = [type, data]
      when "ICCP", "EXIF", "XMP "
        return unless canvas
      else
        # Reject animation and unrecognized chunks.
        return
      end
      offset = stop
    end
    return unless offset == bytes.bytesize && frame
    return if frame.first == "VP8 " && (flags & 0x10).positive? && !alpha

    chunks = +"WEBP".b
    if alpha
      header = "\x10\0\0\0".b + canvas.map { |axis| [axis - 1].pack("V").byteslice(0, 3) }.join
      chunks << webp_chunk("VP8X", header) << webp_chunk("ALPH", alpha)
    end
    chunks << webp_chunk(*frame)
    "RIFF".b + [chunks.bytesize].pack("V") + chunks
  end
  private_class_method :webp

  def self.webp_uint24(data, offset)
    (data.byteslice(offset, 3) + "\0".b).unpack1("V")
  end
  private_class_method :webp_uint24

  def self.webp_frame_dimensions(type, data)
    if type == "VP8 "
      return unless data.bytesize >= 10 && data.getbyte(0).even? && data.byteslice(3, 3) == "\x9d\x01\x2a".b

      first_partition = (data.byteslice(0, 3) + "\0".b).unpack1("V") >> 5
      return unless first_partition.between?(1, data.bytesize - 10)

      data.byteslice(6, 4).unpack("vv").map { |axis| axis & 0x3fff }
    elsif data.bytesize >= 5 && data.getbyte(0) == 0x2f
      bits = data.byteslice(1, 4).unpack1("V")
      return if (bits >> 29).positive?

      [(bits & 0x3fff) + 1, ((bits >> 14) & 0x3fff) + 1]
    end
  end
  private_class_method :webp_frame_dimensions

  def self.webp_chunk(type, data)
    type.b + [data.bytesize].pack("V") + data + (data.bytesize.odd? ? "\0".b : "".b)
  end
  private_class_method :webp_chunk
end
