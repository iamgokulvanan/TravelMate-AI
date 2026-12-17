import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import { Plus, CheckCircle2, Clock } from 'lucide-react'
import { DestinationImage } from '../components/DestinationImage'
import { DESTINATIONS, findDestinationByName } from '../data/destinations'
import { tripApi } from '../services/api'
import { useUI } from '../store/ui'
import type { Trip } from '../types'

export default function DashboardPage() {
  const { data, isLoading, error } = useQuery({ queryKey: ['trips'], queryFn: tripApi.list })
  const qc = useQueryClient()
  const { user, notify } = useUI()

  const [showAdd, setShowAdd] = useState(false)
  const [form, setForm] = useState({
    destination: 'Ooty',
    start: '2027-03-10',
    end: '2027-03-14',
    travelers: 2,
    budget: 22000,
  })

  const del = async (id: string) => {
    await tripApi.remove(id)
    qc.invalidateQueries({ queryKey: ['trips'] })
    notify('Trip deleted')
  }

  const toggleStatus = async (trip: Trip) => {
    await tripApi.toggleStatus(trip.id, trip.status)
    qc.invalidateQueries({ queryKey: ['trips'] })
    notify('Trip status updated')
  }

  const addTrip = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!form.destination.trim()) return notify('Enter a destination')
    await tripApi.create({
      destination: form.destination.trim(),
      start: form.start,
      end: form.end,
      travelers: Math.max(1, form.travelers),
      budget: Math.max(0, form.budget),
      status: 'upcoming',
    })
    qc.invalidateQueries({ queryKey: ['trips'] })
    setShowAdd(false)
    notify(`Saved ${form.destination} to your trips`)
  }

  if (isLoading) return <div className="card h-32 animate-pulse" />
  if (error)
    return (
      <p role="alert" className="card text-red-600">
        {error.message}
      </p>
    )

  const totalTrips = data?.length ?? 0
  const upcomingCount = data?.filter(t => t.status === 'upcoming').length ?? 0
  const completedCount = data?.filter(t => t.status === 'completed').length ?? 0
  const totalBudget = data?.reduce((sum, t) => sum + t.budget, 0) ?? 0

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold">Hi {user?.name}</h1>
          <p className="text-sm text-muted">
            Manage your saved trips, upcoming plans, and travel budget overview.
          </p>
        </div>
        <button type="button" className="btn" onClick={() => setShowAdd(s => !s)}>
          <Plus size={16} />
          {showAdd ? 'Close form' : 'Add trip'}
        </button>
      </div>

      {showAdd && (
        <form onSubmit={addTrip} className="card grid gap-3 sm:grid-cols-2 md:grid-cols-6">
          <label className="text-xs font-semibold text-muted md:col-span-2">
            Destination
            <input
              list="destination-suggestions"
              className="input mt-1 text-sm text-slate-800"
              placeholder="Enter any destination"
              value={form.destination}
              onChange={e => setForm({ ...form, destination: e.target.value })}
            />
            <datalist id="destination-suggestions">
              {DESTINATIONS.map(d => (
                <option key={d.id} value={d.name} />
              ))}
            </datalist>
          </label>
          <label className="text-xs font-semibold text-muted">
            Start date
            <input
              type="date"
              className="input mt-1 text-sm text-slate-800"
              value={form.start}
              onChange={e => setForm({ ...form, start: e.target.value })}
            />
          </label>
          <label className="text-xs font-semibold text-muted">
            End date
            <input
              type="date"
              className="input mt-1 text-sm text-slate-800"
              value={form.end}
              onChange={e => setForm({ ...form, end: e.target.value })}
            />
          </label>
          <label className="text-xs font-semibold text-muted">
            Travelers
            <input
              type="number"
              min={1}
              className="input mt-1 text-sm text-slate-800"
              value={form.travelers}
              onChange={e => setForm({ ...form, travelers: Number(e.target.value) || 1 })}
            />
          </label>
          <label className="text-xs font-semibold text-muted">
            Budget (₹)
            <input
              type="number"
              min={0}
              className="input mt-1 text-sm text-slate-800"
              value={form.budget}
              onChange={e => setForm({ ...form, budget: Number(e.target.value) || 0 })}
            />
          </label>
          <div className="sm:col-span-2 md:col-span-6">
            <button type="submit" className="btn">
              Save trip
            </button>
          </div>
        </form>
      )}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="card">
          <p className="text-sm text-muted">Total trips</p>
          <p className="text-2xl font-bold text-navy">{totalTrips}</p>
        </div>
        <div className="card">
          <p className="text-sm text-muted">Upcoming</p>
          <p className="text-2xl font-bold text-primary">{upcomingCount}</p>
        </div>
        <div className="card">
          <p className="text-sm text-muted">Completed</p>
          <p className="text-2xl font-bold text-emerald-600">{completedCount}</p>
        </div>
        <div className="card">
          <p className="text-sm text-muted">Planned budget</p>
          <p className="text-2xl font-bold text-navy">₹{totalBudget.toLocaleString()}</p>
        </div>
      </div>

      {!data?.length && (
        <div className="card flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-muted">
            No trips saved yet. Generate one in the{' '}
            <Link className="font-semibold text-primary hover:underline" to="/chat">
              AI Chatbot
            </Link>{' '}
            or{' '}
            <Link className="font-semibold text-primary hover:underline" to="/itinerary">
              Itinerary Planner
            </Link>
            .
          </p>
        </div>
      )}

      <div className="grid gap-4 md:grid-cols-2">
        {data?.map((t, idx) => {
          const destMeta = findDestinationByName(t.destination)
          const img = t.image ?? destMeta?.image ?? '/images/hero-travel.jpg'
          return (
            <motion.article
              key={t.id}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.2, delay: idx * 0.04 }}
              className="card flex flex-col overflow-hidden p-0 sm:flex-row"
            >
              <DestinationImage
                src={img}
                alt={t.destination}
                label={t.destination}
                gradient={destMeta?.fallbackGradient}
                aspectClass="aspect-video sm:aspect-auto sm:w-44 shrink-0"
              />
              <div className="flex flex-1 flex-col justify-between p-4">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="text-lg font-bold">{t.destination}</h2>
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                        t.status === 'completed'
                          ? 'bg-emerald-50 text-emerald-700'
                          : 'bg-sky-50 text-primary'
                      }`}
                    >
                      {t.status === 'completed' ? (
                        <CheckCircle2 size={12} />
                      ) : (
                        <Clock size={12} />
                      )}
                      {t.status}
                    </span>
                  </div>
                  <p className="mt-1 text-sm text-slate-600">
                    {t.start} → {t.end} · {t.travelers} travelers · ₹{t.budget.toLocaleString()}
                  </p>
                  {t.notes && <p className="mt-1 text-xs text-muted">{t.notes}</p>}
                </div>

                <div className="mt-3 flex flex-wrap gap-2">
                  <Link
                    className="btn py-1.5 text-xs"
                    to={`/itinerary?dest=${encodeURIComponent(t.destination)}`}
                  >
                    View / Edit
                  </Link>
                  <button
                    type="button"
                    className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    onClick={() => toggleStatus(t)}
                  >
                    Mark {t.status === 'upcoming' ? 'completed' : 'upcoming'}
                  </button>
                  <button
                    type="button"
                    className="rounded-xl bg-red-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-700"
                    onClick={() => del(t.id)}
                  >
                    Delete
                  </button>
                </div>
              </div>
            </motion.article>
          )
        })}
      </div>
    </div>
  )
}
