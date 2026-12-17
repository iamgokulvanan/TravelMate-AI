import { useEffect, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link, useSearchParams } from 'react-router-dom'
import { motion } from 'framer-motion'
import {
  MapPin,
  Calendar,
  Wallet,
  Maximize2,
  Minimize2,
  CloudSun,
  ExternalLink,
  Search,
} from 'lucide-react'
import { DestinationImage } from '../components/DestinationImage'
import { DESTINATIONS, findDestinationByName } from '../data/destinations'
import { exploreApi } from '../services/api'
import type { ExploreCategory } from '../types'

const cats: ExploreCategory[] = [
  'Nature',
  'Beaches',
  'Mountains',
  'Historical',
  'Adventure',
  'Restaurants',
  'Hotels',
]

export default function ExplorePage() {
  const [sp, setSp] = useSearchParams()
  const initialQuery = sp.get('q') ?? 'Ooty'
  const [inputQ, setInputQ] = useState(initialQuery)
  const [activeQuery, setActiveQuery] = useState(initialQuery)
  const [cat, setCat] = useState<ExploreCategory | ''>('')
  const [fullMap, setFullMap] = useState(sp.get('fullmap') === '1')

  useEffect(() => {
    const qParam = sp.get('q')
    if (qParam) {
      setInputQ(qParam)
      setActiveQuery(qParam)
    }
    if (sp.get('fullmap') === '1') setFullMap(true)
  }, [sp])

  const { data: livePlace, isFetching } = useQuery({
    queryKey: ['explore-place', activeQuery],
    queryFn: () => exploreApi.lookupPlace(activeQuery),
    enabled: Boolean(activeQuery.trim()),
    staleTime: 60_000,
  })

  const list = DESTINATIONS.filter(
    p =>
      (p.name.toLowerCase().includes(inputQ.toLowerCase()) ||
        p.region.toLowerCase().includes(inputQ.toLowerCase())) &&
      (!cat || p.tags.includes(cat)),
  )

  const curatedMatch = findDestinationByName(activeQuery)
  const mapsKey = import.meta.env.VITE_GOOGLE_MAPS_KEY?.trim()
  const liveMap = livePlace?.live_map
  const liveWeather = livePlace?.live_weather

  const selectDestination = (name: string) => {
    setInputQ(name)
    setActiveQuery(name)
    setSp(prev => {
      const next = new URLSearchParams(prev)
      next.set('q', name)
      return next
    })
  }

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!inputQ.trim()) return
    selectDestination(inputQ.trim())
  }

  const mapFrameHeight = fullMap ? 'h-[65dvh] sm:h-[72dvh]' : 'h-64 sm:h-80'

  const osmEmbedUrl = liveMap
    ? `https://www.openstreetmap.org/export/embed.html?bbox=${liveMap.lng - 0.12},${liveMap.lat - 0.08},${liveMap.lng + 0.12},${liveMap.lat + 0.08}&layer=mapnik&marker=${liveMap.lat},${liveMap.lng}`
    : null

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold">Explore Map</h1>
          <p className="text-sm text-muted">
            Search any destination worldwide for live coordinates, weather, attractions, and full map view.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setFullMap(v => !v)}
          className="btn py-1.5 text-sm"
        >
          {fullMap ? <Minimize2 size={16} /> : <Maximize2 size={16} />}
          {fullMap ? 'Standard View' : 'Full Map View'}
        </button>
      </div>

      <search>
        <form onSubmit={handleSearchSubmit} className="flex flex-col gap-2 sm:flex-row">
          <input
            className="input flex-1"
            aria-label="Search places"
            placeholder="Type any city, hill station, or country (e.g., Munnar, Tokyo, Paris, Ooty)…"
            value={inputQ}
            onChange={e => setInputQ(e.target.value)}
          />
          <button type="submit" className="btn w-full sm:w-auto">
            <Search size={16} />
            Search
          </button>
        </form>
      </search>

      <div className="flex flex-nowrap gap-2 overflow-x-auto pb-1 sm:flex-wrap">
        {cats.map(c => (
          <button
            key={c}
            type="button"
            className={`shrink-0 rounded-full border px-3 py-1.5 text-sm font-medium transition ${
              cat === c
                ? 'border-primary bg-primary text-white'
                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
            }`}
            onClick={() => setCat(cat === c ? '' : c)}
          >
            {c}
          </button>
        ))}
      </div>

      <div className={`grid gap-5 ${fullMap ? 'grid-cols-1' : 'lg:grid-cols-3'}`}>
        <div className={`space-y-4 ${fullMap ? '' : 'lg:col-span-2'}`}>
          {/* Interactive Map Frame */}
          <div className="card relative overflow-hidden p-0">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 bg-white px-4 py-2.5 text-xs">
              <span className="inline-flex items-center gap-1.5 font-semibold text-navy">
                <MapPin size={14} className="text-primary" />
                {liveMap
                  ? `${liveMap.destination_name} (${liveMap.lat.toFixed(4)}, ${liveMap.lng.toFixed(4)})`
                  : activeQuery}
                {isFetching && <span className="text-muted"> · Updating…</span>}
              </span>
              <div className="flex items-center gap-3">
                <span className="text-muted">
                  {mapsKey
                    ? 'Google Maps Key Connected'
                    : 'OpenStreetMap View (add VITE_GOOGLE_MAPS_KEY in .env for Google Maps)'}
                </span>
                {liveMap && (
                  <a
                    href={liveMap.google_maps_url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 font-semibold text-primary hover:underline"
                  >
                    Open Google Maps <ExternalLink size={12} />
                  </a>
                )}
              </div>
            </div>

            {mapsKey ? (
              <iframe
                title={`Google Map of ${activeQuery}`}
                className={`${mapFrameHeight} w-full border-0`}
                loading="lazy"
                allowFullScreen
                referrerPolicy="no-referrer-when-downgrade"
                src={`https://www.google.com/maps/embed/v1/place?key=${encodeURIComponent(mapsKey)}&q=${encodeURIComponent(liveMap?.formatted_address ?? activeQuery)}`}
              />
            ) : osmEmbedUrl ? (
              <iframe
                title={`Map of ${activeQuery}`}
                className={`${mapFrameHeight} w-full border-0`}
                loading="lazy"
                src={osmEmbedUrl}
              />
            ) : (
              <div className={`flex ${mapFrameHeight} items-center justify-center bg-sky-50 p-6 text-center text-sm text-muted`}>
                {isFetching
                  ? `Looking up coordinates for "${activeQuery}"…`
                  : `Search any location or add VITE_GOOGLE_MAPS_KEY to .env to display the full map view.`}
              </div>
            )}
          </div>

          {/* Exact Place Details Card */}
          {(liveMap || curatedMatch) && (
            <motion.div
              key={activeQuery}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.2 }}
              className="card grid overflow-hidden p-0 md:grid-cols-5"
            >
              <DestinationImage
                src={liveMap?.image_url ?? curatedMatch?.image ?? '/images/hero-travel.jpg'}
                alt={liveMap?.destination_name ?? curatedMatch?.name ?? activeQuery}
                label={liveMap?.destination_name ?? curatedMatch?.name ?? activeQuery}
                gradient={curatedMatch?.fallbackGradient ?? 'from-primary to-accent'}
                aspectClass="aspect-video md:aspect-auto md:h-full"
                className="md:col-span-2"
              />
              <div className="space-y-3 p-5 md:col-span-3">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <h2 className="text-xl font-bold">
                      {liveMap?.destination_name ?? curatedMatch?.name ?? activeQuery}
                    </h2>
                    <p className="text-sm text-muted">
                      {liveMap?.formatted_address ?? curatedMatch?.region}
                    </p>
                  </div>
                  {curatedMatch && (
                    <span className="rounded-full bg-sky-50 px-3 py-0.5 text-xs font-semibold text-primary">
                      {curatedMatch.category}
                    </span>
                  )}
                </div>

                <p className="text-sm text-slate-600">
                  {liveMap?.summary ?? curatedMatch?.summary ?? 'Exact location details loaded.'}
                </p>

                <div className="flex flex-wrap gap-2 text-xs font-medium text-slate-700">
                  {liveWeather && (
                    <span className="inline-flex items-center gap-1 rounded-lg bg-sky-50 px-2.5 py-1 text-navy">
                      <CloudSun size={13} className="text-primary" />
                      {liveWeather.temperature_c}°C · {liveWeather.condition} · Humidity{' '}
                      {liveWeather.humidity}%
                    </span>
                  )}
                  {curatedMatch && (
                    <>
                      <span className="inline-flex items-center gap-1 rounded-lg bg-surface px-2.5 py-1">
                        <Calendar size={13} className="text-primary" />
                        Best time: {curatedMatch.bestTime}
                      </span>
                      <span className="inline-flex items-center gap-1 rounded-lg bg-surface px-2.5 py-1">
                        <Wallet size={13} className="text-primary" />
                        Est. ₹{curatedMatch.estimatedDailyBudget.toLocaleString()}/day
                      </span>
                    </>
                  )}
                </div>

                {(liveMap?.attractions.length ?? 0) > 0 ? (
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wide text-muted">
                      Google Places Attractions
                    </p>
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      {liveMap!.attractions.map(a => (
                        <span
                          key={a.name}
                          className="rounded-full border border-slate-200 bg-white px-2.5 py-0.5 text-xs text-slate-700"
                        >
                          {a.name}
                        </span>
                      ))}
                    </div>
                  </div>
                ) : (
                  curatedMatch && (
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wide text-muted">
                        Top Highlights
                      </p>
                      <div className="mt-1.5 flex flex-wrap gap-1.5">
                        {curatedMatch.highlights.map(h => (
                          <span
                            key={h}
                            className="rounded-full border border-slate-200 bg-white px-2.5 py-0.5 text-xs text-slate-700"
                          >
                            {h}
                          </span>
                        ))}
                      </div>
                    </div>
                  )
                )}

                <div className="pt-1">
                  <Link
                    to={`/itinerary?dest=${encodeURIComponent(liveMap?.destination_name ?? curatedMatch?.name ?? activeQuery)}`}
                    className="btn py-1.5 text-sm"
                  >
                    Build {liveMap?.destination_name ?? curatedMatch?.name ?? activeQuery} Itinerary
                  </Link>
                </div>
              </div>
            </motion.div>
          )}
        </div>

        {/* Side list of quick destinations */}
        {!fullMap && (
          <div className="space-y-2.5">
            {list.length ? (
              list.map(p => (
                <button
                  key={p.id}
                  type="button"
                  className={`card flex w-full items-center gap-3 p-3 text-left transition ${
                    activeQuery.toLowerCase() === p.name.toLowerCase()
                      ? 'border-primary ring-2 ring-primary/20'
                      : 'hover:border-slate-300'
                  }`}
                  onClick={() => selectDestination(p.name)}
                >
                  <DestinationImage
                    src={p.image}
                    alt={p.name}
                    label={p.name}
                    gradient={p.fallbackGradient}
                    aspectClass="h-16 w-24 shrink-0 rounded-xl"
                  />
                  <div className="min-w-0 flex-1">
                    <b className="block truncate">{p.name}</b>
                    <span className="block truncate text-xs text-muted">{p.region}</span>
                    <span className="text-xs font-semibold text-primary">
                      {p.category} · ~₹{p.estimatedDailyBudget.toLocaleString()}/day
                    </span>
                  </div>
                </button>
              ))
            ) : (
              <div className="card space-y-2 text-sm text-muted">
                <p>Press Search to look up any global location directly on the map.</p>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
