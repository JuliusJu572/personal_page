import { Modal } from '../ui/Modal'
import { useCallback, useState, useEffect, useRef } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { Container } from '../ui/Container'
import { Card } from '../ui/Card'
import { Button } from '../ui/Button'
import { Badge } from '../ui/Badge'
import { HomeNavbar } from '../ui/HomeNavbar'
import { HomeFooter } from '../ui/HomeFooter'
import { useAuth } from '../lib/useAuth'
import { api } from '../lib/api'
import { withRedirect } from '../lib/redirect'
import { getErrorMessage } from '../lib/errors'
import type { FeatureComparisonItem, PricingPlanApi, UpgradePreviewResponse } from '../lib/api'
import styles from './pricingPage.module.css'

function formatPrice(price: number) {
  return `\u00a5${price}`
}

function formatNumber(n: number) {
  return n.toLocaleString()
}

type BillingTab = 'subscription' | 'one_time'

type EligibilityInfo = {
  canPurchase: boolean
  reason: string
  isUpgrade: boolean
  upgradePrice: number | null
  isCurrent: boolean
}

type CheckoutPreview = {
  plan: PricingPlanApi
  planLabel: string
  billingType: BillingTab
  displayAmount: string
  isUpgrade: boolean
  upgradePreview: UpgradePreviewResponse | null
  loadingPreview: boolean
  previewError: string
}

const PLAN_NAME_MAP: Record<string, string> = {
  free: '免费版',
  normal: '普通版',
  advanced: '进阶版',
  premium: '高级版',
  'onetime-normal': '普通版',
  'onetime-advanced': '进阶版',
  'onetime-premium': '高级版',
}

export function PricingPage() {
  const navigate = useNavigate()
  const { user, loading: authLoading } = useAuth()
  const [params, setParams] = useSearchParams()
  const requestedPlan = params.get('plan')
  const restored = useRef('')
  const checkoutLock = useRef(false)
  const [attempt, setAttempt] = useState(0)
  const [purchaseError, setPurchaseError] = useState('')
  const [subscriptionPlans, setSubscriptionPlans] = useState<PricingPlanApi[]>([])
  const [onetimePlans, setOnetimePlans] = useState<PricingPlanApi[]>([])
  const [featureComparison, setFeatureComparison] = useState<Record<string, FeatureComparisonItem>>({})
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [billingTab, setBillingTab] = useState<BillingTab>(params.get('billing') === 'one_time' ? 'one_time' : 'subscription')
  const [eligibility, setEligibility] = useState<Record<string, EligibilityInfo>>({})

  const [pendingOrder, setPendingOrder] = useState<{
    outTradeNo: string
    planLabel: string
    amount: string
    payUrl: string
    createdAt: string
  } | null>(null)
  const [cancellingOrder, setCancellingOrder] = useState(false)
  const [checkoutPreview, setCheckoutPreview] = useState<CheckoutPreview | null>(null)
  const [submittingPayment, setSubmittingPayment] = useState(false)
  const [paymentModalError, setPaymentModalError] = useState('')

  useEffect(() => {
    let cancelled = false
    api.getPricing()
      .then((data) => {
        if (cancelled) return
        if (!data.subscriptionPlans?.length || !Array.isArray(data.onetimePlans)) throw new Error('套餐清单暂时不可用')
        setError('')
        setSubscriptionPlans(data.subscriptionPlans || [])
        setOnetimePlans(data.onetimePlans || [])
        setFeatureComparison(data.featureComparison || {})
        setLoading(false)
      })
      .catch((err: unknown) => {
        if (cancelled) return
        setError(getErrorMessage(err, '获取定价信息失败'))
        setLoading(false)
      })
    return () => { cancelled = true }
  }, [attempt])

  useEffect(() => {
    if (!user) return
    let cancelled = false
    api.getEligibility()
      .then((data) => {
        if (cancelled) return
        setPurchaseError('')
        const map: Record<string, EligibilityInfo> = {}
        for (const p of data.plans) {
          map[p.planId] = {
            canPurchase: p.canPurchase,
            reason: p.reason,
            isUpgrade: p.isUpgrade,
            upgradePrice: p.upgradePrice,
            isCurrent: p.isCurrent,
          }
        }
        setEligibility(map)
      })
      .catch(() => { if (!cancelled) setPurchaseError('暂时无法核对购买资格，请重试。') })
    api.getPendingOrder()
      .then((data) => { if (!cancelled) setPendingOrder(data.order || null) })
      .catch(() => { if (!cancelled) setError('暂时无法检查待支付订单。已付款请先在工作台查单。') })
    return () => { cancelled = true }
  }, [user, attempt])

  const handleCancelOrder = async () => {
    if (!pendingOrder) return
    setCancellingOrder(true)
    try {
      await api.cancelOrder(pendingOrder.outTradeNo)
      setPendingOrder(null)
    } catch (err: unknown) {
      setError(getErrorMessage(err, '取消订单失败'))
    } finally {
      setCancellingOrder(false)
    }
  }

  const activePlans = billingTab === 'subscription' ? subscriptionPlans : onetimePlans
  const isOneTime = billingTab === 'one_time'

  const handleOpenPreview = useCallback(async (plan: PricingPlanApi) => {
    if (!user) {
      navigate(withRedirect('/login', `/pricing?billing=${billingTab}&plan=${encodeURIComponent(plan.id)}`))
      return
    }

    setError('')
    setPaymentModalError('')
    const elig = eligibility[plan.id]
    const isUpgrade = Boolean(!isOneTime && elig?.isUpgrade)
    const fallbackAmount =
      isUpgrade && elig?.upgradePrice != null
        ? elig.upgradePrice.toFixed(2)
        : String(plan.price)

    setCheckoutPreview({
      plan,
      planLabel: PLAN_NAME_MAP[plan.id] || plan.id,
      billingType: billingTab,
      displayAmount: fallbackAmount,
      isUpgrade,
      upgradePreview: null,
      loadingPreview: isUpgrade,
      previewError: '',
    })

    if (isUpgrade) {
      try {
        const preview = await api.getUpgradePreview(plan.id)
        setCheckoutPreview((prev) => {
          if (!prev || prev.plan.id !== plan.id) return prev
          const computedAmount =
            preview.canUpgrade && preview.upgradePrice != null
              ? preview.upgradePrice.toFixed(2)
              : prev.displayAmount
          return {
            ...prev,
            displayAmount: computedAmount,
            upgradePreview: preview,
            loadingPreview: false,
            previewError: preview.canUpgrade ? '' : (preview.reason || '当前不可升级该套餐'),
          }
        })
      } catch (err: unknown) {
        setCheckoutPreview((prev) =>
          prev && prev.plan.id === plan.id
            ? {
                ...prev,
                loadingPreview: false,
                previewError: getErrorMessage(err, '获取升级差价预览失败'),
              }
            : prev,
        )
      }
    }
  }, [navigate, user, billingTab, eligibility, isOneTime])

  useEffect(() => {
    if (authLoading || !user || !requestedPlan || !eligibility[requestedPlan] || restored.current === requestedPlan) return
    const plan = activePlans.find(p => p.id === requestedPlan && p.payMode > 0)
    if (!plan) return
    restored.current = requestedPlan
    if (eligibility[requestedPlan].canPurchase) void handleOpenPreview(plan)
    else setPurchaseError(eligibility[requestedPlan].reason || '当前套餐不可购买')
  }, [user, authLoading, activePlans, eligibility, requestedPlan, handleOpenPreview])

  function changeTab(value: BillingTab) {
    setBillingTab(value)
    setParams({ billing: value }, { replace: true })
  }

  const handleConfirmPay = async () => {
    if (!checkoutPreview || checkoutLock.current || checkoutPreview.loadingPreview || checkoutPreview.previewError) return
    checkoutLock.current = true
    setPaymentModalError('')
    setSubmittingPayment(true)
    try {
      const data = await api.createPayment(checkoutPreview.plan.id, checkoutPreview.billingType)
      if (data.payUrl) {
        setPendingOrder({
          outTradeNo: data.outTradeNo,
          planLabel: checkoutPreview.planLabel,
          amount: checkoutPreview.displayAmount,
          payUrl: data.payUrl,
          createdAt: new Date().toISOString(),
        })
        window.location.href = data.payUrl
      } else {
        setPaymentModalError('未收到支付链接。请先在工作台查看订单状态。')
      }
    } catch (err: unknown) {
      setPaymentModalError(getErrorMessage(err, '创建支付订单失败，请重试'))
    } finally {
      checkoutLock.current = false
      setSubmittingPayment(false)
    }
  }

  const handleCloseModal = () => {
    if (submittingPayment) return
    if (requestedPlan) setParams({ billing: billingTab }, { replace: true })
    setCheckoutPreview(null)
    setPaymentModalError('')
  }

  const comparisonRows = Object.entries(featureComparison)
  const onetimeBlocked = ['onetime-normal', 'onetime-advanced', 'onetime-premium'].every(
    (id) => eligibility[id] && !eligibility[id].canPurchase,
  )

  return (
    <div className={styles.pageShell}>
      <HomeNavbar />
      <Container className={styles.page}>
        <header className={styles.hero}>
          <div className={styles.bgGlow} />
          <div className={styles.heroContent}>
            <h1 className={styles.title}>按使用频率选择套餐</h1>
            <p className={styles.subtitle}>
              {isOneTime ? '即用即买，灵活应对单场重要会议或答辩' : '适合每周使用。按周分配点数，另设每月总上限。'}
            </p>
          </div>
        </header>

        {loading && <p className={styles.statusText}>加载中…</p>}
        {(error || purchaseError) && <div role="alert" className={styles.errorText}>{purchaseError || error}{' '}
          <Button size="sm" variant="secondary" onClick={() => setAttempt(value => value + 1)}>重新加载</Button>
        </div>}

        {user && pendingOrder && (
          <div className={styles.pendingBanner}>
            <div className={styles.pendingInfo}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                <circle cx="12" cy="12" r="10" />
                <polyline points="12 6 12 12 16 14" />
              </svg>
              <span>
                您有一笔待支付订单：{pendingOrder.planLabel}（¥{pendingOrder.amount}）
              </span>
            </div>
            <div className={styles.pendingActions}>
              <button type="button" className={styles.pendingCancelBtn} onClick={() => navigate('/payment/result?orderNo=' + encodeURIComponent(pendingOrder.outTradeNo))}>
                查询支付状态
              </button>
              <a href={pendingOrder.payUrl} className={styles.pendingPayBtn}>
                继续支付
              </a>
              <button
                type="button"
                onClick={handleCancelOrder}
                disabled={cancellingOrder}
                className={styles.pendingCancelBtn}
              >
                {cancellingOrder ? '取消中…' : '取消订单'}
              </button>
            </div>
          </div>
        )}

        {!loading && (
          <div className={styles.billingToggle} role="tablist" aria-label="计费方式">
            <button
              type="button"
              role="tab"
              aria-selected={billingTab === 'subscription'}
              className={`${styles.billingToggleBtn} ${billingTab === 'subscription' ? styles.billingToggleBtnActive : ''}`}
              onClick={() => changeTab('subscription')}
            >
              月包制
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={billingTab === 'one_time'}
              className={`${styles.billingToggleBtn} ${billingTab === 'one_time' ? styles.billingToggleBtnActive : ''}`}
              onClick={() => changeTab('one_time')}
              title={onetimeBlocked ? eligibility['onetime-normal']?.reason : ''}
            >
              <span>单次制</span>
              {onetimeBlocked && (
                <svg className={styles.lockIcon} width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                  <rect x="3" y="11" width="18" height="11" rx="2" />
                  <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                </svg>
              )}
            </button>
          </div>
        )}

        {!loading && activePlans.length > 0 && (
          <div className={`${styles.plansGrid} ${isOneTime ? styles.plansGrid3 : ''}`}>
            {activePlans.map((plan) => (
              <Card
                key={plan.id}
                data-plan-id={plan.id}
                className={`${styles.planCard} ${plan.popular ? styles.planCardPopular : ''}`}
              >
                {plan.popular && (
                  <Badge tone="accent" className={styles.popularBadge}>适合会议</Badge>
                )}
                {plan.overseasOnly && (
                  <Badge tone="warn" className={styles.overseasBadge}>仅海外用户可用</Badge>
                )}
                {isOneTime && (
                  <Badge tone="accent" className={styles.onetimeTimeBadge}>
                    {plan.durationDisplay} 限时
                  </Badge>
                )}

                <div className={styles.planIconGroup}>
                  {(plan.modelLogos || []).map((logo) => (
                    <img
                      key={logo.alt}
                      src={logo.src}
                      alt={logo.alt}
                      className={styles.planLogoImg}
                      loading="lazy"
                      title={logo.alt}
                    />
                  ))}
                </div>

                <h2 className={styles.planName}>{PLAN_NAME_MAP[plan.id] || plan.id}</h2>

                <div className={styles.priceRow}>
                  <span className={styles.price}>{formatPrice(plan.price)}</span>
                  <span className={styles.period}>{isOneTime ? '/次' : '/月'}</span>
                </div>

                <p className={styles.tagline}>{plan.tagline}</p>

                <div className={styles.quotaInfo}>
                  {isOneTime ? (
                    <>
                      <div className={styles.quotaItem}>
                        <span className={styles.quotaLabel}>算力额度</span>
                        <span className={styles.quotaValue}>{formatNumber(plan.quota || 0)}</span>
                      </div>
                      <div className={styles.quotaDivider} />
                      <div className={styles.quotaItem}>
                        <span className={styles.quotaLabel}>限时</span>
                        <span className={styles.quotaValue}>{plan.durationDisplay}</span>
                      </div>
                    </>
                  ) : (
                    <>
                      <div className={styles.quotaItem}>
                        <span className={styles.quotaLabel}>周额度</span>
                        <span className={styles.quotaValue}>{formatNumber(plan.weeklyQuota || 0)}</span>
                      </div>
                      <div className={styles.quotaDivider} />
                      <div className={styles.quotaItem}>
                        <span className={styles.quotaLabel}>月限额</span>
                        <span className={styles.quotaValue}>{formatNumber(plan.monthlyLimit || 0)}</span>
                      </div>
                    </>
                  )}
                </div>

                <ul className={styles.featuresList}>
                  {plan.features.map((feature, i) => (
                    <li key={i} className={styles.featureItem}>
                      <span className={styles.checkIcon}>✓</span>
                      <span>{feature}</span>
                    </li>
                  ))}
                  {(plan.limitations || []).map((limitation, i) => (
                    <li key={`lim-${i}`} className={styles.limitItem}>
                      <span className={styles.crossIcon}>✗</span>
                      <span>{limitation}</span>
                    </li>
                  ))}
                </ul>

                {(() => {
                  const isFree = plan.payMode === 0

                  if (isFree) {
                    if (!user) {
                      return (
                        <Button
                          variant="secondary"
                          size="lg"
                          className={styles.purchaseBtn}
                          onClick={() => navigate('/register')}
                        >
                          免费注册体验
                        </Button>
                      )
                    }
                    const isCurrentFree = user.payMode === 0
                    return (
                      <Button
                        variant="secondary"
                        size="lg"
                        className={styles.purchaseBtn}
                        disabled
                      >
                        {isCurrentFree ? '当前套餐' : '免费版'}
                      </Button>
                    )
                  }

                  const elig = eligibility[plan.id]
                  const disabled = authLoading || Boolean(user && (!elig || !elig.canPurchase || pendingOrder))
                  const isCurrent = elig?.isCurrent
                  const isUpgrade = elig?.isUpgrade

                  let label = '立即购买'
                  if (user && pendingOrder) label = '请先处理待支付订单'
                  else if (user && !elig) label = '正在核对购买资格'
                  else if (isCurrent) label = '当前套餐'
                  else if (elig && !elig.canPurchase) label = elig.reason || '不可购买'
                  else if (isUpgrade && elig?.upgradePrice != null) label = `升级 ¥${elig.upgradePrice.toFixed(2)}`

                  return (
                    <Button
                      variant={isCurrent ? 'secondary' : plan.popular ? 'primary' : 'secondary'}
                      size="lg"
                      className={styles.purchaseBtn}
                      onClick={() => handleOpenPreview(plan)}
                      disabled={disabled}
                      title={elig?.reason || ''}
                    >
                      {label}
                    </Button>
                  )
                })()}
              </Card>
            ))}
          </div>
        )}

        {!loading && comparisonRows.length > 0 && (
          <section className={styles.comparisonSection} aria-labelledby="feature-comparison-heading">
            <h2 id="feature-comparison-heading" className={styles.sectionHeading}>
              套餐核心能力对比
            </h2>
            <div className={styles.comparisonTable}>
              <table>
                <thead>
                  <tr>
                    <th>功能项</th>
                    <th>普通版</th>
                    <th>进阶版</th>
                    <th>高级版</th>
                  </tr>
                </thead>
                <tbody>
                  {comparisonRows.map(([key, row]) => (
                    <tr key={key}>
                      <td className={styles.compLabel}>{row.label}</td>
                      <td>{row.normal}</td>
                      <td className={styles.compHighlight}>{row.advanced}</td>
                      <td>{row.premium}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {!loading && subscriptionPlans.length > 0 && (
          <>
            <h2 className={styles.sectionHeading}>各套餐可用模型</h2>
            <div className={styles.modelGrid}>
              {subscriptionPlans
                .filter((plan) => (plan.models || []).length > 0 && plan.payMode !== 0)
                .map((plan) => (
                  <div key={plan.id} className={styles.modelCard}>
                    <h3 className={styles.modelCardTitle}>
                      {PLAN_NAME_MAP[plan.id] || plan.id}
                    </h3>
                    <ul className={styles.modelList}>
                      {(plan.models || []).map((m, i) => (
                        <li
                          key={i}
                          className={`${styles.modelItem} ${plan.modelTier.includes(m) ? styles.modelItemFeatured : ''}`}
                        >
                          {m}
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
            </div>
          </>
        )}

        <section className={styles.noteSection}>
          <p className={styles.noteText}>
            月包按 30 天计费。北京时间每周一零点恢复周额度，每月 1 日零点同时恢复周额度和月额度。
            周额度用尽后，可在月度限额内继续使用支持当前任务的基础模型。
            月包用户可随时升级更高套餐，剩余时间按比例折算为抵扣金额。
            月包有效期内不可购买单次券。已有未激活的单次券，请先使用该券。
            单次券在客户端确认激活后连续计时，到期或点数用完即结束。
          </p>
        </section>

        {checkoutPreview && user && (
          <Modal className={styles.confirmOverlay} dismiss={handleCloseModal} label="订单确认">
            <Card variant="thick" className={styles.confirmModal} onClick={(e: React.MouseEvent) => e.stopPropagation()}>
              <h2 className={styles.confirmTitle}>
                {checkoutPreview.isUpgrade ? '套餐升级确认' : '订单确认'}
              </h2>

              <div className={styles.confirmBody}>
                <div className={styles.confirmRow}>
                  <span className={styles.confirmLabel}>商品名称</span>
                  <span className={styles.confirmValue}>
                    Lucencia {checkoutPreview.planLabel}
                    （{checkoutPreview.billingType === 'subscription' ? '月包' : '单次'}）
                  </span>
                </div>
                <div className={styles.confirmDivider} />

                {checkoutPreview.isUpgrade && (
                  <>
                    <div className={styles.confirmRow}>
                      <span className={styles.confirmLabel}>升级折算说明</span>
                      <span className={styles.confirmValue}>
                        {checkoutPreview.loadingPreview
                          ? '正在计算差价…'
                          : checkoutPreview.upgradePreview?.canUpgrade
                            ? `当前剩余约 ${Math.round(checkoutPreview.upgradePreview.remainingDays ?? 0)} 天，已自动折算抵扣`
                            : checkoutPreview.previewError || '按当前有效天数折算'}
                      </span>
                    </div>
                    <div className={styles.confirmDivider} />
                    {checkoutPreview.upgradePreview?.newExpiresAt && (
                      <>
                        <div className={styles.confirmRow}>
                          <span className={styles.confirmLabel}>升级后到期日</span>
                          <span className={styles.confirmValue}>
                            {new Date(checkoutPreview.upgradePreview.newExpiresAt).toLocaleDateString('zh-CN')}
                          </span>
                        </div>
                        <div className={styles.confirmDivider} />
                      </>
                    )}
                  </>
                )}

                {checkoutPreview.billingType === 'one_time' && <p className={styles.noteText}>
                  确认激活后连续计时 {checkoutPreview.plan.durationDisplay}，共 {formatNumber(checkoutPreview.plan.quota || 0)} 点，不可暂停。
                </p>}
                <div className={styles.confirmRow}>
                  <span className={styles.confirmLabel}>购买用户</span>
                  <span className={styles.confirmValue}>{user.username}</span>
                </div>
                <div className={styles.confirmDivider} />

                <div className={styles.confirmRow}>
                  <span className={styles.confirmLabel}>联系邮箱</span>
                  <span className={styles.confirmValue}>{user.email || '-'}</span>
                </div>
                <div className={styles.confirmDivider} />

                <div className={styles.confirmRow}>
                  <span className={styles.confirmLabel}>支付方式</span>
                  <span className={styles.confirmValue}>支付宝（确认后生成正式订单）</span>
                </div>
              </div>

              <div className={styles.confirmTotal}>
                <span className={styles.confirmTotalLabel}>预计实付金额</span>
                <span className={styles.confirmTotalPrice}>¥{checkoutPreview.displayAmount}</span>
              </div>

              {(checkoutPreview.previewError || paymentModalError) && (
                <p role="alert" className={styles.modalError}>
                  {paymentModalError || checkoutPreview.previewError}
                </p>
              )}

              <div className={styles.confirmActions}>
                <Button
                  variant="primary"
                  size="lg"
                  className={styles.confirmPayBtn}
                  onClick={handleConfirmPay}
                  disabled={submittingPayment || checkoutPreview.loadingPreview || Boolean(checkoutPreview.previewError)}
                >
                  {submittingPayment ? '正在创建订单…' : '确认并前往支付'}
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  className={styles.confirmCancelBtn}
                  data-initial-focus
                  onClick={handleCloseModal}
                  disabled={submittingPayment}
                >
                  取消
                </Button>
              </div>
            </Card>
          </Modal>
        )}
      </Container>
      <HomeFooter />
    </div>
  )
}
