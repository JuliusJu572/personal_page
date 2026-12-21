import { useEffect, useState } from 'react'
import { detectClientOs } from './os'
import { getAvailableReleases } from './releases'

export function useReleases() {
  const [detectedOs] = useState(() => detectClientOs())
  const [reload, setReload] = useState(0)
  const [value, setValue] = useState<Awaited<ReturnType<typeof getAvailableReleases>> | null>(null)
  useEffect(() => {
    let active = true
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), 9000)
    getAvailableReleases(detectedOs, controller.signal).then((data) => {
      if (active) setValue(data)
    }).finally(() => clearTimeout(timer))
    return () => {
      active = false
      clearTimeout(timer)
      controller.abort()
    }
  }, [detectedOs, reload])
  const rows = value?.rows ?? []
  const preferred = value?.preferred
  const name = detectedOs === 'mac' ? 'macOS' : 'Windows'
  const recommendation = !detectedOs ? '请选择电脑系统，或复制下载页链接到电脑打开'
    : !value ? `正在检查 ${name} 安装包…` : preferred?.[detectedOs] ?
    `为 ${name} 推荐可用版本 v${preferred[detectedOs]}` : `暂未找到可用的 ${name} 安装包，请稍后重试`
  return { detectedOs, rows, preferred, latest: rows[0], recommendation, loading: !value, failed: !!value && !rows.length,
    retry: () => { setValue(null); setReload(n => n + 1) } }
}
