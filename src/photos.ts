import { backend } from './store'

// One photo per visit. It's shrunk here on the phone, so what leaves it is small, and redrawing it
// also drops the hidden details a camera adds (where it was taken, which phone).

const LONGEST = 1280
const TARGET = 380_000 // characters of base64, about 280 KB

export async function shrinkPhoto(file: File): Promise<string> {
  let image: ImageBitmap
  try {
    image = await createImageBitmap(file)
  } catch {
    throw new Error("This photo couldn't be opened. Try another one, or a screenshot of it.")
  }
  const scale = Math.min(1, LONGEST / Math.max(image.width, image.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(image.width * scale))
  canvas.height = Math.max(1, Math.round(image.height * scale))
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = '#fff' // a see-through picture would turn black as a JPEG
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.drawImage(image, 0, 0, canvas.width, canvas.height)
  image.close()
  let data = ''
  for (const quality of [0.82, 0.7, 0.55, 0.4]) {
    data = canvas.toDataURL('image/jpeg', quality)
    if (data.length <= TARGET) break
  }
  return data
}

// Photos are fetched a few at a time and kept on the phone, so each one is downloaded once.
const CACHE = 'ourplaces.photos'
const memory = new Map<string, string>()
const waiting = new Map<string, { id: string; done: ((data: string) => void)[]; failed: ((err: Error) => void)[] }>()
let timer = 0

const keyOf = (id: string, version: string) => `${id}@${version}`
const urlOf = (id: string, version: string) => `${location.origin}/our-places-photo/${id}?v=${version}`

export function rememberPhoto(id: string, version: string, data: string) {
  memory.set(keyOf(id, version), data)
  if (!('caches' in window)) return
  caches.open(CACHE)
    .then(async (c) => {
      await c.delete(urlOf(id, ''), { ignoreSearch: true }) // the one this replaces
      await c.put(urlOf(id, version), new Response(data))
    })
    .catch(() => { /* full storage only means it's downloaded again next time */ })
}

export function forgetPhotos() {
  memory.clear()
  if ('caches' in window) caches.delete(CACHE).catch(() => {})
}

async function flush() {
  timer = 0
  const batch = [...waiting.entries()].slice(0, 4)
  batch.forEach(([key]) => waiting.delete(key))
  if (waiting.size) timer = window.setTimeout(flush, 50)
  try {
    const found = await backend.getPhotos(batch.map(([, w]) => w.id))
    for (const [key, w] of batch) {
      const data = found[w.id]
      if (data) {
        rememberPhoto(w.id, key.slice(w.id.length + 1), data)
        w.done.forEach((f) => f(data))
      } else w.failed.forEach((f) => f(new Error('missing')))
    }
  } catch (err) {
    batch.forEach(([, w]) => w.failed.forEach((f) => f(err as Error)))
  }
}

export async function loadPhoto(id: string, version: string): Promise<string> {
  const key = keyOf(id, version)
  const known = memory.get(key)
  if (known) return known
  if ('caches' in window) {
    try {
      const hit = await (await caches.open(CACHE)).match(urlOf(id, version))
      if (hit) {
        const data = await hit.text()
        memory.set(key, data)
        return data
      }
    } catch { /* fall through to the sheet */ }
  }
  return new Promise((done, failed) => {
    const w = waiting.get(key) ?? { id, done: [], failed: [] }
    w.done.push(done)
    w.failed.push(failed)
    waiting.set(key, w)
    if (!timer) timer = window.setTimeout(flush, 50)
  })
}
