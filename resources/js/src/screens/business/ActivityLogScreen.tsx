import React, { useEffect, useMemo, useState } from 'react'
import { Activity, MapPin, RefreshCw, Search } from 'lucide-react'
import toast from 'react-hot-toast'
import { FeaturePage } from '../../components/layout/FeaturePage'
import { auditApi, type AuditLogItem } from '../../services/api'
import { useTenantStore } from '../../store'
import { formatNaira, koboToNaira, timeAgo } from '../../utils/format'

export default function ActivityLogScreen() {
  const { can, context } = useTenantStore()
  const canView = can('audit.view')
  const locations = context?.locations ?? []

  const [logs, setLogs] = useState<AuditLogItem[]>([])
  const [locationId, setLocationId] = useState<string | null>(null)
  const [query, setQuery] = useState('')
  const [loading, setLoading] = useState(true)

  const load = async (filterLocation: string | null) => {
    if (!canView) { setLoading(false); return }
    setLoading(true)
    try {
      const { data } = await auditApi.list(filterLocation ? { location_id: filterLocation } : undefined)
      setLogs(data.logs)
    } catch (e: any) {
      toast.error(e?.response?.data?.message || 'Could not load activity')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { load(null) }, [])

  const chooseLocation = (id: string | null) => {
    setLocationId(id)
    load(id)
  }

  const locationName = (id: string | null) => {
    if (!id) return null
    return locations.find((l) => l.id === id)?.name ?? null
  }

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase()
    if (!needle) return logs
    return logs.filter((log) => {
      const haystack = [
        log.action,
        log.actor?.full_name,
        log.subject_type,
        locationName(log.location_id),
      ].filter(Boolean).join(' ').toLowerCase()
      return haystack.includes(needle)
    })
  }, [logs, query, locations])

  return (
    <FeaturePage
      feature="activity"
      actions={canView ? (
        <button
          onClick={() => load(locationId)}
          disabled={loading}
          className="flex items-center gap-1.5 rounded-xl bg-white/15 px-3 py-2 text-xs font-semibold text-white disabled:opacity-50"
        >
          <RefreshCw size={14} className={loading ? 'animate-spin' : ''} /> Refresh
        </button>
      ) : undefined}
    >
      <div className="px-4 pt-4 pb-6 lg:mx-auto lg:max-w-6xl lg:px-8 lg:pt-6 lg:pb-10">
        {!canView ? (
          <Empty title="No access" body="You do not have permission to view employee activity." />
        ) : (
          <>
            <div className="mb-3 flex gap-1.5 overflow-x-auto pb-1 lg:flex-wrap lg:overflow-visible lg:pb-0">
              <Chip active={locationId === null} onClick={() => chooseLocation(null)}>
                All locations
              </Chip>
              {locations.map((location) => (
                <Chip key={location.id} active={locationId === location.id} onClick={() => chooseLocation(location.id)}>
                  {location.name}
                </Chip>
              ))}
            </div>

            <div className="mb-4 flex items-center gap-2 rounded-2xl surface-card card-soft-sm px-3 py-2.5 lg:max-w-md">
              <Search size={15} className="shrink-0 text-muted" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search staff, action or location"
                className="w-full bg-transparent text-sm text-primary placeholder:text-muted focus:outline-none"
              />
            </div>

            {loading ? (
              <Spinner />
            ) : filtered.length === 0 ? (
              <Empty
                title={logs.length === 0 ? 'No activity yet' : 'No matches'}
                body={logs.length === 0 ? 'Staff actions will appear here as they happen.' : 'Try a different search or location.'}
              />
            ) : (
              <>
                <div className="space-y-2 lg:grid lg:grid-cols-2 lg:gap-3 lg:space-y-0 xl:grid-cols-3">
                  {filtered.map((log) => (
                    <LogRow key={log.id} log={log} locationName={locationName(log.location_id)} />
                  ))}
                </div>
                <p className="mt-4 text-center text-[10px] text-muted">
                  Showing the latest {filtered.length} action{filtered.length === 1 ? '' : 's'} (up to 100).
                </p>
              </>
            )}
          </>
        )}
      </div>
    </FeaturePage>
  )
}

function LogRow({ log, locationName }: { log: AuditLogItem; locationName: string | null }) {
  const amount = readAmount(log)
  const subject = log.subject_type ? log.subject_type.split('\\').pop() : null

  return (
    <div className="rounded-2xl surface-card card-soft-sm p-3">
      <div className="flex items-start gap-3">
        <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${tone(log.action)}`}>
          <Activity size={16} />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <p className="min-w-0 flex-1 truncate text-sm font-semibold text-primary">{humanize(log.action)}</p>
            <span className="shrink-0 text-[10px] text-muted" title={log.created_at || undefined}>
              {log.created_at ? timeAgo(log.created_at) : '—'}
            </span>
          </div>
          <p className="truncate text-[11px] text-secondary">
            {log.actor?.full_name || 'System'}
            {subject ? ` · ${subject}` : ''}
          </p>
          <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[10px] text-muted">
            {locationName && (
              <span className="flex items-center gap-1">
                <MapPin size={10} /> {locationName}
              </span>
            )}
            {amount !== null && (
              <span className="font-semibold text-teal-600 dark:text-teal-300">
                {formatNaira(koboToNaira(amount))}
              </span>
            )}
            {log.ip && <span>{log.ip}</span>}
          </div>
        </div>
      </div>
    </div>
  )
}

function Chip({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      onClick={onClick}
      className={`shrink-0 rounded-xl border px-3 py-1.5 text-xs font-medium ${active ? 'border-teal-400 bg-teal-500/10 text-teal-600 dark:text-teal-300' : 'surface-card text-muted'}`}
    >
      {children}
    </button>
  )
}

function Empty({ title, body }: { title: string; body: string }) {
  return (
    <div className="rounded-2xl surface-card card-soft p-6 text-center">
      <p className="text-sm font-semibold text-primary">{title}</p>
      <p className="mt-1 text-xs text-muted">{body}</p>
    </div>
  )
}

function Spinner() {
  return <div className="flex justify-center py-12"><div className="h-6 w-6 animate-spin rounded-full border-2 border-purple-400 border-t-transparent" /></div>
}

function humanize(action: string) {
  return action.replace(/[._]/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())
}

function tone(action: string) {
  if (action.startsWith('ledger')) return 'bg-teal-500/10 text-teal-600 dark:text-teal-300'
  if (action.startsWith('inventory')) return 'bg-amber-400/10 text-amber-600 dark:text-amber-300'
  if (action.startsWith('member') || action.startsWith('invitation')) return 'bg-purple-500/10 text-purple-500 dark:text-purple-300'
  if (action.startsWith('location')) return 'bg-purple-500/10 text-purple-500 dark:text-purple-300'
  return 'bg-neutral-500/10 text-muted'
}

function readAmount(log: AuditLogItem): number | null {
  const value = log.meta?.amount_kobo ?? log.after?.amount_kobo
  return typeof value === 'number' ? value : null
}
