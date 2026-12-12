require "tempfile"
require "timeout"

module RasterDecoder
  CONVERT = "/usr/bin/convert".freeze
  POLICY_PATH = File.expand_path("../../config/imagemagick", __dir__).freeze
  INPUT_CODER = { "image/jpeg" => "jpeg:-", "image/webp" => "webp:-" }.freeze

  def self.png(bytes, type, maximum)
    coder = INPUT_CODER.fetch(type)
    Tempfile.create("cms-raster") do |input|
      input.binmode
      input.write(bytes)
      input.rewind

      IO.pipe(binmode: true) do |output, writer|
        pid = nil
        begin
          pid = Process.spawn(
            { "MAGICK_CONFIGURE_PATH" => POLICY_PATH, "PATH" => "/usr/bin:/bin", "LANG" => "C" },
            CONVERT, "-regard-warnings", "-limit", "thread", "1", "-limit", "disk", "0",
            coder, "-strip", "-resize", "800x800>", "-depth", "8", "-interlace", "none", "png:-",
            in: input, out: writer, err: File::NULL, unsetenv_others: true, rlimit_cpu: [5, 6]
          )
          writer.close
          Timeout.timeout(8) do
            result = output.read(maximum + 1)
            return unless result && result.bytesize <= maximum

            _, status = Process.wait2(pid)
            pid = nil
            return result if status.success?
          end
        ensure
          stop(pid) if pid
        end
      end
    end
    nil
  rescue Timeout::Error, SystemCallError, IOError
    nil
  end

  def self.stop(pid)
    Process.kill("KILL", pid)
  rescue Errno::ESRCH
    nil
  ensure
    begin
      Process.wait(pid)
    rescue Errno::ECHILD
      nil
    end
  end
  private_class_method :stop
end
