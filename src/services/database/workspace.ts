import { create } from 'zustand'

export const useWorkspace = create<{ scope: string | null }>(() => ({ scope: null }))
export function workspaceScope() {
  return useWorkspace.getState().scope
}
export function setWorkspaceScope(scope: string | null) {
  useWorkspace.setState({ scope })
}
