require "ipaddr"
require "uri"

module RunnerPreflight
  DB_HOSTS = %w[db petroleum-test-db].freeze
  DB_NAME = %r{\A/petroleum_cms(?:_[a-z0-9]+)*_test\z}
  CONNECTION_OVERRIDES = %w[DATABASE_URL CMS_DATABASE_URL PGHOST PGHOSTADDR PGPORT PGDATABASE PGSERVICE PGSERVICEFILE PGOPTIONS].freeze

  def self.validate!(env)
    unless env["RAILS_ENV"] == "test" && [nil, "test"].include?(env["RACK_ENV"])
      reject!("E_ENV")
    end
    reject!("E_OVERRIDES") if CONNECTION_OVERRIDES.any? { |key| env.key?(key) }

    url = parse_url(env["CMS_TEST_DATABASE_URL"])
    db_name = database_category(url.path.to_s)
    errors = []
    errors << "E_SCHEME" unless url.scheme == "postgresql"
    errors << "E_HOST" unless DB_HOSTS.include?(url.host)
    errors << "E_PORT" if url.port && !url.port.between?(1, 65_535)
    errors << "E_DB_NAME" unless db_name == "test_pattern"
    errors << "E_QUERY" if url.query
    errors << "E_FRAGMENT" if url.fragment
    return if errors.empty?

    reject!("#{errors.join(',')} scheme=#{scheme_category(url.scheme)} host=#{host_category(url.host)} db_name=#{db_name}")
  end

  def self.parse_url(value)
    reject!("E_URL_MISSING") if value.nil? || value == ""
    reject!("E_URL_MALFORMED") unless value.is_a?(String)
    begin
      URI.parse(value)
    rescue URI::Error, ArgumentError
      reject!("E_URL_MALFORMED")
    end
  end
  private_class_method :parse_url

  def self.reject!(details)
    raise ArgumentError, "RunnerPreflight #{details}", cause: nil
  end
  private_class_method :reject!

  def self.scheme_category(scheme)
    case scheme
    when "postgresql" then "postgresql"
    when "postgres" then "postgres"
    when nil then "absent"
    else "other"
    end
  end
  private_class_method :scheme_category

  def self.host_category(host)
    case host
    when nil, "" then return "absent"
    when "db" then return "alias_db"
    when "petroleum-test-db" then return "alias_petroleum_test_db"
    end

    ip = IPAddr.new(host.delete_prefix("[").delete_suffix("]"))
    return "ipv6" if ip.ipv6?
    return "ipv4_loopback" if ip.loopback?
    return "ipv4_private" if ip.private?

    "ipv4_other"
  rescue IPAddr::Error
    host.match?(/\A(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)*[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.?\z/i) ? "other_dns" : "other_host"
  end
  private_class_method :host_category

  def self.database_category(path)
    return "absent" if path.empty? || path == "/"
    return "too_long" if path.bytesize > 64

    DB_NAME.match?(path) ? "test_pattern" : "other"
  end
  private_class_method :database_category
end
