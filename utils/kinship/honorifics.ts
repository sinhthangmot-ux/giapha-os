import type { Gender } from './types'

/**
 * Hán-Việt names used on altars and in prayers for relatives who have died,
 * keyed by the plain term the viewer uses (the result of computeKinship).
 * Source: https://voh.com.vn/thuong-thuc/cach-xung-ho-trong-van-cung-622142.html
 * (Lễ Hiệp Kỵ table). Names vary by region and by family; a term that is not
 * listed here gets no honorific.
 *
 * Each entry is [male form, female form].
 */
const BY_TERM: Record<string, [string, string]> = {
  Bố: ['Hiển khảo', 'Hiển tỷ'],
  Mẹ: ['Hiển khảo', 'Hiển tỷ'],
  'Ông nội': ['Nội tổ khảo', 'Nội tổ tỷ'],
  'Bà nội': ['Nội tổ khảo', 'Nội tổ tỷ'],
  'Ông ngoại': ['Ngoại tổ khảo', 'Ngoại tổ tỷ'],
  'Bà ngoại': ['Ngoại tổ khảo', 'Ngoại tổ tỷ'],
  // Upper line by distance from the viewer. The names above Tằng tổ follow the
  // VOH table, which puts Cao tằng tổ below Cao tổ; other sources order them
  // differently.
  'Cụ ông (ông cố) nội': ['Tằng tổ khảo', 'Tằng tổ tỷ'],
  Kỵ: ['Cao tằng tổ khảo', 'Cao tằng tổ tỷ'],
  Sơ: ['Cao tổ khảo', 'Cao tổ tỷ'],
  Chồng: ['Tiên phu', 'Tiên phu'],
  Vợ: ['Tần', 'Tần'],
  Con: ['Ái tử', 'Ái nữ'],
  Bác: ['Đường bá khảo', 'Đường bá thẩm'],
  'Bác gái': ['Đường bá thẩm', 'Đường bá thẩm'],
  Chú: ['Đường thúc khảo', 'Đường thúc khảo'],
  Thím: ['Đường thúc thẩm', 'Đường thúc thẩm'],
  Cô: ['Đường cô', 'Đường cô'],
  'Anh họ': ['Thệ huynh', 'Thệ huynh'],
  'Chị họ': ['Thệ tỵ', 'Thệ tỵ']
}

/** From this ancestor term up, every name is Thượng cao tổ khảo / tỷ. */
const TOP_TERMS = /^(Tiệm|Tiểu|Di|Diễn|Tổ đời \d+)$/

export function deceasedHonorific(term: string, gender: Gender): string {
  const trimmed = term.trim()
  let forms = BY_TERM[trimmed]
  if (!forms && /^Cụ (ông|bà)/.test(trimmed)) {
    forms = BY_TERM['Cụ ông (ông cố) nội']
  }
  if (!forms && TOP_TERMS.test(trimmed)) {
    forms = ['Thượng cao tổ khảo', 'Thượng cao tổ tỷ']
  }
  if (!forms) return ''
  // "Em họ" and the like are not in the table; gender 'other' shows both forms.
  if (gender === 'male') return forms[0]
  if (gender === 'female') return forms[1]
  return forms[0] === forms[1] ? forms[0] : `${forms[0]}/${forms[1]}`
}
