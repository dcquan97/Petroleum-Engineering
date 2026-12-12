export function useSiteTheme() {
  const theme = useCookie<string>('pe-theme', { default: () => 'system', sameSite: 'lax' })
  useHead(() => ({
    htmlAttrs: { 'data-theme': theme.value === 'dark' || theme.value === 'light' ? theme.value : undefined },
  }))
  return theme
}
