import React, { useEffect, useState } from 'react'
import { Building2, Check, MapPin, Plus, X } from 'lucide-react'
import toast from 'react-hot-toast'
import { FeaturePage } from '../../components/layout/FeaturePage'
import { locationsApi, type TenantLocation } from '../../services/api'
import { useTenantStore } from '../../store'

interface Draft {
  id?: string
  name: string
  code: string
  address: string
  phone: string
}

const emptyDraft: Draft = { name: '', code: '', address: '', phone: '' }

export default function LocationsScreen() {
  const { can, context, loadContext, switchContext } = useTenantStore()
  const [locations, setLocations] = useState<TenantLocation[]>([])
  const [draft, setDraft] = useState<Draft | null>(null)
  const [saving, setSaving] = useState(false)
  const [loading, setLoading] = useState(true)

  const canView = can('locations.view')
  const canManage = can('locations.manage')

  const load = async () => {
    if (!canView) { setLoading(false); return }
    try {
      const { data } = await locationsApi.list()
      setLocations(data.locations)
    } catch (e: any) {
      toast.error(e?.response?.data?.message || 'Could not load locations')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { load() }, [])

  const save = async () => {
    if (!draft) return
    if (!draft.name.trim()) { toast.error('Enter a location name'); return }
    setSaving(true)
    try {
      if (draft.id) {
        await locationsApi.update(draft.id, {
          name: draft.name.trim(),
          code: draft.code.trim() || undefined,
          address: draft.address.trim() || undefined,
          phone: draft.phone.trim() || undefined,
        })
      } else {
        await locationsApi.create({
          name: draft.name.trim(),
          code: draft.code.trim() || undefined,
          address: draft.address.trim() || undefined,
          phone: draft.phone.trim() || undefined,
        })
      }
      setDraft(null)
      await Promise.all([load(), loadContext()])
      toast.success(draft.id ? 'Location updated' : 'Location added')
    } catch (e: any) {
      toast.error(e?.response?.data?.message || 'Could not save location')
    } finally {
      setSaving(false)
    }
  }

  const activate = async (location: TenantLocation) => {
    if (!context?.business) return
    try {
      await switchContext(context.business.id, location.id)
      toast.success(`Now working at ${location.name}`)
    } catch (e: any) {
      toast.error(e?.response?.data?.message || 'Could not switch location')
    }
  }

  const deactivate = async (location: TenantLocation) => {
    if (!window.confirm(`Deactivate ${location.name}? Existing records stay intact.`)) return
    try {
      await locationsApi.remove(location.id)
      await Promise.all([load(), loadContext()])
      toast.success('Location deactivated')
    } catch (e: any) {
      toast.error(e?.response?.data?.message || 'Could not deactivate location')
    }
  }

  return (
    <FeaturePage feature="locations" actions={canManage ? (
      <button
        onClick={() => setDraft(emptyDraft)}
        className="flex items-center gap-1.5 rounded-xl bg-white/15 px-3 py-2 text-xs font-semibold text-white"
      >
        <Plus size={14} /> Add
      </button>
    ) : undefined}>
      <div className="px-4 pt-4 pb-6 lg:mx-auto lg:max-w-6xl lg:px-8 lg:pt-6 lg:pb-10">
        {!canView ? (
          <Empty title="No access" body="You do not have permission to view business locations." />
        ) : loading ? (
          <Spinner />
        ) : (
          <div className="space-y-2 lg:grid lg:grid-cols-2 lg:gap-3 lg:space-y-0 xl:grid-cols-3">
            {locations.map((location) => {
              const active = context?.location?.id === location.id && !context.all_locations
              return (
                <div key={location.id} className={`rounded-2xl border p-3 ${active ? 'border-teal-400/50 bg-teal-500/10' : 'surface-card card-soft-sm'}`}>
                  <div className="flex items-start gap-3">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-teal-500/10 text-teal-600 dark:text-teal-300">
                      <MapPin size={18} />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <p className="truncate text-sm font-semibold text-primary">{location.name}</p>
                        {active && <Check size={14} className="shrink-0 text-teal-500" />}
                      </div>
                      <p className="text-[11px] text-muted">{location.code}{location.address ? ` · ${location.address}` : ''}</p>
                      {location.phone && <p className="text-[11px] text-muted">{location.phone}</p>}
                    </div>
                  </div>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {!active && location.is_active && (
                      <button onClick={() => activate(location)} className="rounded-xl bg-teal-600 px-3 py-1.5 text-[11px] font-semibold text-white">
                        Work here
                      </button>
                    )}
                    {canManage && (
                      <button
                        onClick={() => setDraft({ id: location.id, name: location.name, code: location.code || '', address: location.address || '', phone: location.phone || '' })}
                        className="rounded-xl surface-elevated px-3 py-1.5 text-[11px] font-semibold text-secondary"
                      >
                        Edit
                      </button>
                    )}
                    {canManage && locations.length > 1 && (
                      <button onClick={() => deactivate(location)} className="rounded-xl border border-coral-400/30 px-3 py-1.5 text-[11px] font-semibold text-coral-500">
                        Deactivate
                      </button>
                    )}
                  </div>
                </div>
              )
            })}
            {locations.length === 0 && <Empty title="No locations yet" body="Add your first business location to start recording sales and expenses." />}
          </div>
        )}
      </div>

      {draft && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 backdrop-blur-sm lg:items-center lg:p-6" onClick={() => setDraft(null)}>
          <div className="w-full max-w-md rounded-t-3xl surface-bg border-t border-white/10 p-4 pb-8 lg:rounded-3xl lg:w-full lg:max-w-lg" onClick={(e) => e.stopPropagation()}>
            <div className="mb-4 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Building2 size={18} className="text-purple-500" />
                <h2 className="text-base font-semibold text-primary">{draft.id ? 'Edit location' : 'New location'}</h2>
              </div>
              <button onClick={() => setDraft(null)} className="flex h-8 w-8 items-center justify-center rounded-full surface-elevated text-secondary" aria-label="Close">
                <X size={16} />
              </button>
            </div>
            <Field label="Location name" value={draft.name} onChange={(v) => setDraft({ ...draft, name: v })} placeholder="e.g. Main shop" autoFocus />
            <Field label="Short code (optional)" value={draft.code} onChange={(v) => setDraft({ ...draft, code: v.toUpperCase() })} placeholder="e.g. MAIN" />
            <Field label="Address (optional)" value={draft.address} onChange={(v) => setDraft({ ...draft, address: v })} placeholder="Street, area, city" />
            <Field label="Phone (optional)" value={draft.phone} onChange={(v) => setDraft({ ...draft, phone: v })} placeholder="080..." />
            <button onClick={save} disabled={saving} className="mt-5 w-full rounded-2xl bg-purple-600 py-3.5 text-sm font-semibold text-white disabled:opacity-50">
              {saving ? 'Saving…' : draft.id ? 'Save changes' : 'Add location'}
            </button>
          </div>
        </div>
      )}
    </FeaturePage>
  )
}

function Field({ label, value, onChange, placeholder, autoFocus }: {
  label: string
  value: string
  onChange: (value: string) => void
  placeholder?: string
  autoFocus?: boolean
}) {
  return (
    <>
      <p className="mb-2 mt-3 text-[10px] font-semibold uppercase tracking-[0.14em] text-muted">{label}</p>
      <input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        autoFocus={autoFocus}
        className="w-full rounded-2xl surface-elevated px-4 py-3.5 text-sm text-primary placeholder:text-muted focus:outline-none"
      />
    </>
  )
}

function Empty({ title, body }: { title: string; body: string }) {
  return (
    <div className="surface-card card-soft rounded-2xl p-6 text-center">
      <p className="text-sm font-semibold text-primary">{title}</p>
      <p className="mt-1 text-xs text-muted">{body}</p>
    </div>
  )
}

function Spinner() {
  return <div className="flex justify-center py-12"><div className="h-6 w-6 animate-spin rounded-full border-2 border-purple-400 border-t-transparent" /></div>
}
