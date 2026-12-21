import { formatPreview } from '../knowledgeCards/formatPreview'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { recordEvent } from '../lib/events'
import { ApiError } from '../lib/api'
import { withRedirect } from '../lib/redirect'
import { useAuth } from '../lib/useAuth'
import { getBrowseItems, type KnowledgeBrowseFilter } from '../knowledgeCards/browseModel'
import { parseMarkdownToCards } from '../knowledgeCards/parseMarkdownToCards'
import { renderMarkdownWithMath } from '../knowledgeCards/renderMarkdownWithMath'
import {
  createDraft,
  deleteSavedCard,
  readRetry,
  retryDraft,
  retryKey,
  type RetryDraft,
  type SavedKnowledgeCard,
  listDraftMetas,
  listPublishedMetas,
  listSavedCardMetas,
  loadDraft,
  loadPublished,
  loadSavedCard as loadSavedCardFromStorage,
  saveKnowledgeCard,
  setStorageUserId,
  updateSavedCard,
} from '../knowledgeCards/storage'
import type { KnowledgeBrowseItem, KnowledgeCard } from '../knowledgeCards/types'
import type { SavedKnowledgeCardMeta } from '../knowledgeCards/storage'
import { Button } from '../ui/Button'
import { Card } from '../ui/Card'
import { Container } from '../ui/Container'
import styles from './knowledgeCardsPage.module.css'

const NUMPAD_MAP = [7, 8, 9, 4, 5, 6, 1, 2, 3]

function MathLabel({ value }: { value: string | null }) {
  const ref = useRef<HTMLSpanElement>(null)
  useEffect(() => {
    if (ref.current) void formatPreview(ref.current).catch(() => { /* keep the text label */ })
  }, [value])
  return <span key={value} ref={ref}>{value}</span>
}

function GuideSection() {
  const [showGuide, setShowGuide] = useState(true)
  return (
    <div className={styles.guideCard}>
      <button type="button" className={styles.guideToggle} onClick={() => setShowGuide((v) => !v)}>
        <span className={styles.guideToggleIcon}>{showGuide ? '▾' : '▸'}</span>
        <span>使用说明</span>
      </button>
      {showGuide && (
        <div className={styles.guideContent}>
          <div className={styles.guideSection}>
            <div className={styles.guideSectionTitle}>高效速查与复习优势</div>
            <ul className={styles.guideList}>
              <li>将会议资料、答辩论据与课程笔记按层级组织为卡片，快速定位核心要点</li>
              <li>键盘 1-9 快速切换不同类型的卡片，无需频繁点击鼠标，检索更流畅</li>
              <li>按 0 或 Esc 返回上级目录，像翻目录一样浏览完整知识体系</li>
              <li>支持 Markdown + 数学公式 + 暗色代码高亮，覆盖技术研发与学术学习常见内容</li>
            </ul>
          </div>
          <div className={styles.guideSection}>
            <div className={styles.guideSectionTitle}>快捷键</div>
            <div className={styles.guideKeys}>
              <div className={styles.guideKeyRow}>
                <span className={styles.guideKey}>1 - 9</span>
                <span className={styles.guideKeyDesc}>选择对应位置的卡片或文件夹</span>
              </div>
              <div className={styles.guideKeyRow}>
                <span className={styles.guideKey}>0 / Esc / ←</span>
                <span className={styles.guideKeyDesc}>返回上级</span>
              </div>
              <div className={styles.guideKeyRow}>
                <span className={styles.guideKey}>→ / D</span>
                <span className={styles.guideKeyDesc}>下一页</span>
              </div>
              <div className={styles.guideKeyRow}>
                <span className={styles.guideKey}>← / A</span>
                <span className={styles.guideKeyDesc}>上一页</span>
              </div>
              <div className={styles.guideKeyRow}>
                <span className={styles.guideKey}>↑ / ↓</span>
                <span className={styles.guideKeyDesc}>卡片详情中上下滚动</span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export function KnowledgeCardsPage() {
  const { user } = useAuth()
  const location = useLocation()
  return <CardsBrowser key={`${user?.id || 'guest'}-${location.key}`} />
}

function CardsBrowser() {
  const { user, loading: authLoading } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [searchParams] = useSearchParams()
  const draftId = searchParams.get('draft')
  const publishedId = searchParams.get('published')

  const [markdown, setMarkdown] = useState<string>('')
  const [sourceLabel, setSourceLabel] = useState<string>('')
  const [sourceDraftId, setSourceDraftId] = useState<string | null>(null)
  const [sourceSavedCardId, setSourceSavedCardId] = useState<string | null>(null)
  const [loadingExample, setLoadingExample] = useState(false)
  const [showSaveDialog, setShowSaveDialog] = useState(false)
  const [saveName, setSaveName] = useState('')
  const [sidebarOpen, setSidebarOpen] = useState(true)
  const [savedCards, setSavedCards] = useState<SavedKnowledgeCardMeta[]>([])

  const owner = String(user?.id ?? '')
  const [sourceVersion, setSourceVersion] = useState<number>()
  const [busy, setBusy] = useState(false)
  const [listError, setListError] = useState('')
  const [writeError, setWriteError] = useState('')
  const [needsLogin, setNeedsLogin] = useState(false)
  const [conflict, setConflict] = useState(false)
  const locked = useRef(false)
  const retry = useRef<RetryDraft | null>(null)
  const deletion = useRef<{ id: string; version: number; operationId: string } | null>(null)
  const sequence = useRef(0)
  const listRequest = useRef(0)
  const [listLoaded, setListLoaded] = useState(false)
  const filterInitial: KnowledgeBrowseFilter = { h1: null, h2: null, h3: null }
  const [filter, setFilter] = useState<KnowledgeBrowseFilter>(filterInitial)
  const [page, setPage] = useState(0)

  useEffect(() => {
    setStorageUserId(owner || null)
  }, [owner])

  const failWrite = (error: unknown, message: string) => {
    const status = error instanceof ApiError ? error.status : 0
    setNeedsLogin(status === 401 || (error instanceof ApiError && error.code === 'ACCOUNT_CHANGED'))
    setConflict(status === 409 && error instanceof ApiError && error.code === 'KC_CONFLICT')
    const detail = status === 401 ? '登录已过期，请重新登录。'
      : status === 413 ? '内容过大，请拆分后保存。'
      : error instanceof ApiError ? error.message : '请检查网络后重试。'
    setWriteError(message + detail)
  }

  const refreshSavedCards = useCallback(async () => {
    if (!owner) return []
    const requestId = ++listRequest.current
    try {
      const metas = await listSavedCardMetas()
      if (listRequest.current !== requestId) return []
      setListError('')
      setSavedCards(metas)
      setListLoaded(true)
      return metas
    } catch (error) {
      if (listRequest.current === requestId) {
        setListError(error instanceof ApiError && error.status === 401 ? '登录已过期，请重新登录。' : '云端列表暂时无法读取。')
        setNeedsLogin(error instanceof ApiError && error.status === 401)
      }
      return []
    }
  }, [owner])

  const selectCard = useCallback((card: SavedKnowledgeCard) => {
    setMarkdown(card.markdown)
    setSourceLabel(`云端 · ${card.name} · 版本 ${card.version || 1}`)
    setSourceDraftId(null)
    setSourceSavedCardId(card.id)
    setSourceVersion(card.version)
    setFilter({ h1: null, h2: null, h3: null })
    setPage(0)
  }, [])

  const loadExample = useCallback(async () => {
    const current = ++sequence.current
    setLoadingExample(true)
    try {
      const res = await fetch('/example-knowledge-cards.md', { cache: 'no-store' })
      if (!res.ok) throw new Error(String(res.status))
      const text = await res.text()
      if (current !== sequence.current) return
      setMarkdown(text)
      setSourceLabel('示例 · 前端技术知识卡片')
      setSourceDraftId(null)
      setSourceSavedCardId(null)
      setSourceVersion(undefined)
      setFilter({ h1: null, h2: null, h3: null })
      setPage(0)
      setWriteError('')
    } catch {
      if (current === sequence.current) setWriteError('暂时无法加载示例，请重试。')
    } finally {
      setLoadingExample(false)
    }
  }, [])

  const loadSavedCard = useCallback(async (id: string) => {
    const current = ++sequence.current
    setWriteError('')
    try {
      const card = await loadSavedCardFromStorage(id)
      if (current === sequence.current) selectCard(card)
    } catch (error) {
      if (current === sequence.current) failWrite(error, '读取失败。')
    }
  }, [selectCard])

  async function handleSave(copy = false) {
    if (!markdown.trim() || !saveName.trim() || locked.current || !owner) return
    locked.current = true
    setBusy(true)
    setWriteError('')
    const id = copy ? null : sourceSavedCardId
    if (copy) {
      setSourceSavedCardId(null)
      setSourceVersion(undefined)
      setSourceLabel('本地副本')
    }
    const version = id ? sourceVersion : undefined
    try {
      const draft = retryDraft(owner, { id, version, markdown, name: saveName.trim() }, retry.current)
      retry.current = draft
      const write = { operationId: draft.operationId, version, owner }
      const card = id ? await updateSavedCard(id, markdown, draft.name, write)
        : await saveKnowledgeCard(markdown, draft.name, write)
      retry.current = null
      recordEvent('card_saved', 'study')
      try { sessionStorage.removeItem(retryKey(owner)) } catch { /* content is already stored */ }
      setShowSaveDialog(false)
      setConflict(false)
      setSaveName('')
      selectCard(card)
      setSavedCards(items => [card, ...items.filter(item => item.id !== card.id)])
      void refreshSavedCards()
    } catch (error) {
      try { if (retry.current) sessionStorage.setItem(retryKey(owner), JSON.stringify(retry.current)) } catch { /* keep the open draft in memory */ }
      failWrite(error, '尚未保存，内容已保留。')
    } finally {
      setBusy(false)
      locked.current = false
    }
  }

  async function handleDeleteSaved(card: SavedKnowledgeCardMeta) {
    if (locked.current || !owner) return
    if (!window.confirm(`确认从云端删除“${card.name}”？本地草稿会保留。`)) return
    locked.current = true
    setBusy(true)
    setWriteError('')
    sequence.current++
    const { id, version } = card
    try {
      if (!deletion.current || deletion.current.id !== id || deletion.current.version !== version) {
        deletion.current = { id, version, operationId: crypto.randomUUID() }
      }
      await deleteSavedCard(id, { owner, version, operationId: deletion.current.operationId })
      deletion.current = null
      setSavedCards(items => items.filter(item => item.id !== id))
      if (sourceSavedCardId === id) {
        setMarkdown('')
        setSourceLabel('')
        setSourceSavedCardId(null)
        setSourceVersion(undefined)
      }
      void refreshSavedCards()
    } catch (error) {
      failWrite(error, '删除未确认，列表已保留。')
    } finally {
      locked.current = false
      setBusy(false)
    }
  }

  const resume = searchParams.get('resume') === '1'
  const transfer = searchParams.get('transfer')
  const guestPreview = useRef('')
  function continueToLogin() {
    try {
      const id = crypto.randomUUID()
      sessionStorage.setItem('knowledgeCards:transfer:' + id, markdown)
      navigate(withRedirect('/login', '/knowledge-cards?transfer=' + id))
    } catch {
      setWriteError('无法暂存本地预览，请先保存为本地文件，再登录导入。')
    }
  }
  useEffect(() => {
    if (authLoading) return
    const current = ++sequence.current
    const listing = refreshSavedCards()
    const state = location.state as { markdown?: string; id?: string; version?: number; owner?: string } | null
    if (owner && transfer) {
      try {
        const key = 'knowledgeCards:transfer:' + transfer
        guestPreview.current ||= sessionStorage.getItem(key) || ''
        sessionStorage.removeItem(key)
        if (guestPreview.current) {
          setMarkdown(guestPreview.current)
          setSourceLabel('访客的本地预览 · 尚未上传')
          return
        }
      } catch {
        setWriteError('无法读取访客预览，请重新导入。')
      }
    }
    const failed = owner && readRetry(owner)
    if (failed && (resume || (!draftId && !publishedId && !state?.markdown))) {
      retry.current = failed
      setMarkdown(failed.markdown)
      setSaveName(failed.name)
      setSourceSavedCardId(failed.id)
      setSourceVersion(failed.version)
      setSourceLabel('上次未保存的内容')
      setShowSaveDialog(true)
      setWriteError('上次保存未确认，请检查内容后重试。')
      return
    }
    if (state?.markdown && (!state.owner || state.owner === owner)) {
      setMarkdown(state.markdown)
      setSourceLabel('本地预览')
      setSourceDraftId(null)
      setSourceSavedCardId(state.id || null)
      setSourceVersion(state.version)
      return
    }
    const local = (publishedId && loadPublished(publishedId)) || (draftId && loadDraft(draftId))
    if (local) {
      setMarkdown(local.markdown)
      setSourceLabel('本地 · ' + local.name)
      setSourceDraftId(publishedId ? null : local.id)
      setSourceSavedCardId(null)
      return
    }
    void listing.then(async metas => {
      if (current !== sequence.current) return
      if (metas.length) return loadSavedCard(metas[0].id)
      const latest = listPublishedMetas()[0]
      const draft = listDraftMetas()[0]
      const item = latest ? loadPublished(latest.id) : draft && loadDraft(draft.id)
      if (item) {
        setMarkdown(item.markdown)
        setSourceLabel('本地 · ' + item.name)
        setSourceDraftId(latest ? null : item.id)
      }
    })
    return () => { sequence.current = -1 }
  }, [draftId, publishedId, resume, transfer, location.state, authLoading, owner, refreshSavedCards, loadSavedCard])


  const cards = useMemo(() => parseMarkdownToCards(markdown), [markdown])
  const editCopy = () => {
    try {
      const draft = createDraft(markdown, savedCards.find(c => c.id === sourceSavedCardId)?.name || sourceLabel)
      navigate('/knowledge-cards/editor?draft=' + encodeURIComponent(draft.id), {
        state: { owner, id: sourceSavedCardId, version: sourceVersion },
      })
    } catch {
      setWriteError('浏览器存储空间不足，未能新建本地副本。')
    }
  }
  const loginPath = withRedirect('/login', '/knowledge-cards?resume=1')
  const itemsPerPage = 9

  const [modalCard, setModalCard] = useState<KnowledgeCard | null>(null)
  const [isModalOpen, setIsModalOpen] = useState(false)
  const modalBodyRef = useRef<HTMLDivElement | null>(null)

  const allItems = useMemo(() => getBrowseItems(cards, filter), [cards, filter])
  const totalPages = Math.max(1, Math.ceil(allItems.length / itemsPerPage))

  useEffect(() => {
    if (page >= totalPages) setPage(totalPages - 1)
  }, [page, totalPages])

  const pageItems = useMemo(() => {
    const start = page * itemsPerPage
    return allItems.slice(start, start + itemsPerPage)
  }, [allItems, page])

  const breadcrumb = useMemo(() => {
    const parts = [
      filter.h1 ? { label: filter.h1, resetTo: 'h1' as const } : null,
      filter.h2 ? { label: filter.h2, resetTo: 'h2' as const } : null,
      filter.h3 ? { label: filter.h3, resetTo: null } : null,
    ].filter(Boolean) as Array<{ label: string; resetTo: 'h1' | 'h2' | null }>

    return parts
  }, [filter.h1, filter.h2, filter.h3])

  const goBack = useCallback(() => {
    if (isModalOpen) {
      setIsModalOpen(false)
      window.setTimeout(() => setModalCard(null), 220)
      return
    }

    setPage(0)
    setFilter((prev) => {
      if (prev.h3) return { ...prev, h3: null }
      if (prev.h2) return { ...prev, h2: null, h3: null }
      if (prev.h1) return { h1: null, h2: null, h3: null }
      return prev
    })
  }, [isModalOpen])

  const resetFilter = useCallback((level: 'all' | 'h1' | 'h2') => {
    setPage(0)
    setFilter((prev) => {
      if (level === 'all') return { h1: null, h2: null, h3: null }
      if (level === 'h1') return { ...prev, h2: null, h3: null }
      return { ...prev, h3: null }
    })
  }, [])

  const handleSelect = useCallback(
    (visualIndex: number) => {
      const realIndex = page * itemsPerPage + visualIndex
      const item = allItems[realIndex]
      if (!item) return

      if (item.type === 'folder') {
        setPage(0)
        setFilter((prev) => {
          if (item.level === 'h1') return { h1: item.title, h2: null, h3: null }
          if (item.level === 'h2') return { ...prev, h2: item.title, h3: null }
          return { ...prev, h3: item.title }
        })
        return
      }

      setModalCard(item.data)
      setIsModalOpen(true)
    },
    [allItems, page],
  )

  const nextPage = useCallback(() => {
    const maxPage = Math.ceil(allItems.length / itemsPerPage) - 1
    if (page < maxPage) setPage((p) => p + 1)
  }, [allItems.length, page])

  const prevPage = useCallback(() => {
    if (page > 0) setPage((p) => p - 1)
  }, [page])

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (showSaveDialog) return

      if (isModalOpen) {
        if (e.key === '0' || e.key === 'Escape') {
          e.preventDefault()
          goBack()
        }
        if (e.key === 'ArrowDown') {
          e.preventDefault()
          modalBodyRef.current?.scrollBy({ top: 120, behavior: 'smooth' })
        }
        if (e.key === 'ArrowUp') {
          e.preventDefault()
          modalBodyRef.current?.scrollBy({ top: -120, behavior: 'smooth' })
        }
        return
      }

      if (e.key === '0' || e.key === 'Escape' || e.key === 'Backspace') {
        e.preventDefault()
        goBack()
        return
      }

      if (e.key === 'ArrowUp') {
        e.preventDefault()
        goBack()
        return
      }

      if (e.key >= '1' && e.key <= '9') {
        e.preventDefault()
        handleSelect(Number.parseInt(e.key, 10) - 1)
        return
      }

      if (e.key === 'ArrowRight' || e.key === 'd') nextPage()
      if (e.key === 'ArrowLeft' || e.key === 'a') prevPage()
    }

    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [goBack, handleSelect, isModalOpen, nextPage, prevPage, showSaveDialog])

  const modalHtml = useMemo(() => (modalCard ? renderMarkdownWithMath(modalCard.content) : ''), [modalCard])

  useEffect(() => {
    if (!isModalOpen) return
    const body = modalBodyRef.current
    if (!body) return

    void formatPreview(body).catch(() => { /* raw Markdown remains readable */ })
  }, [isModalOpen, modalHtml])

  if (authLoading) {
    return (
      <Container className={styles.page}>
        <div className={styles.placeholder}>
          <div className={styles.placeholderTitle}>加载中...</div>
        </div>
      </Container>
    )
  }

  const visualToItem = (visualIndex: number): KnowledgeBrowseItem | undefined => pageItems[visualIndex]

  const mainContent = !markdown || cards.length === 0 ? (
    <div className={styles.mainArea}>
      <div className={styles.header}>
        <div className={styles.headerCopy}>
          <h1 className={styles.title}>知识卡片</h1>
          <p className={styles.subtitle}>
            将 Markdown 按标题层级拆分为卡片，并以更适合复习的方式浏览。
          </p>
        </div>

        <div className={styles.headerActions}>
          <Link to="/knowledge-cards/editor">
            <Button>编辑或导入</Button>
          </Link>
          <Button variant="secondary" onClick={loadExample} disabled={loadingExample}>
            {loadingExample ? '加载中...' : '加载示例'}
          </Button>
        </div>
      </div>

      <GuideSection />

      <Card className={styles.placeholder}>
        <div className={styles.placeholderTitle}>未加载任何内容</div>
        <div className={styles.placeholderDesc}>
          请前往"编辑或导入"页面加载 Markdown 文件，或点击"加载示例"快速体验。
        </div>
        <div className={styles.placeholderActions}>
          <Link to="/knowledge-cards/editor">
            <Button variant="secondary">去编辑</Button>
          </Link>
          <Button variant="secondary" onClick={loadExample} disabled={loadingExample}>
            {loadingExample ? '加载中...' : '加载示例'}
          </Button>
        </div>
      </Card>
    </div>
  ) : (
    <div className={styles.mainArea}>
      <div className={styles.header}>
        <div className={styles.headerCopy}>
          <h1 className={styles.title}>知识卡片</h1>
          <p className={styles.subtitle}>
            将 Markdown 按标题层级拆分为卡片，并以更适合复习的方式浏览。
          </p>
        </div>

        <div className={styles.headerActions}>
          <Link to="/knowledge-cards/editor">
            <Button>编辑或导入</Button>
          </Link>
          {sourceDraftId ? (
            <Link to={`/knowledge-cards/editor?draft=${encodeURIComponent(sourceDraftId)}`}>
              <Button variant="secondary">编辑该草稿</Button>
            </Link>
          ) : null}
          {sourceSavedCardId && <Button variant="secondary" onClick={editCopy}>编辑本地副本</Button>}
          {!user && <Button variant="secondary" onClick={continueToLogin}>登录后继续预览</Button>}
          {user && <Button variant="secondary" onClick={() => {
            setShowSaveDialog(true)
            setSaveName(savedCards.find(item => item.id === sourceSavedCardId)?.name ?? retry.current?.name ?? '')
            setWriteError('')
            setNeedsLogin(false)
            setConflict(false)
          }}>
            {sourceSavedCardId ? '更新云端卡片' : '保存到云端'}
          </Button>}
          <Button variant="secondary" onClick={goBack} disabled={!filter.h1 && !filter.h2 && !filter.h3}>
            返回上级
          </Button>
        </div>
      </div>

      {sourceLabel ? <div className={styles.sourceLabel}>{sourceLabel}</div> : null}

      <GuideSection />

      <div className={styles.breadcrumbBar}>
        <button type="button" className={styles.breadcrumbHome} onClick={() => resetFilter('all')}>
          首页
        </button>
        {breadcrumb.map((b, idx) => (
          <div key={`$<MathLabel value={b.label} />-${idx}`} className={styles.breadcrumbPart}>
            <span className={styles.breadcrumbSep}>/</span>
            {b.resetTo === 'h1' || b.resetTo === 'h2' ? (
              <button
                type="button"
                className={styles.breadcrumbLink}
                onClick={() => resetFilter(b.resetTo === 'h1' ? 'h1' : 'h2')}
              >
                <MathLabel value={b.label} />
              </button>
            ) : (
              <span className={styles.breadcrumbCurrent}><MathLabel value={b.label} /></span>
            )}
          </div>
        ))}

        <div className={styles.breadcrumbRight}>
          <div className={styles.hotkeys}>
            <span className={styles.kbd}>1-9</span>
            <span>选择</span>
          </div>
          <div className={styles.hotkeys}>
            <span className={styles.kbd}>0</span>
            <span>返回</span>
          </div>
        </div>
      </div>

      <div className={styles.gridWrap}>
        {allItems.length === 0 ? (
          <Card className={styles.empty}>
            <div className={styles.emptyTitle}>该分类下暂无内容</div>
            <div className={styles.emptyDesc}>试试返回上级，或在编辑页加载新的 Markdown。</div>
          </Card>
        ) : (
          <div className={styles.grid}>
            {NUMPAD_MAP.map((keyNum) => {
              const visualIndex = keyNum - 1
              const item = visualToItem(visualIndex)
              if (!item) return <div key={keyNum} className={styles.gridSpacer} />

              const isFolder = item.type === 'folder'
              const metaLeft = isFolder ? `${item.count} 篇` : `#${item.data.id}`
              const subtitle = !isFolder && item.data.h2 ? `${item.data.h1} / ${item.data.h2}` : null

              return (
                <button
                  key={keyNum}
                  type="button"
                  className={styles.itemButton}
                  onClick={() => handleSelect(visualIndex)}
                >
                  <Card className={styles.itemCard}>
                    <div className={styles.keyBadge}>{keyNum}</div>
                    <div className={[styles.icon, isFolder ? styles.iconFolder : styles.iconNote].join(' ')} />
                    <div className={styles.itemTitle}><MathLabel value={item.title} /></div>
                    {subtitle ? <div className={styles.itemSubtitle}><MathLabel value={subtitle} /></div> : null}
                    <div className={styles.itemFooter}>
                      <span className={styles.itemMeta}>{metaLeft}</span>
                      {isFolder ? <span className={styles.itemArrow} aria-hidden="true" /> : null}
                    </div>
                  </Card>
                </button>
              )
            })}
          </div>
        )}

        {Math.ceil(allItems.length / itemsPerPage) > 1 ? (
          <div className={styles.pagination}>
            {Array.from({ length: Math.ceil(allItems.length / itemsPerPage) }).map((_, i) => (
              <button
                key={i}
                type="button"
                className={[styles.pageDot, i === page ? styles.pageDotActive : undefined].filter(Boolean).join(' ')}
                onClick={() => setPage(i)}
                aria-label={`第 ${i + 1} 页`}
              />
            ))}
          </div>
        ) : null}
      </div>
    </div>
  )

  return (
    <div className={styles.page}>
      <Container className={styles.pageInner}>
        {!showSaveDialog && (listError || writeError) && (
          <div className={styles.cloudAlert} role="alert">
            {writeError || listError}
            {needsLogin ? <Link to={loginPath}>重新登录</Link>
              : <Button size="sm" variant="secondary" onClick={() => { setWriteError(''); void refreshSavedCards() }}>重新读取列表</Button>}
          </div>
        )}
        <div className={styles.layout}>
        <aside className={[styles.sidebar, sidebarOpen ? styles.sidebarOpen : styles.sidebarClosed].join(' ')}>
          <div className={styles.sidebarHeader}>
            <span className={styles.sidebarTitle}>云端知识卡片</span>
            <button
              type="button"
              className={styles.sidebarToggle}
              onClick={() => setSidebarOpen((v) => !v)}
              aria-label={sidebarOpen ? '收起侧栏' : '展开侧栏'}
            >
              {sidebarOpen ? '◀' : '▶'}
            </button>
          </div>

          {sidebarOpen && (
            <>
              <div className={styles.sidebarList}>
                {!user ? <div className={styles.sidebarEmpty}>当前为本地浏览。<Link to={loginPath}>登录后使用云端卡片</Link></div> :
                savedCards.length === 0 ? (
                  <div className={styles.sidebarEmpty}>{listError ? '暂时无法显示' : listLoaded ? '暂无云端知识卡片' : '读取中…'}</div>
                ) : (
                  savedCards.map((card) => (
                    <div
                      key={card.id}
                      className={[styles.sidebarItem, sourceSavedCardId === card.id ? styles.sidebarItemActive : undefined]
                        .filter(Boolean)
                        .join(' ')}
                    >
                      <button
                        type="button"
                        className={styles.sidebarItemBtn}
                        disabled={busy}
                        onClick={() => loadSavedCard(card.id)}
                      >
                        <div className={styles.sidebarItemName}>{card.name}</div>
                        <div className={styles.sidebarItemTime}>
                          {new Date(card.updatedAt).toLocaleDateString('zh-CN')}
                        </div>
                      </button>
                      <button
                        type="button"
                        className={styles.sidebarItemDelete}
                        disabled={busy}
                        onClick={() => handleDeleteSaved(card)}
                        aria-label={`删除 ${card.name}`}
                      >
                        ×
                      </button>
                    </div>
                  ))
                )}
              </div>

              <div className={styles.sidebarFooter}>
                <Button variant="secondary" size="sm" onClick={loadExample} disabled={loadingExample}>
                  {loadingExample ? '加载中...' : '加载示例'}
                </Button>
              </div>
            </>
          )}
        </aside>

        <div className={styles.mainContent}>{mainContent}</div>
      </div>

      {showSaveDialog ? (
        <div className={styles.saveDialogOverlay} onMouseDown={(e) => !busy && e.target === e.currentTarget && setShowSaveDialog(false)}>
          <div className={styles.saveDialog} role="dialog" aria-modal="true" aria-label="保存到云端">
            <div className={styles.saveDialogTitle}>保存到云端</div>
            <p className={styles.cloudNote}>确认后会将当前卡片名称和完整 Markdown 上传到账号。以后修改本地草稿不会自动同步。</p>
            {writeError && <p role="alert" className={styles.cloudAlert}>{writeError}</p>}
            <input
              type="text"
              className={styles.saveDialogInput}
              placeholder="输入知识卡片名称..."
              aria-label="知识卡片名称"
              disabled={busy}
              value={saveName}
              onChange={(e) => setSaveName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.nativeEvent.isComposing && !needsLogin && !conflict) void handleSave()
                if (e.key === 'Escape' && !busy) setShowSaveDialog(false)
              }}
              autoFocus
            />
            <div className={styles.saveDialogActions}>
              <Button variant="secondary" disabled={busy} onClick={() => setShowSaveDialog(false)}>
                取消
              </Button>
              {needsLogin ? <Link to={loginPath}>重新登录并返回</Link> :
                <Button onClick={() => void handleSave(conflict)} disabled={!saveName.trim() || busy}>
                  {busy ? '保存中…' : conflict ? '另存为新卡片' : writeError ? '重试保存' : sourceSavedCardId ? '更新' : '保存'}
                </Button>}
            </div>
          </div>
        </div>
      ) : null}

      {modalCard ? (
        <div
          className={[styles.modalOverlay, isModalOpen ? styles.modalOverlayOpen : styles.modalOverlayClosed]
            .filter(Boolean)
            .join(' ')}
          role="dialog"
          aria-modal="true"
          aria-label="知识卡片详情"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) goBack()
          }}
        >
          <div className={[styles.modalPanel, isModalOpen ? styles.modalPanelOpen : styles.modalPanelClosed].join(' ')}>
            <div className={styles.modalHeader}>
              <div className={styles.modalHeaderCopy}>
                <div className={styles.modalTitle}><MathLabel value={modalCard.title} /></div>
                <div className={styles.modalPath}>
                  <MathLabel value={[modalCard.h1, modalCard.h2, modalCard.h3].filter(Boolean).join(' / ')} />
                </div>
              </div>
              <Button variant="secondary" onClick={goBack}>
                0 返回
              </Button>
            </div>

            <div
              ref={modalBodyRef}
              className={styles.modalBody}
              dangerouslySetInnerHTML={{ __html: modalHtml }}
            />
          </div>
        </div>
      ) : null}
    </Container>
    </div>
  )
}
