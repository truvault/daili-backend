import { useState, type FocusEvent } from 'react'
import { useIsMobile } from './useIsMobile'

interface KeypadFieldOptions {
  value: string
  onChange: (value: string) => void
  maxLength?: number
  title?: string
  placeholder?: string
  showTypedValue?: boolean
  allowDecimal?: boolean
}

export function useKeypadField({ value, onChange, maxLength = 12, title, placeholder, showTypedValue = false, allowDecimal = false }: KeypadFieldOptions) {
  const isMobile = useIsMobile()
  const [isOpen, setIsOpen] = useState(false)

  const setValue = (next: string) => {
    if (allowDecimal) {
      const cleaned = next.replace(/[^\d.]/g, '').replace(/(\..*)\./g, '$1')
      const [whole, fraction = ''] = cleaned.split('.')
      const limited = cleaned.includes('.')
        ? `${whole.slice(0, Math.max(1, maxLength - 1))}.${fraction.slice(0, 8)}`
        : whole.slice(0, maxLength)
      onChange(limited)
      return
    }
    onChange(next.replace(/\D/g, '').slice(0, maxLength))
  }

  const inputProps = {
    readOnly: isMobile,
    inputMode: 'none' as const,
    onFocus: (event: FocusEvent<HTMLInputElement>) => {
      if (!isMobile) return
      event.currentTarget.blur()
      setIsOpen(true)
    },
    onClick: () => {
      if (isMobile) setIsOpen(true)
    },
    'data-keypad-trigger': true,
  }

  return {
    value,
    setValue,
    isMobile,
    isOpen: isOpen && isMobile,
    open: () => setIsOpen(true),
    close: () => setIsOpen(false),
    inputProps,
    modalProps: {
      isOpen: isOpen && isMobile,
      onClose: () => setIsOpen(false),
      value,
      onChange: setValue,
      onConfirm: () => setIsOpen(false),
      maxLength,
      title,
      placeholder,
      showTypedValue,
      allowDecimal,
    },
  }
}
