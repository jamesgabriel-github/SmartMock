/* The share-code field with its button (docs/05 section 5.1). */
import { useId, useRef, useState, type ChangeEvent, type FormEvent } from 'react'
import { useT } from '../i18n/languageContext'
import { Button, type ButtonVariant } from './Button'
import { cx } from './cx'
import { readCode, typedCode } from './shareCode'

type CodeFormProps = {
  label: string
  /** For where the words around the field already say what it is. Screen readers still get the label. */
  labelHidden?: boolean
  button: string
  buttonVariant?: ButtonVariant
  /** Called with a well-formed code: 8 capitals and numbers, without the dash. */
  onCode: (code: string) => void
  className?: string
}

export function CodeForm({ label, labelHidden, button, buttonVariant, onCode, className }: CodeFormProps) {
  const t = useT()
  const id = useId()
  const errorId = `${id}-error`
  const field = useRef<HTMLInputElement>(null)
  const [typed, setTyped] = useState('')
  const [invalid, setInvalid] = useState(false)

  function change(event: ChangeEvent<HTMLInputElement>) {
    const input = event.target
    const raw = input.value
    const next = typedCode(raw)
    if (next !== raw) {
      // Put in place here, so the cursor stays where the typing is instead of jumping to the end.
      const caret = typedCode(raw.slice(0, input.selectionStart ?? raw.length)).length
      input.value = next
      input.setSelectionRange(caret, caret)
    }
    setTyped(next)
    setInvalid(false)
  }

  function submit(event: FormEvent) {
    event.preventDefault()
    const code = readCode(typed)
    if (code) return onCode(code)
    setInvalid(true)
    field.current?.focus()
  }

  return (
    <form onSubmit={submit} noValidate className={cx('grid content-start gap-1.5', className)}>
      <label htmlFor={id} className={labelHidden ? 'sr-only' : 'text-[0.88rem] font-bold'}>
        {label}
      </label>
      <div className="flex items-center gap-2">
        <input
          ref={field}
          id={id}
          value={typed}
          onChange={change}
          placeholder="XXXX-XXXX"
          autoCapitalize="characters"
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          enterKeyHint="go"
          aria-invalid={invalid || undefined}
          aria-describedby={invalid ? errorId : undefined}
          className="flex-1 font-mono tracking-[0.06em]"
        />
        <Button type="submit" variant={buttonVariant}>
          {button}
        </Button>
      </div>
      {invalid && (
        <p id={errorId} role="alert" className="text-[0.8rem] font-medium text-bad">
          {t('share.codeInvalid')}
        </p>
      )}
    </form>
  )
}
