import { apiFetch, apiJson } from './apiClient'
import { notifyActivityUpdated } from './activityApi'
import type { WorkspaceDocument } from '../types/document'

export const MAX_FILE_SIZE = 10 * 1024 * 1024
const ALLOWED_EXTENSIONS = ['pdf', 'docx', 'txt', 'md', 'py']

function filesPath(workspaceId: string): string {
  return '/workspaces/' + encodeURIComponent(workspaceId) + '/files'
}

export function getDocuments(workspaceId: string): Promise<WorkspaceDocument[]> {
  return apiJson<WorkspaceDocument[]>(filesPath(workspaceId))
}

export async function uploadDocument(
  workspaceId: string,
  file: File,
): Promise<WorkspaceDocument> {
  const dot = file.name.lastIndexOf('.')
  const extension = dot > 0 ? file.name.slice(dot + 1).toLowerCase() : ''
  if (!extension || !ALLOWED_EXTENSIONS.includes(extension)) {
    throw new Error('Supported files: PDF, DOCX, TXT, Markdown, and Python.')
  }
  if (!file.size) throw new Error(file.name + ' is empty.')
  if (file.size > MAX_FILE_SIZE) {
    throw new Error(file.name + ' exceeds the 10 MB limit.')
  }

  const body = new FormData()
  body.append('file', file)
  const uploaded = await apiJson<WorkspaceDocument>(filesPath(workspaceId), {
    method: 'POST',
    body,
  })
  notifyActivityUpdated()
  return uploaded
}

export async function downloadDocument(
  workspaceId: string,
  documentId: string,
  filename: string,
): Promise<void> {
  const response = await apiFetch(
    filesPath(workspaceId) + '/' + encodeURIComponent(documentId) + '/download',
  )
  const url = URL.createObjectURL(await response.blob())
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export async function deleteDocument(workspaceId: string, documentId: string): Promise<void> {
  await apiFetch(filesPath(workspaceId) + '/' + encodeURIComponent(documentId), {
    method: 'DELETE',
  })
  notifyActivityUpdated()
}
