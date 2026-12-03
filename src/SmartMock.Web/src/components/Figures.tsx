import { Fragment } from 'react'

/** A line such as "{n} fully correct" with its numbers standing out. Pass the text with the names still in it. */
export function Figures({ text, values }: { text: string; values: Record<string, string | number> }) {
  // Every second part is a name between braces.
  return text.split(/\{(\w+)\}/).map((part, i) => (
    <Fragment key={i}>{i % 2 ? <b className="num">{values[part]}</b> : part}</Fragment>
  ))
}
