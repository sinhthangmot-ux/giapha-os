/** Leading consonants of a Vietnamese word, longest first. */
const ONSET = /^(ngh|ng|nh|gh|gi|kh|ph|th|tr|ch|[^aeiouy])/i
const CODA = /(ng|nh|ch|[cmnpt])$/

/**
 * The handwritten short form: first and last consonants ("Trương" → "Trg",
 * "Ngọc" → "Ngc"). "~" stands for the ngã tone only ("Nguyễn" → "Ng~"), and
 * "Thị" is "T". A word that has no shorter form ("Vũ", "Kiều") is kept.
 */
function shortWord(word: string): string {
  const w = word.normalize('NFC').replace(/[.,]+$/, '')
  if (w.toLowerCase() === 'thị') return w[0]
  const onset = ONSET.exec(w)?.[0] ?? w[0] ?? ''
  const plain = w.normalize('NFD')
  const coda = CODA.exec(plain.replace(/\p{M}/gu, '').toLowerCase())?.[0]
  const end = plain.includes('\u0303')
    ? '~'
    : coda?.replace('ng', 'g').replace('nh', 'h')
  return end && onset.length + end.length < w.length ? onset + end : word
}

/** Only the leading consonants: "Bảo" → "B", "Nhật" → "Nh". */
function initial(word: string): string {
  const w = word.normalize('NFC')
  if (w.toLowerCase() === 'thị') return w[0]
  return ONSET.exec(w)?.[0] ?? w[0]
}

/**
 * The name as it fits: words get their short form one at a time from the
 * surname on, only as many as needed. If that is not enough, middle words go
 * down to their first consonants, and only then are left out. The given name
 * (last word) always stays whole.
 */
export function shortName(
  name: string,
  fits: (text: string) => boolean
): string {
  if (fits(name)) return name
  const full = name.trim().split(/\s+/)
  const words = [...full]
  const last = words.length - 1
  for (let i = 0; i < last; i++) {
    words[i] = shortWord(full[i])
    if (fits(words.join(' '))) return words.join(' ')
  }
  for (let i = 1; i < last; i++) {
    words[i] = initial(full[i])
    if (fits(words.join(' '))) return words.join(' ')
  }
  while (words.length > 2 && !fits(words.join(' '))) words.splice(1, 1)
  return words.join(' ')
}
