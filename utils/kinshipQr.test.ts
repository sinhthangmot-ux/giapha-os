import { describe, expect, test } from 'bun:test'

import { buildKinshipQrUrl, parseKinshipQr } from '@/utils/kinshipQr'

const ORIGIN = 'https://example.workers.dev'
const ID = '0f8fad5b-d9cb-469f-a165-70867728950e'

describe('kinship QR link', () => {
  test('a built link parses back to the person id', () => {
    expect(parseKinshipQr(buildKinshipQrUrl(ORIGIN, ID), ORIGIN)).toBe(ID)
  })

  test('other sites, other pages and bad ids are refused', () => {
    expect(
      parseKinshipQr(buildKinshipQrUrl('https://evil.test', ID), ORIGIN)
    ).toBe(null)
    expect(parseKinshipQr(`${ORIGIN}/dashboard/members?p2=${ID}`, ORIGIN)).toBe(
      null
    )
    expect(parseKinshipQr(`${ORIGIN}/dashboard/kinship?p2=abc`, ORIGIN)).toBe(
      null
    )
    expect(parseKinshipQr('not a url', ORIGIN)).toBe(null)
  })
})
