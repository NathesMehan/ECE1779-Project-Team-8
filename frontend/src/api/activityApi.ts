import { apiJson } from './apiClient'
import type { WorkspaceActivity } from '../types/activity'

export const ACTIVITY_UPDATED_EVENT = 'workspace-activity-updated'

export function notifyActivityUpdated(): void {
  window.dispatchEvent(new Event(ACTIVITY_UPDATED_EVENT))
}

export function getActivities(workspaceId?: string): Promise<WorkspaceActivity[]> {
  const query = workspaceId ? '?workspaceId=' + encodeURIComponent(workspaceId) : ''
  return apiJson<WorkspaceActivity[]>('/activities' + query)
}
