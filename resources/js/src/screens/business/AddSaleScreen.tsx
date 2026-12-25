// ============================================================
// src/screens/business/AddSaleScreen.tsx
// Clean, focused "Add sale" entry point reached from the Home
// quick action. No stats, no ledger list, no extra buttons — just
// pick a stocked item, set quantity + unit price and record.
// Records a real inventory sale (FIFO costed) via inventory.sell().
// ============================================================
import React, { useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import toast from 'react-hot-toast'
import { businessApi, type InventoryItem, type LedgerEntry } from '../../services/api'
import { useUIStore, useTenantStore } from '../../store'
import { FeaturePage } from '../../components/layout/FeaturePage'
import { WriteLocationNotice } from '../../components/tenancy/WriteLocationNotice'
import { formatNaira, koboToNaira } from '../../utils/format'
import KeypadInput from '../../components/ui/KeypadInput'

export default function AddSaleScreen() {
  const { goHome, saleItemId } = useUIStore()
  const allLocations = useTenantStore((s) => !!s.context?.all_locations)
  const [items, setItems] = useState<InventoryItem[]>([])
  const [selected, setSelected] = useState<InventoryItem | null>(null)
  const [qty, setQty] = useState(1)
  const [price, setPrice] = useState('')
  const [note, setNote] = useState('')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [lastSale, setLastSale] = useState<{ entry: LedgerEntry; itemName: string } | null>(null)

  useEffect(() => {
    ;(async () => {
      try {
        const { data } = await businessApi.inventory.list()
        setItems(data.items)
        if (saleItemId) {
          const pre = data.items.find((i) => i.id === saleItemId)
          if (pre) {
            setSelected(pre)
            setPrice(pre.sale_price ? String(pre.sale_price) : '')
          }
        }
      } catch {
        toast.error('Could not load inventory')
      } finally {
        setLoading(false)
      }
    })()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const pick = (it: InventoryItem) => {
    setSelected(it)
    setPrice(it.sale_price ? String(it.sale_price) : '')
    setQty(1)
  }

  const lineTotal = selected && qty > 0 && price ? qty * parseFloat(price) : 0

  const submit = async () => {
    if (allLocations) { toast.error('Select one location to record a sale.'); return }
    if (!selected) { toast.error('Pick an item to sell'); return }
    if (qty <= 0) { toast.error('Enter how many you sold'); return }
    if (qty > selected.quantity) { toast.error(`Only ${selected.quantity} in stock`); return }
    const unitPrice = price ? parseFloat(price) : 0
    if (!unitPrice || unitPrice <= 0) { toast.error('Enter a valid unit price'); return }
    setSaving(true)
    try {
      const { data } = await businessApi.inventory.sell(selected.id, { quantity: qty, unit_price: unitPrice, note: note.trim() || undefined })
      setLastSale({ entry: data.entry, itemName: selected.name })
      setItems((prev) => prev.map((i) => i.id === selected.id ? { ...i, quantity: i.quantity - qty } : i))
      setQty(1)
      setNote('')
    } catch (e: any) {
      toast.error(e?.response?.data?.message || 'Could not record sale')
    } finally {
      setSaving(false)
    }
  }

  const reset = () => {
    setSelected(null)
    setQty(1)
    setPrice('')
    setNote('')
    setLastSale(null)
  }

  return (
    <FeaturePage feature="sale">
      <div className="px-4 pt-4 pb-6 lg:mx-auto lg:max-w-5xl lg:px-8 lg:pt-6">
        {!lastSale && <WriteLocationNotice />}
        {lastSale ? (
          <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="text-center py-10 lg:mx-auto lg:max-w-md lg:py-16">
            <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-teal-500/15 text-teal-500">
              <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M4 12.5l5 5L20 6.5" />
              </svg>
            </div>
            <h2 className="text-xl font-semibold text-primary">Sale recorded</h2>
            <p className="text-muted text-sm mt-1">
              {lastSale.itemName} · {formatNaira(koboToNaira(lastSale.entry.amount_kobo))}
            </p>
            <div className="mt-8 space-y-2">
              <button onClick={reset} className="w-full bg-purple-600 text-white font-semibold py-3.5 rounded-2xl">
                Add another sale
              </button>
              <button onClick={goHome} className="w-full surface-elevated text-secondary font-semibold py-3.5 rounded-2xl">
                Done
              </button>
            </div>
          </motion.div>
        ) : loading ? (
          <div className="flex justify-center py-12">
            <div className="w-6 h-6 border-2 border-purple-400 border-t-transparent rounded-full animate-spin" />
          </div>
        ) : (
          <>
            <div className="lg:grid lg:grid-cols-2 lg:items-start lg:gap-6">
            <div>
            {/* Step 1 — pick item */}
            <p className="text-secondary text-xs font-semibold tracking-wider mb-2">1 · Pick an item</p>
            {items.length === 0 ? (
              <div className="surface-card rounded-2xl p-6 text-center card-soft">
                <p className="text-primary text-sm font-medium mb-1">No inventory yet</p>
                <p className="text-muted text-xs mb-4">Add products to your inventory before recording sales.</p>
                <button onClick={goHome} className="surface-elevated text-secondary text-sm font-semibold py-2.5 px-5 rounded-xl">
                  Back home
                </button>
              </div>
            ) : (
              <div className="space-y-2 lg:max-h-[32rem] lg:overflow-y-auto lg:pr-1">
                {items.map((it) => (
                  <button
                    key={it.id}
                    disabled={it.quantity <= 0}
                    onClick={() => pick(it)}
                    className={`w-full flex items-center gap-3 rounded-2xl border p-3 text-left transition ${selected?.id === it.id ? 'border-teal-500 bg-teal-500/10' : 'surface-card card-soft-sm'} disabled:opacity-50`}
                  >
                    <span
                      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl"
                      style={{ background: 'rgba(29, 158, 117, 0.14)', color: '#1D9E75' }}
                    >
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M12 3l8 4.5v9L12 21l-8-4.5v-9L12 3z" />
                        <path d="M4 7.5l8 4.5 8-4.5M12 12v9" />
                      </svg>
                    </span>
                    <span className="flex-1 min-w-0">
                      <span className="block text-primary text-sm font-semibold truncate">{it.name}</span>
                      <span className="block text-muted text-[11px]">{it.quantity} in stock · {formatNaira(it.sale_price || 0)}/unit</span>
                    </span>
                    {selected?.id === it.id && (
                      <span className="text-teal-500 font-bold">✓</span>
                    )}
                  </button>
                ))}
              </div>
            )}

            </div>
            <div className="lg:sticky lg:top-24">
            {selected && items.length > 0 && (
              <>
                <p className="mt-5 text-secondary text-xs font-semibold tracking-wider mb-2">2 · Quantity</p>
                <div className="flex items-center justify-between surface-card rounded-2xl card-soft-sm p-3">
                  <span className="text-primary text-sm font-semibold">{selected.name}</span>
                  <div className="flex items-center gap-3">
                    <button
                      onClick={() => setQty((q) => Math.max(1, q - 1))}
                      className="h-9 w-9 rounded-full surface-elevated text-primary font-bold text-lg"
                    >−</button>
                    <span className="w-8 text-center text-lg font-bold text-primary">{qty}</span>
                    <button
                      onClick={() => setQty((q) => Math.min(selected.quantity, q + 1))}
                      className="h-9 w-9 rounded-full surface-elevated text-primary font-bold text-lg"
                    >+</button>
                  </div>
                </div>

                <p className="mt-5 text-secondary text-xs font-semibold tracking-wider mb-2">3 · Unit price (₦)</p>
                <KeypadInput
                  value={price}
                  onChange={setPrice}
                  allowDecimal
                  maxLength={9}
                  keypadTitle="Unit price (₦)"
                  placeholder="0.00"
                  className="w-full surface-elevated rounded-2xl px-4 py-4 text-primary text-lg font-bold focus:outline-none"
                />

                <div className="mt-4 flex items-center justify-between surface-card rounded-2xl card-soft-sm p-4">
                  <span className="text-secondary text-xs font-semibold uppercase tracking-wider">Total</span>
                  <span className="text-primary text-xl font-bold">{formatNaira(lineTotal)}</span>
                </div>

                <input
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Note (optional)"
                  className="mt-4 w-full surface-elevated rounded-2xl px-4 py-3.5 text-primary placeholder:text-muted focus:outline-none"
                />

                <button
                  onClick={submit}
                  disabled={saving || allLocations}
                  className="mt-6 w-full bg-teal-600 text-white font-semibold py-4 rounded-2xl disabled:opacity-50"
                >
                  {saving ? 'Recording…' : `Record sale · ${formatNaira(lineTotal)}`}
                </button>
              </>
            )}
            </div>
            </div>
          </>
        )}
      </div>
    </FeaturePage>
  )
}
