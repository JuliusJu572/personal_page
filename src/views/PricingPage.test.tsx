import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { api, type PricingResponse } from '../lib/api'
import { AuthContext, type AuthContextValue, type UserInfo } from '../lib/useAuth'
import { PricingPage } from './PricingPage'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const MOCK_PRICING: PricingResponse = {
  success: true,
  subscriptionPlans: [
    {
      id: 'free',
      payMode: 0,
      billingType: 'subscription',
      price: 0,
      weeklyQuota: 20000,
      monthlyLimit: 60000,
      tagline: '免费上手体验',
      modelTier: 'basic',
      features: ['基础实时转写'],
    },
    {
      id: 'advanced',
      payMode: 2,
      billingType: 'subscription',
      price: 99,
      weeklyQuota: 500000,
      monthlyLimit: 1800000,
      tagline: '进阶会议与答辩主力',
      modelTier: 'advanced',
      popular: true,
      features: ['双通道连续监听', '全系主流模型'],
      models: ['Qwen4-Max', 'Qwen3.8-Flash', 'DeepSeek-V4-Pro', 'Kimi-K3.1-Pro'],
    },
  ],
  onetimePlans: [],
  featureComparison: {
    continuousListen: {
      label: '双通道连续监听',
      normal: '不支持',
      advanced: '支持',
      premium: '支持',
    },
    weeklyQuota: {
      label: '周刷新算力额度',
      normal: '150,000',
      advanced: '500,000',
      premium: '1,200,000',
    },
  },
}

const MOCK_USER: UserInfo = {
  id: 1,
  username: 'alice',
  email: 'alice@example.com',
  inviteCode: 'ABCD1234',
  role: 'user',
  frozen: false,
  quotaTokens: 100000,
  usedTokens: 1000,
  payMode: 1,
  payModeLabel: '普通版',
  expiresAt: new Date(Date.now() + 20 * 86400 * 1000).toISOString(),
  weeklyQuota: 150000,
  monthlyLimit: 500000,
  currentPoints: 140000,
  monthlyUsedPoints: 10000,
}

function LocationEcho() {
  const location = useLocation()
  return <div data-testid="location">{location.pathname}</div>
}

describe('PricingPage', () => {
  let container: HTMLDivElement
  let root: Root

  beforeEach(() => {
    container = document.createElement('div')
    document.body.appendChild(container)
    root = createRoot(container)
    vi.spyOn(api, 'getPricing').mockResolvedValue(MOCK_PRICING)
    vi.spyOn(api, 'getPendingOrder').mockResolvedValue({ success: true, order: null })
  })

  afterEach(() => {
    vi.restoreAllMocks()
    act(() => {
      root.unmount()
    })
    container.remove()
  })

  async function renderPricing(user: UserInfo | null) {
    const authValue: AuthContextValue = {
      user,
      loading: false,
      refresh: vi.fn().mockResolvedValue(undefined),
      login: vi.fn().mockResolvedValue(undefined),
      register: vi.fn().mockResolvedValue(undefined),
      logout: vi.fn().mockResolvedValue(undefined),
    }

    await act(async () => {
      root.render(
        <AuthContext.Provider value={authValue}>
          <MemoryRouter initialEntries={['/pricing']}>
            <Routes>
              <Route path="/pricing" element={<PricingPage />} />
              <Route path="*" element={<LocationEcho />} />
            </Routes>
          </MemoryRouter>
        </AuthContext.Provider>,
      )
    })
  }

  it('makes free-tier CTA clickable when logged out and navigates to /register', async () => {
    await renderPricing(null)

    const buttons = Array.from(container.querySelectorAll('button'))
    const freeBtn = buttons.find((b) => b.textContent?.includes('免费注册体验'))
    expect(freeBtn).toBeDefined()
    expect(freeBtn?.disabled).toBe(false)

    await act(async () => {
      freeBtn?.click()
    })

    expect(container.querySelector('[data-testid="location"]')?.textContent).toBe('/register')
  })

  it('renders featureComparison rows from pricing API', async () => {
    await renderPricing(null)

    const tableText = container.querySelector('table')?.textContent || ''
    expect(tableText).toContain('双通道连续监听')
    expect(tableText).toContain('周刷新算力额度')
    expect(tableText).toContain('500,000')
  })

  it('opens upgrade preview modal without creating an order until confirmed', async () => {
    vi.spyOn(api, 'getEligibility').mockResolvedValue({
      success: true,
      currentPayMode: 1,
      billingType: 'subscription',
      isActive: true,
      plans: [
        {
          planId: 'advanced',
          billingType: 'subscription',
          payMode: 2,
          label: '进阶版',
          price: 99,
          canPurchase: true,
          reason: '',
          isUpgrade: true,
          upgradePrice: 54.5,
          isCurrent: false,
        },
      ],
    })
    const upgradePreviewSpy = vi.spyOn(api, 'getUpgradePreview').mockResolvedValue({
      success: true,
      canUpgrade: true,
      currentPayMode: 1,
      currentPlanPrice: 49,
      targetPayMode: 2,
      targetPlanPrice: 99,
      remainingDays: 20,
      effectiveDays: 30,
      upgradePrice: 54.5,
      newExpiresAt: new Date(Date.now() + 30 * 86400 * 1000).toISOString(),
    })
    const createPaymentSpy = vi.spyOn(api, 'createPayment').mockResolvedValue({
      success: true,
      payUrl: '',
      outTradeNo: 'ORDER_123',
    })

    await renderPricing(MOCK_USER)

    const buttons = Array.from(container.querySelectorAll('button'))
    const upgradeBtn = buttons.find((b) => b.textContent?.includes('升级 ¥54.50'))
    expect(upgradeBtn).toBeDefined()

    await act(async () => {
      upgradeBtn?.click()
    })

    expect(upgradePreviewSpy).toHaveBeenCalledWith('advanced')
    expect(createPaymentSpy).not.toHaveBeenCalled()
    expect(container.textContent).toContain('套餐升级确认')
    const modal = container.querySelector('dialog')
    expect(modal?.getAttribute('aria-label')).toBe('订单确认')
    expect(document.activeElement?.textContent).toBe('取消')
    expect(document.body.style.overflow).toBe('hidden')

    const confirmBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('确认并前往支付'),
    )
    expect(confirmBtn).toBeDefined()

    await act(async () => {
      confirmBtn?.click()
    })

    expect(createPaymentSpy).toHaveBeenCalledWith('advanced', 'subscription')
  })
})
