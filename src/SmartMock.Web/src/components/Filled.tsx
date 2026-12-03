import { Fragment, type ReactNode } from 'react'

/** A sentence with elements in its {places}, such as a date in bold. Pass the text from t() with those
    places still in it. */
export function Filled({ text, parts }: { text: string; parts: Record<string, ReactNode> }) {
  // Splitting on a captured name puts the names at the odd positions.
  return text.split(/\{(\w+)\}/).map((piece, index) => (
    <Fragment key={index}>{index % 2 ? (parts[piece] ?? `{${piece}}`) : piece}</Fragment>
  ))
}
