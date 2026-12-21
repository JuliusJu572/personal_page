import { api, type CardWrite } from '../lib/api'

export type KnowledgeDraftMeta = { id: string; name: string; updatedAt: number }
export type KnowledgeDraft = KnowledgeDraftMeta & { markdown: string }

export type KnowledgeDraftHistoryItem = { savedAt: number; markdown: string }

export type KnowledgePublishedMeta = { id: string; name: string; updatedAt: number }
export type KnowledgePublished = KnowledgePublishedMeta & { markdown: string }

export type SavedKnowledgeCardMeta = { version: number; id: string; name: string; createdAt: number; updatedAt: number }
export type SavedKnowledgeCard = SavedKnowledgeCardMeta & { markdown: string }

let _userId: string | null = null

export function setStorageUserId(userId: string | number | null) {
  _userId = userId != null ? String(userId) : null
}

function prefix() {
  return _userId ? `knowledgeCards:u${_userId}:` : 'knowledgeCards:'
}

const KEY = {
  drafts: () => `${prefix()}drafts`,
  draft: (id: string) => `${prefix()}draft:${id}`,
  draftHistory: (id: string) => `${prefix()}draftHistory:${id}`,
  published: () => `${prefix()}published`,
  publishedItem: (id: string) => `${prefix()}published:${id}`,
} as const

function safeJsonParse<T>(value: string | null): T | null {
  if (!value) return null
  try {
    return JSON.parse(value) as T
  } catch {
    return null
  }
}

function uuid() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') return crypto.randomUUID()
  return `draft_${Date.now()}_${Math.random().toString(16).slice(2)}`
}

function sortByUpdatedDesc<T extends { updatedAt: number }>(items: T[]) {
  return [...items].sort((a, b) => b.updatedAt - a.updatedAt)
}

export function listDraftMetas(): KnowledgeDraftMeta[] {
  if (typeof window === 'undefined') return []
  const metas = safeJsonParse<KnowledgeDraftMeta[]>(window.localStorage.getItem(KEY.drafts())) ?? []
  return sortByUpdatedDesc(metas)
}

export function loadDraft(id: string): KnowledgeDraft | null {
  if (typeof window === 'undefined') return null
  const meta = listDraftMetas().find((d) => d.id === id)
  if (!meta) return null
  const markdown = window.localStorage.getItem(KEY.draft(id)) ?? ''
  return { ...meta, markdown }
}

// A quota error must not leave a dangling record in the local index.
function writeLocal(entries: [string, string][]) {
  const originals: [string, string | null][] = []
  try {
    for (const [key, value] of entries) {
      const previous = localStorage.getItem(key)
      localStorage.setItem(key, value)
      originals.push([key, previous])
    }
  } catch (error) {
    for (const [key, value] of originals.reverse()) {
      if (value === null) localStorage.removeItem(key)
      else localStorage.setItem(key, value)
    }
    throw error
  }
}

export function createDraft(markdown: string, name?: string): KnowledgeDraft {
  if (typeof window === 'undefined') {
    return { id: uuid(), name: name ?? '新草稿', updatedAt: Date.now(), markdown }
  }

  const id = uuid()
  const now = Date.now()
  const meta: KnowledgeDraftMeta = {
    id,
    name: (name ?? '新草稿').trim() || '新草稿',
    updatedAt: now,
  }

  const metas = listDraftMetas().filter((d) => d.id !== id)
  writeLocal([
    [KEY.draft(id), markdown], [KEY.draftHistory(id), '[]'],
    [KEY.drafts(), JSON.stringify([meta, ...metas])],
  ])

  return { ...meta, markdown }
}

export function saveDraft(id: string, markdown: string, updates?: { name?: string }) {
  if (typeof window === 'undefined') return

  const metas = listDraftMetas()
  const existing = metas.find((d) => d.id === id)
  const now = Math.max(Date.now(), (existing?.updatedAt ?? 0) + 1)
  const nextMeta: KnowledgeDraftMeta = {
    id,
    name: (updates?.name ?? existing?.name ?? '草稿').trim() || '草稿',
    updatedAt: now,
  }

  const nextMetas = sortByUpdatedDesc([nextMeta, ...metas.filter((d) => d.id !== id)])
  const history = listDraftHistory(id)
  const previous = window.localStorage.getItem(KEY.draft(id))
  // The first edit of an imported file must retain its original version too.
  const previousVersions = previous !== null && existing && previous !== markdown
    ? [{ savedAt: Math.min(now - 1, existing.updatedAt), markdown: previous }, ...history.filter(h => h.markdown !== previous)]
    : history
  const nextHistory: KnowledgeDraftHistoryItem[] = [
    { savedAt: now, markdown },
    ...previousVersions.filter((h) => h.markdown !== markdown).slice(0, 29),
  ].map((item, index, versions) => {
    const last = versions[index - 1]
    if (last && item.savedAt >= last.savedAt) item.savedAt = last.savedAt - 1
    return item
  })
  writeLocal([
    [KEY.draft(id), markdown], [KEY.draftHistory(id), JSON.stringify(nextHistory)],
    [KEY.drafts(), JSON.stringify(nextMetas)],
  ])
}

export function deleteDraft(id: string) {
  if (typeof window === 'undefined') return
  const metas = listDraftMetas().filter((d) => d.id !== id)
  window.localStorage.setItem(KEY.drafts(), JSON.stringify(metas))
  window.localStorage.removeItem(KEY.draft(id))
  window.localStorage.removeItem(KEY.draftHistory(id))
}

export function listDraftHistory(id: string): KnowledgeDraftHistoryItem[] {
  if (typeof window === 'undefined') return []
  const history =
    safeJsonParse<KnowledgeDraftHistoryItem[]>(window.localStorage.getItem(KEY.draftHistory(id))) ?? []
  return [...history].sort((a, b) => b.savedAt - a.savedAt)
}

export function listPublishedMetas(): KnowledgePublishedMeta[] {
  if (typeof window === 'undefined') return []
  const metas = safeJsonParse<KnowledgePublishedMeta[]>(window.localStorage.getItem(KEY.published())) ?? []
  return sortByUpdatedDesc(metas)
}

export function loadPublished(id: string): KnowledgePublished | null {
  if (typeof window === 'undefined') return null
  const meta = listPublishedMetas().find((d) => d.id === id)
  if (!meta) return null
  const markdown = window.localStorage.getItem(KEY.publishedItem(id)) ?? ''
  return { ...meta, markdown }
}

export function publishFromDraft(draft: KnowledgeDraft, updates?: { name?: string }) {
  if (typeof window === 'undefined') {
    return { id: uuid(), name: updates?.name ?? draft.name, updatedAt: Date.now(), markdown: draft.markdown }
  }

  const id = uuid()
  const now = Date.now()
  const meta: KnowledgePublishedMeta = {
    id,
    name: (updates?.name ?? draft.name ?? '已发布').trim() || '已发布',
    updatedAt: now,
  }

  const metas = listPublishedMetas()
  const nextMetas = sortByUpdatedDesc([meta, ...metas])
  writeLocal([[KEY.publishedItem(id), draft.markdown], [KEY.published(), JSON.stringify(nextMetas)]])
  return { ...meta, markdown: draft.markdown }
}

export async function listSavedCardMetas(): Promise<SavedKnowledgeCardMeta[]> {
  const res = await api.listKnowledgeCards()
  if (!Array.isArray(res.cards)) throw new Error('云端卡片列表不完整')
  return res.cards
}

export async function loadSavedCard(id: string): Promise<SavedKnowledgeCard> {
  const { card } = await api.getKnowledgeCard(id)
  if (!card || card.id !== id || typeof card.markdown !== 'string') throw new Error('未能读取卡片内容')
  return card
}

export async function saveKnowledgeCard(markdown: string, name: string, write: CardWrite): Promise<SavedKnowledgeCard> {
  const { card } = await api.saveKnowledgeCard(markdown, name, write)
  if (!card?.id) throw new Error('未收到保存确认，请重试')
  return card
}

export async function updateSavedCard(id: string, markdown: string, name: string, write: CardWrite): Promise<SavedKnowledgeCard> {
  const { card } = await api.updateKnowledgeCard(id, markdown, name, write)
  if (!card || card.id !== id) throw new Error('未收到更新确认，请重试')
  return card
}

export async function deleteSavedCard(id: string, write: CardWrite) {
  return api.deleteKnowledgeCard(id, write)
}

export type RetryDraft = {
  name: string
  markdown: string
  id: string | null
  version?: number
  operationId: string
}

export const retryKey = (owner: string) => `knowledgeCards:u${owner}:pending`

export function readRetry(owner: string): RetryDraft | null {
  try {
    const item = safeJsonParse<RetryDraft>(sessionStorage.getItem(retryKey(owner)))
    return item && typeof item.markdown === 'string' && item.operationId ? item : null
  } catch {
    return null
  }
}

export function retryDraft(owner: string, value: Omit<RetryDraft, 'operationId'>, previous?: RetryDraft | null) {
  const last = previous || readRetry(owner)
  if (last && last.name === value.name && last.markdown === value.markdown
    && last.id === value.id && last.version === value.version) return last
  return { ...value, operationId: crypto.randomUUID() }
}
