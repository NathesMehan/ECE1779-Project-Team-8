import { apiJson } from './apiClient'
import type { ChatJob, SubmitChatInput } from '../types/chat'

function queriesPath(workspaceId: string): string {
  return '/workspaces/' + encodeURIComponent(workspaceId) + '/queries'
}

export function getChatHistory(workspaceId: string): Promise<ChatJob[]> {
  return apiJson<ChatJob[]>(queriesPath(workspaceId))
}

export async function submitChatQuery(input: SubmitChatInput): Promise<ChatJob> {
  const question = input.question.trim()
  if (!question || question.length > 2000) {
    throw new Error('Enter a question between 1 and 2000 characters.')
  }
  if (input.documentIds.length < 1 || input.documentIds.length > 10) {
    throw new Error('Select between 1 and 10 context documents.')
  }
  if (new Set(input.documentIds).size !== input.documentIds.length) {
    throw new Error('Select distinct context documents.')
  }

  return apiJson<ChatJob>(queriesPath(input.workspaceId), {
    method: 'POST',
    body: JSON.stringify({ question, documentIds: input.documentIds }),
  })
}
