import {
  apiFetch,
  apiJson,
  ApiError,
  AUTH_TOKEN_KEY,
} from './apiClient'
import type { User, LoginInput, RegisterInput } from '../types/auth'

export async function loginUser(input: LoginInput): Promise<User> {
  const session = await apiJson<{ token: string; user: User }>(
    '/auth/login',
    {
      method: 'POST',
      body: JSON.stringify({
        email: input.email.trim().toLowerCase(),
        password: input.password,
      }),
    },
    null,
  )

  localStorage.setItem(AUTH_TOKEN_KEY, session.token)
  return session.user
}

export async function registerUser(input: RegisterInput): Promise<User> {
  await apiJson<User>(
    '/auth/register',
    {
      method: 'POST',
      body: JSON.stringify({
        ...input,
        name: input.name.trim(),
        email: input.email.trim().toLowerCase(),
      }),
    },
    null,
  )

  try {
    return await loginUser(input)
  } catch {
    throw new Error(
      'Your account was created, but automatic sign-in failed. Sign in to continue.',
    )
  }
}

export async function getCurrentUser(): Promise<User | null> {
  if (!localStorage.getItem(AUTH_TOKEN_KEY)) return null

  try {
    return await apiJson<User>('/auth/me')
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) return null
    throw error
  }
}

export async function logoutUser(): Promise<void> {
  const token = localStorage.getItem(AUTH_TOKEN_KEY)
  localStorage.removeItem(AUTH_TOKEN_KEY)

  if (token) {
    await apiFetch('/auth/logout', { method: 'POST' }, token)
  }
}
