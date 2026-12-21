import { readEditor, setRecovery } from '../knowledgeCards/editorRecovery'
import { formatPreview } from '../knowledgeCards/formatPreview'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { useAuth } from '../lib/useAuth'
import { parseMarkdownToCards } from '../knowledgeCards/parseMarkdownToCards'
import { renderMarkdownWithMath } from '../knowledgeCards/renderMarkdownWithMath'
import {
  createDraft,
  deleteDraft,
  listDraftHistory,
  listDraftMetas,
  loadDraft,
  publishFromDraft,
  saveDraft,
  setStorageUserId,
} from '../knowledgeCards/storage'
import { Button } from '../ui/Button'
import { Card } from '../ui/Card'
import { Container } from '../ui/Container'
import styles from './knowledgeCardEditorPage.module.css'

function downloadTextFile(filename: string, content: string, mime: string) {
  const blob = new Blob([content], { type: mime })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  window.setTimeout(() => URL.revokeObjectURL(url), 0)
}

async function tryFetchText(url: string) {
  const res = await fetch(url, { cache: 'no-store' })
  if (!res.ok) throw new Error(String(res.status))
  return await res.text()
}

export function KnowledgeCardEditorPage() {
  const { user, loading } = useAuth()
  const [searchParams] = useSearchParams()
  const queryDraftId = searchParams.get('draft')

  if (loading) return <div role="status">读取本地草稿…</div>

  // Sync storage namespace before reading user-scoped drafts
  setStorageUserId(user ? user.id : null)

  const scopeKey = `${user?.id ?? 'anon'}:${queryDraftId ?? 'latest'}`

  return <KnowledgeCardEditorInner key={scopeKey} queryDraftId={queryDraftId} />
}

function KnowledgeCardEditorInner({ queryDraftId }: { queryDraftId: string | null }) {
  const navigate = useNavigate()
  const { user } = useAuth()
  const owner = String(user?.id ?? '')
  const { state } = useLocation()

  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const previewRef = useRef<HTMLDivElement | null>(null)

  const initial = useMemo(() => readEditor(owner, queryDraftId), [owner, queryDraftId])
  const link = initial.saved && state?.owner === owner ? { id: state.id, version: state.version } : {}
  const saved = useRef(initial.saved)
  const base = useRef(initial.base)
  const [conflict, setConflict] = useState(initial.conflict)
  const [search, setSearch] = useState('')
  const [limit, setLimit] = useState(30)
  const saveButton = useRef<HTMLDivElement>(null)
  const titleRef = useRef<HTMLDivElement>(null)

  const [markdown, setMarkdown] = useState<string>(initial.markdown)
  const [draftId, setDraftId] = useState<string | null>(initial.draftId)
  const [draftName, setDraftName] = useState<string>(initial.draftName)
  const [draftMetasVersion, setDraftMetasVersion] = useState<number>(0)
  const [history, setHistory] = useState(initial.history)
  const [status, setStatus] = useState<string>(initial.status)
  const [selectedCardId, setSelectedCardId] = useState<number | null>(null)

  const cards = useMemo(() => parseMarkdownToCards(markdown), [markdown])
  const matches = useMemo(() => {
    const query = search.trim().toLocaleLowerCase()
    return query ? cards.filter(card => [card.title, card.h1, card.h2, card.content].some(field =>
      field?.toLocaleLowerCase().includes(query))) : cards
  }, [cards, search])
  const selectedCard = matches.find(card => card.id === selectedCardId) ?? matches[0]
  const dirty = markdown !== (saved.current?.markdown ?? '') || draftName !== (saved.current?.name ?? '新草稿')
  const [temporary, setTemporary] = useState(true)

  useEffect(() => {
    const stored = setRecovery(initial.key, dirty ? { draftName, markdown, base: base.current } : null)
    if (dirty) setTemporary(stored)
  }, [dirty, draftName, markdown, initial.key])

  useEffect(() => {
    const shortcut = (event: KeyboardEvent) => {
      if (event.isComposing || event.altKey || event.shiftKey || (!event.ctrlKey && !event.metaKey) ||
          event.key.toLowerCase() !== 's') return
      event.preventDefault()
      if (!event.repeat) saveButton.current?.querySelector<HTMLButtonElement>('[data-save-local]')?.click()
    }
    const warn = (event: BeforeUnloadEvent) => {
      if (!dirty) return
      event.preventDefault()
      event.returnValue = true
    }
    window.addEventListener('keydown', shortcut)
    window.addEventListener('beforeunload', warn)
    return () => {
      window.removeEventListener('keydown', shortcut)
      window.removeEventListener('beforeunload', warn)
    }
  }, [dirty])

  const previewHtml = useMemo(
    () => (selectedCard ? renderMarkdownWithMath(selectedCard.content) : ''),
    [selectedCard],
  )

  const stats = useMemo(() => {
    const lines = markdown ? markdown.split(/\r?\n/).length : 0
    const chars = markdown.length
    return { lines, chars }
  }, [markdown])

  const draftMetas = useMemo(() => {
    void draftMetasVersion
    try { return listDraftMetas() } catch { return [] }
  }, [draftMetasVersion])

  const safeToLeave = () => !dirty || temporary || window.confirm('本标签页无法暂存，请先导出备份。仍要放弃这些修改吗？')
  const onNewDraft = () => {
    if (!safeToLeave()) return
    try {
      const draft = createDraft('', '新草稿')
      navigate(`/knowledge-cards/editor?draft=${encodeURIComponent(draft.id)}`)
    } catch { setStatus('无法新建本地草稿，请检查存储空间。') }
  }

  const changedElsewhere = () => {
    if (!draftId) return false
    const current = loadDraft(draftId)
    if (current && current.updatedAt === base.current && current.markdown === saved.current?.markdown &&
        current.name === saved.current?.name) return false
    setConflict(true)
    setStatus('其他标签页已更新或删除原草稿。请另存为本地副本，避免覆盖新内容。')
    return true
  }

  const persist = (copy = false) => {
    if (!copy && (conflict || changedElsewhere())) return null
    let draft
    if (!draftId || copy) {
      draft = createDraft(markdown, copy ? draftName + '（副本）' : draftName)
    } else {
      saveDraft(draftId, markdown, { name: draftName })
      draft = loadDraft(draftId)
      if (!draft) throw new Error('无法读取本地草稿')
    }
    saved.current = draft
    base.current = draft.updatedAt
    setRecovery(initial.key, null)
    setConflict(false)
    setTemporary(true)
    setDraftId(draft.id)
    setDraftName(draft.name)
    setDraftMetasVersion(v => v + 1)
    setHistory(listDraftHistory(draft.id))
    setStatus(copy ? '已另存为独立本地副本。' : '已保存到本地。')
    return draft
  }

  const onSaveDraft = (copy = false) => {
    try {
      const draft = persist(copy)
      if (draft && (!draftId || copy)) navigate(`/knowledge-cards/editor?draft=${encodeURIComponent(draft.id)}`, { replace: true })
    } catch { setStatus('本地保存失败，请导出 Markdown 备份。') }
  }

  const onPublish = () => {
    const draft = persist()
    if (!draft) return
    const published = publishFromDraft(draft)
    navigate(`/knowledge-cards?published=${encodeURIComponent(published.id)}`)
  }

  const onDeleteDraft = () => {
    if (!draftId || !window.confirm('删除这份本地草稿和它的版本历史？云端卡片不受影响。')) return
    try {
      if (changedElsewhere()) return
      deleteDraft(draftId)
      setRecovery(initial.key, null)
      const next = listDraftMetas()[0]
      navigate(next ? '/knowledge-cards/editor?draft=' + encodeURIComponent(next.id) : '/knowledge-cards/editor', { replace: true })
      if (!queryDraftId && !next) {
        saved.current = null
        base.current = 0
        setDraftId(null)
        setDraftName('新草稿')
        setMarkdown('')
        setHistory([])
        setSelectedCardId(null)
        setDraftMetasVersion(v => v + 1)
        setStatus('已删除本地草稿。')
      }
    } catch { setStatus('删除本地草稿失败，请重新检查后再试。') }
  }

  const onLoadExample = async () => {
    if (!safeToLeave()) return
    setStatus('正在加载示例模板…')
    try {
      const text = await tryFetchText('/example-knowledge-cards.md')
      const example = createDraft(text, '示例知识卡片')
      navigate('/knowledge-cards/editor?draft=' + encodeURIComponent(example.id))
    } catch {
      setStatus('加载示例失败，请直接导入本地 Markdown 文件')
    }
  }

  useEffect(() => {
    const body = previewRef.current
    if (!body) return
    body.scrollTop = 0
    const title = titleRef.current
    void Promise.all([formatPreview(body), title && formatPreview(title)]).catch(() => {
      setStatus('本地公式或代码渲染失败，原文仍可编辑和导出。')
    })
  }, [previewHtml, selectedCard?.title, selectedCard?.id])

  return (
    <div className={styles.page}>
      <Container className={styles.pageInner}>
        <div className={styles.header}>
          <div className={styles.headerCopy}>
            <h1 className={styles.title}>知识卡片编辑</h1>
            <p className={styles.subtitle}>从会议复盘或本地文件导入 Markdown。草稿仅保存在这台设备，浏览后可选择上传到云端。</p>
          </div>

          <div className={styles.headerActions} ref={saveButton}>
            <Link to="/knowledge-cards">
              <Button variant="secondary">去浏览</Button>
            </Link>
            <Button variant="secondary" onClick={onNewDraft}>
              新建草稿
            </Button>
            <Button variant="secondary" data-save-local aria-keyshortcuts="Control+S Meta+S" title="Ctrl / Cmd + S" onClick={() => onSaveDraft(conflict)}>
              {conflict ? '另存为本地副本' : '保存到本地'}
            </Button>
            <Button onClick={() => { try { onPublish() } catch { setStatus('未能生成本地卡片，请先导出备份。') } }} disabled={!markdown}>
              生成本地卡片
            </Button>
            <Button
              variant="secondary"
              onClick={() => navigate('/knowledge-cards', { state: { markdown, ...link, owner } })}
              disabled={!markdown}
            >
              {link.id ? '预览并选择更新' : '预览当前'}
            </Button>
            <Button variant="secondary" onClick={onLoadExample}>
              加载示例
            </Button>
            <Button variant="secondary" onClick={() => fileInputRef.current?.click()}>
              导入 Markdown
            </Button>
            <input
              ref={fileInputRef}
              className={styles.fileInput}
              type="file"
              accept=".md,.markdown,text/markdown,text/plain"
              onChange={async (e) => {
                const file = e.currentTarget.files?.[0]
                if (!file || !safeToLeave()) return
                e.currentTarget.value = ''
                try {
                  const text = await file.text()
                  if (!text.trim()) throw new Error('empty')
                  const draft = createDraft(text, file.name.replace(/\.(md|markdown|txt)$/i, ''))
                  navigate(`/knowledge-cards/editor?draft=${encodeURIComponent(draft.id)}`)
                } catch {
                  setStatus('导入失败，请确认文件有内容且浏览器有足够的本地存储空间。原草稿已保留。')
                }
              }}
            />
          </div>
        </div>

        <div role="status" className={styles.status}>
          {dirty && !temporary ? '标签页暂存失败，请保存到本地或导出备份。' :
            dirty && !conflict && !/失败|不可用/.test(status) ? '修改已暂存到本标签页，按 Ctrl / Cmd + S 保存到本地。' :
            status || '按 Ctrl / Cmd + S 保存到本地。'}
        </div>

        <div className={styles.grid}>
          <Card className={styles.editorCard}>
            <div className={styles.editorHeader}>
              <div className={styles.editorTitle}>Markdown</div>
              <div className={styles.editorMeta}>
                {stats.lines} 行 · {stats.chars} 字符
              </div>
            </div>
            <div className={styles.editorTools}>
              <label className={styles.draftLabel}>
                <span className={styles.draftLabelText}>草稿</span>
                <select
                  className={styles.select}
                  value={draftId ?? ''}
                  onChange={(e) => {
                    const nextId = e.currentTarget.value
                    if (!nextId || !safeToLeave()) return
                    navigate(`/knowledge-cards/editor?draft=${encodeURIComponent(nextId)}`)
                  }}
                >
                  <option value="" disabled>
                    请选择…
                  </option>
                  {draftMetas.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name}
                    </option>
                  ))}
                </select>
              </label>

              <label className={styles.draftLabel}>
                <span className={styles.draftLabelText}>标题</span>
                <input
                  className={styles.input}
                  value={draftName}
                  onChange={(e) => setDraftName(e.currentTarget.value)}
                  placeholder="草稿标题"
                />
              </label>

              <label className={styles.draftLabel}>
                <span className={styles.draftLabelText}>历史</span>
                <select
                  className={styles.select}
                  value=""
                  onChange={(e) => {
                    const ts = e.currentTarget.value
                    if (!ts) return
                    const item = history.find((h) => String(h.savedAt) === ts)
                    if (!item) return
                    if (dirty && !window.confirm('用所选版本替换本标签页未保存的修改？')) return
                    setSearch('')
                    setMarkdown(item.markdown)
                    setSelectedCardId(null)
                    setStatus(`已恢复版本：${new Date(item.savedAt).toLocaleString()}`)
                    e.currentTarget.value = ''
                  }}
                  disabled={!history.length}
                >
                  <option value="" disabled>
                    {history.length ? '选择要恢复的版本…' : '暂无'}
                  </option>
                  {history.slice(0, 20).map((h) => (
                    <option key={h.savedAt} value={String(h.savedAt)}>
                      {new Date(h.savedAt).toLocaleString()}
                    </option>
                  ))}
                </select>
              </label>

              <div className={styles.editorToolActions}>
                <Button
                  variant="ghost"
                  onClick={() =>
                    downloadTextFile(`${draftName || 'knowledge-cards'}.md`, markdown, 'text/markdown;charset=utf-8')
                  }
                  disabled={!markdown}
                >
                  导出 Markdown
                </Button>
                <Button variant="ghost" onClick={onDeleteDraft} disabled={!draftId}>
                  删除草稿
                </Button>
              </div>
            </div>
            <textarea
              aria-label="Markdown 正文"
              className={styles.textarea}
              value={markdown}
              onChange={(e) => setMarkdown(e.currentTarget.value)}
              placeholder={`# 一级标题\n\n## 二级标题\n\n### 三级标题\n\n在这里开始写内容…`}
              spellCheck={false}
            />
          </Card>

          <Card className={styles.previewCard}>
            <div className={styles.previewHeader}>
              <div className={styles.previewTitle}>实时预览</div>
              <div className={styles.previewHint}>
                {cards.length ? `${cards.length} 张卡片` : '按 # / ## / ### 拆分内容'}
              </div>
            </div>
            {(cards.length > 5 || search) && <input aria-label="搜索本地卡片" className={styles.input}
              type="search" placeholder="搜索标题、目录或正文" value={search} onChange={event => {
                setSearch(event.currentTarget.value)
                setLimit(30)
                setSelectedCardId(null)
              }} />}
            <div className={styles.previewBody}>
              {cards.length ? (
                <div className={styles.previewLayout}>
                  <div className={styles.previewList}>
                    {matches.slice(0, limit).map((card) => (
                      <button
                        key={card.id}
                        aria-pressed={selectedCard?.id === card.id}
                        type="button"
                        className={[
                          styles.previewListItem,
                          selectedCard?.id === card.id ? styles.previewListItemActive : undefined,
                        ]
                          .filter(Boolean)
                          .join(' ')}
                        onClick={() => setSelectedCardId(card.id)}
                      >
                        <div className={styles.previewListTitle}>{card.title}</div>
                        <div className={styles.previewListMeta}>
                          {[card.h1, card.h2, card.h3].filter(Boolean).join(' / ')}
                        </div>
                      </button>
                    ))}
                    {matches.length > limit && <Button variant="ghost" onClick={() => setLimit(value => value + 30)}>
                      加载更多（剩余 {matches.length - limit} 张）</Button>}
                  </div>
                  <div className={styles.previewContent}>
                    <div key={selectedCard?.title} ref={titleRef} className={styles.previewContentTitle}>
                      {selectedCard?.title ?? '没有匹配的卡片'}
                    </div>
                    <div
                      key={selectedCard?.id}
                      ref={previewRef}
                      className={styles.markdownBody}
                      dangerouslySetInnerHTML={{ __html: previewHtml }}
                    />
                  </div>
                </div>
              ) : (
                <pre className={styles.previewPre}>{markdown || '（空）'}</pre>
              )}
            </div>
          </Card>
        </div>
      </Container>
    </div>
  )
}
