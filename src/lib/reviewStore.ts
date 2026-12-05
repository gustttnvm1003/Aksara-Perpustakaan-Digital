import { isSupabaseConfigured, supabaseRest } from './supabase'

export type BookReview = {
  id: string
  bookTitle: string
  reviewerEmail: string
  reviewerName: string
  rating: number
  comment: string
  createdAt: string
}

const REVIEWS_KEY = 'aksara_book_reviews_v1'

function daysAgo(d: number): string {
  return new Date(Date.now() - d * 24 * 60 * 60 * 1000).toISOString()
}

const INITIAL_REVIEWS: BookReview[] = [
  {
    id: 'rev-1',
    bookTitle: 'Laut Bercerita',
    reviewerEmail: 'aditya@aksara.id',
    reviewerName: 'Aditya Pratama',
    rating: 5,
    comment:
      'Novel sejarah yang sangat menyentuh. Gaya bertutur Leila S. Chudori membuat setiap bab terasa hidup dan emosional.',
    createdAt: daysAgo(10),
  },
  {
    id: 'rev-2',
    bookTitle: 'Laut Bercerita',
    reviewerEmail: 'nadia.putri@aksara.id',
    reviewerName: 'Nadia Putri Maharani',
    rating: 5,
    comment: 'Wajib baca! Perspektif keluarga yang ditinggalkan di bagian kedua benar-benar menggugah.',
    createdAt: daysAgo(6),
  },
  {
    id: 'rev-3',
    bookTitle: 'Atomic Habits',
    reviewerEmail: 'aditya@aksara.id',
    reviewerName: 'Aditya Pratama',
    rating: 5,
    comment: 'Sangat praktis diterapkan sehari-hari. Konsep perubahan 1% setiap hari sangat mudah diikuti.',
    createdAt: daysAgo(4),
  },
  {
    id: 'rev-4',
    bookTitle: 'Atomic Habits',
    reviewerEmail: 'rizky.akbar@aksara.id',
    reviewerName: 'Rizky Akbar Ramadhan',
    rating: 4,
    comment: 'Struktur bukunya rapi dan penuh studi kasus nyata untuk membangun kebiasaan belajar.',
    createdAt: daysAgo(8),
  },
  {
    id: 'rev-5',
    bookTitle: 'Filosofi Teras',
    reviewerEmail: 'aditya@aksara.id',
    reviewerName: 'Aditya Pratama',
    rating: 5,
    comment: 'Bahasa ringan dan relevan dengan kehidupan anak muda Indonesia. Sangat membantu mengelola kecemasan.',
    createdAt: daysAgo(12),
  },
  {
    id: 'rev-6',
    bookTitle: 'Sapiens',
    reviewerEmail: 'nadia.putri@aksara.id',
    reviewerName: 'Nadia Putri Maharani',
    rating: 5,
    comment: 'Membuka wawasan luar biasa tentang sejarah manusia dari zaman purba sampai era digital.',
    createdAt: daysAgo(2),
  },
  {
    id: 'rev-7',
    bookTitle: 'The Psychology of Money',
    reviewerEmail: 'rizky.akbar@aksara.id',
    reviewerName: 'Rizky Akbar Ramadhan',
    rating: 5,
    comment: 'Penjelasan tentang perilaku keuangan yang sangat masuk akal tanpa istilah teknis yang rumit.',
    createdAt: daysAgo(15),
  },
  {
    id: 'rev-8',
    bookTitle: 'Laskar Pelangi',
    reviewerEmail: 'dinda.ayu@aksara.id',
    reviewerName: 'Dinda Ayu Lestari',
    rating: 5,
    comment: 'Klasik Indonesia yang tidak pernah lekang oleh waktu. Penuh semangat dan kehangatan persahabatan.',
    createdAt: daysAgo(20),
  },
]

export function loadReviews(): BookReview[] {
  try {
    const raw = localStorage.getItem(REVIEWS_KEY)
    if (!raw) {
      localStorage.setItem(REVIEWS_KEY, JSON.stringify(INITIAL_REVIEWS))
      return INITIAL_REVIEWS
    }
    const parsed = JSON.parse(raw) as BookReview[]
    return Array.isArray(parsed) ? parsed : INITIAL_REVIEWS
  } catch {
    return INITIAL_REVIEWS
  }
}

function saveReviews(list: BookReview[]) {
  try {
    localStorage.setItem(REVIEWS_KEY, JSON.stringify(list))
  } catch {
    /* ignore */
  }
}

export function getBookRatingStats(
  reviews: BookReview[],
  bookTitle: string,
): { average: number; count: number } {
  const key = bookTitle.toLowerCase()
  const matched = reviews.filter((r) => r.bookTitle.toLowerCase() === key)
  if (matched.length === 0) return { average: 0, count: 0 }
  const sum = matched.reduce((acc, r) => acc + r.rating, 0)
  return { average: Number((sum / matched.length).toFixed(1)), count: matched.length }
}

export function upsertReviewAction(
  current: BookReview[],
  payload: {
    bookTitle: string
    reviewerEmail: string
    reviewerName: string
    rating: number
    comment: string
  },
): BookReview[] {
  const email = payload.reviewerEmail.toLowerCase()
  const nowIso = new Date().toISOString()
  const filtered = current.filter(
    (r) =>
      !(
        r.bookTitle.toLowerCase() === payload.bookTitle.toLowerCase() &&
        r.reviewerEmail.toLowerCase() === email
      ),
  )
  const item: BookReview = {
    id: `rev-${Date.now()}`,
    bookTitle: payload.bookTitle,
    reviewerEmail: email,
    reviewerName: payload.reviewerName,
    rating: Math.max(1, Math.min(5, Math.round(payload.rating))),
    comment: payload.comment.trim(),
    createdAt: nowIso,
  }
  const next = [item, ...filtered]
  saveReviews(next)

  if (isSupabaseConfigured()) {
    void supabaseRest('book_reviews?on_conflict=book_title,reviewer_email', {
      method: 'POST',
      prefer: 'resolution=merge-duplicates,return=minimal',
      body: {
        book_title: item.bookTitle,
        reviewer_email: item.reviewerEmail,
        reviewer_name: item.reviewerName,
        rating: item.rating,
        comment: item.comment,
        updated_at: nowIso,
      },
    }).catch(() => undefined)
  }

  return next
}

export function deleteReviewAction(
  current: BookReview[],
  bookTitle: string,
  reviewerEmail: string,
): BookReview[] {
  const email = reviewerEmail.toLowerCase()
  const next = current.filter(
    (r) =>
      !(
        r.bookTitle.toLowerCase() === bookTitle.toLowerCase() &&
        r.reviewerEmail.toLowerCase() === email
      ),
  )
  saveReviews(next)

  if (isSupabaseConfigured()) {
    const encTitle = encodeURIComponent(bookTitle)
    const encEmail = encodeURIComponent(email)
    void supabaseRest(
      `book_reviews?book_title=eq.${encTitle}&reviewer_email=eq.${encEmail}`,
      { method: 'DELETE' },
    ).catch(() => undefined)
  }
  return next
}

type SupabaseReviewRow = {
  id: number
  book_title: string
  reviewer_email: string
  reviewer_name: string
  rating: number
  comment: string
  created_at: string
}

export async function syncReviewsFromSupabase(): Promise<BookReview[] | null> {
  if (!isSupabaseConfigured()) return null
  try {
    const rows = await supabaseRest<SupabaseReviewRow[]>(
      'book_reviews?select=*&order=created_at.desc',
    )
    if (!Array.isArray(rows)) return null
    const mapped: BookReview[] = rows.map((r) => ({
      id: `rev-sb-${r.id}`,
      bookTitle: r.book_title,
      reviewerEmail: r.reviewer_email.toLowerCase(),
      reviewerName: r.reviewer_name,
      rating: r.rating,
      comment: r.comment,
      createdAt: r.created_at,
    }))
    saveReviews(mapped)
    return mapped
  } catch {
    return null
  }
}
