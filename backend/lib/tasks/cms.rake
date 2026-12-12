require "io/console"

namespace :cms do
  desc "Create the first administrator for a new site from an interactive operator terminal"
  task bootstrap: :environment do
    abort "An interactive terminal is required" unless $stdin.tty? && $stdout.tty?
    print "New site slug: "
    slug = $stdin.gets&.strip
    print "Site name: "
    name = $stdin.gets&.strip
    print "Administrator email: "
    email = $stdin.gets&.strip&.downcase
    abort "Invalid site or administrator details" unless slug&.match?(ContentItem::SLUG) &&
      slug.length <= 100 && name.present? && name.length <= 180 && email.present?

    print "New password: "
    password = $stdin.noecho(&:gets)&.chomp
    puts
    print "Confirm password: "
    confirmation = $stdin.noecho(&:gets)&.chomp
    puts
    abort "Passwords must match and use 12 to 72 bytes" unless password &&
      password.bytesize.between?(12, 72) && !password.include?("\0") && password == confirmation

    begin
      Site.transaction do
        abort "Site or user already exists" if Site.exists?(slug: slug) || User.exists?(email: email)
        site = Site.create!(slug: slug, name: name)
        user = User.create!(email: email, password: password)
        Membership.create!(site: site, user: user, role: "site_admin")
      end
    rescue ActiveRecord::RecordInvalid, ActiveRecord::RecordNotUnique
      abort "Unable to create the administrator"
    end
    puts "Site and administrator created."
  end

  desc "Remove expired CMS sessions"
  task sweep_sessions: :environment do
    AdminSession.where("expires_at <= ?", Time.current).in_batches.delete_all
  end
end
