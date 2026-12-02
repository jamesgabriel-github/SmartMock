import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { Button } from './Button'
import { Field } from './Field'
import { InlineConfirm } from './InlineConfirm'
import { Ring } from './Ring'
import { Toast, TOAST_MS } from './Toast'

describe('Button', () => {
  it('does not submit a form unless asked to', () => {
    render(<Button>Go</Button>)
    expect(screen.getByRole('button', { name: 'Go' })).toHaveAttribute('type', 'button')
  })

  it('does nothing while disabled', async () => {
    const onClick = vi.fn()
    render(
      <Button disabled onClick={onClick}>
        Go
      </Button>,
    )
    await userEvent.click(screen.getByRole('button'))
    expect(onClick).not.toHaveBeenCalled()
  })
})

describe('Field', () => {
  it('ties the label and hint to its control', () => {
    render(
      <Field label="Bank name" hint="You can rename it later.">
        {(control) => <input {...control} />}
      </Field>,
    )
    const input = screen.getByLabelText('Bank name')
    expect(input).toHaveAccessibleDescription('You can rename it later.')
  })
})

describe('InlineConfirm', () => {
  function setup() {
    const onConfirm = vi.fn()
    const onCancel = vi.fn()
    render(
      <InlineConfirm question="Delete this bank?" confirmLabel="Delete" cancelLabel="Cancel" onConfirm={onConfirm} onCancel={onCancel} />,
    )
    return { onConfirm, onCancel }
  }

  it('asks the question and starts on Cancel', () => {
    setup()
    expect(screen.getByRole('alertdialog', { name: 'Delete this bank?' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Cancel' })).toHaveFocus()
  })

  it('confirms or cancels', async () => {
    const { onConfirm, onCancel } = setup()
    await userEvent.click(screen.getByRole('button', { name: 'Delete' }))
    expect(onConfirm).toHaveBeenCalledOnce()
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(onCancel).toHaveBeenCalledOnce()
  })
})

describe('Toast', () => {
  afterEach(() => vi.useRealTimers())

  it('announces the message and dismisses it after about 2.6 seconds', () => {
    vi.useFakeTimers()
    const onDismiss = vi.fn()
    const { rerender } = render(<Toast message="Saved" onDismiss={onDismiss} />)
    expect(screen.getByRole('status')).toHaveTextContent('Saved')

    // A new onDismiss function must not restart the countdown.
    act(() => vi.advanceTimersByTime(TOAST_MS - 100))
    rerender(<Toast message="Saved" onDismiss={() => onDismiss()} />)
    act(() => vi.advanceTimersByTime(100))
    expect(onDismiss).toHaveBeenCalledOnce()
  })
})

describe('Ring', () => {
  it('shows the percent', () => {
    render(<Ring value={80} label="Best score 80%" />)
    expect(screen.getByRole('img', { name: 'Best score 80%' })).toHaveTextContent('80%')
  })

  it('shows a dash and no arc when there is no score', () => {
    render(<Ring value={null} label="No tests yet" />)
    expect(screen.getByRole('img', { name: 'No tests yet' })).toHaveTextContent('–')
    expect(screen.queryByTestId('ring-value')).not.toBeInTheDocument()
  })
})
