import { useEffect } from 'react'
import { Bell, CheckCircle2, Heart, Trash2, UserPlus, XCircle } from 'lucide-react'
import { useNotifications } from '../Data/Notifications.jsx'

// The notification window for guardians and providers. It shows the person's REAL notifications
// (from Data/Notifications.jsx); there is no sample data in here.
//  - open / onClose: show or hide it
//  - userRole: 'Guardian' or 'Provider' (only changes the wording of the empty message)
//  - onOpenItem(notification): called when a notification is clicked, so the page can take the person
//    to the right place (the dashboards use it to switch tab)
// Put this file in src/components/NotificationModal.jsx (it replaces the old one).

const TYPE_STYLES = {
  adoption_request: { icon: UserPlus, tone: 'bg-[#CEA74E]/20 text-[#683B0D]' },
  request_approved: { icon: CheckCircle2, tone: 'bg-green-100 text-green-700' },
  request_declined: { icon: XCircle, tone: 'bg-red-100 text-red-700' },
  favorite_adopted: { icon: Heart, tone: 'bg-[#CEA74E]/20 text-[#683B0D]' },
}
const FALLBACK_STYLE = { icon: Bell, tone: 'bg-[#CACACA]/30 text-[#683B0D]' }

const EMPTY_TEXT = {
  Provider: 'You’ll be told here when a guardian sends an adoption request for one of your pets.',
  Guardian: 'You’ll be told here when a provider answers your request, or when a pet you saved is adopted.',
}

function timeAgo(iso) {
  const seconds = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 1000))
  if (seconds < 60) return 'Just now'
  const minutes = Math.floor(seconds / 60)
  if (minutes < 60) return `${minutes} min ago`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours} hour${hours === 1 ? '' : 's'} ago`
  const days = Math.floor(hours / 24)
  if (days < 7) return `${days} day${days === 1 ? '' : 's'} ago`
  return new Date(iso).toLocaleDateString(undefined, { dateStyle: 'medium' })
}

export default function NotificationModal({ open, onClose, userRole = 'Guardian', onOpenItem }) {
  const { items, unreadCount, loaded, markRead, markAllRead, remove, clearAll } = useNotifications()

  useEffect(() => {
    if (!open) return undefined
    const onKeyDown = (event) => {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [open, onClose])

  if (!open) return null

  const openItem = (item) => {
    markRead([item.id])
    if (onOpenItem) onOpenItem(item)
  }

  return (
    <div
      className="fixed inset-0 z-[100] flex items-start justify-end bg-black/30 p-4 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="notifications-title"
      onClick={onClose}
    >
      <div
        className="mt-14 flex max-h-[80vh] w-full max-w-md flex-col overflow-hidden rounded-[32px] bg-white shadow-2xl ring-1 ring-black/10"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 border-b border-[#CACACA] px-6 py-5">
          <div>
            <h2 id="notifications-title" className="text-xl font-semibold text-[#683B0D]">Notifications</h2>
            <p className="mt-1 text-xs text-[#989797]">
              {unreadCount > 0 ? `${unreadCount} unread` : 'You’re all caught up'}
            </p>
          </div>
          <div className="flex items-center gap-2">
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={markAllRead}
                className="rounded-full border border-[#CACACA] px-3 py-1.5 text-xs font-semibold text-[#683B0D] transition hover:border-[#683B0D]"
              >
                Mark all as read
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close notifications"
              className="rounded-full px-3 py-1.5 text-xs font-semibold text-[#989797] transition hover:bg-[#CACACA]/30 hover:text-[#683B0D]"
            >
              Close
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto">
          {!loaded && <p className="px-6 py-10 text-center text-sm text-[#989797]">Loading…</p>}

          {loaded && items.length === 0 && (
            <div className="px-6 py-10 text-center">
              <Bell className="mx-auto h-8 w-8 text-[#CACACA]" />
              <p className="mt-3 text-sm font-semibold text-[#683B0D]">No notifications yet</p>
              <p className="mt-1 text-sm text-[#989797]">{EMPTY_TEXT[userRole] || EMPTY_TEXT.Guardian}</p>
            </div>
          )}

          {items.length > 0 && (
            <ul className="divide-y divide-[#CACACA]/60">
              {items.map((item) => {
                const { icon: Icon, tone } = TYPE_STYLES[item.type] || FALLBACK_STYLE
                return (
                  <li key={item.id} className={item.read ? 'bg-white' : 'bg-[#CEA74E]/10'}>
                    <div className="flex items-start gap-3 px-6 py-4">
                      <button
                        type="button"
                        onClick={() => openItem(item)}
                        className="flex min-w-0 flex-1 items-start gap-3 text-left"
                      >
                        <span className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${tone}`}>
                          <Icon className="h-4 w-4" />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="flex items-center gap-2">
                            <span className={`text-sm text-[#683B0D] ${item.read ? 'font-medium' : 'font-bold'}`}>{item.title}</span>
                            {!item.read && <span className="h-2 w-2 shrink-0 rounded-full bg-[#CEA74E]" aria-label="Unread" />}
                          </span>
                          {item.body && <span className="mt-1 block text-sm text-[#989797]">{item.body}</span>}
                          <span className="mt-1 block text-xs text-[#989797]">{timeAgo(item.createdAt)}</span>
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => remove(item.id)}
                        aria-label="Delete notification"
                        className="rounded-full p-2 text-[#989797] transition hover:bg-red-50 hover:text-red-600"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </li>
                )
              })}
            </ul>
          )}
        </div>

        {items.length > 0 && (
          <div className="border-t border-[#CACACA] px-6 py-3 text-right">
            <button
              type="button"
              onClick={() => {
                if (window.confirm('Delete all your notifications?')) clearAll()
              }}
              className="text-xs font-semibold text-[#989797] underline-offset-2 hover:text-red-600 hover:underline"
            >
              Clear all
            </button>
          </div>
        )}
      </div>
    </div>
  )
}