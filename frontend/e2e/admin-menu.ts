import type { Page } from '@playwright/test'

export async function openMore(page: Page) {
  const toggle = page.getByRole('navigation', { name: 'Quản trị' }).getByRole('button', { name: 'Thêm', exact: true })
  if (await toggle.isVisible() && await toggle.getAttribute('aria-expanded') === 'false') await toggle.click()
}
