import { useQueryClient } from '@tanstack/react-query'
import { useCallback, useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import { setUnauthorizedHandler, tokenStorage } from '../api/client'
import { authApi } from '../api/endpoints'
import type { AuthResponse, User } from '../api/types'
import { AuthContext } from './useAuth'
import type { AuthState } from './useAuth'

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient()
  const [user, setUser] = useState<User | null>(null)
  const [loading, setLoading] = useState(() => tokenStorage.get() !== null)
  const [signedOut, setSignedOut] = useState(false)

  useEffect(() => {
    setUnauthorizedHandler(() => setUser(null))
    if (tokenStorage.get()) {
      authApi.me()
        .then(setUser)
        .catch(() => tokenStorage.clear())
        .finally(() => setLoading(false))
    }
    return () => setUnauthorizedHandler(null)
  }, [])

  const accept = useCallback((res: AuthResponse) => {
    tokenStorage.set(res.token)
    setUser(res.user)
    setSignedOut(false)
    // seat maps etc look different for a logged in user, refetch everything
    queryClient.invalidateQueries()
    return res.user
  }, [queryClient])

  const value = useMemo<AuthState>(() => ({
    user,
    loading,
    signedOut,
    login: async (email, password) => accept(await authApi.login(email, password)),
    register: async (email, password, fullName) => accept(await authApi.register(email, password, fullName)),
    logout: () => {
      tokenStorage.clear()
      setUser(null)
      setSignedOut(true)
      queryClient.clear()
    },
    setUser,
  }), [user, loading, signedOut, accept, queryClient])

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

