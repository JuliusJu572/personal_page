import 'highlight.js/styles/github-dark.css'
import 'katex/dist/katex.min.css'

export async function formatPreview(element: HTMLElement) {
  const code = [...element.querySelectorAll<HTMLElement>('pre code:not([data-highlighted])')]
  const needsMath = /[$]|\\[[(]/.test(element.textContent || '')
  if (code.length) {
    const { default: hljs } = await import('highlight.js/lib/common')
    for (const node of code) {
      if (node.isConnected && !node.dataset.highlighted) hljs.highlightElement(node)
    }
  }
  if (needsMath) {
    const { default: render } = await import('katex/contrib/auto-render')
    if (!element.isConnected) return
    render(element, {
      delimiters: [
        { left: '$$', right: '$$', display: true }, { left: '\\[', right: '\\]', display: true },
        { left: '$', right: '$', display: false }, { left: '\\(', right: '\\)', display: false },
      ],
      trust: false, throwOnError: false, strict: 'ignore', errorCallback: () => {},
    })
  }
}
