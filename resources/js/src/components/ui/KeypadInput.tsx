import React from 'react'
import KeypadModal from './KeypadModal'
import { useKeypadField } from '../../hooks/useKeypadField'

interface KeypadInputProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'onChange' | 'value' | 'inputMode'> {
  value: string
  onChange: (value: string) => void
  maxLength?: number
  keypadTitle?: string
  keypadShowValue?: boolean
  allowDecimal?: boolean
  layerClass?: string
}

export default function KeypadInput({
  value,
  onChange,
  maxLength = 12,
  keypadTitle,
  keypadShowValue = false,
  allowDecimal = false,
  layerClass,
  ...rest
}: KeypadInputProps) {
  const field = useKeypadField({
    value,
    onChange,
    maxLength,
    title: keypadTitle || rest['aria-label'] || rest.placeholder || 'Enter digits',
    placeholder: rest.placeholder,
    showTypedValue: keypadShowValue,
    allowDecimal,
  })

  return (
    <>
      <input
        {...rest}
        {...field.inputProps}
        value={value}
        onChange={(e) => field.setValue(e.target.value)}
      />
      <KeypadModal {...field.modalProps} layerClass={layerClass} />
    </>
  )
}
