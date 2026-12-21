import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api, type OrderHistory, type UsageRecord } from '../lib/api'
import { planNames, statusNames } from '../lib/payment'
import { eventsEnabled, setEventsEnabled } from '../lib/events'
import styles from './accountActivity.module.css'

const labels: Record<string, string> = {
  ...statusNames, granted: '已开通', upgraded: '已升级', activated: '开始计时', duration_changed: '有效期调整',
  suspended: '已挂起', restored: '原套餐恢复', ended: '已到期', replaced: '已切换套餐', gift: '已赠送',
  reserved: '处理中', settled: '已结算', released: '已释放', review: '待核对', interrupted: '已中断', reversed: '已冲正',
  chat: '回答', asr: '语音识别', resume: '资料解析', jd: '岗位解析', clean: '文本整理', ocr: '文字识别',
  enrich: '追问建议', recap: '会议复盘', client_deduct: '旧版客户端', dashscope_direct: '旧版调用', openrouter_direct: '旧版调用',
}

function time(value: string) {
  return new Date(value).toLocaleString('zh-CN', {
    timeZone: 'Asia/Shanghai', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit',
  })
}

function OrderRow({ order }: { order: OrderHistory }) {
  const offer = order.offer
  return (
    <details className={styles.row}>
      <summary>
        <strong>{planNames[order.planId] || order.planId}</strong>
        <span>¥{order.amount} · {labels[order.status] || '待查询'}</span>
        <time>{time(order.createdAt)}</time>
      </summary>
      <div className={styles.details}>
        <span>订单号 {order.outTradeNo}</span>
        {offer && <span>{offer.quota != null ? `单次 ${offer.quota.toLocaleString()} 点 · ${offer.durationSeconds} 秒`
          : `每周 ${offer.weeklyQuota?.toLocaleString()} 点 · 每月 ${offer.monthlyLimit?.toLocaleString()} 点`}</span>}
        {offer?.models?.length ? <span>购买时模型 {offer.models.join('、')}</span> : null}
        {order.events.length ? order.events.map((event, index) => (
          <span key={index}>{time(event.at)} {labels[event.event] || '权益变化'}</span>
        )) : <span>历史订单仅保留下单和已知的支付信息。</span>}
        {order.refundAmount && <span>退款金额 ¥{order.refundAmount}</span>}
        <Link to={`/payment/result?orderNo=${encodeURIComponent(order.outTradeNo)}`}>查询支付结果</Link>
        {order.status === 'pending' && <Link to="/pricing">继续支付或取消</Link>}
      </div>
    </details>
  )
}

function UsageRow({ request }: { request: UsageRecord }) {
  const [copy, setCopy] = useState('复制请求号')
  const copyId = async () => {
    try {
      await navigator.clipboard.writeText(request.id)
      setCopy('已复制')
    } catch {
      setCopy('请手动选择上方请求号')
    }
  }
  return (
    <details className={styles.row}>
      <summary>
        <strong>{labels[request.callType] || '模型调用'} · {request.model}</strong>
        <span>{request.estimated ? '估算 ' : ''}{request.points.toLocaleString()} 点 · {labels[request.status] || '待核对'}</span>
        <time>{time(request.createdAt)}</time>
      </summary>
      <div className={styles.details}>
        {request.firstMs != null && <span>首字 {request.firstMs} 毫秒 全程 {request.elapsedMs} 毫秒</span>}
        {request.estimated && <span>模型未返回完整用量，按可计量的内容估算。</span>}
        {request.reason && <span>状态码 {request.reason}</span>}
        <span>请求号 {request.id}</span>
        <button type="button" onClick={copyId}>{copy}</button>
      </div>
    </details>
  )
}

function useHistory<T>(load: () => Promise<T[]>) {
  const [items, setItems] = useState<T[] | null>(null)
  const [failure, setFailure] = useState(false)
  const [refresh, setRefresh] = useState(0)
  useEffect(() => {
    let cancelled = false
    load().then(values => {
      if (!cancelled) {
        setItems(values)
        setFailure(false)
      }
    }).catch(() => { if (!cancelled) setFailure(true) })
    return () => { cancelled = true }
  }, [refresh, load])
  return { items, failure, reload: () => setRefresh(value => value + 1) }
}

const getOrders = async () => (await api.getOrderHistory()).orders
const getRequests = async () => (await api.getRecentUsage()).requests

export function AccountActivity() {
  const orders = useHistory(getOrders)
  const calls = useHistory(getRequests)
  const [optIn, setOptIn] = useState(eventsEnabled)
  return (
    <section className={styles.section}>
      <div className={styles.history}>
        <div className={styles.title}><h2>最近订单</h2><button onClick={orders.reload}>刷新</button></div>
        {orders.failure ? <p role="alert">订单读取失败，请重试。</p> : orders.items?.length === 0 ? <p>还没有订单</p>
          : !orders.items && <p>正在查询订单…</p>}
        {orders.items?.slice(0, 3).map(o => <OrderRow key={o.outTradeNo} order={o} />)}
        {(orders.items?.length || 0) > 3 && <details><summary>更多订单</summary>
          {orders.items?.slice(3).map(o => <OrderRow key={o.outTradeNo} order={o} />)}
        </details>}
      </div>
      <div className={styles.history}>
        <div className={styles.title}><h2>调用明细</h2><button onClick={calls.reload}>刷新</button></div>
        {calls.failure ? <p role="alert">调用记录暂时不可用，请重试。</p> : calls.items?.length === 0 ? <p>还没有新版用量记录</p>
          : !calls.items && <p>正在读取用量…</p>}
        {calls.items?.slice(0, 3).map(r => <UsageRow key={r.id} request={r} />)}
        {(calls.items?.length || 0) > 3 && <details><summary>更多调用</summary>
          {calls.items?.slice(3).map(r => <UsageRow key={r.id} request={r} />)}
        </details>}
      </div>
      <div className={styles.help}>
        <span>以上时间按北京时间显示。如有异常，请提供订单号或请求号，无需发送会议内容。</span>
        <label><input type="checkbox" checked={optIn} onChange={event => setOptIn(setEventsEnabled(event.target.checked))} />
          允许此浏览器上报下载、演示和卡片保存等操作类型。登录时关联账号，保留 90 天，随时可关闭。</label>
      </div>
    </section>
  )
}
