/**
 * Klien REST API Buku — menghubungkan Front-End React ke Back-End Express + MongoDB
 * menggunakan Fetch API standar (GET, POST, PUT, DELETE /api/books).
 */

export type BookApiRecord = {
  id?: string
  title: string
  author: string
  category: string
  color: string
  label: string
  sub: string
  tag: string
  synopsis: string
  totalCopies?: number
  coverImage?: string
  pdfUrl?: string
  ebookContent?: string
}

const IS_LOCAL_HOST =
  typeof window !== 'undefined' &&
  (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1')

const ENV_API = (import.meta.env.VITE_API_URL || '').trim().replace(/\/+$/, '')

// Di lokal: arahkan ke Express server (default http://localhost:4000).
// Di production (Vercel): gunakan relative path '/api/books' (Vercel Serverless + MongoDB).
const API_BASE = IS_LOCAL_HOST
  ? ENV_API || 'http://localhost:4000'
  : ENV_API && !/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(ENV_API)
    ? ENV_API
    : ''

async function requestWithTimeout(url: string, init?: RequestInit, timeoutMs = 6000): Promise<Response> {
  const controller = new AbortController()
  const timer = window.setTimeout(() => controller.abort(), timeoutMs)
  try {
    return await fetch(url, { ...init, signal: controller.signal })
  } finally {
    window.clearTimeout(timer)
  }
}

/** READ: Mengambil seluruh katalog buku dari Express + MongoDB */
export async function fetchBooksFromApi(): Promise<BookApiRecord[] | null> {
  try {
    const res = await requestWithTimeout(`${API_BASE}/api/books`, {
      method: 'GET',
      headers: { Accept: 'application/json' },
    })
    if (!res.ok) return null
    const json = (await res.json().catch(() => null)) as { ok?: boolean; data?: BookApiRecord[] } | null
    if (!json?.ok || !Array.isArray(json.data)) return null
    return json.data
  } catch {
    return null
  }
}

/** CREATE: Menambahkan buku baru ke Express + MongoDB */
export async function createBookViaApi(payload: BookApiRecord): Promise<BookApiRecord | null> {
  try {
    const res = await requestWithTimeout(`${API_BASE}/api/books`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(payload),
    })
    if (!res.ok) return null
    const json = (await res.json().catch(() => null)) as { ok?: boolean; data?: BookApiRecord } | null
    return json?.ok && json.data ? json.data : null
  } catch {
    return null
  }
}

/** UPDATE: Memperbarui data buku di Express + MongoDB berdasarkan ID atau judul lama */
export async function updateBookViaApi(
  idOrOriginalTitle: string,
  payload: BookApiRecord,
): Promise<BookApiRecord | null> {
  try {
    const encoded = encodeURIComponent(idOrOriginalTitle)
    const res = await requestWithTimeout(`${API_BASE}/api/books/${encoded}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(payload),
    })
    if (!res.ok) return null
    const json = (await res.json().catch(() => null)) as { ok?: boolean; data?: BookApiRecord } | null
    return json?.ok && json.data ? json.data : null
  } catch {
    return null
  }
}

/** DELETE: Menghapus buku dari Express + MongoDB berdasarkan ID atau judul */
export async function deleteBookViaApi(idOrTitle: string): Promise<boolean> {
  try {
    const encoded = encodeURIComponent(idOrTitle)
    const res = await requestWithTimeout(`${API_BASE}/api/books/${encoded}`, {
      method: 'DELETE',
      headers: { Accept: 'application/json' },
    })
    if (!res.ok) return false
    const json = (await res.json().catch(() => null)) as { ok?: boolean } | null
    return Boolean(json?.ok)
  } catch {
    return false
  }
}
