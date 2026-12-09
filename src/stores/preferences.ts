export const themes = ['light', 'dark', 'system'] as const
export const motionPreferences = ['system', 'full', 'reduced'] as const
export interface Preferences {
  theme: typeof themes[number]
  sound: boolean
  volume: number
  motion: typeof motionPreferences[number]
}
