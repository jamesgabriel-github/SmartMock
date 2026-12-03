/* /s/:code/test/new: test setup for a shared bank (docs/05 section 5.9), signed in or not. The preview has no
   scores, so the band shows only the Ready questions (Gab, 2026-12-03). */
import { useMe } from '../../api/session'
import type { SharedPreview } from '../../api/sharing'
import { EmptyState } from '../../components/EmptyState'
import { useT } from '../../i18n/languageContext'
import { SharedCode } from '../Shared/SharedCode'
import { SetupForm } from './SetupForm'
import { ReadyCount, SetupFrame } from './SetupFrame'
import { useBeginSharedTest } from './useBeginTest'

export function SharedSetupPage() {
  return <SharedCode>{(preview) => <Setup preview={preview} />}</SharedCode>
}

function Setup({ preview }: { preview: SharedPreview }) {
  const t = useT()
  const guest = !useMe().data
  const { begin, starting } = useBeginSharedTest(preview.code)
  const max = preview.questionCount
  const idOnly = preview.questions.filter((q) => q.format === 'objective' && !q.canBeMultipleChoice).length

  return (
    <SetupFrame back={`/s/${preview.code}`} hue={preview.hue} title={preview.name} line={<ReadyCount n={max} />}>
      {max > 0 ? (
        <SetupForm
          max={max}
          idOnly={idOnly}
          note={guest ? t('setup.guestNote') : undefined}
          starting={starting}
          onStart={(settings) => void begin(settings)}
        />
      ) : (
        <EmptyState>{t('errors.no_ready_questions')}</EmptyState>
      )}
    </SetupFrame>
  )
}
