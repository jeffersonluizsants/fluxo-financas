import type { AppState } from '../types'

export interface SessionUser {
  id: string
  name: string
  email: string
}

export class ApiError extends Error {
  status: number
  code?: string

  constructor(message: string, status: number, code?: string) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
  }
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  let response: Response
  try {
    response = await fetch(path, {
      credentials: 'same-origin',
      ...init,
      headers: {
        ...(init.body ? { 'Content-Type': 'application/json' } : {}),
        ...(init.headers ?? {}),
      },
    })
  } catch {
    throw new ApiError('Não foi possível conectar ao servidor. Verifique sua conexão.', 0, 'network')
  }

  let payload: unknown = null
  try {
    payload = await response.json()
  } catch {
    payload = null
  }

  if (!response.ok) {
    const data = payload as { error?: string; code?: string } | null
    throw new ApiError(data?.error ?? 'Algo deu errado. Tente novamente.', response.status, data?.code)
  }

  return payload as T
}

export interface AssistantInsight {
  tone: 'success' | 'warning' | 'info'
  title: string
  text: string
}

export interface AssistantOverview {
  enabled: boolean
  model: string | null
  insights: AssistantInsight[]
  suggestions: string[]
  generatedAt: string
}

export interface AssistantReply {
  reply: string
  source: 'ai' | 'local'
  model?: string
  warning?: string
  insights?: AssistantInsight[]
  suggestions?: string[]
}

export const api = {
  me() {
    return request<{ user: SessionUser }>('/api/auth/me')
  },
  login(email: string, password: string) {
    return request<{ user: SessionUser }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    })
  },
  register(name: string, email: string, password: string) {
    return request<{ user: SessionUser }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({ name, email, password }),
    })
  },
  logout() {
    return request<{ ok: true }>('/api/auth/logout', { method: 'POST' })
  },
  getState() {
    return request<{ state: AppState; updatedAt: string | null }>('/api/state')
  },
  saveState(state: AppState) {
    return request<{ updatedAt: string }>('/api/state', {
      method: 'PUT',
      body: JSON.stringify({ state }),
    })
  },
  assistantOverview() {
    return request<AssistantOverview>('/api/assistant/overview')
  },
  assistantChat(messages: Array<{ role: 'user' | 'assistant'; content: string }>) {
    return request<AssistantReply>('/api/assistant/chat', {
      method: 'POST',
      body: JSON.stringify({ messages }),
    })
  },
}
