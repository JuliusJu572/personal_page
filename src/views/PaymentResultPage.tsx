import { useEffect, useState } from 'react'
import { useSearchParams, useNavigate } from 'react-router-dom'
import { Container } from '../ui/Container'
import { Button } from '../ui/Button'
import { HomeNavbar } from '../ui/HomeNavbar'
import { HomeFooter } from '../ui/HomeFooter'
import { useAuth } from '../lib/useAuth'
import { planNames, statusNames, watchOrder } from '../lib/payment'
import { withRedirect } from '../lib/redirect'
import styles from './paymentResultPage.module.css'

const detail: Record<string, string> = {
  pending: '正在与支付宝同步，确认后会自动更新。已付款请勿重复支付。',
  timeout: '暂未收到最终结果。已付款请勿重复支付，可稍后在工作台查看。',
  offline: '当前网络或支付平台不可用，请保留订单号后重试。',
  login: '请使用下单的账号登录。返回后会继续查询这笔订单。',
  missing: '当前账号下没有这笔订单，请核对账号和订单号。',
  invalid: '请从工作台的最近订单打开支付详情。',
  conflict: '支付信息存在差异，请凭订单号联系客服核对。',
  expired: '请勿继续支付此订单。如果已经付款，请保留交易凭证并联系客服。',
  refunded: '退款已处理，到账进度可在原支付渠道查看。',
  refunding: '请稍后再查看，重复查询不会再次申请退款。',
  cancelled: '订单已关闭。如需购买，请重新选择套餐。',
  unknown: '请保留订单号，并稍后在工作台查看。',
}

export function PaymentResultPage() {
  const [params] = useSearchParams()
  const orderNo = params.get('orderNo') || params.get('out_trade_no') || ''
  return <OrderResult orderNo={orderNo} key={orderNo} />
}

function OrderResult({ orderNo }: { orderNo: string }) {
  const navigate = useNavigate()
  const { refresh } = useAuth()
  const valid = /^[\w-]{1,60}$/.test(orderNo)
  const [status, setStatus] = useState(valid ? 'loading' : 'invalid')
  const [summary, setSummary] = useState('')
  const [single, setSingle] = useState(false)
  const [retry, setRetry] = useState(0)

  useEffect(() => {
    if (!valid) return
    return watchOrder(orderNo, (state, order) => {
      setStatus(state)
      if (order) {
        setSummary(`${planNames[order.plan_id] || order.plan_id} · ¥${order.amount}`)
        setSingle(order.billing_type === 'one_time')
      }
      if (state === 'paid') void refresh()
    })
  }, [orderNo, valid, retry, refresh])

  const paid = status === 'paid'
  const waiting = status === 'pending' || status === 'loading'
  const showRetry = ['offline', 'timeout', 'refunding', 'unknown'].includes(status)
  return (
    <div className={styles.pageShell}>
      <HomeNavbar />
      <Container className={styles.page}>
        <div className={styles.resultCard}>
          <div className={styles.statusBlock} aria-live="polite">
            {waiting ? <div className={styles.spinner} /> : (
              <div className={paid ? styles.successIcon : styles.pendingIcon}>{paid ? '✓' : 'i'}</div>
            )}
            <h1 className={styles.statusTitle}>{statusNames[status]}</h1>
            {summary && <p className={styles.planInfo}>{summary}</p>}
            <p className={styles.statusDesc}>
              {paid ? single ? '单次券已到账。请在客户端完成设备测试，确认激活后才开始计时。'
                : '套餐已开通，请在工作台查看权益和下次重置时间。' : detail[status]}
            </p>
            {valid && <span className={styles.orderNo}>{orderNo}</span>}
            <div className={styles.actions}>
              {status === 'login' && (
                <Button onClick={() => navigate(withRedirect('/login', '/payment/result?orderNo=' + encodeURIComponent(orderNo)))}>
                  登录并继续查询
                </Button>
              )}
              {showRetry && <Button onClick={() => { setStatus('loading'); setRetry(value => value + 1) }}>重新查询</Button>}
              {paid && single && <Button onClick={() => navigate('/download')}>前往客户端下载</Button>}
              {['cancelled', 'expired'].includes(status) && <Button onClick={() => navigate('/pricing')}>重新选择套餐</Button>}
              {status !== 'login' && <Button variant="secondary" onClick={() => navigate('/dashboard')}>进入工作台</Button>}
            </div>
          </div>
        </div>
      </Container>
      <HomeFooter />
    </div>
  )
}
