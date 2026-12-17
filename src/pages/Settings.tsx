import { useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { Database } from 'lucide-react'
import { authApi, dbApi } from '../services/api'
import { useUI } from '../store/ui'

export default function SettingsPage() {
  const { user, setUser } = useUI()
  const nav = useNavigate()
  const { data: dbStatus } = useQuery({
    queryKey: ['db-status'],
    queryFn: dbApi.status,
  })

  return (
    <div className="space-y-4">
      <div className="card max-w-lg space-y-4">
        <div>
          <h1 className="text-2xl font-bold">Settings</h1>
          <p className="text-sm text-muted">Account and TravelMate AI configuration</p>
        </div>

        <div className="rounded-xl bg-surface p-4 text-sm">
          <p className="font-semibold text-navy">{user?.name}</p>
          <p className="text-muted">{user?.email}</p>
          <p className="mt-2 inline-block rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
            Connected to TravelMate AI Backend
          </p>
        </div>

        {dbStatus && (
          <div className="space-y-2 rounded-xl border border-slate-200 bg-white p-4 text-xs">
            <div className="flex items-center justify-between font-bold text-navy">
              <span className="inline-flex items-center gap-1.5">
                <Database size={14} className="text-primary" />
                Database Connected ({dbStatus.dialect.toUpperCase()})
              </span>
              <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-emerald-700">
                Active
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {Object.entries(dbStatus.tables).map(([table, count]) => (
                <div key={table} className="rounded-lg bg-surface px-2.5 py-1.5">
                  <span className="block text-muted">{table}</span>
                  <b className="text-slate-800">{count} rows</b>
                </div>
              ))}
            </div>
            {dbStatus.note && (
              <p className="rounded-lg border border-amber-200 bg-amber-50 p-2 text-[11px] text-amber-900">
                {dbStatus.note}
              </p>
            )}
          </div>
        )}

        <button
          type="button"
          className="btn"
          onClick={async () => {
            await authApi.logout()
            setUser(null)
            nav('/login')
          }}
        >
          Log out
        </button>
      </div>
    </div>
  )
}
