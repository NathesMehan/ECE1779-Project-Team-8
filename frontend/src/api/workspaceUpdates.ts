import { AUTH_TOKEN_KEY } from './apiClient'

export function subscribeToWorkspaceUpdates(
  workspaceId: string,
  refresh: () => Promise<void>,
): () => void {
  const url = new URL('/api/workspace-updates', window.location.origin)
  url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:'

  let active = true
  let socket: WebSocket | undefined
  let reconnectTimer: number | undefined
  let refreshing = false
  let refreshRequested = false

  async function refreshFromServer() {
    refreshRequested = true
    if (refreshing) return

    refreshing = true
    try {
      while (active && refreshRequested) {
        refreshRequested = false
        await refresh()
      }
    } finally {
      refreshing = false
    }
  }

  function connect() {
    const token = localStorage.getItem(AUTH_TOKEN_KEY)
    if (!active || !token) return

    const connection = new WebSocket(url)
    socket = connection

    connection.addEventListener('open', () => {
      if (active) connection.send(JSON.stringify({ token, workspaceId }))
    })

    connection.addEventListener('message', event => {
      if (active && event.data === 'refresh') void refreshFromServer()
    })

    connection.addEventListener('close', event => {
      if (!active) return

      if (event.code === 1008) {
        void refreshFromServer()
        return
      }

      reconnectTimer = window.setTimeout(connect, 1000)
    })
  }

  connect()

  return () => {
    active = false
    window.clearTimeout(reconnectTimer)
    socket?.close()
  }
}