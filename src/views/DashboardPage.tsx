import { useEffect, useState, useRef, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import QRCodeStyling from 'qr-code-styling'
import { Container } from '../ui/Container'
import { Card } from '../ui/Card'
import { Button } from '../ui/Button'
import { Badge } from '../ui/Badge'
import { HomeNavbar } from '../ui/HomeNavbar'
import { AccountActivity } from './AccountActivity'
import { HomeFooter } from '../ui/HomeFooter'
import { useAuth } from '../lib/useAuth'
import { api, type DashboardResponse } from '../lib/api'
import { getErrorMessage } from '../lib/errors'
import styles from './dashboardPage.module.css'

function formatNumber(n: number): string {
  return n.toLocaleString('en-US')
}

function displayDate(target: string | null) {
  if (!target) return '待同步'
  return new Date(target).toLocaleString('zh-CN', {
    month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Shanghai',
  }) + '（北京时间）'
}

function sessionDuration(seconds: number) {
  const hours = Math.floor(seconds / 3600)
  const minutes = Math.floor(seconds % 3600 / 60)
  const rest = seconds % 60
  return (hours ? hours + ' 小时 ' : '') + (minutes ? minutes + ' 分钟 ' : '') + (rest ? rest + ' 秒' : '')
}

function SessionClock({ data }: { data: DashboardResponse }) {
  const [seconds, setSeconds] = useState(0)
  useEffect(() => {
    const start = performance.now()
    const timer = setInterval(() => setSeconds(Math.floor((performance.now() - start) / 1000)), 1000)
    return () => clearInterval(timer)
  }, [])
  if (!data.sessionStartedAt) return <>未激活 {data.durationSeconds ? '· 可用 ' + sessionDuration(data.durationSeconds) : ''}</>
  if (!data.expiresAt) return <>正在同步计时</>
  const remaining = Math.ceil((Date.parse(data.expiresAt) - Date.parse(data.serverTime)) / 1000) - seconds
  return <>{remaining > 0 ? sessionDuration(remaining) : '计时已结束'}</>
}

function getBarColor(ratio: number): string {
  if (ratio > 0.5) return 'var(--color-accent-success)'
  if (ratio > 0.2) return 'var(--color-accent-warning)'
  return 'var(--color-accent-error)'
}

const PAY_MODE_LABELS: Record<number, string> = { 0: '免费版', 1: '普通版', 2: '进阶版', 3: '高级版' }

export function DashboardPage() {
  const navigate = useNavigate()
  const { user, loading: authLoading, refresh } = useAuth()
  const [data, setData] = useState<DashboardResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [giftActivating, setGiftActivating] = useState(false)
  const [giftMessage, setGiftMessage] = useState('')
  const [redeemKey, setRedeemKey] = useState('')
  const [redeemLoading, setRedeemLoading] = useState(false)
  const [redeemMessage, setRedeemMessage] = useState('')
  const [showRedeemSuccess, setShowRedeemSuccess] = useState(false)
  const [redeemSuccessMsg, setRedeemSuccessMsg] = useState('')
  const [showQrModal, setShowQrModal] = useState(false)
  const qrRef = useRef<HTMLDivElement>(null)
  const qrInstanceRef = useRef<QRCodeStyling | null>(null)

  const dashboardRequest = useRef<ReturnType<typeof api.getDashboard> | null>(null)
  const loadDashboard = useCallback(async () => {
    setLoading(true)
    setLoadError('')
    try {
      dashboardRequest.current ??= api.getDashboard()
      const res = await dashboardRequest.current
      setData(res)
    } catch (err: unknown) {
      setLoadError(getErrorMessage(err, '获取工作台数据失败，请检查网络或重试'))
    } finally {
      dashboardRequest.current = null
      setLoading(false)
    }
  }, [])

  const generateQr = useCallback((inviteCode: string) => {
    const qr = new QRCodeStyling({
      width: 260,
      height: 260,
      type: 'canvas',
      data: `https://lucencia.daedalustech.cn/register?invite=${inviteCode}`,
      image: '/lucencia-logo-hd.png',
      dotsOptions: {
        color: '#4F7CFF',
        type: 'rounded',
      },
      cornersSquareOptions: {
        color: '#22D3EE',
        type: 'extra-rounded',
      },
      cornersDotOptions: {
        color: '#4F7CFF',
        type: 'dot',
      },
      backgroundOptions: {
        color: '#0F1117',
      },
      imageOptions: {
        crossOrigin: 'anonymous',
        margin: 6,
        imageSize: 0.35,
      },
      qrOptions: {
        errorCorrectionLevel: 'Q',
      },
    })
    qrInstanceRef.current = qr
    return qr
  }, [])

  const openQrModal = useCallback(
    (inviteCode: string) => {
      navigator.clipboard.writeText(inviteCode).catch(() => {})
      const qr = generateQr(inviteCode)
      setShowQrModal(true)
      setTimeout(() => {
        if (qrRef.current) {
          qrRef.current.innerHTML = ''
          qr.append(qrRef.current)
        }
      }, 50)
    },
    [generateQr],
  )

  const saveQrImage = useCallback(() => {
    qrInstanceRef.current?.download({ name: 'lucencia-invite', extension: 'png' })
  }, [])

  const accountId = user?.id
  useEffect(() => {
    if (authLoading) return
    if (!accountId) {
      navigate('/login?redirect=/dashboard', { replace: true })
      return
    }
    loadDashboard()
  }, [accountId, authLoading, navigate, loadDashboard])

  if (authLoading || (loading && !data)) {
    return (
      <div className={styles.pageShell}>
        <HomeNavbar />
        <Container className={styles.page}>
          <div className={styles.loading}>加载中…</div>
        </Container>
        <HomeFooter />
      </div>
    )
  }

  if (loadError || !data) {
    return (
      <div className={styles.pageShell}>
        <HomeNavbar />
        <Container className={styles.page}>
          <Card className={styles.errorCard}>
            <h1 className={styles.errorTitle}>无法加载工作台数据</h1>
            <p className={styles.errorDesc}>{loadError || '服务暂时不可用，请稍后重试。'}</p>
            <div className={styles.errorActions}>
              <Button variant="primary" onClick={loadDashboard}>
                重新加载
              </Button>
              <Button variant="secondary" onClick={() => navigate('/')}>
                返回首页
              </Button>
            </div>
          </Card>
        </Container>
        <HomeFooter />
      </div>
    )
  }

  const weeklyRemainingPoints = Math.max(0, data.weeklyQuota - data.weeklyUsedPoints)
  const weeklyRatio = data.weeklyQuota > 0 ? weeklyRemainingPoints / data.weeklyQuota : 0
  const monthlyRemainingPoints = Math.max(0, data.monthlyLimit - data.monthlyUsedPoints)
  const monthlyRatio = data.monthlyLimit > 0 ? monthlyRemainingPoints / data.monthlyLimit : 0
  const weeklyPercent = Math.max(0, Math.min(100, weeklyRatio * 100))
  const monthlyPercent = Math.max(0, Math.min(100, monthlyRatio * 100))
  const displayPayModeLabel = PAY_MODE_LABELS[data.payMode] || data.payModeLabel

  const isOneTime = data.billingType === 'one_time'
  const isSubscriptionExpired =
    !isOneTime && data.expiresAt && data.serverTime && new Date(data.serverTime) >= new Date(data.expiresAt)

  const onetimeTotal = data.singleQuota ?? (data.currentPoints + data.weeklyUsedPoints)
  const onetimeUsed = data.singleUsed ?? data.weeklyUsedPoints
  const onetimeRemaining = Math.max(0, data.currentPoints)
  const onetimeRatio = onetimeTotal > 0 ? onetimeRemaining / onetimeTotal : 0
  const onetimePercent = Math.max(0, Math.min(100, onetimeRatio * 100))

  const topModels = Array.isArray(data.topModels) ? data.topModels : []
  const topModel = topModels[0]

  async function handleActivateGift() {
    setGiftActivating(true)
    setGiftMessage('')
    try {
      const res = await api.activateGift()
      setGiftMessage(res.message || '激活成功')
      await Promise.all([refresh(), loadDashboard()])
    } catch (err: unknown) {
      setGiftMessage(getErrorMessage(err, '激活失败'))
    } finally {
      setGiftActivating(false)
    }
  }

  async function handleRedeemKey() {
    if (!redeemKey.trim()) return
    setRedeemLoading(true)
    setRedeemMessage('')
    try {
      const res = await api.redeemGiftKey(redeemKey.trim())
      setRedeemSuccessMsg(res.message || '兑换成功')
      setShowRedeemSuccess(true)
      setRedeemKey('')
      await Promise.all([refresh(), loadDashboard()])
    } catch (err: unknown) {
      setRedeemMessage(getErrorMessage(err, '兑换失败'))
    } finally {
      setRedeemLoading(false)
    }
  }

  const closeRedeemModal = () => {
    setShowRedeemSuccess(false)
  }

  return (
    <div className={styles.pageShell}>
      <HomeNavbar />
      <Container className={styles.page}>
        <header className={styles.header}>
          <h1 className={styles.title}>工作台</h1>
          <div className={styles.userInfo}>
            <span className={styles.userName}>{user?.username}</span>
            <Badge tone="accent">
              {displayPayModeLabel}
              {isOneTime ? ' · 单次' : ''}
            </Badge>
            {data.expiresAt && (
              <span className={styles.expiresAt}>
                到期 {displayDate(data.expiresAt)}
              </span>
            )}
          </div>
        </header>

        <nav className={styles.taskLinks} aria-label="常用任务">
          <Button onClick={() => navigate('/download')}>{isOneTime && !data.sessionStartedAt ? '下载客户端并测试设备' : '下载客户端'}</Button>
          <Button variant="secondary" onClick={() => navigate('/knowledge-cards/editor')}>导入复盘卡片</Button>
          <Button variant="secondary" onClick={() => navigate('/guide')}>查看使用说明</Button>
        </nav>
        <section className={styles.energySection}>
          {isSubscriptionExpired && (
            <div className={styles.expiredBanner}>您的订阅已到期，请续费以继续使用</div>
          )}
          <Card className={styles.energyCard}>
            <h2 className={styles.sectionTitle}>{isOneTime ? '单次券' : '可用点数'}</h2>
            <p className={styles.usageNotice}>
              {isOneTime ? data.sessionStartedAt ? '计时启动后不可暂停。' : '先测试设备，确认后在客户端激活。打开工作台不会开始计时。'
                : data.reason === 'MONTHLY_LIMIT_EXCEEDED' ? '本月额度已用完，请等待下次重置。'
                : data.basicOnly ? '周额度已用完，仍可在月限内使用支持当前任务的基础模型。'
                : '周额度在每周一和每月 1 日零点恢复，月额度在每月 1 日零点恢复。'}
            </p>

            {isOneTime ? (
              <>
                <div className={styles.barGroup}>
                  <div className={styles.barHeader}>
                    <span className={styles.barLabel}>算力余额</span>
                    <span className={styles.barPercent}>{onetimePercent.toFixed(1)}%</span>
                  </div>
                  <div
                    className={styles.barTrack}
                    style={{ '--bar-color': getBarColor(onetimeRatio) } as React.CSSProperties}
                  >
                    <div className={styles.barFill} style={{ width: `${onetimePercent}%` }} />
                  </div>
                  <div className={styles.barTooltip}>
                    <span>
                      剩余: {formatNumber(onetimeRemaining)} / {formatNumber(onetimeTotal)}
                    </span>
                    <span className={styles.resetHint}>已消耗: {formatNumber(onetimeUsed)}</span>
                  </div>
                </div>

                <div className={styles.barGroup}>
                  <div className={styles.barHeader}>
                    <span className={styles.barLabel}>剩余时间</span>
                  </div>
                  <div className={styles.barTooltip}>
                    <span className={styles.sessionTimeText}><SessionClock data={data} key={data.serverTime} /></span>
                    {data.expiresAt && (
                      <span className={styles.resetHint}>
                        到期 {displayDate(data.expiresAt)}
                      </span>
                    )}
                  </div>
                </div>
              </>
            ) : (
              <>
                <div className={styles.barGroup}>
                  <div className={styles.barHeader}>
                    <span className={styles.barLabel}>周额度</span>
                    <span className={styles.barPercent}>{weeklyPercent.toFixed(1)}%</span>
                  </div>
                  <div
                    className={styles.barTrack}
                    style={{ '--bar-color': getBarColor(weeklyRatio) } as React.CSSProperties}
                  >
                    <div className={styles.barFill} style={{ width: `${weeklyPercent}%` }} />
                  </div>
                  <div className={styles.barTooltip}>
                    <span>
                      剩余: {formatNumber(weeklyRemainingPoints)} / {formatNumber(data.weeklyQuota)}
                    </span>
                    <span className={styles.resetHint}>
                      下次周额度重置 {displayDate(data.nextWeeklyReset)}
                    </span>
                  </div>
                </div>

                <div className={styles.barGroup}>
                  <div className={styles.barHeader}>
                    <span className={styles.barLabel}>月度总额度</span>
                    <span className={styles.barPercent}>{monthlyPercent.toFixed(1)}%</span>
                  </div>
                  <div
                    className={styles.barTrack}
                    style={{ '--bar-color': getBarColor(monthlyRatio) } as React.CSSProperties}
                  >
                    <div
                      className={`${styles.barFill} ${styles.barFillMonthly}`}
                      style={{ width: `${monthlyPercent}%` }}
                    />
                  </div>
                  <div className={styles.barTooltip}>
                    <span>
                      剩余: {formatNumber(monthlyRemainingPoints)} / {formatNumber(data.monthlyLimit)}
                    </span>
                    <span className={styles.resetHint}>
                      下次月额度重置 {displayDate(data.nextMonthlyReset)}
                    </span>
                  </div>
                </div>
              </>
            )}
          </Card>
        </section>

        <AccountActivity key={user?.id} />

        {/* ── Usage Stats Grid: weekCallCount & topModels ── */}
        <section className={styles.statsGrid} aria-label="当前周期用量统计">
          <Card className={styles.statCard}>
            <div className={styles.statLabel}>本周期 AI 调用次数</div>
            <div className={styles.statValue}>{formatNumber(data.weekCallCount ?? 0)}</div>
            <div className={styles.statSub}>自本次周额度重置或开通后累计</div>
          </Card>

          <Card className={styles.statCard}>
            <div className={styles.statLabel}>最常使用模型</div>
            <div className={styles.statValueModel}>{topModel ? topModel.model : '暂无调用'}</div>
            <div className={styles.statSub}>
              {topModel ? `本周期调用 ${formatNumber(topModel.count)} 次` : '开始使用客户端后自动统计'}
            </div>
          </Card>

          <Card className={styles.statCard}>
            <div className={styles.statLabel}>高频模型分布</div>
            {topModels.length > 0 ? (
              <ul className={styles.topModelList}>
                {topModels.slice(0, 3).map((item) => (
                  <li key={item.model} className={styles.topModelRow}>
                    <span className={styles.topModelName}>{item.model}</span>
                    <span className={styles.topModelCount}>{formatNumber(item.count)} 次</span>
                  </li>
                ))}
              </ul>
            ) : (
              <div className={styles.statSub}>本周期暂无模型使用记录</div>
            )}
          </Card>
        </section>

        {(data.pendingGiftDays > 0 || data.giftActive) && (
          <section className={styles.giftSection}>
            <Card className={styles.giftCard}>
              <div className={styles.giftHeader}>
                <h2 className={styles.sectionTitle}>赠送套餐</h2>
              </div>
              {data.giftActive && data.giftExpiresAt ? (
                <div className={styles.giftActiveInfo}>
                  <Badge className={styles.giftBadgeActive}>进行中</Badge>
                  <p className={styles.giftDesc}>
                    赠送 {displayPayModeLabel} 正在生效中
                  </p>
                  <div className={styles.giftExpiry}>
                    到期时间：
                    {new Date(data.giftExpiresAt).toLocaleDateString('zh-CN', {
                      year: 'numeric',
                      month: '2-digit',
                      day: '2-digit',
                    })}
                  </div>
                </div>
              ) : data.pendingGiftDays > 0 ? (
                <div className={styles.giftPendingInfo}>
                  <Badge className={styles.giftBadgePending}>待激活</Badge>
                  <p className={styles.giftDesc}>
                    您有 <strong>{data.pendingGiftDays} 天</strong>{' '}
                    {PAY_MODE_LABELS[data.pendingGiftPayMode] || '进阶版'} 赠送套餐可以激活
                  </p>
                  <p className={styles.giftHint}>激活后立即开始计时，请选择合适时机使用</p>
                  {data.payMode === 1 && (
                    <p className={styles.giftHint}>
                      原先普通版套餐会正常延后，如果遇到问题请及时联系客服。
                    </p>
                  )}
                  <button
                    type="button"
                    className={styles.giftActivateBtn}
                    disabled={giftActivating}
                    onClick={handleActivateGift}
                  >
                    {giftActivating ? '激活中…' : '立即激活'}
                  </button>
                  {giftMessage && <p className={styles.giftMsg}>{giftMessage}</p>}
                </div>
              ) : null}
            </Card>
          </section>
        )}

        <section className={styles.redeemSection}>
          <Card className={styles.redeemCard}>
            <h2 className={styles.sectionTitle}>兑换礼品码</h2>
            <p className={styles.redeemDesc}>输入礼品激活码，立即领取赠送套餐体验</p>
            <div className={styles.redeemGroup}>
              <input
                className={styles.redeemInput}
                type="text"
                placeholder="请输入礼品码 (GIFT-XXXX-XXXX)"
                value={redeemKey}
                onChange={(e) => setRedeemKey(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleRedeemKey()}
              />
              <button
                type="button"
                className={styles.redeemBtn}
                disabled={redeemLoading || !redeemKey.trim()}
                onClick={handleRedeemKey}
              >
                {redeemLoading ? '兑换中…' : '兑换'}
              </button>
            </div>
            {redeemMessage && <p className={styles.redeemMsg}>{redeemMessage}</p>}
          </Card>
        </section>

        <section className={styles.actionsSection}>
          <Button variant="primary" className={styles.actionPrimaryBtn} onClick={() => navigate('/pricing')}>
            升级套餐
          </Button>
          <Button variant="secondary" className={styles.actionSecondaryBtn} onClick={() => navigate('/download')}>
            下载桌面客户端
          </Button>
        </section>

        {user?.inviteCode && (
          <section className={styles.inviteSection}>
            <Card className={styles.inviteCard}>
              <div className={styles.inviteHeaderRow}>
                <h2 className={styles.sectionTitle} style={{ marginBottom: 0 }}>邀请好友，各得 7 天进阶版体验</h2>
                <Badge tone="accent">双向奖励</Badge>
              </div>
              <p className={styles.inviteDesc}>
                分享您的专属邀请码或二维码，好友完成注册并首次登录 Lucencia 桌面客户端后，您与好友都将自动获赠 7 天进阶版体验额度（支持双通道连续监听与多模型切换）。
              </p>
              <div className={styles.inviteCodeGroup}>
                <div>
                  <div className={styles.inviteCodeLabel}>我的专属邀请码</div>
                  <div className={styles.inviteCodeText}>{user.inviteCode}</div>
                </div>
                <button
                  type="button"
                  className={styles.copyBtn}
                  onClick={() => openQrModal(user.inviteCode)}
                >
                  复制 &amp; 二维码
                </button>
              </div>
              <p className={styles.inviteFootnote}>
                规则说明：奖励在好友首次登录桌面端并完成正常设备校验后自动结算；同设备互邀或批量异常注册将触发风控并撤回赠送权益。
              </p>
            </Card>
          </section>
        )}
      </Container>
      <HomeFooter />

      {showRedeemSuccess && (
        <div className={styles.modalOverlay} onClick={closeRedeemModal} role="dialog" aria-modal="true" aria-label="兑换成功">
          <div className={styles.modalContent} onClick={(e) => e.stopPropagation()}>
            <div className={styles.modalIcon}>
              <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
                <polyline points="20 6 9 17 4 12" />
              </svg>
            </div>
            <h3 className={styles.modalTitle}>兑换成功</h3>
            <p className={styles.modalMessage}>{redeemSuccessMsg}</p>
            <button type="button" className={styles.modalConfirmBtn} onClick={closeRedeemModal}>
              确认
            </button>
          </div>
        </div>
      )}

      {showQrModal && (
        <div className={styles.modalOverlay} onClick={() => setShowQrModal(false)} role="dialog" aria-modal="true" aria-label="邀请二维码">
          <div className={styles.qrModalContent} onClick={(e) => e.stopPropagation()}>
            <h3 className={styles.qrTitle}>扫码注册 · 自动填入邀请码</h3>
            <p className={styles.qrSubtitle}>邀请码已复制到剪贴板</p>
            <div className={styles.qrCanvas} ref={qrRef} />
            <div className={styles.qrActions}>
              <button type="button" className={styles.qrSaveBtn} onClick={saveQrImage}>
                保存图片
              </button>
              <button type="button" className={styles.qrCloseBtn} onClick={() => setShowQrModal(false)}>
                关闭
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
