require "minitest/autorun"
require_relative "../../app/policies/content_item_policy"

class ContentItemPolicyTest < Minitest::Test
  Member = Struct.new(:role, :site_id)
  Record = Struct.new(:site_id, :status, :academic?)

  def test_anonymous_and_unknown_roles_are_denied
    [nil, Member.new("unknown", 1)].each do |member|
      policy = ContentItemPolicy.new(member, Record.new(1, "draft", true))
      refute policy.index?
      refute policy.submit_review?
      refute policy.approve_review?
      refute policy.publish?
    end
  end

  def test_editor_can_submit_academic_material_without_approval_or_publication_rights
    policy = ContentItemPolicy.new(Member.new("editor", 1), Record.new(1, "draft", true))
    assert policy.update?
    assert policy.submit_review?
    refute policy.approve_review?
    refute policy.return_review?
    refute policy.publish?
  end

  def test_publisher_and_site_admin_are_restricted_to_their_own_site
    %w[publisher site_admin].each do |role|
      member = Member.new(role, 1)
      own = ContentItemPolicy.new(member, Record.new(1, "published", true))
      foreign = ContentItemPolicy.new(member, Record.new(2, "draft", true))
      assert own.approve_review?
      assert own.publish?
      refute own.destroy?
      refute foreign.show?
      refute foreign.restore?
      refute foreign.approve_review?
      refute foreign.publish?
    end
  end

  def test_general_content_keeps_the_m3_publication_policy
    policy = ContentItemPolicy.new(Member.new("publisher", 1), Record.new(1, "draft", false))
    assert policy.publish?
    refute policy.submit_review?
    refute policy.approve_review?
  end
end
