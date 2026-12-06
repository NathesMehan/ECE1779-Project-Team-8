import { apiFetch, apiJson } from './apiClient'
import { notifyActivityUpdated } from './activityApi'
import type { WorkspaceMember, AddMemberInput } from '../types/member'

function membersPath(workspaceId: string): string {
  return '/workspaces/' + encodeURIComponent(workspaceId) + '/members'
}

export function getMembers(workspaceId: string): Promise<WorkspaceMember[]> {
  return apiJson<WorkspaceMember[]>(membersPath(workspaceId))
}

export async function addMember(
  workspaceId: string,
  input: AddMemberInput,
): Promise<WorkspaceMember> {
  const email = input.email.trim().toLowerCase()
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error('Enter a valid email address.')
  }

  const member = await apiJson<WorkspaceMember>(membersPath(workspaceId), {
    method: 'POST',
    body: JSON.stringify({ email }),
  })
  notifyActivityUpdated()
  return member
}

export async function removeMember(workspaceId: string, memberId: string): Promise<void> {
  await apiFetch(membersPath(workspaceId) + '/' + encodeURIComponent(memberId), {
    method: 'DELETE',
  })
  notifyActivityUpdated()
}
