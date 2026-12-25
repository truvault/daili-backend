import React, { useState } from 'react'
import { Eye, EyeOff } from 'lucide-react'

interface PasswordFieldProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'type'> {
  wrapClassName?: string
}

export default function PasswordField({ className = '', wrapClassName = '', ...rest }: PasswordFieldProps) {
  const [shown, setShown] = useState(false)

  return (
    <div className={`relative ${wrapClassName}`}>
      <input
        {...rest}
        type={shown ? 'text' : 'password'}
        className={`password-field-input ${className} pr-12`}
      />
      <button
        type="button"
        onClick={() => setShown((v) => !v)}
        aria-label={shown ? 'Hide password' : 'Show password'}
        className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-white/60 transition hover:text-white focus:outline-none"
      >
        {shown ? <EyeOff size={18} /> : <Eye size={18} />}
      </button>
    </div>
  )
}
