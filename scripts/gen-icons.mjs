// Draws the app icon: a glowing green world tree (Yggdrasil) on a light mint background casting a soft drop shadow,
// and writes the PNG sizes the manifest and iOS need. Run: node scripts/gen-icons.mjs
import { writeFileSync } from 'node:fs'

import sharp from 'sharp'

// content stays inside the central 70% so Android "maskable" cropping is safe
// `round`: transparent rounded corners (~22.7%); the inner panel is concentric
// with them. Apple and maskable icons stay full-bleed squares: the OS rounds them.
const svg = (inset, round) => `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  <defs>
    <radialGradient id="bg" cx="50%" cy="42%" r="70%">
      <stop offset="0" stop-color="#f7fbe9"/>
      <stop offset="1" stop-color="#bfe9c4"/>
    </radialGradient>
    <filter id="glow" x="-20%" y="-20%" width="140%" height="150%"><feDropShadow dx="0" dy="10" stdDeviation="7" flood-color="#0f4d2a" flood-opacity=".55"/></filter>
  </defs>
  <rect width="512" height="512" rx="${round ? 116 : 0}" fill="url(#bg)"/>
  <g transform="translate(256 256) scale(${inset}) translate(-256 -256)">
    <g filter="url(#glow)" stroke="#1f8a4c" stroke-linecap="round" stroke-linejoin="round" fill="none">
      <path d="M256 410V240" stroke-width="26"/>
      <g stroke-width="12">
        <path d="M256 392C240 396 206 400 170 418"/>
        <path d="M256 392C272 396 306 400 342 418"/>
        <path d="M256 400C252 414 240 424 226 438"/>
        <path d="M256 400C260 414 272 424 286 438"/>
        <path d="M256 280C230 270 196 262 150 232"/>
        <path d="M256 280C282 270 316 262 362 232"/>
        <path d="M256 240C230 214 196 196 176 150"/>
        <path d="M256 240C282 214 316 196 336 150"/>
        <path d="M256 240C250 200 246 160 256 100"/>
      </g>
      <g stroke-width="7">
        <path d="M200 262C170 252 138 250 112 226"/>
        <path d="M312 262C342 252 374 250 400 226"/>
        <path d="M206 196C178 186 150 190 124 164"/>
        <path d="M306 196C334 186 362 190 388 164"/>
        <path d="M254 170C224 160 206 140 204 108"/>
        <path d="M258 170C288 160 306 140 308 108"/>
      </g>
    </g>
    <g fill="#58d68d" stroke="#1f8a4c" stroke-width="4" filter="url(#glow)">
      <circle cx="256" cy="84" r="26"/><circle cx="204" cy="94" r="20"/><circle cx="308" cy="94" r="20"/>
      <circle cx="176" cy="134" r="22"/><circle cx="336" cy="134" r="22"/>
      <circle cx="122" cy="150" r="20"/><circle cx="390" cy="150" r="20"/>
      <circle cx="102" cy="214" r="20"/><circle cx="410" cy="214" r="20"/>
      <circle cx="146" cy="214" r="17"/><circle cx="366" cy="214" r="17"/>
      <circle cx="226" cy="150" r="16"/><circle cx="286" cy="150" r="16"/>
    </g>
  </g>
</svg>`

const jobs = [
  ['public/android-chrome-512x512.png', 512, 1, true],
  ['public/android-chrome-192x192.png', 192, 1, true],
  ['public/apple-touch-icon.png', 180, 1, false],
  ['public/icon-maskable-512.png', 512, 0.74, false],
  ['public/favicon-32x32.png', 32, 1, true],
  ['public/favicon-16x16.png', 16, 1, true],
  ['public/icon.png', 512, 1, true]
]
for (const [file, size, inset, round] of jobs) {
  await sharp(Buffer.from(svg(inset, round)))
    .resize(size, size)
    .png()
    .toFile(file)
}

// app/favicon.ico: an ICO container holding the 32px PNG
const png = await sharp(Buffer.from(svg(1)))
  .resize(32, 32)
  .png()
  .toBuffer()
const head = Buffer.alloc(22)
head.writeUInt16LE(1, 2)
head.writeUInt16LE(1, 4)
head[6] = 32
head[7] = 32
head.writeUInt16LE(1, 10)
head.writeUInt16LE(32, 12)
head.writeUInt32LE(png.length, 14)
head.writeUInt32LE(22, 18)
writeFileSync('app/favicon.ico', Buffer.concat([head, png]))
