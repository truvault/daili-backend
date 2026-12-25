import React, { useEffect, useMemo, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Check, Search, X } from 'lucide-react'

export interface OptionItem<T extends string = string> {
  value: T
  label: string
  sub?: string
  icon?: React.ReactNode
}

interface OptionDrawerProps<T extends string = string> {
  open: boolean
  onClose: () => void
  title: string
  options: OptionItem<T>[]
  selected?: T | null
  onSelect: (option: OptionItem<T>) => void
  searchable?: boolean
  searchPlaceholder?: string
  columns?: 1 | 2
  layerClass?: string
}

export default function OptionDrawer<T extends string = string>({
  open,
  onClose,
  title,
  options,
  selected,
  onSelect,
  searchable = false,
  searchPlaceholder = 'Search…',
  columns = 1,
  layerClass = 'z-[70]',
}: OptionDrawerProps<T>) {
  const [query, setQuery] = useState('')

  useEffect(() => {
    if (!open) setQuery('')
  }, [open])

  useEffect(() => {
    if (!open) return
    document.body.style.overflow = 'hidden'
    return () => { document.body.style.overflow = '' }
  }, [open])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return options
    return options.filter((o) =>
      o.label.toLowerCase().includes(q) ||
      (o.sub?.toLowerCase().includes(q) ?? false)
    )
  }, [options, query])

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.15 }}
          onClick={() => { onClose(); setQuery('') }}
          className={`fixed inset-0 ${layerClass} flex items-end bg-black/50 backdrop-blur-[2px]`}
        >
          <motion.div
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            transition={{ type: 'spring', damping: 30, stiffness: 300 }}
            onClick={(e) => e.stopPropagation()}
            className="bg-surface-card flex w-full flex-col rounded-t-[24px] border-t border-surface-border pb-[max(1rem,env(safe-area-inset-bottom))] shadow-2xl sm:mx-auto sm:max-w-lg"
            style={{ maxHeight: '82vh' }}
          >
            <div className="flex justify-center pt-3 pb-1">
              <div className="h-1 w-10 rounded-full bg-surface-border" />
            </div>
            <div className="flex h-12 shrink-0 items-center gap-3 border-b border-surface-border px-4">
              <div className="flex-1">
                <h2 className="text-base font-bold text-primary">{title}</h2>
              </div>
              <span className="text-xs text-muted">{filtered.length}</span>
              <button
                type="button"
                onClick={() => { onClose(); setQuery('') }}
                className="-mr-1 p-1 text-muted"
                aria-label="Close"
              >
                <X size={20} />
              </button>
            </div>

            {searchable && (
              <div className="shrink-0 px-4 py-3">
                <div className="relative">
                  <Search size={16} className="text-muted absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder={searchPlaceholder}
                    autoFocus
                    className="h-11 w-full rounded-xl bg-surface-elevated pl-9 pr-4 text-sm text-primary outline-none placeholder:text-muted"
                  />
                  {query && (
                    <button type="button" onClick={() => setQuery('')} className="text-muted absolute right-3 top-1/2 -translate-y-1/2">
                      <X size={16} />
                    </button>
                  )}
                </div>
              </div>
            )}

            <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-6 pt-3">
              {filtered.length === 0 ? (
                <div className="py-12 text-center">
                  <p className="text-sm text-muted">No options found</p>
                </div>
              ) : (
                <div className={columns === 2 ? 'grid grid-cols-2 gap-2' : 'space-y-1'}>
                  {filtered.map((option) => {
                    const isSelected = selected === option.value
                    return (
                      <button
                        key={option.value}
                        type="button"
                        onClick={() => {
                          onSelect(option)
                          onClose()
                          setQuery('')
                        }}
                        className={`flex w-full items-center gap-3 rounded-xl p-3 text-left transition-colors ${
                          isSelected
                            ? 'border border-purple-400/30 bg-purple-400/10'
                            : 'border border-transparent hover:bg-surface-elevated'
                        }`}
                      >
                        {option.icon}
                        <span className="min-w-0 flex-1">
                          <span className={`block truncate text-sm font-medium ${isSelected ? 'text-purple-500 dark:text-purple-300' : 'text-primary'}`}>
                            {option.label}
                          </span>
                          {option.sub && <span className="block truncate text-xs text-muted">{option.sub}</span>}
                        </span>
                        {isSelected && <Check size={16} className="shrink-0 text-purple-400" />}
                      </button>
                    )
                  })}
                </div>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
