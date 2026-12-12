class WebsiteSettingPolicy
  def initialize(membership, record)
    @membership = membership
    @record = record
  end

  def show?
    @membership&.role == "site_admin" && @membership.site_id == @record.site_id
  end

  alias_method :update?, :show?
  alias_method :publish?, :show?
end
