/* Share codes as people type them (docs/05 section 5.1). A code is 8 characters, handled without its dash
   and shown as XXXX-XXXX. The server reads codes the same way (Sharing/ShareCode.cs). */

const LENGTH = 8

/** No 0, O, 1 or I, so a code is easy to read aloud and type. */
const CODE = new RegExp(`^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{${LENGTH}}$`)

/** XXXX-XXXX. */
export function formatCode(code: string) {
  return code.length > 4 ? `${code.slice(0, 4)}-${code.slice(4)}` : code
}

/** What the field shows as someone types: capitals, no spaces or other symbols, the dash after the 4th
    character, and no more than a code's length. A pasted link is left as it is. */
export function typedCode(raw: string) {
  if (/[/.]/.test(raw)) return raw
  return formatCode(
    raw
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, '')
      .slice(0, LENGTH),
  )
}

/** The code in what was typed or pasted: any letter case, spaces, the dash, or a link with the code after
    /s/. Anything from ? or # on is dropped from a link, because chat apps add it (Gab, 2026-12-03). Null if
    it isn't a code. */
export function readCode(typed: string): string | null {
  let text = typed.trim().toUpperCase()
  const link = text.indexOf('/S/')
  if (link >= 0) text = text.slice(link + 3).split(/[?#]/)[0].replace(/\/+$/, '')
  const code = text.replace(/[\s-]/g, '')
  return CODE.test(code) ? code : null
}
