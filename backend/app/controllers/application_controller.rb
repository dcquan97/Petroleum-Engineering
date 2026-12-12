class ApplicationController < ActionController::API
  private

  def public_site
    slug = ENV["CMS_PUBLIC_SITE_SLUG"].presence
    Site.find_by(slug: slug) if slug
  end
end
