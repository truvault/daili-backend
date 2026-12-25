import React, { useState } from 'react'
import { Layers, MapPin } from 'lucide-react'
import toast from 'react-hot-toast'
import { useTenantStore } from '../../store'

export function WriteLocationNotice() {
  const { context, switchContext } = useTenantStore()
  const [busy, setBusy] = useState<string | null>(null)

  if (!context?.all_locations || !context.business) return null

  const choose = async (locationId: string) => {
    setBusy(locationId)
    try {
      await switchContext(context.business!.id, locationId)
      toast.success('Location selected')
    } catch (e: any) {
      toast.error(e?.response?.data?.message || 'Could not select location')
    } finally {
      setBusy(null)
    }
  }

  return (
    <div className="mb-4 rounded-2xl border border-amber-400/30 bg-amber-400/10 p-3">
      <div className="flex items-center gap-2 text-amber-700 dark:text-amber-300">
        <Layers size={15} />
        <p className="text-xs font-semibold">Choose one location to record entries</p>
      </div>
      <p className="mt-1 text-[11px] text-amber-700/80 dark:text-amber-200/80">
        You are viewing all locations. New sales and expenses must belong to a specific location.
      </p>
      <div className="mt-2 flex flex-wrap gap-1.5">
        {context.locations.map((location) => (
          <button
            key={location.id}
            disabled={busy !== null}
            onClick={() => choose(location.id)}
            className="flex items-center gap-1 rounded-xl bg-white/60 px-2.5 py-1.5 text-[11px] font-semibold text-amber-800 dark:bg-white/10 dark:text-amber-100 disabled:opacity-50"
          >
            <MapPin size={11} /> {location.name}
          </button>
        ))}
      </div>
    </div>
  )
}
