// The app on the home screen keeps using the copy it loaded, so a new version needs a nudge.

function currentScript() {
  return document.querySelector<HTMLScriptElement>('script[src*="assets/index-"]')?.src.split('/').pop() ?? ''
}

// reload, skipping every cached copy of the page
export function hardRefresh() {
  const url = new URL(location.href)
  url.searchParams.set('r', String(Date.now()))
  location.replace(url.toString())
}

// is there a newer version on the site than the one running?
export async function newVersionOut() {
  try {
    const res = await fetch(`./index.html?check=${Date.now()}`, { cache: 'no-store' })
    const html = await res.text()
    const latest = html.match(/assets\/(index-[\w-]+\.js)/)?.[1]
    const running = currentScript()
    return Boolean(latest && running && latest !== running)
  } catch {
    return false
  }
}

// check when the app opens and whenever it comes back to the front, and load the new version
export function watchForUpdates() {
  if (import.meta.env.DEV) return
  const check = async () => { if (!document.hidden && (await newVersionOut())) hardRefresh() }
  check()
  document.addEventListener('visibilitychange', check)
}
