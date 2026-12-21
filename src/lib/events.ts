type TaskName = 'meeting' | 'practice' | 'study' | 'general'
type EventName = 'download' | 'started' | 'completed' | 'reviewed' | 'card_saved' | 'failed'
const consentKey = 'lucencia:site:usage-opt-in-v1'

export function eventsEnabled() {
  try { return window.localStorage.getItem(consentKey) === 'yes' } catch { return false }
}

export function setEventsEnabled(enabled: boolean) {
  try {
    if (enabled) localStorage.setItem(consentKey, 'yes')
    else localStorage.removeItem(consentKey)
  } catch {
    return false
  }
  return eventsEnabled()
}

export function recordEvent(name: EventName, task: TaskName, example = false) {
  if (!eventsEnabled() || !globalThis.crypto?.randomUUID) return
  const payload = { id: crypto.randomUUID(), client: 'web', task, name, example }
  void fetch('/api/v2/events', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, credentials: 'include',
    keepalive: true, body: JSON.stringify(payload),
  }).catch(() => {})
}
