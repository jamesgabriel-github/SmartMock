import { useId, useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router'
import { useCreateBank } from '../../api/banks'
import { useErrorToast } from '../../api/useErrorToast'
import { Button } from '../../components/Button'
import { useToast } from '../../components/toastContext'
import { useT } from '../../i18n/languageContext'
import { BANK_NAME_MAX } from './limits'

export function NewBankForm() {
  const t = useT()
  const create = useCreateBank()
  const navigate = useNavigate()
  const toast = useToast()
  const showError = useErrorToast()
  const [name, setName] = useState('')
  const id = useId()

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (!name.trim() || create.isPending) return
    try {
      const bank = await create.mutateAsync(name.trim())
      toast(t('banks.created'))
      await navigate(`/banks/${bank.id}`)
    } catch (error) {
      showError(error, ['name'])
    }
  }

  return (
    <form onSubmit={(event) => void submit(event)} className="grid content-start gap-1.5 rounded-card border border-line bg-surface px-3.5 py-3">
      <label htmlFor={id} className="text-[0.88rem] font-bold">
        {t('banks.new')}
      </label>
      <div className="flex items-center gap-2">
        <input
          id={id}
          value={name}
          maxLength={BANK_NAME_MAX}
          placeholder={t('banks.newPlaceholder')}
          onChange={(event) => setName(event.target.value)}
          className="flex-1"
        />
        <Button type="submit" variant="primary" disabled={!name.trim() || create.isPending}>
          {t('banks.create')}
        </Button>
      </div>
    </form>
  )
}
