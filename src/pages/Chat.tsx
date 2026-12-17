import { useEffect, useRef, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import {
  Send,
  RotateCcw,
  Plus,
  History,
  Trash2,
  Wifi,
  WifiOff,
  MapPin,
  CloudSun,
  Compass,
  ExternalLink,
} from 'lucide-react'
import { DestinationImage } from '../components/DestinationImage'
import { TravelPlanCard } from '../components/chat/TravelPlanCard'
import { chatApi, exploreApi } from '../services/api'
import { useUI } from '../store/ui'
import type { ChatMessage, ExplorePlaceResponse, StructuredTravelPlan } from '../types'

const suggestedPrompts = [
  'Plan a 3-day trip to Ooty from Coimbatore. Budget ₹5,000 for 2 people.',
  'I want to visit Kerala with my family for 5 days.',
  'Plan a solo trip to Manali for 7 days.',
  'I want to travel from Coimbatore to Goa with 4 friends.',
  'Plan a honeymoon trip to Bali for 6 days.',
  'Change my budget to ₹8,000',
  'Add more sightseeing places',
  'Make it a family trip',
]

const formatTime = (iso?: string) => {
  const date = iso ? new Date(iso) : new Date()
  return Number.isNaN(date.getTime())
    ? new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    : date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
}

export default function ChatPage() {
  const qc = useQueryClient()
  const nav = useNavigate()
  const notify = useUI(s => s.notify)

  const [msgs, setMsgs] = useState<ChatMessage[]>([])
  const [text, setText] = useState('')
  const [last, setLast] = useState('')
  const [interactionId, setInteractionId] = useState<string | null>(null)
  const [showHistory, setShowHistory] = useState(false)
  const [hydratedHistory, setHydratedHistory] = useState(false)
  const [placeLookup, setPlaceLookup] = useState<ExplorePlaceResponse | null>(null)

  const inputRef = useRef<HTMLTextAreaElement | null>(null)
  const endRef = useRef<HTMLDivElement | null>(null)

  const { data: statusData } = useQuery({
    queryKey: ['chat-status'],
    queryFn: chatApi.status,
    staleTime: 30_000,
  })

  const {
    data: savedHistory,
    isLoading: historyLoading,
    refetch: refetchHistory,
  } = useQuery({
    queryKey: ['chat-history'],
    queryFn: chatApi.history,
  })

  useEffect(() => {
    if (!hydratedHistory && savedHistory) {
      setMsgs(
        savedHistory.map(h => ({
          id: h.id,
          role: h.role,
          text: h.text,
          at: formatTime(h.created_at),
          plan: h.plan ?? undefined,
          live_map: h.live_map ?? undefined,
          live_weather: h.live_weather ?? undefined,
          warnings: h.warnings,
        })),
      )
      const lastInteraction = [...savedHistory]
        .reverse()
        .find(h => h.interaction_id)?.interaction_id
      if (lastInteraction) setInteractionId(lastInteraction)
      setHydratedHistory(true)
    }
  }, [savedHistory, hydratedHistory])

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [msgs, placeLookup])

  const activePlan: StructuredTravelPlan | null =
    [...msgs].reverse().find(msg => msg.role === 'ai' && msg.plan)?.plan ?? null

  const clearMutation = useMutation({
    mutationFn: chatApi.clearHistory,
    onSuccess: () => {
      setMsgs([])
      setInteractionId(null)
      setPlaceLookup(null)
      qc.setQueryData(['chat-history'], [])
      notify('Chat history cleared')
    },
    onError: e => notify(e.message),
  })

  const m = useMutation({
    mutationFn: (prompt: string) => {
      const history = msgs
        .filter(msg => !msg.error)
        .map(msg => ({
          role: (msg.role === 'user' ? 'user' : 'assistant') as 'user' | 'assistant',
          content: msg.plan
            ? `${msg.plan.assistant_message} (Destination: ${msg.plan.destination ?? 'unspecified'}, Days: ${msg.plan.duration_days}, Travelers: ${msg.plan.travelers}, Budget: ${msg.plan.estimated_budget} ${msg.plan.currency})`
            : msg.text,
        }))

      return chatApi.planTrip({
        message: prompt,
        history,
        previousInteractionId: interactionId,
        currentPlan: activePlan,
      })
    },
    onSuccess: res => {
      setPlaceLookup(null)
      if (res.interaction_id) setInteractionId(res.interaction_id)
      setMsgs(p => [
        ...p,
        {
          id: crypto.randomUUID(),
          role: 'ai',
          text: res.plan.assistant_message,
          modelName: res.model,
          plan: res.plan,
          live_map: res.live_map,
          live_weather: res.live_weather,
          warnings: res.warnings,
          at: formatTime(),
        },
      ])
      refetchHistory()
    },
    onError: async (e, prompt) => {
      setMsgs(p => [
        ...p,
        {
          id: crypto.randomUUID(),
          role: 'ai',
          text: e.message,
          at: formatTime(),
          error: true,
        },
      ])
      // Also resolve real location details via backend Explore API so any typed location shows exact coordinates/weather/map
      try {
        const lookup = await exploreApi.lookupPlace(prompt)
        if (lookup.live_map) setPlaceLookup(lookup)
      } catch {
        // Ignore if backend is offline
      }
    },
  })

  const send = (t: string) => {
    const trimmed = t.trim()
    if (!trimmed || m.isPending) return
    setLast(trimmed)
    setPlaceLookup(null)
    setMsgs(p => [...p, { id: crypto.randomUUID(), role: 'user', text: trimmed, at: formatTime() }])
    setText('')
    m.mutate(trimmed)
  }

  const handleModifyPrompt = (starter: string) => {
    setText(starter)
    inputRef.current?.focus()
  }

  const backendReady = Boolean(statusData?.backend_reachable && statusData?.ai_configured)

  return (
    <div className="card flex h-[calc(100dvh-5.25rem)] flex-col p-3 sm:h-[calc(100dvh-7rem)] sm:p-5">
      {/* Header */}
      <div className="mb-2 flex flex-col gap-2 border-b border-slate-100 pb-2.5 sm:mb-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:pb-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-xl font-bold">AI Travel Chatbot</h1>
            <span
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                statusData?.backend_reachable
                  ? 'bg-emerald-50 text-emerald-700'
                  : 'bg-amber-50 text-amber-800'
              }`}
            >
              {statusData?.backend_reachable ? <Wifi size={12} /> : <WifiOff size={12} />}
              {backendReady
                ? `Gemini AI · ${statusData?.model}`
                : statusData?.backend_reachable
                  ? 'Connected · Live Location Planner'
                  : 'Backend Offline'}
            </span>
          </div>
          <p className="mt-0.5 text-xs text-muted">
            Enter any destination or travel request to receive real location details, itinerary, and budget estimates.
          </p>
        </div>

        <div className="no-print grid grid-cols-3 gap-1.5 sm:flex sm:flex-wrap sm:items-center sm:gap-2">
          <button
            type="button"
            onClick={() => {
              setShowHistory(v => !v)
              refetchHistory()
            }}
            className={`inline-flex min-h-[38px] items-center justify-center gap-1 rounded-xl border px-2 py-1.5 text-xs font-semibold transition sm:px-3 ${
              showHistory
                ? 'border-primary bg-sky-50 text-primary'
                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            <History size={14} />
            <span className="truncate">History ({savedHistory?.length ?? 0})</span>
          </button>

          <button
            type="button"
            disabled={clearMutation.isPending || (!msgs.length && !(savedHistory?.length ?? 0))}
            onClick={() => clearMutation.mutate()}
            className="inline-flex min-h-[38px] items-center justify-center gap-1 rounded-xl border border-red-200 bg-white px-2 py-1.5 text-xs font-semibold text-red-600 transition hover:bg-red-50 disabled:opacity-50 sm:px-3"
          >
            <Trash2 size={14} />
            <span className="truncate">{clearMutation.isPending ? 'Clearing…' : 'Clear'}</span>
          </button>

          <button
            type="button"
            className="btn min-h-[38px] px-2.5 py-1.5 text-xs sm:px-4 sm:text-sm"
            onClick={() => {
              setMsgs([])
              setInteractionId(null)
              setPlaceLookup(null)
            }}
          >
            <Plus size={15} />
            <span>New chat</span>
          </button>
        </div>
      </div>

      {/* Chat History Panel */}
      {showHistory && (
        <div className="mb-3 max-h-52 overflow-y-auto rounded-2xl border border-slate-200 bg-surface p-3">
          <div className="mb-2 flex items-center justify-between">
            <h2 className="text-xs font-bold uppercase tracking-wide text-navy">
              Saved Chat History
            </h2>
            <button
              type="button"
              className="text-xs font-semibold text-primary hover:underline"
              onClick={() => setShowHistory(false)}
            >
              Close
            </button>
          </div>
          {historyLoading ? (
            <p className="text-xs text-muted">Loading saved chat history…</p>
          ) : !savedHistory?.length ? (
            <p className="text-xs text-muted">No saved chat history yet.</p>
          ) : (
            <ul className="space-y-1.5 text-xs">
              {savedHistory.map(item => (
                <li
                  key={item.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-white px-3 py-2 shadow-sm"
                >
                  <div className="min-w-0 flex-1">
                    <span
                      className={`mr-2 rounded px-1.5 py-0.5 text-[10px] font-bold uppercase ${
                        item.role === 'user'
                          ? 'bg-sky-100 text-primary'
                          : 'bg-emerald-100 text-emerald-800'
                      }`}
                    >
                      {item.role}
                    </span>
                    <span className="text-slate-800">{item.text}</span>
                  </div>
                  <span className="shrink-0 text-[11px] text-muted">
                    {formatTime(item.created_at)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {/* Offline warning only if backend itself is unreachable */}
      {statusData && !statusData.backend_reachable && (
        <div className="mb-3 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
          FastAPI backend is unreachable. Start uvicorn to connect AI, Chat History, Maps, and Weather.
        </div>
      )}

      {/* Messages */}
      <div className="flex-1 space-y-4 overflow-y-auto pr-1" aria-live="polite">
        {!msgs.length && (
          <div className="space-y-3 py-4">
            <p className="text-sm text-muted">
              Ask about any destination worldwide or select a prompt below:
            </p>
            <div className="flex flex-wrap gap-2">
              {suggestedPrompts.slice(0, 5).map(p => (
                <button
                  key={p}
                  type="button"
                  className="rounded-full border border-slate-200 bg-white px-3 py-1.5 text-left text-sm transition hover:border-primary/40 hover:bg-sky-50"
                  onClick={() => send(p)}
                >
                  {p}
                </button>
              ))}
            </div>
          </div>
        )}

        {msgs.map(x => (
          <motion.div
            key={x.id}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.2 }}
            className={
              x.role === 'user'
                ? 'ml-auto max-w-[90%] rounded-2xl bg-primary px-3.5 py-2.5 text-sm text-white sm:max-w-[80%] sm:px-4'
                : x.error
                  ? 'w-full rounded-2xl border border-red-200 bg-red-50 px-3.5 py-3 text-sm text-red-700 sm:max-w-[90%] sm:px-4'
                  : 'w-full rounded-2xl bg-slate-100/90 p-3 sm:max-w-[96%] sm:p-4'
            }
          >
            {x.role === 'ai' && x.plan ? (
              <TravelPlanCard
                plan={x.plan}
                modelName={x.modelName ?? (backendReady ? statusData?.model : 'Live Location Planner')}
                liveMap={x.live_map}
                liveWeather={x.live_weather}
                onModifyPrompt={handleModifyPrompt}
                onQuickReply={send}
              />
            ) : (
              <p className="whitespace-pre-wrap">{x.text}</p>
            )}

            <div className="mt-2 flex flex-wrap items-center gap-2 text-xs opacity-75">
              <span>{x.at}</span>
              {x.error && (
                <button
                  type="button"
                  className="inline-flex items-center gap-1 underline"
                  onClick={() => send(last)}
                >
                  <RotateCcw size={12} /> Retry
                </button>
              )}
            </div>
          </motion.div>
        ))}

        {/* Exact Location Details card when geocoding succeeded even if Gemini key isn't set yet */}
        {placeLookup?.live_map && (
          <div className="max-w-[96%] overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            <div className="grid md:grid-cols-3">
              <DestinationImage
                src={placeLookup.live_map.image_url ?? '/images/hero-travel.jpg'}
                alt={placeLookup.live_map.destination_name}
                label={placeLookup.live_map.destination_name}
                aspectClass="aspect-video md:aspect-auto md:h-full"
              />
              <div className="space-y-2 p-4 text-xs md:col-span-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-base font-bold text-navy">
                    {placeLookup.live_map.destination_name}
                  </h3>
                  <span className="inline-flex items-center gap-1 rounded-full bg-sky-50 px-2.5 py-0.5 font-semibold text-primary">
                    <MapPin size={12} />
                    {placeLookup.live_map.lat.toFixed(4)}, {placeLookup.live_map.lng.toFixed(4)}
                  </span>
                </div>
                <p className="text-slate-600">{placeLookup.live_map.formatted_address}</p>
                {placeLookup.live_map.summary && (
                  <p className="text-slate-700">{placeLookup.live_map.summary}</p>
                )}
                {placeLookup.live_weather && (
                  <p className="inline-flex items-center gap-1.5 rounded-lg bg-sky-50 px-2.5 py-1 font-medium text-navy">
                    <CloudSun size={14} className="text-primary" />
                    {placeLookup.live_weather.temperature_c}°C · {placeLookup.live_weather.condition} ·
                    Humidity {placeLookup.live_weather.humidity}%
                  </p>
                )}
                <div className="flex flex-wrap gap-2 pt-1">
                  <button
                    type="button"
                    className="btn py-1.5 text-xs"
                    onClick={() =>
                      nav(
                        `/explore?q=${encodeURIComponent(placeLookup.live_map!.destination_name)}&fullmap=1`,
                      )
                    }
                  >
                    <Compass size={14} />
                    Open Full Map View
                  </button>
                  <a
                    href={placeLookup.live_map.google_maps_url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-1.5 font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    Google Maps <ExternalLink size={12} />
                  </a>
                </div>
              </div>
            </div>
          </div>
        )}

        {m.isPending && (
          <div className="flex w-fit items-center gap-2 rounded-2xl bg-slate-100 px-4 py-2.5 text-sm text-muted">
            <span className="flex gap-1" aria-hidden="true">
              <span className="h-2 w-2 animate-bounce rounded-full bg-primary [animation-delay:0ms]" />
              <span className="h-2 w-2 animate-bounce rounded-full bg-primary [animation-delay:150ms]" />
              <span className="h-2 w-2 animate-bounce rounded-full bg-primary [animation-delay:300ms]" />
            </span>
            <span>Generating personalized travel plan with Gemini AI…</span>
          </div>
        )}
        <div ref={endRef} />
      </div>

      {/* Prompt chips */}
      {msgs.length > 0 && (
        <div className="no-print mt-2 flex flex-wrap gap-1.5 pb-1">
          {suggestedPrompts.slice(activePlan ? 5 : 0, activePlan ? 8 : 4).map(p => (
            <button
              key={p}
              type="button"
              disabled={m.isPending}
              className="rounded-full border border-slate-200 px-3 py-1 text-xs text-slate-600 transition hover:bg-slate-50 disabled:opacity-50"
              onClick={() => send(p)}
            >
              {p}
            </button>
          ))}
        </div>
      )}

      {/* Input form */}
      <form
        className="no-print mt-2 flex gap-2"
        onSubmit={e => {
          e.preventDefault()
          send(text)
        }}
      >
        <textarea
          ref={inputRef}
          aria-label="Message"
          rows={2}
          placeholder="Type any location or travel request (e.g., Plan a 3-day trip to Munnar under ₹6,000)…"
          className="input resize-none"
          value={text}
          onChange={e => setText(e.target.value)}
          onKeyDown={e => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault()
              send(text)
            }
          }}
        />
        <button className="btn self-end" disabled={m.isPending || !text.trim()} aria-label="Send">
          <Send size={16} />
        </button>
      </form>
    </div>
  )
}
