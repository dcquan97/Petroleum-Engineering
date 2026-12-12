class ContentItemPolicy
  def initialize(membership, record)
    @membership = membership
    @record = record
  end

  def index?
    %w[site_admin editor publisher].include?(@membership&.role)
  end

  def create?
    same_site?
  end

  alias_method :show?, :create?
  alias_method :update?, :create?
  alias_method :preview?, :create?
  alias_method :revisions?, :create?
  alias_method :restore?, :create?

  def destroy?
    same_site? && @record.status == "draft"
  end

  def publish?
    same_site? && %w[site_admin publisher].include?(@membership.role)
  end

  alias_method :unpublish?, :publish?

  def submit_review?
    same_site? && @record.academic?
  end

  def approve_review?
    publish? && @record.academic?
  end

  alias_method :return_review?, :approve_review?

  private

  def same_site?
    index? && @record.site_id == @membership.site_id
  end
end
