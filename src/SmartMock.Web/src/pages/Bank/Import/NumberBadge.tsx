/** A page's or photo's number, in the corner of its picture. */
export function NumberBadge({ n }: { n: number }) {
  return (
    <span aria-hidden="true" className="num absolute top-1.5 left-1.5 rounded-full bg-ink px-2 py-px text-[0.72rem] font-bold text-bg">
      {n}
    </span>
  )
}
