import { isSupabaseConfigured, supabaseRest } from './supabase'

export type ReservationStatus = 'menunggu' | 'tersedia' | 'selesai' | 'dibatalkan'

export type BookReservation = {
  id: string
  bookTitle: string
  bookAuthor: string
  bookCategory: string
  memberEmail: string
  memberName: string
  status: ReservationStatus
  createdAt: string
  notifiedAt: string | null
}

const RESERVATIONS_KEY = 'aksara_book_reservations_v1'

export function loadReservations(): BookReservation[] {
  try {
    const raw = localStorage.getItem(RESERVATIONS_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw) as BookReservation[]
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

function saveReservations(list: BookReservation[]) {
  try {
    localStorage.setItem(RESERVATIONS_KEY, JSON.stringify(list))
  } catch {
    /* ignore */
  }
}

async function pushReservationToSupabase(item: BookReservation) {
  if (!isSupabaseConfigured()) return
  try {
    await supabaseRest('book_reservations?on_conflict=id', {
      method: 'POST',
      prefer: 'resolution=merge-duplicates,return=minimal',
      body: {
        id: item.id,
        book_title: item.bookTitle,
        book_author: item.bookAuthor,
        book_category: item.bookCategory,
        member_email: item.memberEmail.toLowerCase(),
        member_name: item.memberName,
        status: item.status,
        created_at: item.createdAt,
        notified_at: item.notifiedAt,
      },
    })
  } catch {
    /* fallback lokal */
  }
}

export function createReservationAction(
  current: BookReservation[],
  params: {
    bookTitle: string
    bookAuthor: string
    bookCategory: string
    memberEmail: string
    memberName: string
  },
): { ok: true; list: BookReservation[]; item: BookReservation } | { ok: false; error: string } {
  const email = params.memberEmail.toLowerCase()
  const existing = current.find(
    (r) =>
      r.memberEmail.toLowerCase() === email &&
      r.bookTitle.toLowerCase() === params.bookTitle.toLowerCase() &&
      (r.status === 'menunggu' || r.status === 'tersedia'),
  )
  if (existing) {
    return { ok: false, error: 'Kamu sudah berada di antrean reservasi buku ini.' }
  }

  const item: BookReservation = {
    id: `res-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    bookTitle: params.bookTitle,
    bookAuthor: params.bookAuthor,
    bookCategory: params.bookCategory,
    memberEmail: email,
    memberName: params.memberName,
    status: 'menunggu',
    createdAt: new Date().toISOString(),
    notifiedAt: null,
  }
  const next = [...current, item]
  saveReservations(next)
  void pushReservationToSupabase(item)
  return { ok: true, list: next, item }
}

export function updateReservationStatusAction(
  current: BookReservation[],
  id: string,
  status: ReservationStatus,
): BookReservation[] {
  let target: BookReservation | undefined
  const next = current.map((r) => {
    if (r.id !== id) return r
    target = {
      ...r,
      status,
      notifiedAt: status === 'tersedia' ? new Date().toISOString() : r.notifiedAt,
    }
    return target
  })
  saveReservations(next)
  if (target) void pushReservationToSupabase(target)
  return next
}

/** Saat buku dikembalikan, promosikan antrean 'menunggu' paling awal menjadi 'tersedia' */
export function promoteNextInWaitlist(
  current: BookReservation[],
  bookTitle: string,
): { list: BookReservation[]; promoted: BookReservation | null } {
  const key = bookTitle.toLowerCase()
  const waiting = current
    .filter((r) => r.bookTitle.toLowerCase() === key && r.status === 'menunggu')
    .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime())

  if (waiting.length === 0) return { list: current, promoted: null }
  const first = waiting[0]
  const next = updateReservationStatusAction(current, first.id, 'tersedia')
  const updated = next.find((r) => r.id === first.id) || null
  return { list: next, promoted: updated }
}

type SupabaseReservationRow = {
  id: string
  book_title: string
  book_author: string
  book_category: string
  member_email: string
  member_name: string
  status: ReservationStatus
  created_at: string
  notified_at: string | null
}

export async function syncReservationsFromSupabase(): Promise<BookReservation[] | null> {
  if (!isSupabaseConfigured()) return null
  try {
    const rows = await supabaseRest<SupabaseReservationRow[]>(
      'book_reservations?select=*&order=created_at.asc',
    )
    if (!Array.isArray(rows)) return null
    const mapped: BookReservation[] = rows.map((r) => ({
      id: r.id,
      bookTitle: r.book_title,
      bookAuthor: r.book_author,
      bookCategory: r.book_category,
      memberEmail: r.member_email.toLowerCase(),
      memberName: r.member_name,
      status: r.status,
      createdAt: r.created_at,
      notifiedAt: r.notified_at,
    }))
    saveReservations(mapped)
    return mapped
  } catch {
    return null
  }
}
