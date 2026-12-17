import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import {
  MessageSquare,
  CalendarDays,
  Wallet,
  Map,
  LayoutDashboard,
  ArrowRight,
} from 'lucide-react'
import { DestinationImage } from '../components/DestinationImage'
import { DESTINATIONS, HERO_BANNER_IMAGE } from '../data/destinations'

const features = [
  ['/chat', MessageSquare, 'AI Chatbot', 'Plan your trip through natural conversations.', ['Natural language', 'Structured answers', 'Session history']],
  ['/itinerary', CalendarDays, 'Itinerary Planner', 'Generate personalized day-wise travel schedules.', ['Day-wise cards', 'Edit & reorder', 'PDF export']],
  ['/budget', Wallet, 'Budget Planner', 'Calculate and manage your travel expenses.', ['Live totals', 'Interactive charts', 'Per-person split']],
  ['/explore', Map, 'Explore Map', 'Discover destinations and nearby attractions.', ['Search', 'Categories', 'Location highlights']],
  ['/dashboard', LayoutDashboard, 'My Dashboard', 'Manage saved trips and travel history.', ['Trips overview', 'Status toggle', 'Manage plans']],
] as const

export default function HomePage() {
  const [q, setQ] = useState('')
  const nav = useNavigate()

  return (
    <div className="space-y-10">
      <motion.section
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35 }}
        className="relative overflow-hidden rounded-3xl bg-navy text-white shadow-md"
      >
        <DestinationImage
          src={HERO_BANNER_IMAGE}
          alt="Scenic coastal mountain road overlooking a turquoise ocean bay at sunrise"
          label="TravelMate AI"
          gradient="from-primary to-accent"
          aspectClass="h-full w-full"
          className="!absolute inset-0"
          priority
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-r from-navy/90 via-navy/75 to-primary/55"
        />
        <div className="relative z-10 p-5 sm:p-8 md:p-14">
          <span className="inline-block rounded-full bg-white/15 px-3 py-1 text-xs font-semibold tracking-wide text-accent backdrop-blur-sm">
            Intelligent Travel Planning Assistant
          </span>
          <h1 className="mt-3 text-[clamp(1.85rem,1.2rem+2.5vw,3rem)] font-bold leading-tight">
            TravelMate AI
          </h1>
          <p className="mt-2 max-w-xl text-sm text-slate-100 sm:text-base md:text-lg">
            Your Intelligent Travel Planning Assistant for curated itineraries, smart budgeting, and destination discovery.
          </p>
          <form
            className="mt-5 flex max-w-xl flex-col gap-2 sm:mt-6 sm:flex-row sm:flex-wrap"
            onSubmit={e => {
              e.preventDefault()
              nav(`/explore?q=${encodeURIComponent(q)}`)
            }}
          >
            <input
              aria-label="Search destination"
              className="input flex-1 text-slate-800"
              placeholder="Search Ooty, Kerala, Paris, Bali..."
              value={q}
              onChange={e => setQ(e.target.value)}
            />
            <div className="flex flex-col gap-2 sm:flex-row">
              <button className="btn w-full bg-primary sm:w-auto">Start Planning</button>
              <Link to="/explore" className="btn w-full bg-white !text-primary hover:bg-slate-100 sm:w-auto">
                Explore Destinations
              </Link>
            </div>
          </form>
        </div>
      </motion.section>

      <section aria-labelledby="features-heading" className="space-y-4">
        <h2 id="features-heading" className="text-2xl font-bold text-navy">
          Core Modules
        </h2>
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {features.map(([to, Icon, t, d, h], idx) => (
            <motion.article
              key={t}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.25, delay: idx * 0.04 }}
              className="card flex flex-col justify-between transition hover:shadow-md"
            >
              <div>
                <Icon className="text-primary" aria-hidden="true" />
                <h3 className="mt-2 text-lg font-bold">{t}</h3>
                <p className="text-muted">{d}</p>
                <ul className="my-3 list-disc pl-5 text-sm">
                  {h.map(x => (
                    <li key={x}>{x}</li>
                  ))}
                </ul>
              </div>
              <Link to={to} className="btn w-fit">
                Select
              </Link>
            </motion.article>
          ))}
        </div>
      </section>

      <section aria-labelledby="destinations-heading" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 id="destinations-heading" className="text-2xl font-bold text-navy">
              Featured Destinations
            </h2>
            <p className="text-sm text-muted">
              Curated destinations ready for itinerary generation and budget planning.
            </p>
          </div>
          <Link to="/explore" className="inline-flex items-center gap-1 text-sm font-semibold text-primary hover:underline">
            View all on Explore Map <ArrowRight size={15} />
          </Link>
        </div>

        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {DESTINATIONS.map((dest, idx) => (
            <motion.article
              key={dest.id}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.25, delay: idx * 0.04 }}
              className="card group flex flex-col overflow-hidden p-0 transition hover:shadow-md"
            >
              <div className="relative overflow-hidden">
                <DestinationImage
                  src={dest.image}
                  alt={`${dest.name}, ${dest.region}`}
                  label={dest.name}
                  gradient={dest.fallbackGradient}
                  className="transition-transform duration-500 group-hover:scale-105"
                />
                <span className="absolute left-3 top-3 rounded-full bg-navy/80 px-2.5 py-0.5 text-xs font-semibold text-white backdrop-blur-sm">
                  {dest.category}
                </span>
              </div>
              <div className="flex flex-1 flex-col justify-between p-4">
                <div>
                  <div className="flex items-baseline justify-between gap-2">
                    <h3 className="text-lg font-bold">{dest.name}</h3>
                    <span className="text-xs font-semibold text-primary">
                      ~₹{dest.estimatedDailyBudget.toLocaleString()}/day
                    </span>
                  </div>
                  <p className="text-xs text-muted">{dest.region}</p>
                  <p className="mt-2 text-sm text-slate-600">{dest.summary}</p>
                </div>
                <div className="mt-4 flex gap-2">
                  <Link
                    to={`/itinerary?dest=${encodeURIComponent(dest.name)}`}
                    className="btn flex-1 justify-center py-1.5 text-sm"
                  >
                    Plan Trip
                  </Link>
                  <Link
                    to={`/explore?q=${encodeURIComponent(dest.name)}`}
                    className="rounded-xl border border-slate-200 px-3 py-1.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
                  >
                    Explore
                  </Link>
                </div>
              </div>
            </motion.article>
          ))}
        </div>
      </section>
    </div>
  )
}
