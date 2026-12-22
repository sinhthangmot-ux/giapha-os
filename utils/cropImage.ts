export interface CropArea {
  x: number
  y: number
  width: number
  height: number
}

const OUTPUT_SIZE = 512

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error('Cannot read the image'))
    img.src = src
  })
}

/**
 * Cuts the chosen square (in the image's own pixels) out of a photo and
 * returns it as a JPEG file at most 512 px a side. The later resize and size
 * checks run on this file as on any other upload.
 */
export async function cropToFile(
  src: string,
  area: CropArea,
  fileName: string
): Promise<File> {
  const img = await loadImage(src)
  const size = Math.min(OUTPUT_SIZE, Math.round(area.width))
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Canvas is not available')
  // A transparent PNG would turn black as JPEG: paint white first.
  ctx.fillStyle = '#fff'
  ctx.fillRect(0, 0, size, size)
  ctx.drawImage(img, area.x, area.y, area.width, area.height, 0, 0, size, size)
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, 'image/jpeg', 0.9)
  )
  if (!blob) throw new Error('Cannot encode the image')
  return new File([blob], fileName.replace(/\.[^.]+$/, '') + '.jpg', {
    type: 'image/jpeg'
  })
}
