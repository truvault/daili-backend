import { useEffect, useState, useCallback } from 'react'
import { createPortal } from 'react-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { notificationsApi, type AppNotification } from '../services/api'
import { timeAgo } from '../utils/format'
import { useAuthStore, useUIStore } from '../store'
import toast from 'react-hot-toast'

export function NotificationBell() {
  const user = useAuthStore((s) => s.user)
  const openFeature = useUIStore((s) => s.openFeature)
  const [unreadCount, setUnreadCount] = useState(0)
  const [items, setItems] = useState<AppNotification[]>([])
  const [open, setOpen] = useState(false)
  const [loading, setLoading] = useState(false)

  const refreshCount = useCallback(() => {
    notificationsApi.unreadCount()
      .then(({ data }) => setUnreadCount(data.count))
      .catch(() => {})
  }, [])

  const loadItems = useCallback(async () => {
    setLoading(true)
    try {
      const { data } = await notificationsApi.list()
      setItems(data.notifications)
    } catch {
      toast.error('Could not load notifications')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    refreshCount()
    const onFocus = () => refreshCount()
    window.addEventListener('focus', onFocus)
    const iv = setInterval(refreshCount, 30000)
    return () => {
      window.removeEventListener('focus', onFocus)
      clearInterval(iv)
    }
  }, [refreshCount])

  const openList = async () => {
    setOpen(true)
    await loadItems()
  }

  const markAllRead = async () => {
    try {
      await notificationsApi.markAllRead()
      setUnreadCount(0)
      setItems((prev) => prev.map((n) => ({ ...n, is_read: true, read_at: n.read_at ?? new Date().toISOString() })))
    } catch {
      toast.error('Could not update')
    }
  }

  const markRead = async (n: AppNotification) => {
    if (!n.is_read) {
      setItems((prev) => prev.map((p) => (p.id === n.id ? { ...p, is_read: true } : p)))
      const prev = unreadCount
      setUnreadCount(Math.max(0, prev - 1))
      try {
        await notificationsApi.markRead(n.id)
      } catch {
        setUnreadCount(prev)
      }
    }

    if (n.type === 'support') {
      setOpen(false)
      openFeature(user?.is_support_agent ? 'support-inbox' : 'support')
    }
  }

  return (
    <>
      <button
        onClick={openList}
        aria-label="Notifications"
        className="relative p-2 rounded-full hover:bg-surface-hover text-secondary"
      >
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
          <path d="M13.73 21a2 2 0 0 1-3.46 0" />
        </svg>
        {unreadCount > 0 && (
          <span className="absolute -top-0.5 -right-0.5 w-4.5 h-4.5 min-w-[18px] px-1 bg-coral-400 rounded-full text-white text-[10px] font-bold flex items-center justify-center">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {createPortal(
        <AnimatePresence>
          {open && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 bg-black/70 z-[60] flex items-end lg:items-center lg:p-6"
              onClick={() => setOpen(false)}
            >
              <motion.div
                initial={{ y: 120 }}
                animate={{ y: 0 }}
                exit={{ y: 120 }}
                className="bg-surface-card w-full rounded-t-3xl max-w-sm mx-auto max-h-[80vh] flex flex-col overflow-hidden lg:max-w-md lg:rounded-3xl"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="w-10 h-1 bg-surface-border rounded-full mx-auto mt-3 mb-2" />
                <div className="flex items-center justify-between px-5 py-3 border-b border-surface-border">
                  <h3 className="text-lg font-semibold text-primary">Notifications</h3>
                  {unreadCount > 0 && (
                    <button onClick={markAllRead} className="text-xs font-semibold text-teal-600">
                      Mark all read
                    </button>
                  )}
                </div>

                <div className="flex-1 overflow-y-auto">
                  {loading ? (
                    <p className="text-center py-10 text-secondary text-sm">Loading...</p>
                  ) : items.length === 0 ? (
                    <p className="text-center py-10 text-secondary text-sm">No notifications yet.</p>
                  ) : (
                    <div className="divide-y divide-surface-border">
                      {items.map((n) => (
                        <button
                          key={n.id}
                          onClick={() => markRead(n)}
                          className={`w-full text-left px-5 py-3.5 transition-colors ${n.is_read ? 'bg-transparent' : 'bg-purple-400/10'}`}
                        >
                          <div className="flex items-start gap-2.5">
                            <span className={`mt-1.5 w-2 h-2 rounded-full shrink-0 ${n.is_read ? 'bg-surface-border' : 'bg-purple-400'}`} />
                            <div className="flex-1 min-w-0">
                              <p className="text-sm font-semibold text-primary">{n.title}</p>
                              <p className="text-xs text-secondary mt-0.5 leading-relaxed">{n.message}</p>
                              <p className="text-[10px] text-muted mt-1">{timeAgo(n.created_at)}</p>
                            </div>
                          </div>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>,
        document.body
      )}
    </>
  )
}
