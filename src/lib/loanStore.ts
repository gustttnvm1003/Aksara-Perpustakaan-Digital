import { isSupabaseConfigured, supabaseRest } from './supabase'

export type EffectiveLoanStatus = 'dipinjam' | 'dikembalikan' | 'terlambat'

export type BookLoanItem = {
  id: string
  bookTitle: string
  bookAuthor: string
  bookCategory: string
  bookColor: string
  borrowerEmail: string
  borrowerName: string
  borrowedAt: string
  dueAt: string
  returnedAt: string | null
  extendedCount: number
  status: 'dipinjam' | 'dikembalikan'
}

const LOANS_STORAGE_KEY = 'aksara_book_loans_v1'
export const DEFAULT_LOAN_DAYS = 7
export const MAX_ACTIVE_LOANS_PER_MEMBER = 5
export const MAX_EXTENSIONS = 2
export const FINE_PER_DAY_IDR = 2000

export function getOverdueDays(loan: BookLoanItem): number {
  const refMs =
    loan.status === 'dikembalikan' && loan.returnedAt
      ? new Date(loan.returnedAt).getTime()
      : Date.now()
  const dueMs = new Date(loan.dueAt).getTime()
  if (refMs <= dueMs) return 0
  return Math.ceil((refMs - dueMs) / (24 * 60 * 60 * 1000))
}

export function getLoanFine(loan: BookLoanItem): number {
  return getOverdueDays(loan) * FINE_PER_DAY_IDR
}

export function formatRupiah(amount: number): string {
  return `Rp ${amount.toLocaleString('id-ID')}`
}

function offsetDaysIso(days: number): string {
  return new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString()
}

export const INITIAL_LOANS: BookLoanItem[] = [
  {
    id: 'loan-seed-1',
    bookTitle: 'Laut Bercerita',
    bookAuthor: 'Leila S. Chudori',
    bookCategory: 'Fiksi',
    bookColor: 'sea',
    borrowerEmail: 'aditya@aksara.id',
    borrowerName: 'Aditya Pratama',
    borrowedAt: offsetDaysIso(-3),
    dueAt: offsetDaysIso(4),
    returnedAt: null,
    extendedCount: 0,
    status: 'dipinjam',
  },
  {
    id: 'loan-seed-2',
    bookTitle: 'Atomic Habits',
    bookAuthor: 'James Clear',
    bookCategory: 'Pengembangan Diri',
    bookColor: 'atomic',
    borrowerEmail: 'aditya@aksara.id',
    borrowerName: 'Aditya Pratama',
    borrowedAt: offsetDaysIso(-5),
    dueAt: offsetDaysIso(2),
    returnedAt: null,
    extendedCount: 0,
    status: 'dipinjam',
  },
  {
    id: 'loan-seed-3',
    bookTitle: 'Filosofi Teras',
    bookAuthor: 'Henry Manampiring',
    bookCategory: 'Filsafat',
    bookColor: 'filosofi',
    borrowerEmail: 'aditya@aksara.id',
    borrowerName: 'Aditya Pratama',
    borrowedAt: offsetDaysIso(-18),
    dueAt: offsetDaysIso(-11),
    returnedAt: offsetDaysIso(-12),
    extendedCount: 0,
    status: 'dikembalikan',
  },
  {
    id: 'loan-seed-4',
    bookTitle: 'Sapiens',
    bookAuthor: 'Yuval Noah Harari',
    bookCategory: 'Sejarah',
    bookColor: 'sapiens',
    borrowerEmail: 'nadia.putri@aksara.id',
    borrowerName: 'Nadia Putri Maharani',
    borrowedAt: offsetDaysIso(-2),
    dueAt: offsetDaysIso(5),
    returnedAt: null,
    extendedCount: 0,
    status: 'dipinjam',
  },
  {
    id: 'loan-seed-5',
    bookTitle: 'Clean Code',
    bookAuthor: 'Robert C. Martin',
    bookCategory: 'Teknologi',
    bookColor: 'code',
    borrowerEmail: 'rizky.akbar@aksara.id',
    borrowerName: 'Rizky Akbar Ramadhan',
    borrowedAt: offsetDaysIso(-10),
    dueAt: offsetDaysIso(-3),
    returnedAt: null,
    extendedCount: 0,
    status: 'dipinjam',
  },
]

export function getEffectiveLoanStatus(loan: BookLoanItem): EffectiveLoanStatus {
  if (loan.status === 'dikembalikan' || loan.returnedAt) return 'dikembalikan'
  if (new Date(loan.dueAt).getTime() < Date.now()) return 'terlambat'
  return 'dipinjam'
}

export function getDaysRemaining(dueAt: string): number {
  const diffMs = new Date(dueAt).getTime() - Date.now()
  return Math.ceil(diffMs / (24 * 60 * 60 * 1000))
}

export function loadLoans(): BookLoanItem[] {
  try {
    const raw = localStorage.getItem(LOANS_STORAGE_KEY)
    if (!raw) {
      localStorage.setItem(LOANS_STORAGE_KEY, JSON.stringify(INITIAL_LOANS))
      return INITIAL_LOANS
    }
    const parsed = JSON.parse(raw) as BookLoanItem[]
    if (!Array.isArray(parsed)) return INITIAL_LOANS
    return parsed
  } catch {
    return INITIAL_LOANS
  }
}

export function saveLoans(list: BookLoanItem[]): void {
  try {
    localStorage.setItem(LOANS_STORAGE_KEY, JSON.stringify(list))
  } catch {
    /* ignore */
  }
}

export function resetLoansToDefault(): BookLoanItem[] {
  saveLoans(INITIAL_LOANS)
  return INITIAL_LOANS
}

export function borrowBookAction(
  currentLoans: BookLoanItem[],
  params: {
    bookTitle: string
    bookAuthor: string
    bookCategory: string
    bookColor: string
    borrowerEmail: string
    borrowerName: string
    durationDays?: number
  },
): { ok: true; loan: BookLoanItem; list: BookLoanItem[] } | { ok: false; error: string } {
  const email = params.borrowerEmail.toLowerCase()
  const activeByUser = currentLoans.filter(
    (l) => l.borrowerEmail.toLowerCase() === email && l.status === 'dipinjam',
  )

  if (
    activeByUser.some(
      (l) => l.bookTitle.toLowerCase() === params.bookTitle.toLowerCase(),
    )
  ) {
    return { ok: false, error: 'Buku ini sedang kamu pinjam.' }
  }

  if (activeByUser.length >= MAX_ACTIVE_LOANS_PER_MEMBER) {
    return {
      ok: false,
      error: `Maksimal ${MAX_ACTIVE_LOANS_PER_MEMBER} buku dapat dipinjam bersamaan. Kembalikan salah satu buku terlebih dahulu.`,
    }
  }

  const days = params.durationDays || DEFAULT_LOAN_DAYS
  const now = new Date()
  const due = new Date(now.getTime() + days * 24 * 60 * 60 * 1000)

  const loan: BookLoanItem = {
    id: `loan-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    bookTitle: params.bookTitle,
    bookAuthor: params.bookAuthor,
    bookCategory: params.bookCategory,
    bookColor: params.bookColor,
    borrowerEmail: email,
    borrowerName: params.borrowerName,
    borrowedAt: now.toISOString(),
    dueAt: due.toISOString(),
    returnedAt: null,
    extendedCount: 0,
    status: 'dipinjam',
  }

  const next = [loan, ...currentLoans]
  saveLoans(next)
  void pushLoanToSupabase(loan)
  return { ok: true, loan, list: next }
}

export function returnLoanAction(
  currentLoans: BookLoanItem[],
  loanId: string,
): BookLoanItem[] {
  const nowIso = new Date().toISOString()
  let target: BookLoanItem | undefined
  const next = currentLoans.map((l) => {
    if (l.id !== loanId) return l
    target = {
      ...l,
      status: 'dikembalikan',
      returnedAt: nowIso,
    }
    return target
  })
  saveLoans(next)
  if (target) void pushLoanToSupabase(target)
  return next
}

export function extendLoanAction(
  currentLoans: BookLoanItem[],
  loanId: string,
): { ok: true; list: BookLoanItem[] } | { ok: false; error: string } {
  const existing = currentLoans.find((l) => l.id === loanId)
  if (!existing) return { ok: false, error: 'Data pinjaman tidak ditemukan.' }
  if (existing.status === 'dikembalikan') {
    return { ok: false, error: 'Buku sudah dikembalikan.' }
  }
  if (existing.extendedCount >= MAX_EXTENSIONS) {
    return {
      ok: false,
      error: `Perpanjangan maksimal ${MAX_EXTENSIONS} kali per peminjaman.`,
    }
  }

  const baseMs = Math.max(Date.now(), new Date(existing.dueAt).getTime())
  const nextDueIso = new Date(baseMs + DEFAULT_LOAN_DAYS * 24 * 60 * 60 * 1000).toISOString()
  const updated: BookLoanItem = {
    ...existing,
    dueAt: nextDueIso,
    extendedCount: existing.extendedCount + 1,
  }

  const next = currentLoans.map((l) => (l.id === loanId ? updated : l))
  saveLoans(next)
  void pushLoanToSupabase(updated)
  return { ok: true, list: next }
}

type SupabaseLoanRow = {
  id: string
  book_title: string
  book_author: string
  book_category: string
  book_color: string
  borrower_email: string
  borrower_name: string
  borrowed_at: string
  due_at: string
  returned_at: string | null
  extended_count: number
  status: 'dipinjam' | 'dikembalikan' | 'terlambat'
}

async function pushLoanToSupabase(loan: BookLoanItem): Promise<void> {
  if (!isSupabaseConfigured()) return
  try {
    await supabaseRest('book_loans?on_conflict=id', {
      method: 'POST',
      prefer: 'resolution=merge-duplicates,return=minimal',
      body: {
        id: loan.id,
        book_title: loan.bookTitle,
        book_author: loan.bookAuthor,
        book_category: loan.bookCategory,
        book_color: loan.bookColor,
        borrower_email: loan.borrowerEmail.toLowerCase(),
        borrower_name: loan.borrowerName,
        borrowed_at: loan.borrowedAt,
        due_at: loan.dueAt,
        returned_at: loan.returnedAt,
        extended_count: loan.extendedCount,
        status: getEffectiveLoanStatus(loan),
      },
    })
  } catch {
    /* fallback lokal */
  }
}

export async function syncLoansFromSupabase(): Promise<BookLoanItem[] | null> {
  if (!isSupabaseConfigured()) return null
  try {
    const rows = await supabaseRest<SupabaseLoanRow[]>(
      'book_loans?select=*&order=borrowed_at.desc',
    )
    if (!Array.isArray(rows) || rows.length === 0) return null

    const mapped: BookLoanItem[] = rows.map((r) => ({
      id: r.id,
      bookTitle: r.book_title,
      bookAuthor: r.book_author,
      bookCategory: r.book_category || 'Fiksi',
      bookColor: r.book_color || 'sea',
      borrowerEmail: r.borrower_email.toLowerCase(),
      borrowerName: r.borrower_name,
      borrowedAt: r.borrowed_at,
      dueAt: r.due_at,
      returnedAt: r.returned_at,
      extendedCount: r.extended_count || 0,
      status: r.status === 'dikembalikan' || r.returned_at ? 'dikembalikan' : 'dipinjam',
    }))
    saveLoans(mapped)
    return mapped
  } catch {
    return null
  }
}
