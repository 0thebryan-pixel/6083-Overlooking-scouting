// Front-end: keeps every QR payload this phone made (localStorage) so scouts can re-show
// old codes until the event ends.
export interface PastQr {
  label: string
  payload: string
  savedAt: string
}

const KEY = 'scout.pastQrs'

export function loadPastQrs(): PastQr[] {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '[]') as PastQr[]
  } catch {
    return []
  }
}

export function savePastQr(qr: Omit<PastQr, 'savedAt'>) {
  const list = loadPastQrs()
  list.unshift({ ...qr, savedAt: new Date().toISOString() })
  localStorage.setItem(KEY, JSON.stringify(list))
}
