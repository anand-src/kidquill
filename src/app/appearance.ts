import { useSettings } from '../stores/settings'

export function applyAppearance() {
  const dark = matchMedia('(prefers-color-scheme: dark)')
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  function sync() {
    const { theme, motion } = useSettings.getState().preferences
    document.documentElement.dataset.theme = theme === 'system' ? (dark.matches ? 'dark' : 'light') : theme
    document.documentElement.dataset.motion = motion === 'reduced' || (motion === 'system' && reduced.matches) ? 'reduced' : 'full'
  }
  sync()
  dark.addEventListener('change', sync)
  reduced.addEventListener('change', sync)
  useSettings.subscribe(sync)
}
