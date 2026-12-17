import { useEffect, useState } from 'react'
import { useLocation, useSearchParams } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { motion } from 'framer-motion'
import {
  Trash2,
  ArrowUp,
  ArrowDown,
  Plus,
  Printer,
  Pencil,
  Check,
  X,
  BookmarkPlus,
  Share2,
} from 'lucide-react'
import { DestinationImage } from '../components/DestinationImage'
import { DESTINATIONS, findDestinationByName } from '../data/destinations'
import { itineraryApi, tripApi } from '../services/api'
import type { Activity, Day, SavedItineraryRecord, StructuredTravelPlan } from '../types'
import { useUI } from '../store/ui'

function buildDaysFromAiPlan(plan: StructuredTravelPlan, startDate: string): Day[] {
  const baseTime = new Date(startDate).getTime()
  return plan.itinerary.map((d, i) => ({
    day: d.day,
    date: Number.isNaN(baseTime)
      ? `Day ${d.day}`
      : new Date(baseTime + i * 864e5).toDateString(),
    activities: d.activities.map(a => ({
      id: crypto.randomUUID(),
      name: `${a.time}: ${a.place}`,
      hours: a.duration_hours,
      cost: Math.round(a.estimated_cost),
    })),
  }))
}

function buildDaysForDestination(destName: string, startDate: string, count: number): Day[] {
  const matched = findDestinationByName(destName)
  const baseTime = new Date(startDate).getTime()
  return Array.from({ length: count }, (_, i) => {
    const templateDay = matched?.sampleDays[i % matched.sampleDays.length]
    const activities: Activity[] = templateDay
      ? templateDay.activities.map(a => ({
          id: crypto.randomUUID(),
          name: a.name,
          hours: a.hours,
          cost: a.cost,
        }))
      : []
    return {
      day: i + 1,
      date: Number.isNaN(baseTime)
        ? `Day ${i + 1}`
        : new Date(baseTime + i * 864e5).toDateString(),
      activities,
    }
  })
}

export default function ItineraryPage() {
  const location = useLocation()
  const aiPlan = (location.state as { aiPlan?: StructuredTravelPlan } | null)?.aiPlan
  const [sp] = useSearchParams()
  const initialDest = aiPlan?.destination ?? sp.get('dest') ?? 'Ooty'
  const initialStart = aiPlan?.extracted_preferences.start_date ?? '2027-01-10'
  const initialDaysCount = aiPlan?.duration_days ?? 2
  const [dest, setDest] = useState(initialDest)
  const [start, setStart] = useState(initialStart)
  const [n, setN] = useState(initialDaysCount)
  const [days, setDays] = useState<Day[]>(() =>
    aiPlan
      ? buildDaysFromAiPlan(aiPlan, initialStart)
      : buildDaysForDestination(initialDest, initialStart, initialDaysCount),
  )

  // Inline add & edit state per day/activity
  const [addingDay, setAddingDay] = useState<number | null>(null)
  const [newAct, setNewAct] = useState({ name: '', hours: '2', cost: '500' })
  const [editing, setEditing] = useState<{ dayIdx: number; actId: string } | null>(null)
  const [editAct, setEditAct] = useState({ name: '', hours: '1', cost: '0' })

  const notify = useUI(s => s.notify)
  const qc = useQueryClient()
  const matchedDest = findDestinationByName(dest)

  const { data: savedItineraries } = useQuery({
    queryKey: ['itineraries'],
    queryFn: itineraryApi.list,
  })

  useEffect(() => {
    const qDest = sp.get('dest')
    if (qDest) {
      setDest(qDest)
      setDays(buildDaysForDestination(qDest, start, n))
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sp])

  const generate = (targetDest = dest, dayCount = n) => {
    if (!targetDest.trim() || !start) return notify('Enter destination and start date')
    const clampedDays = Math.min(14, Math.max(1, dayCount))
    setN(clampedDays)
    setDays(buildDaysForDestination(targetDest, start, clampedDays))
    setAddingDay(null)
    setEditing(null)
  }

  const selectPreset = (name: string) => {
    setDest(name)
    generate(name, n)
  }

  const upd = (i: number, f: (d: Day) => Day) =>
    setDays(p => p.map((d, k) => (k === i ? f(d) : d)))

  const submitAdd = (i: number) => {
    const trimmed = newAct.name.trim()
    if (!trimmed) return notify('Please enter an activity name')
    upd(i, d => ({
      ...d,
      activities: [
        ...d.activities,
        {
          id: crypto.randomUUID(),
          name: trimmed,
          hours: Math.max(0.5, Number(newAct.hours) || 1),
          cost: Math.max(0, Number(newAct.cost) || 0),
        },
      ],
    }))
    setNewAct({ name: '', hours: '2', cost: '500' })
    setAddingDay(null)
    notify('Activity added')
  }

  const startEdit = (dayIdx: number, act: Activity) => {
    setEditing({ dayIdx, actId: act.id })
    setEditAct({ name: act.name, hours: String(act.hours), cost: String(act.cost) })
  }

  const saveEdit = () => {
    if (!editing) return
    const trimmed = editAct.name.trim()
    if (!trimmed) return notify('Activity name cannot be empty')
    upd(editing.dayIdx, d => ({
      ...d,
      activities: d.activities.map(a =>
        a.id === editing.actId
          ? {
              ...a,
              name: trimmed,
              hours: Math.max(0.5, Number(editAct.hours) || 1),
              cost: Math.max(0, Number(editAct.cost) || 0),
            }
          : a,
      ),
    }))
    setEditing(null)
    notify('Activity updated')
  }

  const move = (i: number, j: number, dir: number) =>
    upd(i, d => {
      const a = [...d.activities]
      const t = j + dir
      if (t < 0 || t >= a.length) return d
      ;[a[j], a[t]] = [a[t], a[j]]
      return { ...d, activities: a }
    })

  const totalHours = days.reduce(
    (sum, d) => sum + d.activities.reduce((s, a) => s + a.hours, 0),
    0,
  )
  const totalEstimatedCost = days.reduce(
    (sum, d) => sum + d.activities.reduce((s, a) => s + a.cost, 0),
    0,
  )

  const saveToDashboard = async () => {
    if (!dest.trim() || !start) return notify('Enter destination and start date first')
    const endMs = new Date(start).getTime() + Math.max(0, days.length - 1) * 864e5
    const endDate = Number.isNaN(endMs) ? start : new Date(endMs).toISOString().slice(0, 10)
    await Promise.all([
      itineraryApi.save({ destination: dest.trim(), start_date: start, days }),
      tripApi.create({
        destination: dest.trim(),
        start,
        end: endDate,
        travelers: 2,
        budget: totalEstimatedCost || (matchedDest?.estimatedDailyBudget ?? 4000) * days.length,
        status: 'upcoming',
        image: matchedDest?.image,
        notes: `${days.length}-day itinerary (${days.reduce((c, d) => c + d.activities.length, 0)} activities)`,
      }),
    ])
    qc.invalidateQueries({ queryKey: ['itineraries'] })
    qc.invalidateQueries({ queryKey: ['trips'] })
    notify(`Saved ${dest} itinerary & trip to database`)
  }

  const loadSavedItinerary = (rec: SavedItineraryRecord) => {
    setDest(rec.destination)
    setStart(rec.start_date)
    setN(rec.days_count)
    setDays(rec.days)
    notify(`Loaded saved ${rec.destination} itinerary`)
  }

  const deleteSavedItinerary = async (id: string) => {
    await itineraryApi.remove(id)
    qc.invalidateQueries({ queryKey: ['itineraries'] })
    notify('Saved itinerary deleted')
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold">Itinerary Planner</h1>
          <p className="text-sm text-muted">
            Build, reorder, edit, and export day-wise travel schedules.
          </p>
        </div>
        <div className="no-print flex flex-wrap gap-1.5">
          {DESTINATIONS.map(d => (
            <button
              key={d.id}
              type="button"
              onClick={() => selectPreset(d.name)}
              className={`rounded-full border px-3 py-1 text-xs font-semibold transition ${
                dest.toLowerCase() === d.name.toLowerCase()
                  ? 'border-primary bg-primary text-white'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              {d.name}
            </button>
          ))}
        </div>
      </div>

      <div className="card no-print grid gap-3 md:grid-cols-4">
        <label className="text-xs font-semibold text-muted">
          Destination
          <input
            className="input mt-1 text-sm text-slate-800"
            aria-label="Destination"
            placeholder="Destination"
            value={dest}
            onChange={e => setDest(e.target.value)}
          />
        </label>
        <label className="text-xs font-semibold text-muted">
          Start date
          <input
            className="input mt-1 text-sm text-slate-800"
            aria-label="Start date"
            type="date"
            value={start}
            onChange={e => setStart(e.target.value)}
          />
        </label>
        <label className="text-xs font-semibold text-muted">
          Days
          <input
            className="input mt-1 text-sm text-slate-800"
            aria-label="Days"
            type="number"
            min={1}
            max={14}
            value={n}
            onChange={e => setN(+e.target.value)}
          />
        </label>
        <div className="flex items-end">
          <button type="button" className="btn w-full justify-center" onClick={() => generate()}>
            Generate itinerary
          </button>
        </div>
      </div>

      {matchedDest && (
        <div className="card grid overflow-hidden p-0 md:grid-cols-3">
          <DestinationImage
            src={matchedDest.image}
            alt={`${matchedDest.name}, ${matchedDest.region}`}
            label={matchedDest.name}
            gradient={matchedDest.fallbackGradient}
            aspectClass="aspect-video md:aspect-auto md:h-full"
          />
          <div className="flex flex-col justify-between p-5 md:col-span-2">
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-xl font-bold">
                  {matchedDest.name} · {matchedDest.region}
                </h2>
                <span className="rounded-full bg-sky-50 px-3 py-0.5 text-xs font-semibold text-primary">
                  Best season: {matchedDest.bestTime}
                </span>
              </div>
              <p className="mt-1 text-sm text-slate-600">{matchedDest.summary}</p>
            </div>
            <div className="mt-4 flex flex-wrap gap-4 text-sm">
              <div className="rounded-xl bg-surface px-3 py-2">
                <span className="text-muted">Planned Days: </span>
                <b>{days.length}</b>
              </div>
              <div className="rounded-xl bg-surface px-3 py-2">
                <span className="text-muted">Total Hours: </span>
                <b>{totalHours}h</b>
              </div>
              <div className="rounded-xl bg-surface px-3 py-2">
                <span className="text-muted">Estimated Activity Cost: </span>
                <b>₹{totalEstimatedCost.toLocaleString()}</b>
              </div>
            </div>
          </div>
        </div>
      )}

      {days.length > 0 && (
        <div className="no-print grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
          <button type="button" className="btn" onClick={() => window.print()}>
            <Printer size={16} />
            Download PDF
          </button>
          <button
            type="button"
            className="btn bg-emerald-600 hover:bg-emerald-700"
            onClick={saveToDashboard}
          >
            <BookmarkPlus size={16} />
            Save to DB
          </button>
          <button
            type="button"
            className="col-span-2 inline-flex min-h-[40px] items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 sm:col-span-1"
            onClick={() => {
              navigator.clipboard?.writeText(window.location.href)
              notify('Itinerary link copied')
            }}
          >
            <Share2 size={16} />
            Share
          </button>
        </div>
      )}

      {days.map((d, i) => (
        <motion.div
          key={d.day}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.2 }}
          className="card border-l-4 border-l-primary"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-bold">
              Day {d.day} · {d.date} · {dest}
            </h3>
            <span className="text-xs font-semibold text-muted">
              ₹{d.activities.reduce((s, a) => s + a.cost, 0).toLocaleString()} est.
            </span>
          </div>

          {d.activities.length === 0 ? (
            <p className="my-3 text-sm text-muted">
              No activities added for Day {d.day} yet.
            </p>
          ) : (
            <ul className="my-3 space-y-2">
              {d.activities.map((a, j) => {
                const isEditing = editing?.dayIdx === i && editing.actId === a.id
                return (
                  <li
                    key={a.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-surface px-3 py-2"
                  >
                    {isEditing ? (
                      <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:flex-1 sm:flex-wrap sm:items-center">
                        <input
                          aria-label="Edit activity name"
                          className="input col-span-2 text-sm sm:flex-1"
                          value={editAct.name}
                          onChange={e => setEditAct({ ...editAct, name: e.target.value })}
                        />
                        <input
                          aria-label="Edit hours"
                          type="number"
                          min={0.5}
                          step={0.5}
                          className="input w-full text-sm sm:w-20"
                          value={editAct.hours}
                          onChange={e => setEditAct({ ...editAct, hours: e.target.value })}
                        />
                        <input
                          aria-label="Edit cost"
                          type="number"
                          min={0}
                          className="input w-full text-sm sm:w-24"
                          value={editAct.cost}
                          onChange={e => setEditAct({ ...editAct, cost: e.target.value })}
                        />
                        <div className="col-span-2 flex gap-2 sm:col-span-1">
                          <button
                            type="button"
                            aria-label="Save activity"
                            className="flex-1 rounded-lg bg-emerald-600 p-2 text-white hover:bg-emerald-700 sm:flex-none"
                            onClick={saveEdit}
                          >
                            <Check size={14} className="mx-auto" />
                          </button>
                          <button
                            type="button"
                            aria-label="Cancel edit"
                            className="flex-1 rounded-lg border border-slate-200 bg-white p-2 text-slate-600 sm:flex-none"
                            onClick={() => setEditing(null)}
                          >
                            <X size={14} className="mx-auto" />
                          </button>
                        </div>
                      </div>
                    ) : (
                      <>
                        <div>
                          <span className="font-medium">{a.name}</span>{' '}
                          <span className="text-sm text-muted">
                            · {a.hours}h · ₹{a.cost.toLocaleString()}
                          </span>
                        </div>
                        <div className="no-print flex items-center gap-1.5">
                          <button
                            type="button"
                            aria-label="Edit activity"
                            className="rounded-lg p-1 text-slate-600 hover:bg-white hover:text-primary"
                            onClick={() => startEdit(i, a)}
                          >
                            <Pencil size={14} />
                          </button>
                          <button
                            type="button"
                            aria-label="Move up"
                            className="rounded-lg p-1 text-slate-600 hover:bg-white hover:text-primary"
                            onClick={() => move(i, j, -1)}
                          >
                            <ArrowUp size={14} />
                          </button>
                          <button
                            type="button"
                            aria-label="Move down"
                            className="rounded-lg p-1 text-slate-600 hover:bg-white hover:text-primary"
                            onClick={() => move(i, j, 1)}
                          >
                            <ArrowDown size={14} />
                          </button>
                          <button
                            type="button"
                            aria-label="Delete"
                            className="rounded-lg p-1 text-red-600 hover:bg-red-50"
                            onClick={() => {
                              upd(i, x => ({
                                ...x,
                                activities: x.activities.filter(y => y.id !== a.id),
                              }))
                              notify('Activity removed')
                            }}
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </>
                    )}
                  </li>
                )
              })}
            </ul>
          )}

          {addingDay === i ? (
            <div className="no-print mt-2 grid grid-cols-2 gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3 sm:flex sm:flex-wrap sm:items-center">
              <input
                aria-label="New activity name"
                placeholder="Activity name (e.g., Sunset viewpoint)"
                className="input col-span-2 text-sm sm:flex-1"
                value={newAct.name}
                onChange={e => setNewAct({ ...newAct, name: e.target.value })}
              />
              <input
                aria-label="Duration in hours"
                type="number"
                min={0.5}
                step={0.5}
                placeholder="Hours"
                className="input w-full text-sm sm:w-24"
                value={newAct.hours}
                onChange={e => setNewAct({ ...newAct, hours: e.target.value })}
              />
              <input
                aria-label="Estimated cost in INR"
                type="number"
                min={0}
                placeholder="Cost ₹"
                className="input w-full text-sm sm:w-28"
                value={newAct.cost}
                onChange={e => setNewAct({ ...newAct, cost: e.target.value })}
              />
              <button type="button" className="btn py-1.5 text-sm" onClick={() => submitAdd(i)}>
                Save
              </button>
              <button
                type="button"
                className="min-h-[40px] rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-sm text-slate-600"
                onClick={() => setAddingDay(null)}
              >
                Cancel
              </button>
            </div>
          ) : (
            <button
              type="button"
              className="btn no-print mt-1 py-1.5 text-sm"
              onClick={() => {
                setAddingDay(i)
                setNewAct({ name: '', hours: '2', cost: '500' })
              }}
            >
              <Plus size={14} />
              Add activity
            </button>
          )}
        </motion.div>
      ))}

      {(savedItineraries?.length ?? 0) > 0 && (
        <section className="card no-print space-y-3">
          <h2 className="text-lg font-bold">Saved Itineraries in Database</h2>
          <div className="grid gap-3 md:grid-cols-2">
            {savedItineraries?.map(rec => (
              <div
                key={rec.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-surface p-3 text-sm"
              >
                <div>
                  <b>{rec.destination}</b>
                  <p className="text-xs text-muted">
                    {rec.start_date} · {rec.days_count} days · ₹{rec.total_cost.toLocaleString()}
                  </p>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    className="btn py-1 text-xs"
                    onClick={() => loadSavedItinerary(rec)}
                  >
                    Load
                  </button>
                  <button
                    type="button"
                    className="rounded-xl bg-red-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-red-700"
                    onClick={() => deleteSavedItinerary(rec.id)}
                  >
                    Delete
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  )
}
