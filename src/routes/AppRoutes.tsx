import { lazy, Suspense, useEffect } from 'react'
import { Route, Routes, useLocation } from 'react-router-dom'
import { AppLayout } from '../ui/AppLayout'

const HomePage = lazy(() => import('../views/HomePage').then((m) => ({ default: m.HomePage })))
const BrandStoryPage = lazy(() => import('../views/BrandStoryPage').then((m) => ({ default: m.BrandStoryPage })))
const FeaturesPage = lazy(() => import('../views/FeaturesPage').then((m) => ({ default: m.FeaturesPage })))
const GuidePage = lazy(() => import('../views/GuidePage').then((m) => ({ default: m.GuidePage })))
const KnowledgeCardEditorPage = lazy(() =>
  import('../views/KnowledgeCardEditorPage').then((m) => ({ default: m.KnowledgeCardEditorPage })),
)
const KnowledgeCardsPage = lazy(() =>
  import('../views/KnowledgeCardsPage').then((m) => ({ default: m.KnowledgeCardsPage })),
)
const PrivacyPage = lazy(() => import('../views/PrivacyPage').then((m) => ({ default: m.PrivacyPage })))
const TermsPage = lazy(() => import('../views/TermsPage').then((m) => ({ default: m.TermsPage })))
const NotFoundPage = lazy(() => import('../views/NotFoundPage').then((m) => ({ default: m.NotFoundPage })))
const RegisterPage = lazy(() => import('../views/RegisterPage').then((m) => ({ default: m.RegisterPage })))
const LoginPage = lazy(() => import('../views/LoginPage').then((m) => ({ default: m.LoginPage })))
const ForgotPasswordPage = lazy(() =>
  import('../views/ForgotPasswordPage').then((m) => ({ default: m.ForgotPasswordPage })),
)
const PricingPage = lazy(() => import('../views/PricingPage').then((m) => ({ default: m.PricingPage })))
const DashboardPage = lazy(() => import('../views/DashboardPage').then((m) => ({ default: m.DashboardPage })))
const PaymentResultPage = lazy(() =>
  import('../views/PaymentResultPage').then((m) => ({ default: m.PaymentResultPage })),
)
const QuickLoginPage = lazy(() => import('../views/QuickLoginPage').then((m) => ({ default: m.QuickLoginPage })))
const CheatingBuddyPage = lazy(() =>
  import('../views/CheatingBuddyPage').then((m) => ({ default: m.CheatingBuddyPage })),
)

const ROUTE_TITLES: Record<string, string> = {
  '/': 'Lucencia - 会议、答辩与学习实时 AI Copilot',
  '/lucencia': 'Lucencia - 会议、答辩与学习实时 AI Copilot',
  '/features': '核心功能 - Lucencia AI Copilot',
  '/pricing': '定价方案 - Lucencia AI Copilot',
  '/download': '客户端下载 - Lucencia AI Copilot',
  '/guide': '使用说明 - Lucencia AI Copilot',
  '/brand-story': '品牌故事 - Lucencia AI Copilot',
  '/dashboard': '工作台 - Lucencia',
  '/knowledge-cards': '知识卡片 - Lucencia',
  '/knowledge-cards/editor': '知识卡片编辑 - Lucencia',
  '/login': '登录 - Lucencia',
  '/register': '注册 - Lucencia',
  '/forgot-password': '重置密码 - Lucencia',
  '/quick-login': '客户端快速登录授权 - Lucencia',
  '/payment/result': '支付结果 - Lucencia',
  '/privacy': '隐私政策 - Lucencia',
  '/terms': '用户服务协议 - Lucencia',
}

function RouteMetaEffect() {
  const { pathname, hash } = useLocation()

  useEffect(() => {
    document.title = ROUTE_TITLES[pathname] || 'Lucencia - 会议、答辩与学习实时 AI Copilot'
    if (!hash) {
      window.scrollTo(0, 0)
    }
  }, [pathname, hash])

  return null
}

function PageFallback() {
  return (
    <div
      style={{
        minHeight: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        color: 'var(--color-text-secondary)',
        fontSize: '14px',
        letterSpacing: '0.04em',
      }}
    >
      加载中…
    </div>
  )
}

export function AppRoutes() {
  return (
    <>
      <RouteMetaEffect />
      <Suspense fallback={<PageFallback />}>
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/lucencia" element={<HomePage />} />
          <Route path="/guide" element={<GuidePage />} />
          <Route path="/privacy" element={<PrivacyPage />} />
          <Route path="/terms" element={<TermsPage />} />
          <Route path="/pricing" element={<PricingPage />} />
          <Route path="/payment/result" element={<PaymentResultPage />} />
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
          <Route path="/quick-login" element={<QuickLoginPage />} />
          <Route path="/download" element={<CheatingBuddyPage />} />

          <Route element={<AppLayout />}>
            <Route path="brand-story" element={<BrandStoryPage />} />
            <Route path="features" element={<FeaturesPage />} />
            <Route path="knowledge-cards" element={<KnowledgeCardsPage />} />
            <Route path="knowledge-cards/editor" element={<KnowledgeCardEditorPage />} />
            <Route path="*" element={<NotFoundPage />} />
          </Route>
        </Routes>
      </Suspense>
    </>
  )
}
