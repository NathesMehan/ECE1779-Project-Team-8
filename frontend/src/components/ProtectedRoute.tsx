import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'

export default function ProtectedRoute() {
  const {
    isAuthenticated,
    isLoading,
    sessionError,
    logout,
  } = useAuth()
  const location = useLocation()

  if (isLoading) return <p>Checking your session...</p>

  if (sessionError) {
    return (
      <div role="alert">
        <p>{sessionError}</p>
        <button onClick={() => window.location.reload()}>Retry</button>
        <button onClick={logout}>Sign out</button>
      </div>
    )
  }

  if (!isAuthenticated) {
    return (
      <Navigate
        to="/login"
        replace
        state={{ from: location.pathname }}
      />
    )
  }

  return <Outlet />
}