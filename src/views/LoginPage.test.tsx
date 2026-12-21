import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AuthContext, type AuthContextValue } from '../lib/useAuth'
import { resolveSafeRedirect } from '../lib/redirect'
import { LoginPage } from './LoginPage'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

function LocationEcho() {
  const location = useLocation()
  return <div data-testid="location">{location.pathname + location.search}</div>
}

function setNativeInputValue(input: HTMLInputElement, value: string) {
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set
  setter?.call(input, value)
  input.dispatchEvent(new Event('input', { bubbles: true }))
}

describe('resolveSafeRedirect', () => {
  it('accepts safe relative paths and rejects protocol-relative or external URLs', () => {
    expect(resolveSafeRedirect('/pricing')).toBe('/pricing')
    expect(resolveSafeRedirect('/dashboard?tab=quota')).toBe('/dashboard?tab=quota')
    expect(resolveSafeRedirect('//evil.example.com')).toBe('/dashboard')
    expect(resolveSafeRedirect('https://evil.example.com')).toBe('/dashboard')
    expect(resolveSafeRedirect('')).toBe('/dashboard')
    expect(resolveSafeRedirect(null)).toBe('/dashboard')
  })
})

describe('LoginPage', () => {
  let container: HTMLDivElement
  let root: Root

  beforeEach(() => {
    container = document.createElement('div')
    document.body.appendChild(container)
    root = createRoot(container)
  })

  afterEach(() => {
    act(() => {
      root.unmount()
    })
    container.remove()
  })

  function renderLogin(initialEntry: string, loginMock = vi.fn().mockResolvedValue(undefined)) {
    const authValue: AuthContextValue = {
      user: null,
      loading: false,
      refresh: vi.fn().mockResolvedValue(undefined),
      login: loginMock,
      register: vi.fn().mockResolvedValue(undefined),
      logout: vi.fn().mockResolvedValue(undefined),
    }

    act(() => {
      root.render(
        <AuthContext.Provider value={authValue}>
          <MemoryRouter initialEntries={[initialEntry]}>
            <Routes>
              <Route path="/login" element={<LoginPage />} />
              <Route path="*" element={<LocationEcho />} />
            </Routes>
          </MemoryRouter>
        </AuthContext.Provider>,
      )
    })

    return { loginMock }
  }

  it('redirects to validated ?redirect= target after login', async () => {
    const { loginMock } = renderLogin('/login?redirect=/pricing')

    const usernameInput = container.querySelector<HTMLInputElement>('#username')!
    const passwordInput = container.querySelector<HTMLInputElement>('#password')!
    const form = container.querySelector<HTMLFormElement>('form')!

    await act(async () => {
      setNativeInputValue(usernameInput, 'alice')
      setNativeInputValue(passwordInput, 'Pass1234')
    })

    await act(async () => {
      form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
    })

    expect(loginMock).toHaveBeenCalledWith('alice', 'Pass1234')
    expect(container.querySelector('[data-testid="location"]')?.textContent).toBe('/pricing')
  })

  it('blocks unsafe protocol-relative redirect and falls back to /dashboard', async () => {
    renderLogin('/login?redirect=//evil.com')

    const usernameInput = container.querySelector<HTMLInputElement>('#username')!
    const passwordInput = container.querySelector<HTMLInputElement>('#password')!
    const form = container.querySelector<HTMLFormElement>('form')!

    await act(async () => {
      setNativeInputValue(usernameInput, 'alice')
      setNativeInputValue(passwordInput, 'Pass1234')
    })

    await act(async () => {
      form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
    })

    expect(container.querySelector('[data-testid="location"]')?.textContent).toBe('/dashboard')
  })

  it('toggles password visibility when eye button is clicked', () => {
    renderLogin('/login')

    const passwordInput = container.querySelector<HTMLInputElement>('#password')!
    const toggleBtn = container.querySelector<HTMLButtonElement>('button[aria-label="显示密码"]')!

    expect(passwordInput.type).toBe('password')

    act(() => {
      toggleBtn.click()
    })

    expect(passwordInput.type).toBe('text')
    expect(toggleBtn.getAttribute('aria-label')).toBe('隐藏密码')
  })
})
