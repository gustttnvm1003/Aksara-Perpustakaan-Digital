import { isSupabaseConfigured, supabaseRest } from './supabase'

export const DAILY_READING_GOAL_MINUTES = 15

export type ReadingProgressItem = {
  userEmail: string
  bookTitle: string
  currentPage: number
  totalPages: number
  percent: number
  lastReadAt: string
}

export type ReadingSessionItem = {
  userEmail: string
  sessionDate: string // YYYY-MM-DD
  minutesRead: number
  pagesRead: number
}

const PROGRESS_KEY = 'aksara_reading_progress_v1'
const SESSIONS_KEY = 'aksara_reading_sessions_v1'

export function toLocalDateKey(date = new Date()): string {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

export function loadReadingProgress(): ReadingProgressItem[] {
  try {
    const raw = localStorage.getItem(PROGRESS_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw) as ReadingProgressItem[]
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

function saveReadingProgress(list: ReadingProgressItem[]) {
  try {
    localStorage.setItem(PROGRESS_KEY, JSON.stringify(list))
  } catch {
    /* ignore */
  }
}

export function loadReadingSessions(): ReadingSessionItem[] {
  try {
    const raw = localStorage.getItem(SESSIONS_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw) as ReadingSessionItem[]
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

function saveReadingSessions(list: ReadingSessionItem[]) {
  try {
    localStorage.setItem(SESSIONS_KEY, JSON.stringify(list))
  } catch {
    /* ignore */
  }
}

export function updateReadingProgressAction(
  current: ReadingProgressItem[],
  params: {
    userEmail: string
    bookTitle: string
    currentPage: number
    totalPages: number
  },
): ReadingProgressItem[] {
  const email = params.userEmail.toLowerCase()
  const total = Math.max(1, params.totalPages)
  const page = Math.max(1, Math.min(total, params.currentPage))
  const percent = Math.round((page / total) * 100)
  const nowIso = new Date().toISOString()

  const filtered = current.filter(
    (p) =>
      !(
        p.userEmail.toLowerCase() === email &&
        p.bookTitle.toLowerCase() === params.bookTitle.toLowerCase()
      ),
  )
  const item: ReadingProgressItem = {
    userEmail: email,
    bookTitle: params.bookTitle,
    currentPage: page,
    totalPages: total,
    percent,
    lastReadAt: nowIso,
  }
  const next = [item, ...filtered]
  saveReadingProgress(next)

  if (isSupabaseConfigured()) {
    void supabaseRest('reading_progress?on_conflict=user_email,book_title', {
      method: 'POST',
      prefer: 'resolution=merge-duplicates,return=minimal',
      body: {
        user_email: email,
        book_title: item.bookTitle,
        current_page: item.currentPage,
        total_pages: item.totalPages,
        percent: item.percent,
        last_read_at: nowIso,
      },
    }).catch(() => undefined)
  }

  return next
}

export function addReadingMinutesAction(
  current: ReadingSessionItem[],
  userEmail: string,
  addMinutes: number,
  addPages = 0,
): ReadingSessionItem[] {
  const email = userEmail.toLowerCase()
  const today = toLocalDateKey()
  const existing = current.find(
    (s) => s.userEmail.toLowerCase() === email && s.sessionDate === today,
  )
  const nextMinutes = Math.min(1440, (existing?.minutesRead || 0) + Math.max(0, addMinutes))
  const nextPages = (existing?.pagesRead || 0) + Math.max(0, addPages)

  const filtered = current.filter(
    (s) => !(s.userEmail.toLowerCase() === email && s.sessionDate === today),
  )
  const updated: ReadingSessionItem = {
    userEmail: email,
    sessionDate: today,
    minutesRead: nextMinutes,
    pagesRead: nextPages,
  }
  const next = [updated, ...filtered]
  saveReadingSessions(next)

  if (isSupabaseConfigured()) {
    void supabaseRest('reading_sessions?on_conflict=user_email,session_date', {
      method: 'POST',
      prefer: 'resolution=merge-duplicates,return=minimal',
      body: {
        user_email: email,
        session_date: today,
        minutes_read: nextMinutes,
        pages_read: nextPages,
        updated_at: new Date().toISOString(),
      },
    }).catch(() => undefined)
  }

  return next
}

export function getLast7DaysStreak(
  sessions: ReadingSessionItem[],
  userEmail: string,
): {
  days: Array<{ dateKey: string; label: string; minutes: number; reachedGoal: boolean; isToday: boolean }>
  todayMinutes: number
  streakCount: number
} {
  const email = userEmail.toLowerCase()
  const byDate = new Map<string, number>()
  for (const s of sessions) {
    if (s.userEmail.toLowerCase() === email) {
      byDate.set(s.sessionDate, s.minutesRead)
    }
  }

  const dayShort = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab']
  const days: Array<{
    dateKey: string
    label: string
    minutes: number
    reachedGoal: boolean
    isToday: boolean
  }> = []

  const now = new Date()
  for (let offset = 6; offset >= 0; offset--) {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - offset)
    const key = toLocalDateKey(d)
    const mins = byDate.get(key) || 0
    days.push({
      dateKey: key,
      label: dayShort[d.getDay()],
      minutes: mins,
      reachedGoal: mins >= DAILY_READING_GOAL_MINUTES,
      isToday: offset === 0,
    })
  }

  const todayMinutes = days[days.length - 1]?.minutes || 0

  // Hitung streak berturut-turut (hari dengan aktivitas baca >= 1 menit, dihitung mundur dari hari ini atau kemarin)
  let streakCount = 0
  for (let offset = 0; offset < 60; offset++) {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - offset)
    const mins = byDate.get(toLocalDateKey(d)) || 0
    if (mins > 0) {
      streakCount++
    } else if (offset === 0) {
      // jika hari ini belum baca, lanjut cek apakah kemarin masih aktif streak
      continue
    } else {
      break
    }
  }

  return { days, todayMinutes, streakCount }
}

type SupabaseProgressRow = {
  user_email: string
  book_title: string
  current_page: number
  total_pages: number
  percent: number
  last_read_at: string
}

type SupabaseSessionRow = {
  user_email: string
  session_date: string
  minutes_read: number
  pages_read: number
}

export async function syncReadingDataFromSupabase(userEmail: string): Promise<{
  progress: ReadingProgressItem[] | null
  sessions: ReadingSessionItem[] | null
}> {
  if (!isSupabaseConfigured() || !userEmail) return { progress: null, sessions: null }
  const enc = encodeURIComponent(userEmail.toLowerCase())
  try {
    const [progRows, sessRows] = await Promise.all([
      supabaseRest<SupabaseProgressRow[]>(
        `reading_progress?select=*&user_email=eq.${enc}&order=last_read_at.desc`,
      ),
      supabaseRest<SupabaseSessionRow[]>(
        `reading_sessions?select=*&user_email=eq.${enc}&order=session_date.desc&limit=60`,
      ),
    ])

    let progress: ReadingProgressItem[] | null = null
    if (Array.isArray(progRows)) {
      progress = progRows.map((r) => ({
        userEmail: r.user_email.toLowerCase(),
        bookTitle: r.book_title,
        currentPage: r.current_page,
        totalPages: r.total_pages,
        percent: r.percent,
        lastReadAt: r.last_read_at,
      }))
      saveReadingProgress(progress)
    }

    let sessions: ReadingSessionItem[] | null = null
    if (Array.isArray(sessRows)) {
      sessions = sessRows.map((r) => ({
        userEmail: r.user_email.toLowerCase(),
        sessionDate: r.session_date,
        minutesRead: r.minutes_read,
        pagesRead: r.pages_read,
      }))
      saveReadingSessions(sessions)
    }

    return { progress, sessions }
  } catch {
    return { progress: null, sessions: null }
  }
}
