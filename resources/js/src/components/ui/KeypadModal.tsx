import { useEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { Delete, Check, Loader2 } from 'lucide-react'

interface KeypadModalProps {
  isOpen: boolean
  onClose: () => void
  value: string
  onChange: (value: string) => void
  onConfirm?: (value: string) => void | Promise<void>
  maxLength?: number
  title?: string
  placeholder?: string
  showTypedValue?: boolean
  isLoading?: boolean
  allowDecimal?: boolean
  children?: ReactNode
  layerClass?: string
}

const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'del', '0', 'enter']

export default function KeypadModal({
  isOpen,
  onClose,
  value,
  onChange,
  onConfirm,
  maxLength = 6,
  title = 'Enter PIN',
  showTypedValue = false,
  isLoading = false,
  allowDecimal = false,
  children,
  layerClass = 'z-[70]',
}: KeypadModalProps) {
  const [shake, setShake] = useState(false)
  const [processing, setProcessing] = useState(false)
  const panelRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!isOpen) return
    const handlePointerDown = (event: PointerEvent) => {
      if (isLoading || processing) return
      const target = event.target
      if (!(target instanceof Node)) return
      if (panelRef.current?.contains(target)) return
      if (target instanceof Element && target.closest('[data-keypad-trigger]')) return
      onClose()
    }
    document.addEventListener('pointerdown', handlePointerDown)
    return () => document.removeEventListener('pointerdown', handlePointerDown)
  }, [isOpen, onClose, isLoading, processing])

  const vibrate = () => {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(8)
    }
  }

  const digitCount = (v: string) => v.replace(/\D/g, '').length

  const handleDigit = (digit: string) => {
    if (isLoading || processing || digitCount(value) >= maxLength) return
    vibrate()
    const next = value + digit
    onChange(next)
    if (!allowDecimal && next.length >= maxLength) {
      if (showTypedValue) window.setTimeout(onClose, 180)
      else onClose()
    }
  }

  const handleDot = () => {
    if (isLoading || processing || !allowDecimal || value.includes('.')) return
    vibrate()
    onChange(value ? `${value}.` : '0.')
  }

  const handleBackspace = () => {
    if (isLoading || processing) return
    vibrate()
    onChange(value.slice(0, -1))
  }

  const handleConfirm = async () => {
    if (isLoading || processing) return
    if (value.length === 0) {
      setShake(true)
      setTimeout(() => setShake(false), 400)
      return
    }
    setProcessing(true)
    try {
      await onConfirm?.(value)
    } finally {
      setProcessing(false)
      onClose()
    }
  }

  const keyLayout = allowDecimal
    ? ['1', '2', '3', '4', '5', '6', '7', '8', '9', '.', '0', 'del', 'enter']
    : keys

  return createPortal(
    <AnimatePresence>
      {isOpen ? (
        <motion.div
          ref={panelRef}
          initial={{ y: '100%' }}
          animate={{ y: 0 }}
          exit={{ y: '100%' }}
          transition={{ type: 'spring', damping: 25, stiffness: 300 }}
          className={`fixed inset-x-0 bottom-0 ${layerClass} w-full`}
          onClick={(event) => event.stopPropagation()}
        >
          <div className="w-full rounded-t-[28px] border border-surface-border bg-surface-card px-5 pb-[max(1rem,env(safe-area-inset-bottom))] pt-5 shadow-[0_-10px_40px_rgba(24,24,40,0.16)] sm:mx-auto sm:max-w-md sm:rounded-t-2xl">
            <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-surface-border" />
            <p className={`${showTypedValue ? 'mb-1.5 text-left' : 'mb-4 text-center'} text-[11px] font-semibold uppercase tracking-wider text-muted`}>{title}</p>
            {showTypedValue && (
              <div className="mb-4 flex h-12 items-center rounded-xl border border-surface-border bg-surface-elevated px-4 text-lg font-semibold tracking-[0.3em] text-primary">
                {value || <span className="text-sm font-normal tracking-normal text-muted">Enter value</span>}
              </div>
            )}
            {children && <div className="mb-4">{children}</div>}

            <motion.div
              animate={shake ? { x: [-10, 10, -10, 10, 0] } : {}}
              transition={{ duration: 0.4 }}
              className="mx-auto grid max-w-xs grid-cols-3 gap-2"
            >
              {keyLayout.map((key, index) => {
                if (key === 'enter') {
                  return (
                    <button
                      key={`${key}-${index}`}
                      type="button"
                      onClick={handleConfirm}
                      disabled={processing || isLoading || value.length === 0}
                      className={`flex h-14 items-center justify-center rounded-xl bg-purple-400 text-white shadow-sm transition-all active:scale-95 disabled:opacity-40 ${allowDecimal ? 'col-span-3' : ''}`}
                      aria-label="Confirm"
                    >
                      {processing || isLoading ? <Loader2 size={22} className="animate-spin" /> : <Check size={24} />}
                    </button>
                  )
                }
                if (key === 'del') {
                  return (
                    <button
                      key={`${key}-${index}`}
                      type="button"
                      onClick={handleBackspace}
                      disabled={value.length === 0 || processing || isLoading}
                      className="flex h-14 items-center justify-center rounded-xl bg-purple-400/10 text-purple-500 transition-all active:scale-95 disabled:opacity-30"
                      aria-label="Delete last digit"
                    >
                      <Delete size={22} />
                    </button>
                  )
                }
                if (key === '.') {
                  return (
                    <button
                      key={`${key}-${index}`}
                      type="button"
                      onClick={handleDot}
                      disabled={processing || isLoading || value.includes('.')}
                      className="flex h-14 items-center justify-center rounded-xl bg-surface-elevated text-2xl font-bold text-primary transition-all active:scale-95 disabled:opacity-30"
                      aria-label="Decimal point"
                    >
                      .
                    </button>
                  )
                }
                return (
                  <button
                    key={`${key}-${index}`}
                    type="button"
                    onClick={() => handleDigit(key)}
                    disabled={processing || isLoading || digitCount(value) >= maxLength}
                    className="flex h-14 items-center justify-center rounded-xl bg-surface-elevated text-xl font-semibold text-primary transition-all active:scale-95 disabled:opacity-30"
                  >
                    {key}
                  </button>
                )
              })}
            </motion.div>
          </div>
        </motion.div>
      ) : null}
    </AnimatePresence>,
    document.body
  )
}
