import { useState, type FormEvent, type ReactNode } from 'react'
import { ApiError } from '../../api/client'
import { errorText, MIN_AGE } from '../../api/errorText'
import { useLogin, useRegister } from '../../api/session'
import { Button } from '../../components/Button'
import { cx } from '../../components/cx'
import { Field } from '../../components/Field'
import { Tabs } from '../../components/Tabs'
import { emptyDraft, fieldOrder, firstProblem, manilaToday, type AuthDraft, type AuthMode } from './validate'

const modes = [
  { value: 'login', label: 'Log in' },
  { value: 'signup', label: 'Sign up' },
] as const

/** The code to show for a failed request: for field problems, the first field's. */
function codeOf(error: unknown) {
  if (!(error instanceof ApiError)) return null
  if (error.code !== 'validation_failed') return error.code
  const field = fieldOrder.find((name) => error.errors[name]?.length)
  return field ? error.errors[field][0] : null
}

type AuthFormProps = {
  mode: AuthMode
  onModeChange: (mode: AuthMode) => void
  /** The title above the tabs: on the card, or the panel's head. */
  head: ReactNode
  className?: string
}

/** The log in and sign up form, used on the desktop page and in the phone panel. */
export function AuthForm({ mode, onModeChange, head, className }: AuthFormProps) {
  const [draft, setDraft] = useState<AuthDraft>(emptyDraft)
  const [problem, setProblem] = useState<string | null>(null)
  const [shownMode, setShownMode] = useState(mode)
  const login = useLogin()
  const register = useRegister()

  // Switching tabs clears the fields and the error.
  if (shownMode !== mode) {
    setShownMode(mode)
    setDraft(emptyDraft)
    setProblem(null)
  }

  const set = (change: Partial<AuthDraft>) => setDraft((current) => ({ ...current, ...change }))
  const signUp = mode === 'signup'
  const pending = login.isPending || register.isPending

  function submit(event: FormEvent) {
    event.preventDefault()
    const found = firstProblem(mode, draft)
    setProblem(found)
    if (found) return

    const onError = (error: unknown) => setProblem(codeOf(error) ?? 'server_error')
    const email = draft.email.trim()
    // Going on to the next page is the route guard's job, once the user is signed in.
    if (signUp) {
      register.mutate(
        { displayName: draft.displayName.trim(), email, password: draft.password, birthdate: draft.birthdate },
        { onError },
      )
    } else {
      login.mutate({ email, password: draft.password, keepLoggedIn: draft.keepLoggedIn }, { onError })
    }
  }

  return (
    <form noValidate onSubmit={submit} className={cx('grid content-start bg-surface', className)}>
      {head}
      <Tabs label="Log in or sign up" value={mode} options={modes} onChange={onModeChange} />
      {signUp && (
        <Field label="Name">
          {(control) => (
            <input
              {...control}
              autoComplete="name"
              value={draft.displayName}
              onChange={(e) => set({ displayName: e.target.value })}
            />
          )}
        </Field>
      )}
      <Field label="Email">
        {(control) => (
          <input
            {...control}
            type="email"
            autoComplete="email"
            value={draft.email}
            onChange={(e) => set({ email: e.target.value })}
          />
        )}
      </Field>
      <Field label="Password" hint={signUp ? 'At least 8 characters.' : undefined}>
        {(control) => (
          <input
            {...control}
            type="password"
            autoComplete={signUp ? 'new-password' : 'current-password'}
            value={draft.password}
            onChange={(e) => set({ password: e.target.value })}
          />
        )}
      </Field>
      {signUp && (
        <Field label="Birthdate" hint={`You must be ${MIN_AGE} or older. Students under 18 are welcome.`}>
          {(control) => (
            <input
              {...control}
              type="date"
              autoComplete="bday"
              max={manilaToday()}
              value={draft.birthdate}
              onChange={(e) => set({ birthdate: e.target.value })}
            />
          )}
        </Field>
      )}
      {!signUp && (
        <label className="flex cursor-pointer items-center gap-2 justify-self-start text-[0.9rem] font-semibold phone:min-h-11">
          <input type="checkbox" checked={draft.keepLoggedIn} onChange={(e) => set({ keepLoggedIn: e.target.checked })} />
          Keep me logged in
        </label>
      )}
      {problem && (
        <p role="alert" className="text-[0.88rem] font-semibold text-bad">
          {errorText(problem)}
        </p>
      )}
      <Button type="submit" variant="primary" size="big" className="w-full" disabled={pending}>
        {signUp ? 'Create account' : 'Log in'}
      </Button>
    </form>
  )
}
