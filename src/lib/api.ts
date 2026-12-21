const API_BASE = ''

class ApiError extends Error {
  code: string
  status: number

  constructor(message: string, code: string, status: number) {
    super(message)
    this.name = 'ApiError'
    this.code = code
    this.status = status
  }
}

/**
 * Core request helper.
 * Tokens are stored in HttpOnly cookies managed by the server.
 * We never touch localStorage for auth tokens.
 */
async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'X-Lucencia-Client': 'web',
    ...((options.headers as Record<string, string>) || {}),
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
    credentials: 'include', // send & receive HttpOnly cookies automatically
  })

  const data = await res.json().catch(() => null)

  if (!res.ok || !data || data.success === false) {
    throw new ApiError(
      data?.error || (res.ok ? '服务器返回的数据不完整，请重试' : `请求未完成（${res.status}）`),
      data?.code || '',
      res.status,
    )
  }

  return data as T
}

export interface LoginResponse {
  success: boolean
  token?: string
  user: {
    id: number
    username: string
    role: string
    frozen: boolean
    quotaTokens: number
    usedTokens: number
    created_at: string
    license_key: string
    license_type: string
    pay_mode: number
    pay_mode_label: string
    expires_at: string | null
  }
}

export interface RegisterResponse {
  success: boolean
  token?: string
  user: {
    id: number
    username: string
    role: string
    frozen: boolean
    quotaTokens: number
    usedTokens: number
    created_at: string
  }
}

export interface MeResponse {
  success: boolean
  user: {
    id: number
    username: string
    email: string
    inviteCode: string
    licenseKey: string
    licenseType: string
    payMode: number
    payModeLabel: string
    expiresAt: string | null
    createdAt: string
    role: string
    frozen: boolean
    quotaTokens: number
    usedTokens: number
    weeklyQuota: number
    monthlyLimit: number
    currentPoints: number
    monthlyUsedPoints: number
    lastWeeklyReset: string | null
  }
  serverTime: string
}

export interface DashboardResponse {
  success: boolean
  weeklyQuota: number
  monthlyLimit: number
  currentPoints: number
  weeklyUsedPoints: number
  monthlyUsedPoints: number
  lastWeeklyReset: string | null
  nextWeeklyReset: string | null
  nextMonthlyReset: string | null
  singleQuota?: number | null
  singleUsed?: number | null
  durationSeconds?: number | null
  basicOnly?: boolean
  reason?: string | null
  entitlementId?: string
  serverTime: string
  payMode: number
  payModeLabel: string
  billingType: 'subscription' | 'one_time'
  sessionStartedAt: string | null
  expiresAt: string | null
  weekCallCount: number
  topModels: Array<{ model: string; count: number }>
  pendingGiftDays: number
  pendingGiftPayMode: number
  giftActive: boolean
  giftExpiresAt: string | null
}

export interface BalanceResponse {
  success: boolean
  usedTokens: number
  quotaTokens: number
  frozen: boolean
}

export interface KnowledgeCardMeta {
  version: number
  id: string
  name: string
  createdAt: number
  updatedAt: number
}

export interface KnowledgeCardData extends KnowledgeCardMeta {
  markdown: string
}

export interface KnowledgeCardsListResponse {
  success: boolean
  cards: KnowledgeCardMeta[]
}

export interface KnowledgeCardGetResponse {
  success: boolean
  card: KnowledgeCardData
}

export interface KnowledgeCardSaveResponse {
  success: boolean
  card: KnowledgeCardData
}

export interface PricingPlanApi {
  id: string
  payMode: number
  billingType: 'subscription' | 'one_time'
  price: number
  weeklyQuota?: number
  monthlyLimit?: number
  quota?: number
  durationSeconds?: number
  durationDisplay?: string
  tagline: string
  modelTier: string
  icon?: string
  overseasOnly?: boolean
  modelLogos?: Array<{ src: string; alt: string }>
  models?: string[]
  features: string[]
  limitations?: string[]
  popular?: boolean
}

export interface FeatureComparisonItem {
  label: string
  normal: string
  advanced: string
  premium: string
}

export interface UpgradePreviewResponse {
  success: boolean
  canUpgrade: boolean
  reason?: string
  currentPayMode?: number
  currentPlanPrice?: number
  targetPayMode?: number
  targetPlanPrice?: number
  remainingDays?: number
  effectiveDays?: number
  upgradePrice?: number
  newExpiresAt?: string
}

export interface PricingResponse {
  success: boolean
  subscriptionPlans: PricingPlanApi[]
  onetimePlans: PricingPlanApi[]
  featureComparison: Record<string, FeatureComparisonItem>
}

export type OrderHistory = {
  outTradeNo: string
  planId: string
  billingType: 'subscription' | 'one_time'
  amount: string
  status: string
  createdAt: string
  paidAt: string | null
  refundAmount: string | null
  sessionStartedAt: string | null
  expiresAt: string | null
  offer: { version: number; durationSeconds?: number; quota?: number; weeklyQuota?: number; monthlyLimit?: number; models?: string[] } | null
  events: { event: string; at: string }[]
}

export type UsageRecord = {
  id: string
  createdAt: string
  callType: string
  model: string
  points: number
  status: string
  estimated: boolean
  reason: string | null
  firstMs: number | null
  elapsedMs: number | null
}

export type CardWrite = { operationId: string; version?: number; owner?: string }

export const api = {
  login(username: string, password: string) {
    return request<LoginResponse>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ username, password }),
    })
  },

  register(username: string, email: string, password: string, code: string, inviteCode?: string) {
    return request<RegisterResponse>('/auth/register', {
      method: 'POST',
      body: JSON.stringify({ username, email, password, code, inviteCode: inviteCode || undefined }),
    })
  },

  sendVerificationCode(email: string) {
    return request<{ success: boolean; message: string }>('/auth/send-code', {
      method: 'POST',
      body: JSON.stringify({ email }),
    })
  },

  forgotPassword(email: string) {
    return request<{ success: boolean; message: string }>('/auth/forgot-password', {
      method: 'POST',
      body: JSON.stringify({ email }),
    })
  },

  resetPassword(email: string, code: string, newPassword: string) {
    return request<{ success: boolean; message: string }>('/auth/reset-password', {
      method: 'POST',
      body: JSON.stringify({ email, code, newPassword }),
    })
  },

  getMe() {
    return request<MeResponse>('/auth/me')
  },

  /** Log out: ask the server to clear the HttpOnly cookie. */
  logout() {
    return request<{ success: boolean }>('/auth/logout', { method: 'POST' })
  },

  /** Authorize a client quick-login code (browser → client auth). */
  authorizeClient(code: string) {
    return request<{ success: boolean; message: string }>('/auth/authorize-client', {
      method: 'POST',
      body: JSON.stringify({ code }),
    })
  },

  getBalance() {
    return request<BalanceResponse>('/api/user/balance')
  },

  getDashboard() {
    return request<DashboardResponse>('/api/user/dashboard')
  },

  activateGift() {
    return request<{ success: boolean; message: string; action: string; giftExpiresAt?: string }>('/api/user/activate-gift', {
      method: 'POST',
    })
  },

  redeemGiftKey(key: string) {
    return request<{ success: boolean; message: string; giftDays: number; giftPayMode: number }>('/api/user/redeem-gift-key', {
      method: 'POST',
      body: JSON.stringify({ key }),
    })
  },

  listKnowledgeCards() {
    return request<KnowledgeCardsListResponse>('/api/knowledge-cards/list')
  },

  getKnowledgeCard(cardId: string) {
    return request<KnowledgeCardGetResponse>(`/api/knowledge-cards/${encodeURIComponent(cardId)}`)
  },

  saveKnowledgeCard(markdown: string, name: string, write?: CardWrite) {
    return request<KnowledgeCardSaveResponse>('/api/knowledge-cards/save', {
      method: 'POST',
      body: JSON.stringify({ markdown, name, ...write }),
    })
  },

  updateKnowledgeCard(cardId: string, markdown: string, name?: string, write?: CardWrite) {
    return request<KnowledgeCardSaveResponse>(`/api/knowledge-cards/${encodeURIComponent(cardId)}`, {
      method: 'PUT',
      body: JSON.stringify({ markdown, name, ...write }),
    })
  },

  deleteKnowledgeCard(cardId: string, write?: CardWrite) {
    return request<{ success: boolean }>(`/api/knowledge-cards/${encodeURIComponent(cardId)}`, {
      method: 'DELETE',
      body: JSON.stringify(write),
    })
  },

  getAuthorizationState(code: string, signal: AbortSignal) {
    return request<{ success: boolean; status: 'waiting' | 'received' | 'expired' }>('/auth/client-status', {
      method: 'POST', body: JSON.stringify({ code }), signal,
    })
  },

  getPricing() {
    return request<PricingResponse>('/api/pricing')
  },

  createPayment(planId: string, billingType: 'subscription' | 'one_time') {
    return request<{ success: boolean; payUrl: string; outTradeNo: string }>('/api/payment/create', {
      method: 'POST',
      body: JSON.stringify({ planId, billingType }),
    })
  },

  getOrderHistory() {
    return request<{ success: boolean; orders: OrderHistory[] }>('/api/payment/history')
  },

  getRecentUsage() {
    return request<{ success: boolean; requests: UsageRecord[] }>('/api/v2/usage')
  },

  getPaymentStatus(orderNo: string, signal?: AbortSignal) {
    return request<{
      success: boolean
      order: {
        out_trade_no: string
        plan_id: string
        billing_type: string
        pay_mode: number
        amount: string
        status: string
        paid_at: string | null
      }
    }>(`/api/payment/status/${encodeURIComponent(orderNo)}`, { signal })
  },

  getUpgradePreview(targetPlanId: string) {
    return request<UpgradePreviewResponse>(
      `/api/payment/upgrade-preview?targetPlanId=${encodeURIComponent(targetPlanId)}`,
    )
  },

  getEligibility() {
    return request<{
      success: boolean
      currentPayMode: number
      billingType: string
      isActive: boolean
      plans: Array<{
        planId: string
        billingType: string
        payMode: number
        label: string
        price: number
        canPurchase: boolean
        reason: string
        isUpgrade: boolean
        upgradePrice: number | null
        isCurrent: boolean
      }>
    }>('/api/payment/eligibility')
  },

  getPendingOrder() {
    return request<{
      success: boolean
      order: {
        outTradeNo: string
        planId: string
        planLabel: string
        billingType: string
        amount: string
        createdAt: string
        payUrl: string
      } | null
    }>('/api/payment/pending')
  },

  cancelOrder(outTradeNo: string) {
    return request<{ success: boolean; message: string }>('/api/payment/cancel', {
      method: 'POST',
      body: JSON.stringify({ outTradeNo }),
    })
  },
}

export { ApiError }
