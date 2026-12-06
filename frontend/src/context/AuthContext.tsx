import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react'
import type { User, LoginInput, RegisterInput } from '../types/auth'
import {
  loginUser,
  registerUser,
  logoutUser,
  getCurrentUser,
} from '../api/authApi'
import { AUTH_EXPIRED_EVENT, AUTH_TOKEN_KEY } from '../api/apiClient'

interface AuthContextType {
  user: User | null
  isAuthenticated: boolean
  isLoading: boolean
  sessionError: string
  login: (input: LoginInput) => Promise<void>
  register: (input: RegisterInput) => Promise<void>
  logout: () => void
}

const AuthContext = createContext<AuthContextType | undefined>(undefined)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [sessionError, setSessionError] = useState('')

  useEffect(() => {
    let active = true

    const token = localStorage.getItem(AUTH_TOKEN_KEY)

    const isCurrentSession = () =>
      active && token === localStorage.getItem(AUTH_TOKEN_KEY)

    function expireSession() {
      setUser(null)
      setSessionError('')
      setIsLoading(false)
    }

    window.addEventListener(AUTH_EXPIRED_EVENT, expireSession)

    void getCurrentUser()
      .then((restored) => {
        if (isCurrentSession()) setUser(restored)
      })
      .catch((error: unknown) => {
        if (isCurrentSession()) {
          setSessionError(
            error instanceof Error
              ? error.message
              : 'Unable to restore your session.',
          )
        }
      })
      .finally(() => {
        if (active) setIsLoading(false)
      })

    return () => {
      active = false
      window.removeEventListener(AUTH_EXPIRED_EVENT, expireSession)
    }
  }, [])

  async function login(input: LoginInput) {
    const authenticated = await loginUser(input)
    setSessionError('')
    setUser(authenticated)
  }

  async function register(input: RegisterInput) {
    const authenticated = await registerUser(input)
    setSessionError('')
    setUser(authenticated)
  }

  function logout() {
    setUser(null)
    setSessionError('')

    void logoutUser().catch(() => {
      console.warn('Signed out locally; server session revocation failed.')
    })
  }

  return (
    <AuthContext.Provider value={{
      user,
      isAuthenticated: user !== null,
      isLoading,
      sessionError,
      login,
      register,
      logout,
    }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const context = useContext(AuthContext)

  if (!context) {
    throw new Error('useAuth must be used inside AuthProvider')
  }

  return context
}