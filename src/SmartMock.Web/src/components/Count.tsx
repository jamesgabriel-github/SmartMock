/** A sentence such as "{n} ready" with the number standing out. Pass the text with {n} still in it. */
export function Count({ n, text }: { n: number; text: string }) {
  const [before, after] = text.split('{n}')

  return (
    <span>
      {before}
      <b className="num text-[1.05rem]">{n}</b>
      {after}
    </span>
  )
}
