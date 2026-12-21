import { listDraftHistory, listDraftMetas, loadDraft } from './storage'

type LocalCopy = { draftName: string; markdown: string; base: number }
export const recoveryKey = (owner: string, id: string | null) =>
  'lucencia:editing:' + encodeURIComponent(owner || 'guest') + ':' + encodeURIComponent(id ?? 'new')

export function setRecovery(key: string, draft: LocalCopy | null): boolean {
  try {
    if (draft) sessionStorage.setItem(key, JSON.stringify(draft))
    else sessionStorage.removeItem(key)
    return true
  } catch {
    return false
  }
}

function readLocal(key: string): LocalCopy | null {
  try {
    const item = JSON.parse(sessionStorage.getItem(key) || 'null')
    if (typeof item?.draftName === 'string' && typeof item.markdown === 'string' && Number.isFinite(item.base)) return item
  } catch { /* Storage may be disabled. Editing and export remain available. */ }
  return null
}

export function readEditor(owner: string, requested: string | null) {
  let unavailable = false
  let saved = null
  let history: ReturnType<typeof listDraftHistory> = []
  // A first-time writer may have typed before importing another file in this tab.
  const unsaved = requested ? null : readLocal(recoveryKey(owner, null))
  try {
    const id = requested || (!unsaved && listDraftMetas()[0]?.id)
    saved = id ? loadDraft(id) : null
    if (saved) history = listDraftHistory(saved.id)
  } catch {
    unavailable = true
  }
  const id = saved?.id ?? requested
  const key = recoveryKey(owner, id)
  const local = unsaved ?? readLocal(key)
  const conflict = Boolean(local && ((saved?.updatedAt ?? 0) !== local.base || (id && !saved)))
  const status = unavailable ? '本地存储不可用，建议先导出备份。'
    : conflict ? '原草稿已变化。恢复的修改可以另存为本地副本。'
    : local ? '已恢复本标签页上次未保存的内容。'
    : requested && !saved ? '未找到所选本地草稿，请从列表重新选择。'
    : saved ? '已加载本地草稿' : ''
  return {
    saved, key, history, conflict, status,
    draftId: saved?.id ?? null, base: local?.base ?? saved?.updatedAt ?? 0,
    markdown: local?.markdown ?? saved?.markdown ?? '',
    draftName: local?.draftName ?? saved?.name ?? '新草稿',
  }
}
