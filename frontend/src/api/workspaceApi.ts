import { apiJson, ApiError } from './apiClient'
import type { Workspace, CreateWorkspaceInput } from '../types/workspace'

export function getWorkspaces(): Promise<Workspace[]> {
  return apiJson<Workspace[]>('/workspaces')
}

export function createWorkspace(
  input: CreateWorkspaceInput,
): Promise<Workspace> {
  return apiJson<Workspace>('/workspaces', {
    method: 'POST',
    body: JSON.stringify(input),
  })
}

export async function getWorkspaceById(
  id: string,
): Promise<Workspace | null> {
  try {
    return await apiJson<Workspace>(
      `/workspaces/${encodeURIComponent(id)}`,
    )
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) return null
    throw error
  }
}