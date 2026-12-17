import { useEffect, useState } from 'react'
import { NavLink, Outlet, Navigate, useNavigate } from 'react-router-dom'
import {
  Home,
  MessageSquare,
  CalendarDays,
  Wallet,
  Map,
  LayoutDashboard,
  Settings,
  Menu,
  X,
  Bell,
  LogOut,
} from 'lucide-react'
import { authApi } from '../services/api'
import { useUI } from '../store/ui'

const nav = [
  ['/', 'Home', Home],
  ['/chat', 'AI Chatbot', MessageSquare],
  ['/itinerary', 'Itinerary Planner', CalendarDays],
  ['/budget', 'Budget Planner', Wallet],
  ['/explore', 'Explore Map', Map],
  ['/dashboard', 'My Dashboard', LayoutDashboard],
  ['/settings', 'Settings', Settings],
] as const

export function Layout() {
  const { menu, toggleMenu, user, setUser, toast, notify } = useUI()
  const [checking, setChecking] = useState(!user)
  const navTo = useNavigate()

  useEffect(() => {
    if (user) {
      setChecking(false)
      return
    }
    let active = true
    authApi
      .me()
      .then(u => {
        if (active) setUser(u)
      })
      .catch(() => {})
      .finally(() => {
        if (active) setChecking(false)
      })
    return () => {
      active = false
    }
  }, [user, setUser])

  const handleLogout = async () => {
    await authApi.logout()
    setUser(null)
    navTo('/login')
  }

  if (checking) {
    return (
      <div className="flex min-h-dvh items-center justify-center p-8 text-muted">
        Loading TravelMate AI…
      </div>
    )
  }
  if (!user) return <Navigate to="/login" replace />

  return (
    <div className="min-h-dvh lg:pl-64">
      <aside
        className={`fixed inset-y-0 left-0 z-30 flex w-72 max-w-[82vw] flex-col bg-navy p-5 text-white transition-transform duration-200 lg:w-64 ${
          menu ? 'translate-x-0' : '-translate-x-full'
        } lg:translate-x-0`}
      >
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="text-xl font-bold">TravelMate AI</p>
            <p className="mb-6 text-sm text-accent">Plan. Explore. Travel.</p>
          </div>
          <button
            type="button"
            aria-label="Close navigation menu"
            onClick={toggleMenu}
            className="rounded-lg p-1 text-slate-300 hover:bg-white/10 hover:text-white lg:hidden"
          >
            <X size={20} />
          </button>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto" aria-label="Main navigation">
          {nav.map(([to, label, Icon]) => (
            <NavLink
              key={to}
              to={to}
              end={to === '/'}
              onClick={() => menu && toggleMenu()}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors ${
                  isActive ? 'bg-primary text-white' : 'hover:bg-white/10'
                }`
              }
            >
              <Icon size={18} aria-hidden="true" />
              {label}
            </NavLink>
          ))}
        </nav>

        <button
          type="button"
          onClick={handleLogout}
          className="mt-4 flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm text-slate-300 transition hover:bg-white/10 hover:text-white"
        >
          <LogOut size={16} aria-hidden="true" />
          Sign out
        </button>
      </aside>

      {menu && (
        <button
          type="button"
          aria-label="Close navigation backdrop"
          onClick={toggleMenu}
          className="fixed inset-0 z-20 bg-slate-900/45 backdrop-blur-[1px] lg:hidden"
        />
      )}

      <header className="sticky top-0 z-10 flex items-center justify-between gap-2 bg-white/95 px-3 py-2.5 shadow-sm backdrop-blur-sm sm:px-4 sm:py-3">
        <div className="flex items-center gap-2 lg:hidden">
          <button
            type="button"
            className="rounded-lg p-2 text-slate-700 hover:bg-slate-100"
            aria-label="Open menu"
            onClick={toggleMenu}
          >
            <Menu size={20} />
          </button>
          <span className="text-base font-bold text-navy">TravelMate AI</span>
        </div>

        <div className="ml-auto flex items-center gap-2 sm:gap-4">
          <button
            type="button"
            aria-label="Notifications"
            className="rounded-lg p-2 text-muted hover:bg-slate-100 hover:text-slate-800"
            onClick={() => notify('All trips & chat plans are synced with your account')}
          >
            <Bell size={18} />
          </button>
          <span className="max-w-[110px] truncate text-sm font-semibold sm:max-w-none">
            {user.name}
          </span>
          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
          >
            <LogOut size={14} aria-hidden="true" />
            <span className="hidden sm:inline">Logout</span>
          </button>
        </div>
      </header>

      <main className="p-3 sm:p-5 md:p-8">
        <Outlet />
      </main>
      {toast && (
        <div
          role="status"
          className="fixed bottom-4 left-4 right-4 z-40 rounded-xl bg-navy px-4 py-2.5 text-center text-sm text-white shadow-lg sm:left-auto sm:right-4 sm:text-left"
        >
          {toast}
        </div>
      )}
    </div>
  )
}
