import axios from 'axios'
import { z } from 'zod'
import {
  chatApiResponseSchema,
  chatHistoryItemSchema,
  explorePlaceResponseSchema,
} from '../schemas/travelPlan'
import type {
  ChatHistoryItem,
  ChatMessage,
  ChatResponsePayload,
  ChatStatus,
  DatabaseStatus,
  Day,
  ExplorePlaceResponse,
  SavedBudgetRecord,
  SavedItineraryRecord,
  StructuredTravelPlan,
  Trip,
  User,
} from '../types'

const baseURL = import.meta.env.VITE_API_BASE_URL?.trim() || ''
export const api = axios.create({ baseURL, withCredentials: true }) // HttpOnly cookie auth

function getErrorMessage(err: unknown): string {
  if (axios.isAxiosError(err)) {
    const detail = err.response?.data?.detail
    if (typeof detail === 'string') return detail
    if (Array.isArray(detail)) {
      return detail.map((d: { msg?: string }) => d.msg ?? JSON.stringify(d)).join(', ')
    }
    return err.message
  }
  return err instanceof Error ? err.message : 'Request failed'
}

api.interceptors.response.use(
  r => r,
  err => {
    const status = err.response?.status
    const url = err.config?.url ?? ''
    if (
      status === 401 &&
      !url.startsWith('/auth/login') &&
      !url.startsWith('/auth/register') &&
      !url.startsWith('/auth/me') &&
      !location.pathname.startsWith('/login') &&
      !location.pathname.startsWith('/register')
    ) {
      location.href = '/login'
    }
    return Promise.reject(new Error(getErrorMessage(err)))
  },
)

export const authApi = {
  login: async (b: { email: string; password: string; remember?: boolean }): Promise<User> =>
    (await api.post('/auth/login', b)).data,
  register: async (b: { name: string; email: string; password: string }): Promise<User> =>
    (await api.post('/auth/register', b)).data,
  me: async (): Promise<User> => (await api.get('/auth/me')).data,
  logout: async (): Promise<void> => {
    await api.post('/auth/logout')
  },
}

export const chatApi = {
  status: async (): Promise<ChatStatus> => {
    try {
      const res = await api.get('/chat/status', { timeout: 3000 })
      return {
        backend_reachable: true,
        ai_configured: Boolean(res.data?.ai_configured),
        maps_configured: Boolean(res.data?.maps_configured),
        weather_configured: Boolean(res.data?.weather_configured),
        model: String(res.data?.model ?? 'gemini-4-hydrogen'),
      }
    } catch {
      return {
        backend_reachable: false,
        ai_configured: false,
        maps_configured: false,
        weather_configured: false,
        model: 'unavailable',
      }
    }
  },

  history: async (): Promise<ChatHistoryItem[]> => {
    const res = await api.get('/chat/history')
    return z.array(chatHistoryItemSchema).parse(res.data)
  },

  clearHistory: async (): Promise<{ deleted: number; message: string }> => {
    const res = await api.delete('/chat/history')
    return res.data
  },

  planTrip: async (payload: {
    message: string
    history?: Array<{ role: 'user' | 'assistant'; content: string }>
    previousInteractionId?: string | null
    currentPlan?: StructuredTravelPlan | null
  }): Promise<ChatResponsePayload> => {
    const res = await api.post('/chat/message', {
      message: payload.message,
      history: payload.history ?? [],
      previous_interaction_id: payload.previousInteractionId ?? null,
      current_plan: payload.currentPlan ?? null,
    })
    return chatApiResponseSchema.parse(res.data)
  },
}

export const tripApi = {
  list: async (): Promise<Trip[]> => (await api.get('/trips/')).data,
  create: async (input: Omit<Trip, 'id'>): Promise<Trip> =>
    (await api.post('/trips/create', input)).data,
  toggleStatus: async (id: string, currentStatus: Trip['status']): Promise<Trip> => {
    const nextStatus = currentStatus === 'upcoming' ? 'completed' : 'upcoming'
    return (await api.patch(`/trips/${id}/status`, { status: nextStatus })).data
  },
  remove: async (id: string): Promise<void> => {
    await api.delete(`/trips/${id}`)
  },
}

export const exploreApi = {
  lookupPlace: async (q: string, origin?: string): Promise<ExplorePlaceResponse> => {
    const res = await api.get('/explore/place', {
      params: { q, ...(origin ? { origin } : {}) },
    })
    return explorePlaceResponseSchema.parse(res.data)
  },
}

export const itineraryApi = {
  list: async (): Promise<SavedItineraryRecord[]> => (await api.get('/itineraries/')).data,
  save: async (payload: {
    destination: string
    start_date: string
    days: Day[]
  }): Promise<SavedItineraryRecord> => (await api.post('/itineraries/', payload)).data,
  remove: async (id: string): Promise<void> => {
    await api.delete(`/itineraries/${id}`)
  },
}

export const budgetApi = {
  list: async (): Promise<SavedBudgetRecord[]> => (await api.get('/budgets/')).data,
  save: async (payload: {
    destination: string
    travelers: number
    days: number
    budget_limit: number
    transport: number
    stay: number
    food: number
    activities: number
    misc: number
  }): Promise<SavedBudgetRecord> => (await api.post('/budgets/', payload)).data,
  remove: async (id: string): Promise<void> => {
    await api.delete(`/budgets/${id}`)
  },
}

export const dbApi = {
  status: async (): Promise<DatabaseStatus> => (await api.get('/db/status')).data,
}

export type { ChatMessage }
