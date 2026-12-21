import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AuthContext, type AuthContextValue } from '../lib/useAuth'
import { KnowledgeCardsPage } from '../views/KnowledgeCardsPage'
import { renderMarkdownWithMath } from './renderMarkdownWithMath'
import { createDraft, listDraftMetas, loadDraft, readRetry, setStorageUserId } from './storage'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

let root: Root
let element: HTMLDivElement
const content = '# 样例\n\n## 云端\n\n### 问答\n\n保留的笔记'
const auth = { loading: false, user: { id: 91, username: 'test' } } as AuthContextValue
const card = { id: 'abc', version: 2, name: '文档', markdown: content, updatedAt: Date.now() }
beforeEach(() => {
  element = document.createElement('div')
  document.body.appendChild(element)
  root = createRoot(element)
})
afterEach(async () => {
  await act(() => root.unmount())
  element.remove()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  sessionStorage.clear()
  localStorage.clear()
  setStorageUserId(null)
})
function show(existing = false) {
  return act(async () => root.render(
    <MemoryRouter initialEntries={[{ pathname: '/knowledge-cards', state: {
      owner: '91', markdown: content, ...(existing && { id: card.id, version: card.version }),
    } }]}>
      <AuthContext.Provider value={auth}><KnowledgeCardsPage /></AuthContext.Provider>
    </MemoryRouter>,
  ))
}
async function click(label: string, double = false) {
  const button = [...element.querySelectorAll('button')].find(el => el.textContent === label || el.ariaLabel === label)
  expect(button, label).toBeTruthy()
  await act(async () => { button!.click(); if (double) button!.click() })
}
function enterName() {
  return act(async () => {
    const input = element.querySelector<HTMLInputElement>('[aria-label="知识卡片名称"]')!
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, '文档')
    input.dispatchEvent(new Event('input', { bubbles: true }))
  })
}
describe('explicit cloud card writes', () => {
  it.each([401, 500, 0])('keeps the draft and original operation after failure %i', async status => {
    const writes: Array<{ operationId: string }> = []
    vi.stubGlobal('fetch', async (url: string, options: RequestInit) => {
      if (url.endsWith('list')) return Response.json({ cards: writes.length === 2 ? [card] : [] })
      writes.push(JSON.parse(String(options.body)))
      if (writes.length > 1) return Response.json({ success: true, card })
      if (status === 0) throw new TypeError('offline')
      return Response.json({ error: '保存失败' }, { status })
    })
    await show()
    expect(writes).toHaveLength(0)
    await click('保存到云端')
    await enterName()
    await click('保存', true)
    expect(writes).toHaveLength(1)
    expect(readRetry('91')).toMatchObject({ markdown: content, name: '文档' })
    expect(readRetry('92')).toBeNull()
    expect(element.querySelector('[role="alert"]')?.textContent).toContain('保留')
    if (status === 401) {
      expect(element.querySelector('[role="dialog"] a')?.getAttribute('href')).toContain('resume')
      return
    }
    await click('重试保存')
    expect(writes[0].operationId).toEqual(writes[1].operationId)
    expect(readRetry('91')).toBeNull()
    expect(element.querySelector('[role="dialog"]')).toBeNull()
  })
  it('keeps a conflicting change separate and retains the list on delete failure', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    const paths: string[] = []
    vi.stubGlobal('fetch', async (url: string, options: RequestInit) => {
      if (url.endsWith('list')) return Response.json({ cards: [card] })
      paths.push(url)
      if (options.method === 'DELETE') return Response.json({ error: '删除失败' }, { status: 500 })
      if (url.endsWith('/save')) return Response.json({ success: true, card: { ...card, id: 'copy' } })
      return Response.json({ code: 'KC_CONFLICT' }, { status: 409 })
    })
    await show(true)
    await click('更新云端卡片')
    await enterName()
    await click('更新')
    await click('另存为新卡片')
    expect(paths[1]).toBe('/api/knowledge-cards/save')
    await click('删除 文档')
    expect(element.textContent).toContain('删除未确认')
    expect(element.querySelector('[aria-label="删除 文档"]')).toBeTruthy()
  })
  it('rolls back incomplete writes and isolates accounts', () => {
    setStorageUserId('1')
    const first = createDraft(content)
    const write = Storage.prototype.setItem
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, key, value) {
      if (key.endsWith(':drafts')) throw new DOMException('空间不足', 'QuotaExceededError')
      return write.call(this, key, value)
    })
    expect(() => createDraft('second')).toThrow()
    expect(listDraftMetas()).toHaveLength(1)
    expect(loadDraft(first.id)?.markdown).toBe(content)
    expect(localStorage).toHaveLength(3)
    setStorageUserId('2')
    expect(listDraftMetas()).toHaveLength(0)
    expect(loadDraft(first.id)).toBeNull()
  })
  it('preserves inequalities and does not load remote content from imported Markdown', () => {
    element.innerHTML = renderMarkdownWithMath('$x<y$ ![外链](https://example.invalid/pixel) <span style="background:url(https://example.invalid/a)">a</span>')
    expect(element.textContent).toContain('$x<y$')
    expect(element.querySelector('[src],[style]')).toBeNull()
  })
})
