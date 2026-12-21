import { createContext, useContext } from 'react'

export type UserInfo = {
  id: number
  username: string
  email: string
  inviteCode: string
  role: string
  frozen: boolean
  quotaTokens: number
  usedTokens: number
  payMode: number
  payModeLabel: string
  expiresAt: string | null
  weeklyQuota: number
  monthlyLimit: number
  currentPoints: number
  monthlyUsedPoints: number
}

export type AuthContextValue = {
  user: UserInfo | null
  loading: boolean
  refresh: () => Promise<void>
  login: (username: string, password: string) => Promise<void>
  register: (username: string, email: string, password: string, code: string, inviteCode?: string) => Promise<void>
  logout: () => Promise<void>
}

export const AuthContext = createContext<AuthContextValue>({
  user: null,
  loading: true,
  refresh: async () => {},
  login: async () => {},
  register: async () => {},
  logout: async () => {},
})

export function useAuth() {
  return useContext(AuthContext)
}
