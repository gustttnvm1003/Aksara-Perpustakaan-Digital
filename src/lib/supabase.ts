/**
 * Klien REST ringan untuk Supabase (PostgREST) tanpa dependensi eksternal tambahan.
 * Aktif otomatis bila VITE_SUPABASE_URL dan VITE_SUPABASE_ANON_KEY diisi pada file .env.
 */

const RAW_URL = (import.meta.env.VITE_SUPABASE_URL || '').trim().replace(/\/+$/, '')
const RAW_KEY = (import.meta.env.VITE_SUPABASE_ANON_KEY || '').trim()

export function isSupabaseConfigured(): boolean {
  if (!RAW_URL || !RAW_KEY) return false
  if (RAW_URL.includes('YOUR_PROJECT_ID') || RAW_KEY.includes('YOUR_SUPABASE_ANON')) return false
  return /^https?:\/\//i.test(RAW_URL)
}

export function getSupabaseUrl(): string {
  return RAW_URL
}

type RestOptions = {
  method?: 'GET' | 'POST' | 'PATCH' | 'DELETE'
  body?: unknown
  prefer?: string
}

export async function supabaseRest<T = unknown>(
  pathWithQuery: string,
  options: RestOptions = {},
): Promise<T> {
  if (!isSupabaseConfigured()) {
    throw new Error('Supabase belum dikonfigurasi pada file .env')
  }

  const headers: Record<string, string> = {
    apikey: RAW_KEY,
    Authorization: `Bearer ${RAW_KEY}`,
    'Content-Type': 'application/json',
  }
  if (options.prefer) {
    headers.Prefer = options.prefer
  }

  const res = await fetch(`${RAW_URL}/rest/v1/${pathWithQuery}`, {
    method: options.method || 'GET',
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  })

  if (!res.ok) {
    const errBody = await res.json().catch(() => ({}))
    const msg =
      (errBody as { message?: string; error?: string }).message ||
      (errBody as { error?: string }).error ||
      `Supabase HTTP ${res.status}`
    throw new Error(msg)
  }

  if (res.status === 204) return undefined as T
  const text = await res.text()
  if (!text) return undefined as T
  return JSON.parse(text) as T
}

export type SupabaseBookRow = {
  title: string
  author: string
  category: string
  color: string
  label: string
  sub: string
  tag: string
  synopsis: string
  total_copies?: number
  cover_image?: string | null
  pdf_url?: string | null
  ebook_content?: string | null
}

export async function fetchBooksFromSupabase(): Promise<SupabaseBookRow[] | null> {
  if (!isSupabaseConfigured()) return null
  try {
    return await supabaseRest<SupabaseBookRow[]>('books?select=*&order=created_at.asc')
  } catch {
    return null
  }
}

export async function upsertBookToSupabase(book: SupabaseBookRow): Promise<void> {
  if (!isSupabaseConfigured()) return
  try {
    await supabaseRest('books?on_conflict=title', {
      method: 'POST',
      prefer: 'resolution=merge-duplicates,return=minimal',
      body: {
        ...book,
        updated_at: new Date().toISOString(),
      },
    })
  } catch {
    /* fallback lokal tetap berjalan */
  }
}

export async function updateBookInSupabase(
  originalTitle: string,
  book: SupabaseBookRow,
): Promise<void> {
  if (!isSupabaseConfigured()) return
  try {
    const encoded = encodeURIComponent(originalTitle)
    await supabaseRest(`books?title=eq.${encoded}`, {
      method: 'PATCH',
      prefer: 'return=minimal',
      body: {
        ...book,
        updated_at: new Date().toISOString(),
      },
    })
  } catch {
    /* fallback lokal */
  }
}

export async function deleteBookFromSupabase(title: string): Promise<void> {
  if (!isSupabaseConfigured()) return
  try {
    const encoded = encodeURIComponent(title)
    await supabaseRest(`books?title=eq.${encoded}`, {
      method: 'DELETE',
    })
  } catch {
    /* fallback lokal */
  }
}

export async function fetchSavedBooksFromSupabase(email: string): Promise<string[] | null> {
  if (!isSupabaseConfigured() || !email) return null
  try {
    const encoded = encodeURIComponent(email.toLowerCase())
    const rows = await supabaseRest<Array<{ book_title: string }>>(
      `saved_books?select=book_title&user_email=eq.${encoded}&order=saved_at.desc`,
    )
    return Array.isArray(rows) ? rows.map((r) => r.book_title) : null
  } catch {
    return null
  }
}

export async function toggleSavedBookInSupabase(
  email: string,
  bookTitle: string,
  shouldSave: boolean,
): Promise<void> {
  if (!isSupabaseConfigured() || !email) return
  try {
    if (shouldSave) {
      await supabaseRest('saved_books?on_conflict=user_email,book_title', {
        method: 'POST',
        prefer: 'resolution=merge-duplicates,return=minimal',
        body: {
          user_email: email.toLowerCase(),
          book_title: bookTitle,
        },
      })
    } else {
      const encEmail = encodeURIComponent(email.toLowerCase())
      const encTitle = encodeURIComponent(bookTitle)
      await supabaseRest(`saved_books?user_email=eq.${encEmail}&book_title=eq.${encTitle}`, {
        method: 'DELETE',
      })
    }
  } catch {
    /* fallback lokal tetap berjalan */
  }
}
