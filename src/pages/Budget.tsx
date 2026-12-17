import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import {
  PieChart,
  Pie,
  Cell,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
} from 'recharts'
import { RotateCcw, BookmarkPlus, Trash2 } from 'lucide-react'
import { DESTINATIONS } from '../data/destinations'
import { budgetApi, tripApi } from '../services/api'
import { totalCost, perPerson, dailyAverage, remaining, isOverBudget } from '../utils/budget'
import { useUI } from '../store/ui'
import type { SavedBudgetRecord } from '../types'

const cats = ['transport', 'stay', 'food', 'activities', 'misc'] as const
const colors = ['#2563EB', '#38BDF8', '#16A34A', '#F59E0B', '#64748B']

const INITIAL_BUDGET = {
  travelers: 2,
  days: 3,
  limit: 15000,
  transport: 3000,
  stay: 5000,
  food: 2000,
  activities: 1500,
  misc: 500,
}

export default function BudgetPage() {
  const [destination, setDestination] = useState('Ooty')
  const [v, setV] = useState(INITIAL_BUDGET)
  const [saving, setSaving] = useState(false)
  const notify = useUI(s => s.notify)
  const qc = useQueryClient()

  const { data: savedBudgets } = useQuery({
    queryKey: ['budgets'],
    queryFn: budgetApi.list,
  })

  const total = totalCost(v)
  const data = cats.map(c => ({ name: c, value: v[c] }))
  const over = isOverBudget(v.limit, total)

  const applyPreset = (destName: string) => {
    setDestination(destName)
    const found = DESTINATIONS.find(d => d.name === destName)
    if (!found) return
    const base = found.estimatedDailyBudget * v.days * v.travelers
    setV(prev => ({
      ...prev,
      limit: Math.round(base * 1.1),
      transport: Math.round(base * 0.25),
      stay: Math.round(base * 0.35),
      food: Math.round(base * 0.2),
      activities: Math.round(base * 0.15),
      misc: Math.round(base * 0.05),
    }))
  }

  const saveBudget = async () => {
    setSaving(true)
    try {
      const start = '2027-02-01'
      const end = new Date(new Date(start).getTime() + Math.max(0, v.days - 1) * 864e5)
        .toISOString()
        .slice(0, 10)
      await Promise.all([
        budgetApi.save({
          destination,
          travelers: Math.max(1, v.travelers),
          days: Math.max(1, v.days),
          budget_limit: v.limit,
          transport: v.transport,
          stay: v.stay,
          food: v.food,
          activities: v.activities,
          misc: v.misc,
        }),
        tripApi.create({
          destination,
          start,
          end,
          travelers: Math.max(1, v.travelers),
          budget: total,
          status: 'upcoming',
          notes: `Budget plan · ₹${Math.round(perPerson(total, v.travelers)).toLocaleString()}/person`,
        }),
      ])
      qc.invalidateQueries({ queryKey: ['budgets'] })
      qc.invalidateQueries({ queryKey: ['trips'] })
      notify(`Saved ${destination} budget (₹${total.toLocaleString()}) to database`)
    } finally {
      setSaving(false)
    }
  }

  const loadSavedBudget = (b: SavedBudgetRecord) => {
    setDestination(b.destination)
    setV({
      travelers: b.travelers,
      days: b.days,
      limit: b.budget_limit,
      transport: b.transport,
      stay: b.stay,
      food: b.food,
      activities: b.activities,
      misc: b.misc,
    })
    notify(`Loaded saved ${b.destination} budget`)
  }

  const deleteSavedBudget = async (id: string) => {
    await budgetApi.remove(id)
    qc.invalidateQueries({ queryKey: ['budgets'] })
    notify('Saved budget deleted')
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold">Budget Planner</h1>
          <p className="text-sm text-muted">
            Adjust travelers, days, and expense categories with database persistence.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <label className="text-xs font-semibold text-muted">
            Preset:
            <select
              aria-label="Destination preset"
              className="input ml-2 inline-block w-auto py-1 text-sm text-slate-800"
              value={destination}
              onChange={e => applyPreset(e.target.value)}
            >
              {DESTINATIONS.map(d => (
                <option key={d.id} value={d.name}>
                  {d.name}
                </option>
              ))}
            </select>
          </label>
          <button
            type="button"
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            onClick={() => {
              setDestination('Ooty')
              setV(INITIAL_BUDGET)
              notify('Budget reset to defaults')
            }}
          >
            <RotateCcw size={14} />
            Reset
          </button>
        </div>
      </div>

      <div className="card grid gap-3 sm:grid-cols-2 md:grid-cols-4">
        {Object.entries(v).map(([k, val]) => (
          <label key={k} className="text-sm font-medium capitalize text-slate-700">
            {k === 'limit' ? 'Budget limit (₹)' : k}
            <input
              className="input mt-1"
              type="number"
              min={0}
              value={val}
              onChange={e => setV({ ...v, [k]: Math.max(0, Number(e.target.value) || 0) })}
            />
          </label>
        ))}
      </div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {(
          [
            ['Total', total],
            ['Per person', perPerson(total, v.travelers)],
            ['Daily avg', dailyAverage(total, v.days)],
            ['Remaining', remaining(v.limit, total)],
          ] as const
        ).map(([l, x]) => (
          <div key={l} className="card">
            <p className="text-sm text-muted">{l}</p>
            <p
              className={`text-2xl font-bold ${
                l === 'Remaining' && x < 0 ? 'text-red-600' : 'text-navy'
              }`}
            >
              ₹{Math.round(x).toLocaleString()}
            </p>
          </div>
        ))}
      </div>

      {over && (
        <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm font-medium text-red-700">
          Over budget by ₹{(total - v.limit).toLocaleString()}
        </p>
      )}

      <div className="grid gap-4 md:grid-cols-2">
        <div className="card flex h-72 min-w-0 flex-col sm:h-80">
          <h2 className="mb-2 text-sm font-bold text-slate-700">Expense Share by Category</h2>
          <div className="min-w-0 flex-1">
            <ResponsiveContainer>
              <PieChart>
                <Pie data={data} dataKey="value" nameKey="name" outerRadius="72%" label>
                  {data.map((_, i) => (
                    <Cell key={i} fill={colors[i]} />
                  ))}
                </Pie>
                <Tooltip formatter={value => `₹${Number(value).toLocaleString()}`} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>
        <div className="card flex h-72 min-w-0 flex-col sm:h-80">
          <h2 className="mb-2 text-sm font-bold text-slate-700">Category Cost Comparison (₹)</h2>
          <div className="min-w-0 flex-1">
            <ResponsiveContainer>
              <BarChart data={data}>
                <XAxis dataKey="name" />
                <YAxis />
                <Tooltip formatter={value => `₹${Number(value).toLocaleString()}`} />
                <Bar dataKey="value" fill="#2563EB" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      <button type="button" className="btn w-full sm:w-auto" disabled={saving} onClick={saveBudget}>
        <BookmarkPlus size={16} />
        {saving ? 'Saving…' : 'Save budget to Database'}
      </button>

      {(savedBudgets?.length ?? 0) > 0 && (
        <section className="card space-y-3">
          <h2 className="text-lg font-bold">Saved Budgets in Database</h2>
          <div className="grid gap-3 md:grid-cols-2">
            {savedBudgets?.map(b => (
              <div
                key={b.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-surface p-3 text-sm"
              >
                <div>
                  <b>{b.destination}</b>
                  <p className="text-xs text-muted">
                    {b.travelers} travelers · {b.days} days · Total ₹{b.total_cost.toLocaleString()} (Limit ₹{b.budget_limit.toLocaleString()})
                  </p>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    className="btn py-1 text-xs"
                    onClick={() => loadSavedBudget(b)}
                  >
                    Load
                  </button>
                  <button
                    type="button"
                    aria-label="Delete saved budget"
                    className="rounded-xl bg-red-600 p-1.5 text-white hover:bg-red-700"
                    onClick={() => deleteSavedBudget(b.id)}
                  >
                    <Trash2 size={14} />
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
