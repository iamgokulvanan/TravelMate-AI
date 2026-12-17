import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts'
import {
  CalendarDays,
  Users,
  Wallet,
  MapPin,
  Printer,
  BookmarkPlus,
  Compass,
  SlidersHorizontal,
  CloudSun,
  Navigation,
  Sparkles,
  AlertTriangle,
  ExternalLink,
} from 'lucide-react'
import { DestinationImage } from '../DestinationImage'
import { findDestinationByName } from '../../data/destinations'
import { tripApi } from '../../services/api'
import { useUI } from '../../store/ui'
import type { LiveMapData, LiveWeatherData, StructuredTravelPlan } from '../../types'

interface TravelPlanCardProps {
  plan: StructuredTravelPlan
  modelName?: string
  liveMap?: LiveMapData | null
  liveWeather?: LiveWeatherData | null
  onModifyPrompt: (prompt: string) => void
  onQuickReply: (text: string) => void
}

function formatMoney(amount: number, currency = 'INR'): string {
  const symbol = currency === 'USD' ? '$' : currency === 'EUR' ? '€' : '₹'
  return `${symbol}${Math.round(amount).toLocaleString()}`
}

export function TravelPlanCard({
  plan,
  modelName = 'Gemini AI',
  liveMap,
  liveWeather,
  onModifyPrompt,
  onQuickReply,
}: TravelPlanCardProps) {
  const nav = useNavigate()
  const notify = useUI(s => s.notify)
  const [saving, setSaving] = useState(false)

  const destName = plan.destination ?? plan.extracted_preferences.destination ?? ''
  const destAsset = destName ? findDestinationByName(destName) : undefined
  const coverImage = liveMap?.image_url ?? destAsset?.image ?? '/images/hero-travel.jpg'
  const budget = plan.budget_breakdown

  const chartData = budget
    ? [
        { name: 'Transport', value: budget.transportation },
        { name: 'Stay', value: budget.accommodation },
        { name: 'Food', value: budget.food },
        { name: 'Sights', value: budget.sightseeing },
        { name: 'Activities', value: budget.activities },
        { name: 'Misc', value: budget.miscellaneous },
      ]
    : []

  const handleSaveTrip = async () => {
    if (!destName) return notify('No destination to save yet')
    setSaving(true)
    try {
      const start = plan.extracted_preferences.start_date ?? '2027-02-10'
      const endMs = new Date(start).getTime() + Math.max(0, plan.duration_days - 1) * 864e5
      const end = Number.isNaN(endMs) ? start : new Date(endMs).toISOString().slice(0, 10)
      await tripApi.create({
        destination: destName,
        start,
        end,
        travelers: plan.travelers,
        budget: Math.round(budget?.total_estimated_cost ?? plan.estimated_budget),
        status: 'upcoming',
        image: coverImage,
        notes: `${plan.duration_days}-day ${plan.travel_type ?? 'custom'} plan`,
      })
      notify(`Saved ${destName} trip to My Dashboard`)
    } finally {
      setSaving(false)
    }
  }

  if (plan.response_type === 'clarification' || plan.itinerary.length === 0) {
    return (
      <div className="space-y-3">
        <p className="whitespace-pre-wrap text-sm leading-relaxed text-slate-800">
          {plan.assistant_message}
        </p>
        {plan.follow_up_questions.length > 0 && (
          <div className="space-y-1.5 rounded-xl bg-white/80 p-3">
            <p className="text-xs font-semibold text-muted">Helpful details to share:</p>
            <div className="flex flex-wrap gap-1.5">
              {plan.follow_up_questions.map(q => (
                <button
                  key={q}
                  type="button"
                  onClick={() => onModifyPrompt(q)}
                  className="rounded-full border border-slate-200 bg-white px-3 py-1 text-left text-xs text-slate-700 hover:border-primary/40 hover:bg-sky-50"
                >
                  {q}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    )
  }

  return (
    <div className="space-y-4 text-slate-800">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm font-semibold text-navy">{plan.assistant_message}</p>
        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-800">
          <Sparkles size={11} />
          {modelName}
        </span>
      </div>

      {/* Trip Overview Card */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="grid md:grid-cols-3">
          <DestinationImage
            src={coverImage}
            alt={destName || plan.trip_title}
            label={destName || plan.trip_title}
            gradient={destAsset?.fallbackGradient ?? 'from-primary to-accent'}
            aspectClass="aspect-video md:aspect-auto md:h-full"
          />
          <div className="space-y-3 p-4 md:col-span-2">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <h3 className="text-lg font-bold text-navy">{plan.trip_title}</h3>
                {plan.origin && destName && (
                  <p className="text-xs text-muted">
                    Route: {plan.origin} → {destName}
                  </p>
                )}
                {liveMap?.formatted_address && (
                  <p className="text-xs text-slate-600">{liveMap.formatted_address}</p>
                )}
              </div>
              {plan.travel_type && (
                <span className="rounded-full bg-sky-50 px-2.5 py-0.5 text-xs font-semibold text-primary">
                  {plan.travel_type}
                </span>
              )}
            </div>

            {liveMap?.summary && (
              <p className="line-clamp-2 text-xs text-slate-600">{liveMap.summary}</p>
            )}

            <div className="grid grid-cols-2 gap-2 text-xs sm:grid-cols-4">
              <div className="rounded-xl bg-surface p-2">
                <span className="flex items-center gap-1 text-muted">
                  <MapPin size={12} /> Destination
                </span>
                <b className="mt-0.5 block truncate text-slate-800">{destName || 'Custom'}</b>
              </div>
              <div className="rounded-xl bg-surface p-2">
                <span className="flex items-center gap-1 text-muted">
                  <CalendarDays size={12} /> Duration
                </span>
                <b className="mt-0.5 block text-slate-800">{plan.duration_days} days</b>
              </div>
              <div className="rounded-xl bg-surface p-2">
                <span className="flex items-center gap-1 text-muted">
                  <Users size={12} /> Travelers
                </span>
                <b className="mt-0.5 block text-slate-800">{plan.travelers}</b>
              </div>
              <div className="rounded-xl bg-surface p-2">
                <span className="flex items-center gap-1 text-muted">
                  <Wallet size={12} /> Est. Budget
                </span>
                <b className="mt-0.5 block text-primary">
                  {formatMoney(budget?.total_estimated_cost ?? plan.estimated_budget, plan.currency)}
                </b>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Exact Location, Map & Weather enrichment */}
      {(liveWeather || liveMap) && (
        <div className="grid gap-3 md:grid-cols-2">
          {liveWeather && (
            <div className="rounded-2xl border border-sky-200 bg-sky-50/70 p-3.5 text-xs">
              <div className="flex items-center justify-between font-bold text-navy">
                <span className="inline-flex items-center gap-1.5">
                  <CloudSun size={15} className="text-primary" />
                  Live Weather · {liveWeather.location}
                </span>
                <span className="text-primary">{liveWeather.temperature_c}°C</span>
              </div>
              <p className="mt-1 text-slate-700">
                {liveWeather.condition} · Feels like {liveWeather.feels_like_c}°C · Humidity{' '}
                {liveWeather.humidity}% · Wind {liveWeather.wind_kph} km/h
              </p>
            </div>
          )}

          {liveMap && (
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-3.5 text-xs">
              <div className="flex items-center justify-between font-bold text-navy">
                <span className="inline-flex items-center gap-1.5">
                  <Navigation size={15} className="text-emerald-700" />
                  Exact Location & Coordinates
                </span>
                <a
                  href={liveMap.google_maps_url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-primary hover:underline"
                >
                  Google Maps <ExternalLink size={11} />
                </a>
              </div>
              <p className="mt-1 text-slate-700">
                {liveMap.formatted_address} ({liveMap.lat.toFixed(4)}, {liveMap.lng.toFixed(4)})
              </p>
              {liveMap.route_distance_text && (
                <p className="mt-1 font-medium text-emerald-800">
                  Road route: {liveMap.route_distance_text} ({liveMap.route_duration_text})
                </p>
              )}
              {liveMap.attractions.length > 0 && (
                <p className="mt-1 text-slate-600">
                  <b>Verified Places:</b> {liveMap.attractions.map(a => a.name).join(', ')}
                </p>
              )}
            </div>
          )}
        </div>
      )}

      {/* Day-wise Itinerary */}
      <div className="space-y-2.5">
        <h4 className="text-sm font-bold text-navy">Your Day-Wise Itinerary</h4>
        <div className="grid gap-2.5">
          {plan.itinerary.map(day => (
            <div
              key={day.day}
              className="rounded-2xl border border-slate-200 border-l-4 border-l-primary bg-white p-3.5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm font-bold text-navy">
                  Day {day.day}: {day.title}
                </p>
                <span className="text-xs font-semibold text-muted">
                  {formatMoney(
                    day.activities.reduce((s, a) => s + a.estimated_cost, 0),
                    plan.currency,
                  )}{' '}
                  est.
                </span>
              </div>
              <ul className="mt-2 space-y-1.5 text-xs">
                {day.activities.map((act, idx) => (
                  <li key={`${day.day}-${idx}`} className="rounded-xl bg-surface px-3 py-2">
                    <div className="flex flex-wrap items-center justify-between gap-1">
                      <span className="font-semibold text-slate-800">
                        <span className="mr-1.5 rounded bg-sky-100 px-1.5 py-0.5 text-[10px] font-bold text-primary">
                          {act.time}
                        </span>
                        {act.place}
                      </span>
                      <span className="text-muted">
                        {act.duration_hours}h · {formatMoney(act.estimated_cost, plan.currency)}
                      </span>
                    </div>
                    <p className="mt-1 text-slate-600">{act.description}</p>
                    {act.travel_note && (
                      <p className="mt-0.5 text-[11px] italic text-muted">Note: {act.travel_note}</p>
                    )}
                  </li>
                ))}
              </ul>
              {day.day_notes && <p className="mt-2 text-xs text-muted">{day.day_notes}</p>}
            </div>
          ))}
        </div>
      </div>

      {/* Budget Breakdown + Chart */}
      {budget && (
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h4 className="text-sm font-bold text-navy">Smart Budget Breakdown</h4>
            <span className="text-[11px] text-muted">{budget.pricing_note}</span>
          </div>

          <div className="mt-3 grid grid-cols-2 gap-2 text-xs sm:grid-cols-4">
            <div className="rounded-xl bg-surface p-2.5">
              <span className="text-muted">Total Estimated</span>
              <b className="mt-0.5 block text-sm text-navy">
                {formatMoney(budget.total_estimated_cost, plan.currency)}
              </b>
            </div>
            <div className="rounded-xl bg-surface p-2.5">
              <span className="text-muted">Per Person</span>
              <b className="mt-0.5 block text-sm text-navy">
                {formatMoney(budget.per_person_cost, plan.currency)}
              </b>
            </div>
            <div className="rounded-xl bg-surface p-2.5">
              <span className="text-muted">Daily Avg</span>
              <b className="mt-0.5 block text-sm text-navy">
                {formatMoney(budget.daily_average_cost, plan.currency)}
              </b>
            </div>
            <div className="rounded-xl bg-surface p-2.5">
              <span className="text-muted">Remaining</span>
              <b
                className={`mt-0.5 block text-sm ${
                  budget.remaining_budget < 0 ? 'text-red-600' : 'text-emerald-700'
                }`}
              >
                {formatMoney(budget.remaining_budget, plan.currency)}
              </b>
            </div>
          </div>

          {budget.is_over_budget && (
            <div className="mt-3 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
              <p className="flex items-center gap-1.5 font-semibold">
                <AlertTriangle size={14} />
                Estimated plan exceeds stated budget by{' '}
                {formatMoney(Math.abs(budget.remaining_budget), plan.currency)}
              </p>
              {budget.budget_alternatives.length > 0 && (
                <ul className="mt-1 list-disc pl-5">
                  {budget.budget_alternatives.map(alt => (
                    <li key={alt}>{alt}</li>
                  ))}
                </ul>
              )}
            </div>
          )}

          <div className="mt-3 h-44 w-full min-w-0">
            <ResponsiveContainer>
              <BarChart data={chartData}>
                <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip formatter={v => formatMoney(Number(v), plan.currency)} />
                <Bar dataKey="value" fill="#2563EB" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {/* Destination Insights & Tips */}
      {plan.destination_insights && (
        <div className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 text-xs md:grid-cols-2">
          <div className="space-y-2">
            <h4 className="text-sm font-bold text-navy">Destination Recommendations</h4>
            {plan.destination_insights.why_recommended && (
              <p className="text-slate-600">{plan.destination_insights.why_recommended}</p>
            )}
            {plan.destination_insights.popular_attractions.length > 0 && (
              <p>
                <b>Popular sights:</b> {plan.destination_insights.popular_attractions.join(', ')}
              </p>
            )}
            {plan.destination_insights.hidden_gems.length > 0 && (
              <p>
                <b>Lesser-known spots:</b> {plan.destination_insights.hidden_gems.join(', ')}
              </p>
            )}
          </div>
          <div className="space-y-2">
            {plan.destination_insights.accommodation_areas.length > 0 && (
              <p>
                <b>Stay areas:</b> {plan.destination_insights.accommodation_areas.join(', ')}
              </p>
            )}
            {plan.destination_insights.recommended_restaurants.length > 0 && (
              <p>
                <b>Dining ideas:</b> {plan.destination_insights.recommended_restaurants.join(', ')}
              </p>
            )}
            {plan.destination_insights.transportation_options.length > 0 && (
              <p>
                <b>Getting around:</b> {plan.destination_insights.transportation_options.join(', ')}
              </p>
            )}
            {plan.travel_tips.length > 0 && (
              <div>
                <b>Travel tips:</b>
                <ul className="mt-1 list-disc pl-4 text-slate-600">
                  {plan.travel_tips.map(tip => (
                    <li key={tip}>{tip}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </div>
      )}

      <p className="text-[11px] italic text-muted">{plan.disclaimer}</p>

      {/* Action Buttons */}
      <div className="no-print grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
        <button
          type="button"
          className="btn justify-center py-2 text-xs sm:py-1.5"
          onClick={() => nav('/itinerary', { state: { aiPlan: plan } })}
        >
          <CalendarDays size={14} />
          View Full Itinerary
        </button>
        <button
          type="button"
          className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          onClick={() => onModifyPrompt('Change my budget to ₹8,000')}
        >
          <SlidersHorizontal size={14} />
          Modify Plan
        </button>
        <button
          type="button"
          disabled={saving}
          className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
          onClick={handleSaveTrip}
        >
          <BookmarkPlus size={14} />
          {saving ? 'Saving…' : 'Save Trip'}
        </button>
        <button
          type="button"
          className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          onClick={() => window.print()}
        >
          <Printer size={14} />
          Download PDF
        </button>
        {destName && (
          <button
            type="button"
            className="col-span-2 inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 sm:col-span-1"
            onClick={() => nav(`/explore?q=${encodeURIComponent(destName)}&fullmap=1`)}
          >
            <Compass size={14} />
            Full Map View
          </button>
        )}
      </div>

      {plan.follow_up_questions.length > 0 && (
        <div className="no-print flex flex-wrap gap-1.5 pt-1">
          {plan.follow_up_questions.map(q => (
            <button
              key={q}
              type="button"
              onClick={() => onQuickReply(q)}
              className="rounded-full border border-slate-200 bg-white px-2.5 py-1 text-[11px] text-slate-600 hover:border-primary/40 hover:bg-sky-50"
            >
              {q}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
