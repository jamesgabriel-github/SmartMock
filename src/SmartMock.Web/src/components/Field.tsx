import { useId, type ReactNode } from 'react'

/** Props to spread on the input, select or textarea, so the label and hint belong to it. */
export type FieldControlProps = {
  id: string
  'aria-describedby': string | undefined
}

type FieldProps = {
  label: ReactNode
  hint?: ReactNode
  children: (control: FieldControlProps) => ReactNode
}

export function Field({ label, hint, children }: FieldProps) {
  const id = useId()
  const hintId = hint ? `${id}-hint` : undefined

  return (
    <div className="grid min-w-0 gap-1.5">
      <label htmlFor={id} className="text-[0.88rem] font-bold">
        {label}
      </label>
      {children({ id, 'aria-describedby': hintId })}
      {hint && (
        <div id={hintId} className="text-[0.8rem] text-muted">
          {hint}
        </div>
      )}
    </div>
  )
}
