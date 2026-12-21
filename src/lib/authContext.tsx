import { useCallback, useEffect, useState, useRef, type ReactNode } from 'react'
import { api, ApiError } from './api'
import { AuthContext, type UserInfo } from './useAuth'

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<UserInfo | null>(null)
  const [loading, setLoading] = useState(true)

  // Ignore a response from the previous identity and coalesce parallel page loads.
  const epoch = useRef(0)
  const pending = useRef<Promise<void> | null>(null)
  const loadIdentity = useCallback(async (sequence: number) => {
    try {
      const data = await api.getMe()
      if (sequence !== epoch.current) return
      if (!data.user?.id) throw new Error('未能确认登录状态，请重试')
      setUser({
        id: data.user.id,
        username: data.user.username,
        email: data.user.email || '',
        inviteCode: data.user.inviteCode || '',
        role: data.user.role,
        frozen: data.user.frozen,
        quotaTokens: data.user.quotaTokens,
        usedTokens: data.user.usedTokens,
        payMode: data.user.payMode,
        payModeLabel: data.user.payModeLabel,
        expiresAt: data.user.expiresAt,
        weeklyQuota: data.user.weeklyQuota,
        monthlyLimit: data.user.monthlyLimit,
        currentPoints: data.user.currentPoints,
        monthlyUsedPoints: data.user.monthlyUsedPoints,
      })
    } catch (error) {
      if (sequence !== epoch.current) return
      if (error instanceof ApiError && [401, 403].includes(error.status)) setUser(null)
      throw error
    } finally {
      if (sequence === epoch.current) {
        setLoading(false)
        pending.current = null
      }
    }
  }, [])

  const refresh = useCallback(() => {
    pending.current ??= loadIdentity(epoch.current).catch(() => {})
    return pending.current
  }, [loadIdentity])

  const verifyLogin = useCallback(async () => {
    pending.current = null
    setUser(null)
    await loadIdentity(++epoch.current).catch(() => {
      throw new Error('未能确认登录状态，请检查网络和浏览器 Cookie 后重试。')
    })
  }, [loadIdentity])

  const login = useCallback(async (username: string, password: string) => {
    await api.login(username, password)
    await verifyLogin()
  }, [verifyLogin])

  const register = useCallback(async (username: string, email: string, password: string, code: string, inviteCode?: string) => {
    await api.register(username, email, password, code, inviteCode)
    await verifyLogin()
  }, [verifyLogin])

  const logout = useCallback(async () => {
    await api.logout()
    epoch.current++
    pending.current = null
    setUser(null)
    setLoading(false)
  }, [])

  useEffect(() => {
    refresh()
  }, [refresh])

  return (
    <AuthContext.Provider value={{ user, loading, login, register, refresh, logout }}>
      {children}
    </AuthContext.Provider>
  )
}
