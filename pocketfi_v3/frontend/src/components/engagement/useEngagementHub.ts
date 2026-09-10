import { useCallback, useEffect, useState } from 'react'
import { fetchDashboardEngagementHub, type DashboardEngagementHub } from '../../services/engagementApi'

export const useEngagementHub = (userId?: string) => {
  const [hub, setHub] = useState<DashboardEngagementHub | null>(null)

  const loadHub = useCallback(async () => {
    if (!userId) {
      setHub(null)
      return
    }
    try {
      setHub(await fetchDashboardEngagementHub())
    } catch {
      setHub(null)
    }
  }, [userId])

  useEffect(() => {
    void loadHub()
    if (!userId) return
    const interval = window.setInterval(() => void loadHub(), 60000)
    return () => window.clearInterval(interval)
  }, [loadHub, userId])

  return { hub, reloadHub: loadHub }
}
