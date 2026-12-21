import { afterEach, describe, expect, it, vi } from 'vitest'
import { readEditor, recoveryKey, setRecovery } from './editorRecovery'
import { createDraft, deleteDraft, listDraftHistory, loadDraft, saveDraft, setStorageUserId } from './storage'

afterEach(() => {
  vi.restoreAllMocks()
  setStorageUserId(null)
  localStorage.clear()
  sessionStorage.clear()
})

describe('local editor recovery', () => {
  it('recovers an unsaved first draft without masking explicitly opened imports', () => {
    const first = readEditor('', null)
    expect(first.saved).toBeNull()
    expect(setRecovery(first.key, { draftName: '我的问题', markdown: '原始内容', base: 0 })).toBe(true)
    const file = createDraft('另一个文件')
    expect(readEditor('', null)).toMatchObject({ draftName: '我的问题', markdown: '原始内容', conflict: false })
    expect(readEditor('', file.id).markdown).toBe('另一个文件')
    expect(setRecovery(first.key, null)).toBe(true)
    expect(readEditor('', null).draftId).toBe(file.id)
  })

  it('does not open another draft when the requested id is missing or belongs to another account', () => {
    setStorageUserId(1)
    const draft = createDraft('第一份')
    setRecovery(recoveryKey('1', draft.id), { draftName: '私有', markdown: '第一份的改动', base: draft.updatedAt })
    setStorageUserId(2)
    const next = createDraft('第二份')
    expect(readEditor('2', draft.id)).toMatchObject({ draftId: null, markdown: '', saved: null })
    expect(readEditor('2', null).draftId).toEqual(next.id)
    setStorageUserId(1)
    expect(readEditor('1', draft.id).markdown).toBe('第一份的改动')
  })

  it('preserves the imported original and older versions even when writes share a clock tick', () => {
    vi.spyOn(Date, 'now').mockReturnValue(1700000000000)
    const file = createDraft('原文')
    saveDraft(file.id, '修订 1')
    saveDraft(file.id, '修订 2')
    saveDraft(file.id, '修订 2')
    const history = listDraftHistory(file.id)
    expect(history.map(item => item.markdown)).toEqual(['修订 2', '修订 1', '原文'])
    expect(new Set(history.map(item => item.savedAt)).size).toBe(3)
    expect(loadDraft(file.id)!.updatedAt).toBeGreaterThan(file.updatedAt)
    for (let i = 0; i < 45; i++) saveDraft(file.id, String(i))
    expect(listDraftHistory(file.id)).toHaveLength(30)
  })

  it('marks edited and deleted stale drafts as conflicts without discarding either version', () => {
    const file = createDraft('原文')
    const local = { draftName: file.name, markdown: '页签 A', base: file.updatedAt }
    setRecovery(recoveryKey('', file.id), local)
    expect(readEditor('', file.id).conflict).toBe(false)
    saveDraft(file.id, '页签 B')
    expect(readEditor('', file.id)).toMatchObject({ markdown: '页签 A', conflict: true, saved: { markdown: '页签 B' } })
    deleteDraft(file.id)
    expect(readEditor('', file.id)).toMatchObject({ markdown: '页签 A', conflict: true, saved: null })
  })

  it('ignores invalid backup data and tolerates unavailable browser storage', () => {
    const key = recoveryKey('', null)
    sessionStorage.setItem(key, '{"markdown": "truncated"')
    expect(readEditor('', null).markdown).toBe('')
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new Error('read denied') })
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('quota') })
    expect(readEditor('', null).status).toContain('存储不可用')
    expect(setRecovery(key, { markdown: '原文', draftName: '草稿', base: 0 })).toBe(false)
  })
})
