import React, { useEffect, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import toast from 'react-hot-toast'
import { businessApi, type InventoryItem, type InventoryList, type InventoryDetail } from '../../services/api'
import { useAuthStore, useUIStore, useTenantStore } from '../../store'
import { formatNaira, formatNairaCompact, koboToNaira } from '../../utils/format'
import { FeaturePage } from '../../components/layout/FeaturePage'
import { WriteLocationNotice } from '../../components/tenancy/WriteLocationNotice'
import KeypadInput from '../../components/ui/KeypadInput'

type Modal =
  | { kind: 'add' }
  | { kind: 'edit'; id: string }
  | { kind: 'restock'; id: string }
  | { kind: 'adjust'; id: string }
  | { kind: 'details'; id: string }
  | null

const EMPTY_FORM = {
  name: '',
  unit: '',
  cost_price: '',
  sale_price: '',
  quantity: '',
  low_stock_threshold: '5',
}

export default function InventoryScreen() {
  const { user } = useAuthStore()
  const { openFeature } = useUIStore()
  const allLocations = useTenantStore((s) => !!s.context?.all_locations)
  const [inventory, setInventory] = useState<InventoryList>({ items: [], low_stock_count: 0, total_value_kobo: 0 })
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [modal, setModal] = useState<Modal>(null)
  const [form, setForm] = useState(EMPTY_FORM)
  const [restockQty, setRestockQty] = useState('')
  const [restockCost, setRestockCost] = useState('')
  const [adjustQty, setAdjustQty] = useState('')
  const [detail, setDetail] = useState<InventoryDetail | null>(null)

  const firstName = user?.full_name?.split(' ')[0] || ''

  const openDetails = async (id: string) => {
    try {
      const { data } = await businessApi.inventory.lots(id)
      setDetail(data)
    } catch {
      toast.error('Could not load item details')
    }
  }

  useEffect(() => {
    if (modal?.kind === 'details') openDetails(modal.id)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [modal?.kind === 'details' ? modal?.id : null])

  const load = async () => {
    try {
      const { data } = await businessApi.inventory.list()
      setInventory(data)
    } catch {
      toast.error('Could not load inventory')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    load()
  }, [])

  const set = (k: keyof typeof EMPTY_FORM) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.value }))

  const requireLocation = () => {
    if (allLocations) {
      toast.error('Select one location to make inventory changes.')
      return false
    }
    return true
  }

  const openAdd = () => {
    if (!requireLocation()) return
    setForm(EMPTY_FORM)
    setModal({ kind: 'add' })
  }

  const openEdit = (item: InventoryItem) => {
    setForm({
      name: item.name,
      unit: item.unit || '',
      cost_price: item.cost_price ? String(item.cost_price) : '',
      sale_price: item.sale_price ? String(item.sale_price) : '',
      quantity: String(item.quantity),
      low_stock_threshold: String(item.low_stock_threshold),
    })
    setModal({ kind: 'edit', id: item.id })
  }

  const saveItem = async () => {
    if (!requireLocation()) return
    if (!form.name.trim()) { toast.error('Enter the item name'); return }
    setSaving(true)
    try {
      if (modal?.kind === 'edit') {
        const r = await businessApi.inventory.update(modal.id, {
          name: form.name.trim(),
          unit: form.unit.trim() || undefined,
          cost_price: form.cost_price ? parseFloat(form.cost_price) : 0,
          sale_price: form.sale_price ? parseFloat(form.sale_price) : 0,
          quantity: form.quantity ? parseInt(form.quantity) : 0,
          low_stock_threshold: parseInt(form.low_stock_threshold) || 5,
        })
        setInventory((prev) => ({
          ...prev,
          items: prev.items.map((i) => (i.id === modal.id ? r.data.item : i)),
        }))
        toast.success('Item updated!')
      } else {
        const r = await businessApi.inventory.create({
          name: form.name.trim(),
          unit: form.unit.trim() || undefined,
          cost_price: form.cost_price ? parseFloat(form.cost_price) : 0,
          sale_price: form.sale_price ? parseFloat(form.sale_price) : 0,
          quantity: form.quantity ? parseInt(form.quantity) : 0,
          low_stock_threshold: parseInt(form.low_stock_threshold) || 5,
        })
        setInventory((prev) => ({ ...prev, items: [r.data.item, ...prev.items] }))
        toast.success('Item added!')
      }
      setModal(null)
    } catch {
      toast.error('Could not save item')
    } finally { setSaving(false) }
  }

  const removeItem = async (item: InventoryItem) => {
    if (!requireLocation()) return
    if (!window.confirm(`Remove '${item.name}' from inventory?`)) return
    try {
      await businessApi.inventory.remove(item.id)
      setInventory((prev) => ({ ...prev, items: prev.items.filter((i) => i.id !== item.id) }))
      toast.success('Item removed')
    } catch {
      toast.error('Could not remove item')
    }
  }

  const doRestock = async () => {
    if (!modal || modal.kind !== 'restock') return
    if (!requireLocation()) return
    const qty = parseInt(restockQty)
    if (!qty || qty <= 0) { toast.error('Enter how many you restocked'); return }
    setSaving(true)
    try {
      const r = await businessApi.inventory.restock(modal.id, {
        quantity: qty,
        cost_price: restockCost ? parseFloat(restockCost) : undefined,
      })
      setInventory((prev) => ({ ...prev, items: prev.items.map((i) => (i.id === modal.id ? r.data.item : i)) }))
      toast.success(`Restocked ${qty} unit(s)!`)
      setModal(null)
    } catch {
      toast.error('Could not restock')
    } finally { setSaving(false) }
  }

  const doAdjust = async () => {
    if (!modal || modal.kind !== 'adjust') return
    if (!requireLocation()) return
    const qty = parseInt(adjustQty)
    if (isNaN(qty) || qty < 0) { toast.error('Enter a valid new quantity'); return }
    setSaving(true)
    try {
      const r = await businessApi.inventory.adjust(modal.id, { quantity: qty, note: 'Stock adjustment' })
      setInventory((prev) => ({
        ...prev,
        items: prev.items.map((i) => (i.id === modal.id ? r.data.item : i)),
      }))
      toast.success('Stock adjusted')
      setModal(null)
    } catch (e: any) {
      toast.error(e?.response?.data?.message || 'Could not adjust stock')
    } finally { setSaving(false) }
  }

  const totalValue = formatNairaCompact(koboToNaira(inventory.total_value_kobo))

  if (loading) {
    return (
      <div className="flex items-center justify-center h-48">
        <div className="w-6 h-6 border-2 border-purple-400 border-t-transparent rounded-full animate-spin" />
      </div>
    )
  }

  return (
    <div className="pb-6">
      <FeaturePage
        feature="inventory"
        title={`${firstName ? `${firstName}'s` : ''} Inventory`}
        subtitle="Track stock, restock on time and never miss a sale."
      >
        <div className="px-4 pt-4 lg:mx-auto lg:max-w-6xl lg:px-8 lg:pt-6 lg:pb-10">
          <WriteLocationNotice />
          <div className="grid grid-cols-3 gap-3">
            <div className="surface-card rounded-2xl card-soft-sm p-3 lg:py-5">
              <p className="text-[11px] text-muted">Items</p>
              <p className="text-lg font-bold text-primary">{inventory.items.length}</p>
            </div>
            <div className="surface-card rounded-2xl card-soft-sm p-3 lg:py-5">
              <p className="text-[11px] text-muted">Low stock</p>
              <p className={`text-lg font-bold ${inventory.low_stock_count > 0 ? 'text-amber-500' : 'text-primary'}`}>{inventory.low_stock_count}</p>
            </div>
            <div className="surface-card rounded-2xl card-soft-sm p-3 lg:py-5">
              <p className="text-[11px] text-muted">Stock value</p>
              <p className="text-lg font-bold text-primary">{totalValue}</p>
            </div>
          </div>

      {inventory.items.length === 0 ? (
        <div className="mt-8">
          <div className="surface-card rounded-3xl card-soft p-6 text-center">
            <p className="text-lg font-semibold text-primary">No inventory yet</p>
            <p className="text-sm text-muted mt-2">Add the products you sell to track stock, record sales and get restock alerts.</p>
            <button onClick={openAdd} disabled={allLocations} className="mt-4 w-full bg-purple-600 text-white font-semibold py-3 rounded-2xl disabled:opacity-40">
              Add your first item
            </button>
          </div>
        </div>
      ) : (
        <div className="mt-4 space-y-3 lg:grid lg:grid-cols-2 xl:grid-cols-3 lg:gap-3 lg:space-y-0">
          {inventory.items.map((item) => {
            const itemValue = formatNaira(koboToNaira(item.stock_value_kobo))
            return (
              <div key={item.id} className="surface-card rounded-2xl card-soft-sm p-4">
                <div className="flex items-start justify-between">
                  <div className="min-w-0">
                    <p className="font-semibold text-primary truncate">{item.name}</p>
                    {item.sku && <p className="text-xs text-muted mt-0.5">SKU: {item.sku}</p>}
                  </div>
                  <div className="text-right shrink-0 ml-3">
                    <p className="text-sm font-semibold text-primary">{itemValue}</p>
                    <p className="text-xs text-muted">
                      {item.quantity} {item.unit || 'units'}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 mt-3 flex-wrap">
                  {item.quantity === 0 ? (
                    <span className="text-[11px] font-semibold px-2.5 py-1 rounded-full bg-red-100 text-red-600 dark:bg-red-900/40 dark:text-red-300">Out of stock</span>
                  ) : item.is_low_stock ? (
                    <span className="text-[11px] font-semibold px-2.5 py-1 rounded-full bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300">Low stock</span>
                  ) : (
                    <span className="text-[11px] font-semibold px-2.5 py-1 rounded-full bg-teal-100 text-teal-700 dark:bg-teal-900/40 dark:text-teal-300">In stock</span>
                  )}
                  <span className="text-xs text-muted">Sells {formatNaira(item.sale_price)}</span>
                  {item.cost_price > 0 && (
                    <span className="text-xs text-muted">· Cost {formatNaira(item.cost_price)}</span>
                  )}
                  {typeof item.lot_count === 'number' && item.lot_count > 1 && (
                    <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-purple-50 text-purple-700 dark:bg-purple-900/30 dark:text-purple-300">
                      {item.lot_count} cost lots
                    </span>
                  )}
                </div>

                <div className="flex gap-2 mt-3">
                  <button
                    onClick={() => openFeature('sale', item.id)}
                    disabled={item.quantity === 0 || allLocations}
                    className="flex-1 bg-teal-600 text-white text-sm font-semibold py-2.5 rounded-xl disabled:opacity-40"
                  >
                    Sell
                  </button>
                  <button
                    onClick={() => { setRestockQty(''); setRestockCost(''); setModal({ kind: 'restock', id: item.id }) }}
                    disabled={allLocations}
                    className="flex-1 bg-purple-600 text-white text-sm font-semibold py-2.5 rounded-xl disabled:opacity-40"
                  >
                    Restock
                  </button>
                  <button
                    onClick={() => { setModal({ kind: 'details', id: item.id }); setDetail(null) }}
                    className="flex-1 surface-elevated text-secondary text-sm font-semibold py-2.5 rounded-xl"
                  >
                    Details
                  </button>
                </div>
                <button
                  onClick={() => { setAdjustQty(String(item.quantity)); setModal({ kind: 'adjust', id: item.id }) }}
                  disabled={allLocations}
                  className="mt-2 w-full text-xs font-medium text-muted py-1.5 hover:text-neutral-700 dark:hover:text-neutral-300 disabled:opacity-40"
                >
                  Adjust stock level
                </button>
              </div>
            )
          })}
        </div>
      )}

      <div className="mt-6">
        <button onClick={openAdd} disabled={allLocations} className="w-full bg-purple-600 text-white font-semibold py-3.5 rounded-2xl disabled:opacity-40">
          Add inventory item
        </button>
      </div>
      </div>
      </FeaturePage>

      <AnimatePresence>
        {modal && (
          <motion.div
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/70 flex items-end z-50 lg:items-center lg:p-6"
            onClick={() => setModal(null)}
          >
            <motion.div
              initial={{ y: 100 }} animate={{ y: 0 }} exit={{ y: 100 }}
              className="bg-surface-card w-full rounded-t-3xl p-6 max-w-sm mx-auto max-h-[88vh] overflow-y-auto lg:rounded-3xl lg:w-full lg:max-w-lg"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between mb-5">
                <div className="w-10 h-1 bg-surface-border rounded-full" />
                <button onClick={() => setModal(null)} className="w-8 h-8 -mr-2 flex items-center justify-center rounded-full bg-surface-elevated text-secondary text-sm" aria-label="Close">✕</button>
              </div>

              {modal.kind === 'add' && (
                <>
                  <h3 className="text-xl font-semibold text-primary mb-4">Add inventory item</h3>
                  <Row label="Item name"><Input value={form.name} onChange={set('name')} placeholder="e.g. Wrapper of eggs" /></Row>
                  <Row label="Unit (optional)"><Input label="Unit" value={form.unit} onChange={set('unit')} placeholder="e.g. crate, bag, pack" /></Row>
                  <Row label="Cost price (₦)"><Input label="Cost price" value={form.cost_price} onChange={set('cost_price')} placeholder="0.00" inputMode="decimal" /></Row>
                  <Row label="Sale price (₦)"><Input label="Sale price" value={form.sale_price} onChange={set('sale_price')} placeholder="0.00" inputMode="decimal" /></Row>
                  <Row label="Opening quantity"><Input label="Opening quantity" value={form.quantity} onChange={set('quantity')} placeholder="0" inputMode="numeric" /></Row>
                  <Row label="Low-stock alert at"><Input label="Low-stock alert at" value={form.low_stock_threshold} onChange={set('low_stock_threshold')} placeholder="5" inputMode="numeric" /></Row>
                  <button onClick={saveItem} disabled={saving} className="mt-5 w-full bg-purple-600 text-white font-semibold py-3.5 rounded-2xl disabled:opacity-50">
                    {saving ? 'Saving…' : 'Add item'}
                  </button>
                </>
              )}

              {modal.kind === 'edit' && (
                <>
                  <h3 className="text-xl font-semibold text-primary mb-4">Edit item</h3>
                  <Row label="Item name"><Input value={form.name} onChange={set('name')} /></Row>
                  <Row label="Unit"><Input label="Unit" value={form.unit} onChange={set('unit')} /></Row>
                  <Row label="Cost price (₦)"><Input label="Cost price" value={form.cost_price} onChange={set('cost_price')} inputMode="decimal" /></Row>
                  <Row label="Sale price (₦)"><Input label="Sale price" value={form.sale_price} onChange={set('sale_price')} inputMode="decimal" /></Row>
                  <Row label="Quantity"><Input label="Quantity" value={form.quantity} onChange={set('quantity')} inputMode="numeric" /></Row>
                  <Row label="Low-stock alert at"><Input label="Low-stock alert at" value={form.low_stock_threshold} onChange={set('low_stock_threshold')} inputMode="numeric" /></Row>
                  <button onClick={saveItem} disabled={saving} className="mt-5 w-full bg-purple-600 text-white font-semibold py-3.5 rounded-2xl disabled:opacity-50">
                    {saving ? 'Saving…' : 'Save changes'}
                  </button>
                  <button
                    onClick={() => removeItem(inventory.items.find((i) => i.id === modal.id)!)}
                    className="mt-3 w-full text-red-500 text-sm font-semibold py-2"
                  >
                    Delete item
                  </button>
                </>
              )}

              {modal.kind === 'restock' && (
                <>
                  <h3 className="text-xl font-semibold text-primary mb-4">Restock item</h3>
                  <Row label="Quantity purchased"><Input label="Quantity purchased" value={restockQty} onChange={(e) => setRestockQty(e.target.value)} inputMode="numeric" placeholder="e.g. 10" /></Row>
                  <Row label="Cost price per unit (₦)"><Input label="Cost price per unit" value={restockCost} onChange={(e) => setRestockCost(e.target.value)} inputMode="decimal" placeholder="0.00" /></Row>
                  <button onClick={doRestock} disabled={saving} className="mt-5 w-full bg-purple-600 text-white font-semibold py-3.5 rounded-2xl disabled:opacity-50">
                    {saving ? 'Saving…' : 'Record restock'}
                  </button>
                </>
              )}

              {modal.kind === 'adjust' && (
                <>
                  <h3 className="text-xl font-semibold text-primary mb-1">Adjust stock</h3>
                  <p className="text-sm text-muted mb-4">Currently {inventory.items.find((i) => i.id === modal.id)?.quantity} in stock</p>
                  <Row label="New quantity"><Input label="New quantity" value={adjustQty} onChange={(e) => setAdjustQty(e.target.value)} inputMode="numeric" placeholder="e.g. 12" /></Row>
                  <button onClick={doAdjust} disabled={saving} className="mt-5 w-full bg-purple-600 text-white font-semibold py-3.5 rounded-2xl disabled:opacity-50">
                    {saving ? 'Saving…' : 'Save adjustment'}
                  </button>
                </>
              )}

              {modal.kind === 'details' && (
                <>
                  <h3 className="text-xl font-semibold text-primary mb-1">Cost lots & movements</h3>
                  <p className="text-sm text-muted mb-4">{inventory.items.find((i) => i.id === modal.id)?.name}</p>

                  {!detail ? (
                    <div className="flex justify-center py-8"><div className="w-6 h-6 border-2 border-purple-400 border-t-transparent rounded-full animate-spin" /></div>
                  ) : (
                    <>
                      <p className="text-xs font-semibold text-muted uppercase tracking-wider mb-2">Cost history (lots)</p>
                      {detail.lots.length === 0 ? (
                        <p className="text-sm text-muted mb-4">No cost lots yet. Restock to create one.</p>
                      ) : (
                        <div className="space-y-2 mb-5">
                          {detail.lots.map((lot) => (
                            <div key={lot.id} className="flex items-center justify-between bg-surface-elevated rounded-xl px-3 py-2.5">
                              <div>
                                <p className="text-sm font-medium text-primary">{formatNaira(lot.unit_cost)} / unit</p>
                                <p className="text-[11px] text-muted">
                                  {lot.purchased_at ? new Date(lot.purchased_at).toLocaleDateString() : '—'} · bought {lot.qty_original} · {lot.qty_remaining} left
                                </p>
                              </div>
                              <p className="text-sm font-semibold text-secondary">{formatNaira(koboToNaira(lot.value_kobo))}</p>
                            </div>
                          ))}
                        </div>
                      )}

                      <p className="text-xs font-semibold text-muted uppercase tracking-wider mb-2">Movements</p>
                      {detail.movements.length === 0 ? (
                        <p className="text-sm text-muted mb-4">No movements yet.</p>
                      ) : (
                        <div className="divide-y divide-surface-border max-h-64 overflow-y-auto">
                          {detail.movements.map((m) => (
                            <div key={m.id} className="flex items-center justify-between py-2.5">
                              <div>
                                <p className="text-sm font-medium text-primary capitalize">{m.type.replace('_', ' ')}</p>
                                <p className="text-[11px] text-muted">
                                  {m.created_at ? new Date(m.created_at).toLocaleString() : '—'}
                                  {m.unit_cost_kobo ? ` · cost ${formatNaira(koboToNaira(m.unit_cost_kobo))}` : ''}
                                </p>
                              </div>
                              <div className="text-right">
                                <p className={`text-sm font-semibold ${m.qty_delta < 0 ? 'text-red-500' : 'text-emerald-600'}`}>
                                  {m.qty_delta > 0 ? '+' : ''}{m.qty_delta}
                                </p>
                                <p className="text-[11px] text-muted">bal {m.balance_after}</p>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}

                      <div className="flex gap-2 mt-5">
                        <button onClick={() => openEdit(inventory.items.find((i) => i.id === modal.id)!)} className="flex-1 bg-surface-elevated text-secondary text-sm font-semibold py-3 rounded-2xl">
                          Edit item
                        </button>
                        <button
                          onClick={() => removeItem(inventory.items.find((i) => i.id === modal.id)!)}
                          className="flex-1 bg-red-400/10 dark:bg-red-500/15 text-red-500 text-sm font-semibold py-3 rounded-2xl"
                        >
                          Delete
                        </button>
                      </div>
                    </>
                  )}
                </>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

function Input({ label, value, onChange, placeholder, inputMode }: any) {
  const className = 'w-full bg-surface-elevated rounded-2xl px-4 py-3 text-primary placeholder:text-muted focus:outline-none'
  if (inputMode === 'numeric' || inputMode === 'decimal') {
    return (
      <KeypadInput
        value={value}
        onChange={(next) => onChange({ target: { value: next } })}
        allowDecimal={inputMode === 'decimal'}
        maxLength={9}
        keypadTitle={label || placeholder || 'Enter number'}
        placeholder={placeholder}
        className={className}
      />
    )
  }
  return (
    <input
      value={value}
      onChange={onChange}
      placeholder={placeholder}
      inputMode={inputMode || 'text'}
      className={className}
    />
  )
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="mb-4">
      <span className="block text-xs font-medium text-muted mb-1.5">{label}</span>
      {children}
    </div>
  )
}
