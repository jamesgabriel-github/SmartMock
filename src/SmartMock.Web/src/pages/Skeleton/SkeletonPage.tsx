/* Temporary page for checking the look and the API connection. Milestone 2 replaces it with the app shell,
   so its words are typed here and not added to the dictionaries. */
import { useState, type ReactNode } from 'react'
import { useHealth } from '../../api/health'
import { Button } from '../../components/Button'
import { Field } from '../../components/Field'
import {
  BanksIcon,
  CheckIcon,
  CodeIcon,
  CrossIcon,
  FlameIcon,
  HomeIcon,
  LogoIcon,
  MicIcon,
  PlayIcon,
  ResultsIcon,
  ShareIcon,
  SpeakerIcon,
} from '../../components/icons'
import { InlineConfirm } from '../../components/InlineConfirm'
import { Pill } from '../../components/Pill'
import { Ring } from '../../components/Ring'
import { Toast } from '../../components/Toast'

const hues = ['Yellow', 'Pink', 'Green', 'Blue', 'Orange']
const hueClasses = ['hue-0', 'hue-1', 'hue-2', 'hue-3', 'hue-4']

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="grid min-w-0 gap-3.5 rounded-card border border-line bg-surface p-5">
      <h2>{title}</h2>
      {children}
    </section>
  )
}

function Row({ children }: { children: ReactNode }) {
  return <div className="flex flex-wrap items-center gap-2.5">{children}</div>
}

function ApiStatus() {
  const health = useHealth()

  return (
    <div role="status">
      {health.isPending && <Pill>Checking the API…</Pill>}
      {health.isError && <Pill tone="bad">The API isn’t reachable</Pill>}
      {health.isSuccess && <Pill tone="good">API status: {health.data.status}</Pill>}
    </div>
  )
}

export function SkeletonPage() {
  const [confirming, setConfirming] = useState(false)
  const [toast, setToast] = useState<string | null>(null)

  return (
    <main className="mx-auto grid max-w-[1040px] animate-view-in gap-[22px] px-4 py-7">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <LogoIcon />
          <h1>SmartMock</h1>
        </div>
        <ApiStatus />
      </header>

      <Section title="Buttons">
        <Row>
          <Button>Default</Button>
          <Button variant="primary">Primary</Button>
          <Button variant="ghost">Ghost</Button>
          <Button variant="danger-text">Danger text</Button>
          <Button variant="danger">Danger</Button>
        </Row>
        <Row>
          <Button variant="primary" size="sm">
            Small
          </Button>
          <Button variant="primary">Normal</Button>
          <Button variant="primary" size="big">
            <PlayIcon className="size-4" /> Big button
          </Button>
          <Button variant="primary" disabled>
            Disabled
          </Button>
        </Row>
        <div className="hue-0 flex flex-wrap gap-2.5 rounded-card bg-hl p-4 text-on-hl">
          <Button variant="ink">Ink</Button>
          <Button variant="ghost-ink">Ghost ink</Button>
        </div>
      </Section>

      <Section title="Pills">
        <Row>
          <Pill>Neutral</Pill>
          <Pill tone="good">Ready</Pill>
          <Pill tone="warn">Draft</Pill>
          <Pill tone="bad">Check this explanation</Pill>
          <Pill tone="quiet">Manual</Pill>
          <Pill tone="accent">Guest</Pill>
        </Row>
      </Section>

      <Section title="Highlighters">
        <div className="grid grid-cols-5 gap-2 phone:grid-cols-2">
          {hues.map((name, i) => (
            <div key={name} className={`${hueClasses[i]} rounded-card bg-hl p-3 text-center font-bold text-on-hl`}>
              {name}
            </div>
          ))}
        </div>
      </Section>

      <Section title="Fields">
        <Field label="Bank name" hint="You can rename it later.">
          {(control) => <input {...control} placeholder="Philippine History" />}
        </Field>
        <Field label="Format">
          {(control) => (
            <select {...control}>
              <option>Objective</option>
              <option>Enumeration</option>
              <option>True or false</option>
            </select>
          )}
        </Field>
        <Field label="Notes">{(control) => <textarea {...control} rows={3} />}</Field>
      </Section>

      <Section title="Inline confirm and toast">
        <Row>
          {confirming ? (
            <InlineConfirm
              question="Delete this question?"
              confirmLabel="Delete"
              cancelLabel="Cancel"
              onConfirm={() => {
                setConfirming(false)
                setToast('Question deleted')
              }}
              onCancel={() => setConfirming(false)}
            />
          ) : (
            <Button variant="danger-text" onClick={() => setConfirming(true)}>
              Delete question
            </Button>
          )}
          <Button onClick={() => setToast('Saved')}>Show a toast</Button>
        </Row>
      </Section>

      <Section title="Rings">
        <Row>
          <Ring value={null} label="No tests yet" />
          <Ring value={40} label="Best score 40%" />
          <Ring value={80} label="Best score 80%" />
          <Ring value={100} label="Best score 100%" size={96} stroke={9} />
        </Row>
      </Section>

      <Section title="Icons">
        <Row>
          <HomeIcon />
          <BanksIcon />
          <ResultsIcon />
          <PlayIcon />
          <FlameIcon />
          <FlameIcon lit />
          <CheckIcon className="size-5 text-good" />
          <CrossIcon className="size-5 text-bad" />
          <SpeakerIcon />
          <MicIcon />
          <ShareIcon />
          <CodeIcon />
        </Row>
      </Section>

      <Section title="Type">
        <h1>Magandang umaga</h1>
        <h3>Unbounded for headings</h3>
        <p>Plus Jakarta Sans for body text. Mga tala sa Araling Panlipunan, José Rizal, ñ.</p>
        <p className="text-muted">Muted text for hints.</p>
        <p className="num text-2xl font-bold">K7QX-4M2P · 12:00 · 85%</p>
      </Section>

      <Toast message={toast} onDismiss={() => setToast(null)} />
    </main>
  )
}
