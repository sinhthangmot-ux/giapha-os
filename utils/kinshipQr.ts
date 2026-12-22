// The QR code is just a link to the kinship page with the owner as the second
// person, so a phone camera can open it too. It holds no secret: the page
// still needs a signed-in, approved account.
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export function buildKinshipQrUrl(origin: string, personId: string): string {
  return `${origin}/dashboard/kinship?p2=${personId}`
}

/** The person id in a scanned code, or null when it is not one of ours. */
export function parseKinshipQr(text: string, origin: string): string | null {
  try {
    const url = new URL(text)
    if (url.origin !== origin || url.pathname !== '/dashboard/kinship') {
      return null
    }
    const id = url.searchParams.get('p2')
    return id && UUID.test(id) ? id : null
  } catch {
    return null
  }
}
