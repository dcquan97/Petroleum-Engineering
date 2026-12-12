class MediaAssetPolicy
  def initialize(membership, record)
    @membership = membership
    @record = record
  end

  def index?
    %w[site_admin editor publisher].include?(@membership&.role)
  end

  def create?
    index? && @record.site_id == @membership.site_id
  end

  alias_method :download?, :create?

  def unpublish?
    create? && %w[site_admin publisher].include?(@membership.role)
  end

  def publish?
    unpublish? && @record.media_type == "image/png"
  end
end
