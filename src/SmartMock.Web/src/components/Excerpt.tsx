/** The sentence or paper item a question came from, with an item's line breaks. Inside a label, where a
    paragraph isn't allowed, ask for a span. */
export function Excerpt({ text, as: Element = 'p' }: { text: string; as?: 'p' | 'span' }) {
  return (
    <Element className="block border-l-[3px] border-hl-0 py-0.5 pl-2.5 text-[0.84rem] text-muted italic whitespace-pre-line wrap-anywhere">
      {text}
    </Element>
  )
}
