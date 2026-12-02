/** The sentence a question came from. */
export function Excerpt({ text }: { text: string }) {
  return <p className="border-l-[3px] border-hl-0 py-0.5 pl-2.5 text-[0.84rem] text-muted italic wrap-anywhere">{text}</p>
}
