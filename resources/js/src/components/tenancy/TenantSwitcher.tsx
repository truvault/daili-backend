import React, { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { Building2, Check, ChevronDown, Layers, MapPin, X } from 'lucide-react'
import toast from 'react-hot-toast'
import { useTenantStore, useUIStore } from '../../store'

interface TenantSwitcherProps {
  onDark?: boolean
}

export function TenantSwitcher({ onDark = false }: TenantSwitcherProps) {
  const { context, loaded, switchContext } = useTenantStore()
  const { openFeature } = useUIStore()
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState<string | null>(null)

  useEffect(() => {
    if (!open) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false)
    }
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = previousOverflow
    }
  }, [open])

  if (!loaded || !context?.business) return null

  const activeBusiness = context.business
  const activeLocation = context.location
  const label = context.all_locations
    ? 'All locations'
    : activeLocation?.name || activeBusiness.name
  const showBusinessName = context.businesses.length > 1 && activeBusiness.name !== label

  const chooseBusiness = async (businessId: string) => {
    if (businessId === activeBusiness.id) return
    setBusy(businessId)
    try {
      await switchContext(businessId)
      setOpen(false)
      toast.success('Business switched')
    } catch (e: any) {
      toast.error(e?.response?.data?.message || 'Could not switch business')
    } finally {
      setBusy(null)
    }
  }

  const chooseLocation = async (locationId: string | null) => {
    setBusy(locationId ?? 'all')
    try {
      await switchContext(activeBusiness.id, locationId)
      setOpen(false)
      toast.success(locationId ? 'Location switched' : 'Showing all locations')
    } catch (e: any) {
      toast.error(e?.response?.data?.message || 'Could not switch location')
    } finally {
      setBusy(null)
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={`flex min-w-0 max-w-[190px] flex-1 items-center gap-1.5 rounded-xl px-2 py-1.5 text-left transition active:scale-[0.99] sm:gap-2 sm:px-2.5 ${
          onDark
            ? 'bg-white/10 ring-1 ring-white/15 backdrop-blur-sm'
            : 'surface-card card-soft-sm'
        }`}
        aria-label="Switch business or location"
        aria-haspopup="dialog"
      >
        <span
          className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-lg ${
            onDark
              ? 'bg-white/15 text-white'
              : 'bg-purple-500/10 text-purple-500 dark:text-purple-300'
          }`}
        >
          {context.all_locations ? <Layers size={13} /> : <MapPin size={13} />}
        </span>
        <span className="min-w-0 flex-1">
          <span
            className={`block truncate text-[11px] font-semibold leading-tight ${
              onDark ? 'text-white' : 'text-primary'
            }`}
          >
            {label}
          </span>
          {showBusinessName && (
            <span
              className={`block truncate text-[10px] leading-tight ${
                onDark ? 'text-purple-100' : 'text-muted'
              }`}
            >
              {activeBusiness.name}
            </span>
          )}
        </span>
        <ChevronDown size={12} className={`shrink-0 ${onDark ? 'text-purple-100' : 'text-muted'}`} />
      </button>

      {open && createPortal(
        <div
          className="fixed inset-0 z-[100] flex items-end justify-center bg-black/45 backdrop-blur-sm"
          onClick={() => setOpen(false)}
          role="presentation"
        >
          <div
            className="flex max-h-[86vh] w-full max-w-md flex-col overflow-hidden rounded-t-3xl border-t border-black/5 surface-bg shadow-2xl dark:border-white/10"
            style={{ maxHeight: '86dvh' }}
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-label="Switch business or location"
          >
            <div className="sticky top-0 z-10 flex shrink-0 items-start justify-between gap-3 border-b border-black/5 surface-bg/95 px-4 pb-3 pt-4 backdrop-blur dark:border-white/10">
              <div className="min-w-0">
                <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-muted">Working context</p>
                <h2 className="mt-1 text-lg font-semibold text-primary">Business & location</h2>
              </div>
              <button
                onClick={() => setOpen(false)}
                aria-label="Close"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full surface-elevated text-secondary"
              >
                <X size={16} />
              </button>
            </div>

            <div className="overflow-y-auto overscroll-contain px-4 pb-[calc(1.25rem+env(safe-area-inset-bottom))] pt-4">
            {context.businesses.length > 1 && (
              <>
                <p className="mb-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-muted">Businesses</p>
                <div className="mb-5 space-y-1.5">
                  {context.businesses.map((b) => {
                    const active = b.id === activeBusiness.id
                    return (
                      <button
                        key={b.id}
                        disabled={busy !== null}
                        onClick={() => chooseBusiness(b.id)}
                        className={`flex w-full items-center gap-3 rounded-2xl border p-3 text-left transition ${
                          active ? 'border-purple-400/50 bg-purple-500/10' : 'surface-card card-soft-sm'
                        }`}
                      >
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-purple-500/10 text-purple-500 dark:text-purple-300">
                          <Building2 size={17} />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-semibold text-primary">{b.name}</span>
                          <span className="block truncate text-[10px] capitalize text-muted">{b.role} · {b.locations.length} location(s)</span>
                        </span>
                        {active && <Check size={16} className="text-purple-500" />}
                      </button>
                    )
                  })}
                </div>
              </>
            )}

            <p className="mb-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-muted">Locations</p>
            <div className="space-y-1.5">
              {context.locations.map((loc) => {
                const active = !context.all_locations && loc.id === activeLocation?.id
                return (
                  <button
                    key={loc.id}
                    disabled={busy !== null}
                    onClick={() => chooseLocation(loc.id)}
                    className={`flex w-full items-center gap-3 rounded-2xl border p-3 text-left transition ${
                      active ? 'border-teal-400/50 bg-teal-500/10' : 'surface-card card-soft-sm'
                    }`}
                  >
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-teal-500/10 text-teal-600 dark:text-teal-300">
                      <MapPin size={15} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold text-primary">{loc.name}</span>
                      <span className="block truncate text-[10px] text-muted">{loc.code}{loc.address ? ` · ${loc.address}` : ''}</span>
                    </span>
                    {active && <Check size={16} className="text-teal-500" />}
                  </button>
                )
              })}

              {context.can_view_consolidated && (
                <button
                  disabled={busy !== null}
                  onClick={() => chooseLocation(null)}
                  className={`flex w-full items-center gap-3 rounded-2xl border p-3 text-left transition ${
                    context.all_locations ? 'border-purple-400/50 bg-purple-500/10' : 'surface-card card-soft-sm'
                  }`}
                >
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-purple-500/10 text-purple-500 dark:text-purple-300">
                    <Layers size={15} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-semibold text-primary">All locations</span>
                    <span className="block text-[10px] text-muted">Read-only consolidated view</span>
                  </span>
                  {context.all_locations && <Check size={16} className="text-purple-500" />}
                </button>
              )}
            </div>

            <div className="mt-4 grid grid-cols-2 gap-2">
              <button
                onClick={() => { setOpen(false); openFeature('locations') }}
                className="rounded-2xl surface-elevated px-3 py-3 text-xs font-semibold text-secondary"
              >
                Manage locations
              </button>
              <button
                onClick={() => { setOpen(false); openFeature('team') }}
                className="rounded-2xl surface-elevated px-3 py-3 text-xs font-semibold text-secondary"
              >
                Team & access
              </button>
            </div>
            </div>
          </div>
        </div>,
        document.body
      )}
    </>
  )
}
