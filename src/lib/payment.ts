import { ApiError, api } from './api'

export const planNames: Record<string, string> = {
  free: '免费版', normal: '普通版月包', advanced: '进阶版月包', premium: '高级版月包',
  'onetime-normal': '普通版单次券', 'onetime-advanced': '进阶版单次券', 'onetime-premium': '高级版单次券',
}

export const statusNames: Record<string, string> = {
  loading: '查询支付结果', pending: '等待支付确认', paid: '支付成功', expired: '订单已过期',
  refunded: '订单已退款', refunding: '退款处理中', cancelled: '订单已取消', missing: '未找到订单',
  invalid: '缺少有效订单号', offline: '暂时无法查询', timeout: '仍在等待确认', login: '登录后继续查单',
  conflict: '订单需要核对', unknown: '订单状态待核对',
}

type PaymentOrder = Awaited<ReturnType<typeof api.getPaymentStatus>>['order']
type PaymentListener = (status: string, order?: PaymentOrder) => void

export function watchOrder(orderNo: string, onChange: PaymentListener) {
  const deadline = Date.now() + 180_000
  const controller = new AbortController()
  let timer: ReturnType<typeof setTimeout>
  const cutoff = setTimeout(() => {
    controller.abort()
    clearTimeout(timer)
    onChange('timeout')
  }, 180_000)

  function finish(status: string, order?: PaymentOrder) {
    clearTimeout(cutoff)
    if (!controller.signal.aborted) onChange(status, order)
  }

  async function check() {
    if (Date.now() >= deadline) return finish('timeout')
    try {
      const { order } = await api.getPaymentStatus(orderNo, controller.signal)
      if (controller.signal.aborted) return
      if (order.status !== 'pending') {
        return finish(['paid', 'cancelled', 'expired', 'refunding', 'refunded'].includes(order.status) ? order.status : 'unknown', order)
      }
      onChange('pending', order)
      timer = setTimeout(check, 3000)
    } catch (error) {
      if (controller.signal.aborted) return
      const status = error instanceof ApiError ? error.status : 0
      finish(status === 401 ? 'login' : status === 404 ? 'missing' : status === 409 ? 'conflict' : 'offline')
    }
  }

  // A route can unmount and remount in the same tick. Only start a check for the surviving view.
  queueMicrotask(() => { if (!controller.signal.aborted) void check() })
  return () => {
    controller.abort()
    clearTimeout(timer)
    clearTimeout(cutoff)
  }
}
