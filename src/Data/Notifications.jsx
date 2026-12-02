// Notifications for the signed-in person (provider or guardian).
//
// The notifications live in the Supabase `notifications` table (see notifications_setup.sql). Database
// triggers create them; this file only READS them, marks them read and deletes them.
//
// One shared copy of the list is kept for the whole app, so the bell badge on a dashboard and the
// notification window show the same thing and the list is only fetched once, not once per component.
// It refreshes when the page is focused, every 20 seconds, and straight away when Supabase pushes a
// change (realtime).
//
// Put this file in src/Data/Notifications.jsx.
import { useEffect, useReducer } from 'react'
import { isSupabaseConfigured, supabase } from '../lib/supabaseClient.js'
import { getCurrentUser } from './Accounts.jsx'

const POLL_MS = 20000
const LIMIT = 50
const COLUMNS = 'id, type, title, body, pet_id, request_id, read_at, created_at'
// "The table does not exist" (the SQL has not been run yet): stop asking instead of failing every 20 seconds.
const MISSING_TABLE_CODES = new Set(['42P01', 'PGRST205'])

let state = { userId: null, items: [], loaded: false }
let tableMissing = false
let subscribers = 0
let timer = null
let channel = null
let channelUser = null
const listeners = new Set()

const emit = () => listeners.forEach((listener) => listener())

function setState(patch) {
  state = { ...state, ...patch }
  emit()
}

function toItem(row) {
  return {
    id: row.id,
    type: row.type,
    title: row.title,
    body: row.body || '',
    petId: row.pet_id || null,
    requestId: row.request_id || null,
    read: Boolean(row.read_at),
    createdAt: row.created_at,
  }
}

function closeChannel() {
  if (!channel) return
  try {
    supabase.removeChannel(channel)
  } catch {
    // nothing to clean up
  }
  channel = null
  channelUser = null
}

// Listens for changes to this person's notifications so a new one appears without waiting for the next check.
function ensureChannel(userId) {
  if (channel && channelUser === userId) return
  closeChannel()
  try {
    channel = supabase
      .channel(`notifications-${userId}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'notifications', filter: `user_id=eq.${userId}` },
        () => {
          refreshNotifications()
        }
      )
      .subscribe()
    channelUser = userId
  } catch (error) {
    console.warn('Live notifications are unavailable; checking every few seconds instead.', error)
  }
}

/** Re-reads the list from Supabase. Never throws. */
export async function refreshNotifications() {
  const user = getCurrentUser()
  if (!isSupabaseConfigured || !user) {
    if (state.userId || state.items.length > 0 || !state.loaded) setState({ userId: null, items: [], loaded: true })
    return
  }
  if (tableMissing) return
  try {
    const { data, error } = await supabase
      .from('notifications')
      .select(COLUMNS)
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
      .limit(LIMIT)
    if (error) throw error
    setState({ userId: user.id, items: (data || []).map(toItem), loaded: true })
    ensureChannel(user.id)
  } catch (error) {
    if (MISSING_TABLE_CODES.has(error?.code)) {
      tableMissing = true
      console.warn('The notifications table does not exist yet. Run notifications_setup.sql in the Supabase SQL editor.')
    } else {
      console.error('Could not load notifications', error)
    }
    setState({ loaded: true })
  }
}

/** Marks the given notifications as read (shown straight away, then saved). */
export async function markNotificationsRead(ids) {
  const user = getCurrentUser()
  const wanted = new Set(ids)
  const unread = state.items.filter((item) => wanted.has(item.id) && !item.read).map((item) => item.id)
  if (!user || unread.length === 0) return
  setState({ items: state.items.map((item) => (unread.includes(item.id) ? { ...item, read: true } : item)) })
  const { error } = await supabase
    .from('notifications')
    .update({ read_at: new Date().toISOString() })
    .in('id', unread)
    .eq('user_id', user.id)
    .is('read_at', null)
  if (error) {
    console.error('Could not mark notifications as read', error)
    refreshNotifications()
  }
}

export const markAllNotificationsRead = () =>
  markNotificationsRead(state.items.filter((item) => !item.read).map((item) => item.id))

/** Deletes one notification. */
export async function removeNotification(id) {
  const user = getCurrentUser()
  if (!user) return
  setState({ items: state.items.filter((item) => item.id !== id) })
  const { error } = await supabase.from('notifications').delete().eq('id', id).eq('user_id', user.id)
  if (error) {
    console.error('Could not delete the notification', error)
    refreshNotifications()
  }
}

/** Deletes every notification of the signed-in person. */
export async function clearNotifications() {
  const user = getCurrentUser()
  if (!user) return
  setState({ items: [] })
  const { error } = await supabase.from('notifications').delete().eq('user_id', user.id)
  if (error) {
    console.error('Could not clear the notifications', error)
    refreshNotifications()
  }
}

/** For debugging in the browser console: the current shared list. */
export const getNotificationsSnapshot = () => state

const onFocus = () => {
  refreshNotifications()
}

// The checking starts when the first component needs the list and stops when the last one goes away.
function acquire() {
  subscribers += 1
  if (subscribers > 1) return
  refreshNotifications()
  timer = setInterval(() => {
    if (!document.hidden) refreshNotifications()
  }, POLL_MS)
  window.addEventListener('focus', onFocus)
}

function release() {
  subscribers = Math.max(0, subscribers - 1)
  if (subscribers > 0) return
  clearInterval(timer)
  timer = null
  window.removeEventListener('focus', onFocus)
  closeChannel()
}

/**
 * The signed-in person's notifications, newest first.
 * Returns { items, unreadCount, loaded, markRead, markAllRead, remove, clearAll, refresh }.
 */
export function useNotifications() {
  const [, rerender] = useReducer((count) => count + 1, 0)
  useEffect(() => {
    listeners.add(rerender)
    acquire()
    return () => {
      listeners.delete(rerender)
      release()
    }
  }, [])

  // Never show somebody else's list after logging out and in as another account.
  const user = getCurrentUser()
  const items = user && state.userId === user.id ? state.items : []
  return {
    items,
    unreadCount: items.filter((item) => !item.read).length,
    loaded: state.loaded,
    markRead: markNotificationsRead,
    markAllRead: markAllNotificationsRead,
    remove: removeNotification,
    clearAll: clearNotifications,
    refresh: refreshNotifications,
  }
}