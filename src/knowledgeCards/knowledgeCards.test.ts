import { describe, expect, it } from 'vitest'
import { getBrowseItems } from './browseModel'
import { parseMarkdownToCards } from './parseMarkdownToCards'
import { renderMarkdownWithMath } from './renderMarkdownWithMath'

describe('parseMarkdownToCards', () => {
  it('splits markdown by heading levels and preserves grouping fields', () => {
    const md = [
      'intro',
      'line2',
      '',
      '# H1',
      '',
      'a',
      'b',
      '',
      '## H2',
      'c',
      '',
      '### H3',
      'd',
      '',
    ].join('\n')

    const cards = parseMarkdownToCards(md)
    expect(cards.length).toBe(4)

    expect(cards[0]).toMatchObject({
      h1: '未分类',
      h2: null,
      h3: null,
      title: '无标题',
    })
    expect(cards[0].content).toContain('intro')
    expect(cards[0].content).toContain('line2')

    expect(cards[1]).toMatchObject({ h1: 'H1', h2: null, h3: null, title: 'H1' })
    expect(cards[1].content).toBe('a\nb')

    expect(cards[2]).toMatchObject({ h1: 'H1', h2: 'H2', h3: null, title: 'H2' })
    expect(cards[2].content).toBe('c')

    expect(cards[3]).toMatchObject({ h1: 'H1', h2: 'H2', h3: 'H3', title: 'H3' })
    expect(cards[3].content).toBe('d')
  })

  it('ignores # headings inside backtick and tilde fenced code blocks', () => {
    const md = [
      '# Python 笔记',
      '',
      '```python',
      '# 这是一条 Python 注释，不是一级标题',
      '## 这也不是二级标题',
      '### 这也不是三级标题',
      'def hello():',
      '    return "world"',
      '```',
      '',
      '~~~bash',
      '# bash comment',
      'echo "ok"',
      '~~~',
      '',
      '## 真正的二级标题',
      '正文内容',
    ].join('\n')

    const cards = parseMarkdownToCards(md)
    expect(cards).toHaveLength(2)
    expect(cards[0]).toMatchObject({ h1: 'Python 笔记', h2: null, title: 'Python 笔记' })
    expect(cards[0].content).toContain('# 这是一条 Python 注释，不是一级标题')
    expect(cards[0].content).toContain('# bash comment')

    expect(cards[1]).toMatchObject({ h1: 'Python 笔记', h2: '真正的二级标题', title: '真正的二级标题' })
    expect(cards[1].content).toBe('正文内容')
  })
})

describe('getBrowseItems', () => {
  it('groups by h1 when no filter is provided', () => {
    const cards = parseMarkdownToCards(['intro', '# A', 'x', '# B', 'y'].join('\n'))
    const items = getBrowseItems(cards, { h1: null, h2: null, h3: null })

    const titles = items.filter((i) => i.type === 'folder').map((i) => i.title)
    expect(titles).toContain('未分类')
    expect(titles).toContain('A')
    expect(titles).toContain('B')
  })
})

describe('renderMarkdownWithMath', () => {
  it('keeps $...$ and $$...$$ intact after markdown parsing', () => {
    const content = [
      'inline: $x_1$',
      '',
      '$$x_k = F x_{k-1} + w_k$$',
      '',
      'text',
    ].join('\n')

    const html = renderMarkdownWithMath(content)
    const el = document.createElement('div')
    el.innerHTML = html
    const text = el.textContent ?? ''
    expect(text).toContain('$x_1$')
    expect(text).toContain('$$x_k = F x_{k-1} + w_k$$')
    expect(html).not.toContain('<em>1</em>')
  })
})

describe('review exports in the card browser', () => {
  it('opens a one-question meeting export in a single step and keeps the full path', () => {
    const cards = parseMarkdownToCards('# 项目复习卡片\n\n## 未决问题\n\n### 证明 $x^2$\n\n题干\n\n> 来源 12:30')
    const entries = getBrowseItems(cards, { h1: null, h2: null, h3: null })
    expect(entries).toHaveLength(1)
    expect(entries[0]).toMatchObject({ type: 'note', data: { h1: '项目复习卡片', h2: '未决问题', h3: '证明 $x^2$' } })
  })

  it('keeps notes without a subheading accessible alongside folders, including names resembling placeholders', () => {
    const cards = parseMarkdownToCards('# A\nIntro\n## ___NULL___\nB\n### Q\nC\n### Q2\nD')
    const entries = getBrowseItems(cards, { h1: 'A', h2: null, h3: null })
    expect(entries[0]).toMatchObject({ type: 'note', data: { content: 'Intro' } })
    expect(entries[1]).toMatchObject({ type: 'folder', title: '___NULL___', count: 3 })
    const notes = getBrowseItems(cards, { h1: 'A', h2: '___NULL___', h3: null })
    expect(notes.every(item => item.type === 'note')).toBe(true)
    expect(notes.map(item => item.title)).toEqual(['___NULL___', 'Q', 'Q2'])
  })
})
