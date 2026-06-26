interface AmountInputProps {
  value: string
  onChange: (value: string) => void
  token: string
  disabled?: boolean
  label?: string
  placeholder?: string
  /** Formatted balance to display (e.g. "1.2345"); omit to hide the balance row. */
  balance?: string
  balanceLoading?: boolean
  /** When provided, shows a "Max" button that fills the input. */
  onMax?: () => void
}

export function AmountInput({
  value,
  onChange,
  token,
  disabled,
  label = 'Amount',
  placeholder = '0.0',
  balance,
  balanceLoading,
  onMax,
}: AmountInputProps) {
  return (
    <label className="field">
      <div className="field-top">
        <span className="field-label">{label}</span>
        {balance !== undefined && (
          <span className="balance-row">
            Balance: <strong>{balanceLoading ? '…' : balance}</strong> {token}
            {onMax && (
              <button type="button" className="max-btn" onClick={onMax} disabled={disabled}>
                Max
              </button>
            )}
          </span>
        )}
      </div>
      <div className="amount-input">
        <input
          inputMode="decimal"
          autoComplete="off"
          spellCheck={false}
          placeholder={placeholder}
          value={value}
          disabled={disabled}
          onChange={(e) => {
            const v = e.target.value
            // Allow only a decimal number while typing.
            if (v === '' || /^\d*\.?\d*$/.test(v)) onChange(v)
          }}
        />
        <span className="token-badge">{token}</span>
      </div>
    </label>
  )
}
