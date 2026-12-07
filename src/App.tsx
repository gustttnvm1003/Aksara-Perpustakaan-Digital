import { useState, useEffect, useRef, useCallback, FormEvent, ChangeEvent } from 'react'
import LoginPage, { type LoginUser } from './LoginPage'
import EmailHistoryPage from './pages/EmailHistoryPage'
import ReferralPage from './pages/ReferralPage'
import LoanHistoryPage from './pages/LoanHistoryPage'
import AdminMembersPage from './pages/AdminMembersPage'
import BookReaderModal from './components/BookReaderModal'
import MemberCardModal from './components/MemberCardModal'
import {
  findAccountByIdentifier,
  getAllMembers,
  syncMembersFromSupabase,
  updateMemberAccount,
  updateMemberProfileAsync,
  upsertMemberAccount,
  type MemberRecord,
} from './lib/memberStore'
import {
  borrowBookAction,
  extendLoanAction,
  formatRupiah,
  getDaysRemaining,
  getEffectiveLoanStatus,
  getLoanFine,
  loadLoans,
  resetLoansToDefault,
  returnLoanAction,
  syncLoansFromSupabase,
  type BookLoanItem,
} from './lib/loanStore'
import {
  createBookViaApi,
  deleteBookViaApi,
  fetchBooksFromApi,
  updateBookViaApi,
} from './lib/bookApi'
import {
  deleteBookFromSupabase,
  fetchBooksFromSupabase,
  fetchSavedBooksFromSupabase,
  isSupabaseConfigured,
  toggleSavedBookInSupabase,
  updateBookInSupabase,
  upsertBookToSupabase,
} from './lib/supabase'
import {
  deleteReviewAction,
  getBookRatingStats,
  loadReviews,
  syncReviewsFromSupabase,
  upsertReviewAction,
  type BookReview,
} from './lib/reviewStore'
import {
  createReservationAction,
  loadReservations,
  promoteNextInWaitlist,
  syncReservationsFromSupabase,
  updateReservationStatusAction,
  type BookReservation,
} from './lib/reservationStore'
import {
  addReadingMinutesAction,
  DAILY_READING_GOAL_MINUTES,
  getLast7DaysStreak,
  loadReadingProgress,
  loadReadingSessions,
  syncReadingDataFromSupabase,
  updateReadingProgressAction,
  type ReadingProgressItem,
  type ReadingSessionItem,
} from './lib/readingStore'
import { logSystemEmail } from './lib/emailLogStore'

function Icon({ name, size = 20 }: { name: string; size?: number }) {
  const paths: Record<string, React.ReactNode> = {
    book: (
      <>
        <path d="M12 5c-4-3-9-2-9-2v16s5-1 9 2c4-3 9-2 9-2V3s-5-1-9 2Z" />
        <path d="M12 5v16" />
      </>
    ),
    search: (
      <>
        <circle cx="10.5" cy="10.5" r="6.5" />
        <path d="m16 16 5 5" />
      </>
    ),
    home: (
      <>
        <path d="m3 10 9-7 9 7v10H3Z" />
        <path d="M9 20v-7h6v7" />
      </>
    ),
    grid: (
      <>
        <rect x="3" y="3" width="7" height="7" rx="1" />
        <rect x="14" y="3" width="7" height="7" rx="1" />
        <rect x="3" y="14" width="7" height="7" rx="1" />
        <rect x="14" y="14" width="7" height="7" rx="1" />
      </>
    ),
    bookmark: <path d="M6 3h12v18l-6-4-6 4Z" />,
    clock: (
      <>
        <circle cx="12" cy="12" r="9" />
        <path d="M12 7v5l3 2" />
      </>
    ),
    arrow: <path d="M4 12h16m-6-6 6 6-6 6" />,
    bell: (
      <>
        <path d="M5 17h14l-2-4V9a5 5 0 0 0-10 0v4Z" />
        <path d="M10 21h4" />
      </>
    ),
    chevron: <path d="m9 5 7 7-7 7" />,
    help: (
      <>
        <circle cx="12" cy="12" r="9" />
        <path d="M9 9a3 3 0 1 1 4 3v2m-1 3h.01" />
      </>
    ),
    headphones: (
      <>
        <path d="M4 14v-3a8 8 0 0 1 16 0v3" />
        <rect x="3" y="12" width="4" height="8" rx="2" />
        <rect x="17" y="12" width="4" height="8" rx="2" />
      </>
    ),
    user: (
      <>
        <circle cx="12" cy="8" r="4" />
        <path d="M4 20c1.5-4 4.5-6 8-6s6.5 2 8 6" />
      </>
    ),
    logout: (
      <>
        <path d="M10 4H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h4" />
        <path d="M16 12H8m8 0-3-3m3 3-3 3" />
      </>
    ),
    edit: (
      <>
        <path d="M12 20h9" />
        <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" />
      </>
    ),
    plus: <path d="M12 5v14M5 12h14" />,
    settings: (
      <>
        <circle cx="12" cy="12" r="3" />
        <path d="M12 2v2m0 16v2M4.9 4.9l1.4 1.4m11.4 11.4 1.4 1.4M2 12h2m16 0h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
      </>
    ),
    info: (
      <>
        <circle cx="12" cy="12" r="9" />
        <path d="M12 10v6m0-8h.01" />
      </>
    ),
    mail: (
      <>
        <rect x="3" y="5" width="18" height="14" rx="2" />
        <path d="m3 7 9 7 9-7" />
      </>
    ),
    gift: (
      <>
        <rect x="3" y="10" width="18" height="11" rx="1" />
        <path d="M12 10v11M3 14h18M12 10c-2-3-5-4-5-2s2 2 5 2c3 0 5-1 5-2s-3 0-5 2Z" />
      </>
    ),
    camera: (
      <>
        <path d="M4 8h3l2-2h6l2 2h3v12H4Z" />
        <circle cx="12" cy="13" r="3.5" />
      </>
    ),
    users: (
      <>
        <circle cx="9" cy="8" r="3.5" />
        <path d="M2.5 19.5c1.2-3.3 3.6-5 6.5-5s5.3 1.7 6.5 5" />
        <circle cx="17" cy="9" r="2.5" />
        <path d="M16.5 14.5c2.2.3 3.9 1.7 4.8 4.2" />
      </>
    ),
    database: (
      <>
        <ellipse cx="12" cy="5" rx="8" ry="3" />
        <path d="M4 5v7c0 1.7 3.6 3 8 3s8-1.3 8-3V5" />
        <path d="M4 12v7c0 1.7 3.6 3 8 3s8-1.3 8-3v-7" />
      </>
    ),
    card: (
      <>
        <rect x="3" y="5" width="18" height="14" rx="2" />
        <path d="M7 10h4M7 14h3M15 9h2v2h-2zM15 13h2v2h-2z" />
      </>
    ),
    trash: (
      <>
        <path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13" />
      </>
    ),
  }
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {paths[name] || paths.book}
    </svg>
  )
}

type Book = {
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

const CATEGORIES = [
  'Semua buku',
  'Fiksi',
  'Nonfiksi',
  'Pengembangan Diri',
  'Bisnis & Ekonomi',
  'Teknologi',
  'Sejarah',
  'Filsafat',
  'Sains',
  'Psikologi',
  'Sastra Klasik',
  'Romansa',
  'Misteri & Thriller',
  'Fantasi',
  'Biografi',
  'Agama & Spiritualitas',
  'Anak & Remaja',
  'Seni & Desain',
  'Kesehatan',
  'Pendidikan',
]

const INITIAL_BOOKS: Book[] = [
  {
    title: 'Laut Bercerita',
    author: 'Leila S. Chudori',
    category: 'Fiksi',
    color: 'sea',
    label: 'LAUT\nBERCERITA',
    sub: 'LEILA S. CHUDORI',
    tag: 'Terpopuler',
    synopsis:
      'Kisah aktivis yang hilang di era Orde Baru, dituturkan melalui suara mereka yang ditinggalkan. Sebuah novel tentang keberanian, kehilangan, dan sejarah yang tak boleh dilupakan.',
  },
  {
    title: 'Atomic Habits',
    author: 'James Clear',
    category: 'Pengembangan Diri',
    color: 'atomic',
    label: 'atomic\nhabits',
    sub: 'JAMES CLEAR',
    tag: 'Pilihan editor',
    synopsis:
      'Panduan praktis membentuk kebiasaan kecil yang berdampak besar. Clear menjelaskan bagaimana sistem, bukan tujuan, yang menentukan kemajuan jangka panjang.',
  },
  {
    title: 'Filosofi Teras',
    author: 'Henry Manampiring',
    category: 'Filsafat',
    color: 'filosofi',
    label: 'FILOSOFI\nTERAS',
    sub: 'HENRY MANAMPIRING',
    tag: '',
    synopsis:
      'Pengantar Stoisisme untuk pembaca modern Indonesia. Membantu mengelola emosi, fokus pada yang bisa dikendalikan, dan hidup lebih tenang di tengah hiruk-pikuk.',
  },
  {
    title: 'The Psychology of Money',
    author: 'Morgan Housel',
    category: 'Bisnis & Ekonomi',
    color: 'money',
    label: 'THE\nPSYCHOLOGY\nOF MONEY',
    sub: 'MORGAN HOUSEL',
    tag: 'Terpopuler',
    synopsis:
      'Uang lebih banyak soal perilaku daripada angka. Housel merangkum pelajaran abadi tentang kekayaan, risiko, dan keputusan finansial yang rasional.',
  },
  {
    title: 'Bumi',
    author: 'Tere Liye',
    category: 'Fantasi',
    color: 'bumi',
    label: 'BUMI',
    sub: 'TERE LIYE',
    tag: '',
    synopsis:
      'Petualangan Raib, Seli, dan Ali di dunia paralel yang penuh misteri. Awal dari serial Bumi yang memadukan fantasi, persahabatan, dan keberanian.',
  },
  {
    title: 'Sapiens',
    author: 'Yuval Noah Harari',
    category: 'Sejarah',
    color: 'sapiens',
    label: 'SAPIENS',
    sub: 'YUVAL NOAH HARARI',
    tag: 'Rekomendasi',
    synopsis:
      'Sejarah singkat umat manusia: dari pemburu-pengumpul hingga revolusi kognitif, pertanian, dan era modern. Membuka cara pandang baru tentang spesies kita.',
  },
  {
    title: 'Clean Code',
    author: 'Robert C. Martin',
    category: 'Teknologi',
    color: 'code',
    label: 'CLEAN\nCODE',
    sub: 'ROBERT C. MARTIN',
    tag: '',
    totalCopies: 1,
    synopsis:
      'Prinsip menulis kode yang rapi, mudah dibaca, dan mudah dirawat. Referensi klasik bagi pengembang yang ingin meningkatkan kualitas perangkat lunak.',
  },
  {
    title: 'Laskar Pelangi',
    author: 'Andrea Hirata',
    category: 'Fiksi',
    color: 'pelangi',
    label: 'LASKAR\nPELANGI',
    sub: 'ANDREA HIRATA',
    tag: 'Klasik',
    synopsis:
      'Sepuluh anak dari keluarga sederhana di Belitung berjuang meraih pendidikan. Kisah inspiratif tentang harapan, persahabatan, dan mimpi.',
  },
  {
    title: 'Thinking, Fast and Slow',
    author: 'Daniel Kahneman',
    category: 'Psikologi',
    color: 'think',
    label: 'THINKING\nFAST &\nSLOW',
    sub: 'DANIEL KAHNEMAN',
    tag: '',
    synopsis:
      'Dua sistem berpikir manusia: cepat-intuitif dan lambat-analitis. Kahneman mengungkap bias yang memengaruhi keputusan sehari-hari.',
  },
  {
    title: 'Dune',
    author: 'Frank Herbert',
    category: 'Fantasi',
    color: 'dune',
    label: 'DUNE',
    sub: 'FRANK HERBERT',
    tag: '',
    synopsis:
      'Epik fiksi ilmiah di planet gurun Arrakis. Politik, ekologi, dan takdir bertemu dalam salah satu karya fiksi ilmiah paling berpengaruh.',
  },
  {
    title: 'Atomic Design',
    author: 'Brad Frost',
    category: 'Seni & Desain',
    color: 'design',
    label: 'ATOMIC\nDESIGN',
    sub: 'BRAD FROST',
    tag: '',
    synopsis:
      'Metodologi merancang sistem antarmuka dari atom hingga halaman. Cocok untuk desainer dan pengembang produk digital.',
  },
  {
    title: 'Biografi Einstein',
    author: 'Walter Isaacson',
    category: 'Biografi',
    color: 'einstein',
    label: 'EINSTEIN',
    sub: 'WALTER ISAACSON',
    tag: '',
    synopsis:
      'Kehidupan Albert Einstein: kejeniusan, imajinasi, dan sisi manusiawi ilmuwan yang mengubah fisika modern.',
  },
]

const COVER_COLORS = [
  'sea',
  'atomic',
  'filosofi',
  'money',
  'bumi',
  'sapiens',
  'code',
  'pelangi',
  'think',
  'dune',
  'design',
  'einstein',
]

function formatIdNumber(n: number): string {
  return n.toLocaleString('id-ID')
}

function makeInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return '?'
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase()
}

/** Kompres & ubah ukuran foto profil (maks 320x320) agar ringan disimpan di Supabase & localStorage */
function compressAvatarFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onerror = () => reject(new Error('Gagal membaca file gambar.'))
    reader.onload = () => {
      const src = typeof reader.result === 'string' ? reader.result : ''
      if (!src) {
        reject(new Error('File gambar tidak valid.'))
        return
      }
      const img = new Image()
      img.onerror = () => resolve(src)
      img.onload = () => {
        try {
          const maxDim = 320
          const scale = Math.min(1, maxDim / Math.max(img.width, img.height))
          const w = Math.max(1, Math.round(img.width * scale))
          const h = Math.max(1, Math.round(img.height * scale))
          const canvas = document.createElement('canvas')
          canvas.width = w
          canvas.height = h
          const ctx = canvas.getContext('2d')
          if (!ctx) {
            resolve(src)
            return
          }
          ctx.drawImage(img, 0, 0, w, h)
          const compressed = canvas.toDataURL('image/jpeg', 0.84)
          resolve(compressed.length < src.length ? compressed : src)
        } catch {
          resolve(src)
        }
      }
      img.src = src
    }
    reader.readAsDataURL(file)
  })
}

function roleLabelOf(role: LoginUser['role']): string {
  if (role === 'admin') return 'Admin perpustakaan'
  if (role === 'pustakawan') return 'Pustakawan'
  return 'Anggota perpustakaan'
}

function normalizeBook(raw: Record<string, unknown>): Book | null {
  if (typeof raw.title !== 'string' || !raw.title) return null
  const rawCopies = raw.totalCopies ?? raw.total_copies
  const copies =
    typeof rawCopies === 'number' && Number.isFinite(rawCopies) && rawCopies >= 0
      ? Math.round(rawCopies)
      : raw.title.toLowerCase() === 'clean code'
        ? 1
        : 5
  const coverImg =
    typeof raw.coverImage === 'string' && raw.coverImage
      ? raw.coverImage
      : typeof raw.cover_image === 'string' && raw.cover_image
        ? raw.cover_image
        : undefined
  const pdf =
    typeof raw.pdfUrl === 'string' && raw.pdfUrl
      ? raw.pdfUrl
      : typeof raw.pdf_url === 'string' && raw.pdf_url
        ? raw.pdf_url
        : undefined
  const content =
    typeof raw.ebookContent === 'string' && raw.ebookContent
      ? raw.ebookContent
      : typeof raw.ebook_content === 'string' && raw.ebook_content
        ? raw.ebook_content
        : undefined
  const rawId =
    typeof raw.id === 'string' && raw.id
      ? raw.id
      : typeof raw._id === 'string' && raw._id
        ? raw._id
        : undefined
  return {
    id: rawId,
    title: raw.title,
    author: typeof raw.author === 'string' ? raw.author : 'Tidak diketahui',
    category: typeof raw.category === 'string' ? raw.category : 'Fiksi',
    color: typeof raw.color === 'string' ? raw.color : 'bumi',
    label: typeof raw.label === 'string' ? raw.label : raw.title.toUpperCase(),
    sub: typeof raw.sub === 'string' ? raw.sub : '',
    tag: typeof raw.tag === 'string' ? raw.tag : '',
    synopsis: typeof raw.synopsis === 'string' ? raw.synopsis : '',
    totalCopies: copies,
    coverImage: coverImg,
    pdfUrl: pdf,
    ebookContent: content,
  }
}

function loadCatalog(): Book[] {
  try {
    const raw = localStorage.getItem('aksara_catalog')
    if (!raw) return INITIAL_BOOKS
    const parsed = JSON.parse(raw) as unknown[]
    if (!Array.isArray(parsed) || parsed.length === 0) return INITIAL_BOOKS
    const books = parsed
      .map((item) => normalizeBook(item as Record<string, unknown>))
      .filter((b): b is Book => b !== null)
    // Jika katalog lama lebih sedikit dari default, gabungkan judul baru
    if (books.length < INITIAL_BOOKS.length) {
      const titles = new Set(books.map((b) => b.title.toLowerCase()))
      const merged = [...books]
      for (const b of INITIAL_BOOKS) {
        if (!titles.has(b.title.toLowerCase())) merged.push(b)
      }
      return merged
    }
    return books
  } catch {
    return INITIAL_BOOKS
  }
}

/** Avatar: foto atau inisial */
function Avatar({
  user,
  className = '',
  size,
}: {
  user: Pick<LoginUser, 'initials' | 'avatar' | 'name'>
  className?: string
  size?: 'small' | 'large'
}) {
  const cls = `avatar ${size === 'small' ? 'small' : ''} ${size === 'large' ? 'large' : ''} ${className}`.trim()
  if (user.avatar) {
    return (
      <div className={`${cls} has-photo`} aria-label={user.name}>
        <img src={user.avatar} alt="" />
      </div>
    )
  }
  return <div className={cls}>{user.initials}</div>
}

type SettingsState = {
  notifyPromo: boolean
  notifyReminder: boolean
  compactList: boolean
}

const DEFAULT_SETTINGS: SettingsState = {
  notifyPromo: true,
  notifyReminder: true,
  compactList: false,
}

export default function App() {
  const [user, setUser] = useState<LoginUser | null>(() => {
    try {
      const raw = sessionStorage.getItem('aksara_session')
      if (!raw) return null
      const parsed = JSON.parse(raw) as LoginUser
      if (parsed?.name && parsed?.email && parsed?.role && parsed?.initials) {
        if (parsed.email.toLowerCase() === 'admin@aksara.id') {
          const migrated = { ...parsed, email: 'grayraven1006@gmail.com' }
          sessionStorage.setItem('aksara_session', JSON.stringify(migrated))
          return migrated
        }
        return parsed
      }
    } catch {
      /* ignore */
    }
    return null
  })
  const [active, setActive] = useState('Beranda')
  const [category, setCategory] = useState('Semua buku')
  const [query, setQuery] = useState('')
  const [saved, setSaved] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem('aksara_saved')
      if (raw) {
        const parsed = JSON.parse(raw) as string[]
        if (Array.isArray(parsed)) return parsed
      }
    } catch {
      /* ignore */
    }
    return []
  })
  const [selected, setSelected] = useState<Book | null>(null)
  const [modalLoanMsg, setModalLoanMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null)
  const [notice, setNotice] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)
  const [catalog, setCatalog] = useState<Book[]>(loadCatalog)
  const [loans, setLoans] = useState<BookLoanItem[]>(loadLoans)
  const [members, setMembers] = useState<MemberRecord[]>(getAllMembers)
  const [reviews, setReviews] = useState<BookReview[]>(loadReviews)
  const [reservations, setReservations] = useState<BookReservation[]>(loadReservations)
  const [readingProgress, setReadingProgress] = useState<ReadingProgressItem[]>(loadReadingProgress)
  const [readingSessions, setReadingSessions] = useState<ReadingSessionItem[]>(loadReadingSessions)
  const [readerTarget, setReaderTarget] = useState<{ book: Book; startInAudio: boolean } | null>(null)
  const [cardMember, setCardMember] = useState<MemberRecord | null>(null)
  const [notifOpen, setNotifOpen] = useState(false)
  const [countPulse, setCountPulse] = useState(false)
  const prevCount = useRef(catalog.length)

  const [menuOpen, setMenuOpen] = useState(false)
  const [headerMenuOpen, setHeaderMenuOpen] = useState(false)
  const [editOpen, setEditOpen] = useState(false)
  const [editName, setEditName] = useState('')
  const [editEmail, setEditEmail] = useState('')
  const [editPhone, setEditPhone] = useState('')
  const [editDepartment, setEditDepartment] = useState('')
  const [editNim, setEditNim] = useState('')
  const [editBio, setEditBio] = useState('')
  const [editAvatar, setEditAvatar] = useState<string | undefined>(undefined)
  const [avatarRemoved, setAvatarRemoved] = useState(false)
  const [editSaving, setEditSaving] = useState(false)
  const [editError, setEditError] = useState('')
  const [editSuccess, setEditSuccess] = useState('')
  const [profileFlash, setProfileFlash] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const coverFileInputRef = useRef<HTMLInputElement>(null)

  // Modal Tambah & Edit Buku + Konfirmasi Hapus
  const [addOpen, setAddOpen] = useState(false)
  const [editingOriginalTitle, setEditingOriginalTitle] = useState<string | null>(null)
  const [newTitle, setNewTitle] = useState('')
  const [newAuthor, setNewAuthor] = useState('')
  const [newCategory, setNewCategory] = useState('Fiksi')
  const [newTag, setNewTag] = useState('')
  const [newCopies, setNewCopies] = useState(5)
  const [newCoverImage, setNewCoverImage] = useState<string | undefined>(undefined)
  const [newPdfUrl, setNewPdfUrl] = useState('')
  const [newEbookContent, setNewEbookContent] = useState('')
  const [newSynopsis, setNewSynopsis] = useState('')
  const [bookFormError, setBookFormError] = useState('')
  const [deleteConfirmBook, setDeleteConfirmBook] = useState<Book | null>(null)

  // State form Ulasan & Rating pada Modal Detail Buku
  const [reviewRating, setReviewRating] = useState(5)
  const [reviewComment, setReviewComment] = useState('')
  const [reviewSavedMsg, setReviewSavedMsg] = useState('')

  const [settings, setSettings] = useState<SettingsState>(() => {
    try {
      const raw = localStorage.getItem('aksara_settings')
      if (raw) return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) }
    } catch {
      /* ignore */
    }
    return DEFAULT_SETTINGS
  })

  const menuRef = useRef<HTMLDivElement>(null)
  const headerMenuRef = useRef<HTMLDivElement>(null)
  const notifRef = useRef<HTMLDivElement>(null)

  const digitalBookCount = catalog.length
  const categoryCount = new Set(catalog.map((b) => b.category)).size

  // Simpan sesi aktif ke sessionStorage setiap kali profil diperbarui
  useEffect(() => {
    try {
      if (user) {
        sessionStorage.setItem('aksara_session', JSON.stringify(user))
      } else {
        sessionStorage.removeItem('aksara_session')
      }
    } catch {
      /* ignore */
    }
  }, [user])

  // Sinkronisasi data akun dari Supabase hanya saat login / berganti akun (bukan saat edit profil)
  const activeUserEmail = user?.email ? user.email.toLowerCase() : null
  useEffect(() => {
    if (!activeUserEmail) return
    const localList = getAllMembers()
    setMembers(localList)

    const localMatch = localList.find(
      (m) => m.user.email.toLowerCase() === activeUserEmail,
    )
    if (localMatch) {
      setUser((prev) => {
        if (!prev || prev.email.toLowerCase() !== activeUserEmail) return prev
        return {
          ...prev,
          name: localMatch.user.name || prev.name,
          initials: localMatch.user.initials || prev.initials,
          avatar: localMatch.user.avatar ?? prev.avatar,
          phone: localMatch.phone ?? prev.phone,
          department: localMatch.department ?? prev.department,
          bio: localMatch.bio ?? prev.bio,
          nim: localMatch.nim ?? prev.nim,
          username: localMatch.username ?? prev.username,
        }
      })
    }

    if (!isSupabaseConfigured()) return
    void syncMembersFromSupabase().then((remoteMembers) => {
      if (!remoteMembers) return
      setMembers(remoteMembers)
      const remoteMatch = remoteMembers.find(
        (m) => m.user.email.toLowerCase() === activeUserEmail,
      )
      if (remoteMatch) {
        setUser((prev) => {
          if (!prev || prev.email.toLowerCase() !== activeUserEmail) return prev
          return {
            ...prev,
            name: remoteMatch.user.name || prev.name,
            initials: remoteMatch.user.initials || prev.initials,
            avatar: remoteMatch.user.avatar ?? prev.avatar,
            phone: remoteMatch.phone ?? prev.phone,
            department: remoteMatch.department ?? prev.department,
            bio: remoteMatch.bio ?? prev.bio,
            nim: remoteMatch.nim ?? prev.nim,
            username: remoteMatch.username ?? prev.username,
          }
        })
      }
    })
    void fetchSavedBooksFromSupabase(activeUserEmail).then((remoteSaved) => {
      if (remoteSaved) setSaved(remoteSaved)
    })
    void syncReadingDataFromSupabase(activeUserEmail).then(({ progress, sessions }) => {
      if (progress) setReadingProgress(progress)
      if (sessions) setReadingSessions(sessions)
    })
  }, [activeUserEmail])

  // Sinkronisasi awal katalog dari Express + MongoDB (/api/books), dengan fallback ke Supabase / lokal
  useEffect(() => {
    void (async () => {
      const [mongoBooks, remoteBooks, remoteLoans, remoteMembers, remoteReviews, remoteReservations] =
        await Promise.all([
          fetchBooksFromApi(),
          isSupabaseConfigured() ? fetchBooksFromSupabase() : Promise.resolve(null),
          isSupabaseConfigured() ? syncLoansFromSupabase() : Promise.resolve(null),
          isSupabaseConfigured() ? syncMembersFromSupabase() : Promise.resolve(null),
          isSupabaseConfigured() ? syncReviewsFromSupabase() : Promise.resolve(null),
          isSupabaseConfigured() ? syncReservationsFromSupabase() : Promise.resolve(null),
        ])
      const primaryBooks = mongoBooks && mongoBooks.length > 0 ? mongoBooks : remoteBooks
      if (primaryBooks && primaryBooks.length > 0) {
        const normalized = primaryBooks
          .map((b) => normalizeBook(b as unknown as Record<string, unknown>))
          .filter((b): b is Book => b !== null)
        if (normalized.length > 0) setCatalog(normalized)
      }
      if (remoteLoans) setLoans(remoteLoans)
      if (remoteMembers) setMembers(remoteMembers)
      if (remoteReviews) setReviews(remoteReviews)
      if (remoteReservations) setReservations(remoteReservations)
    })()
  }, [])

  useEffect(() => {
    try {
      localStorage.setItem('aksara_catalog', JSON.stringify(catalog))
    } catch {
      /* ignore */
    }
  }, [catalog])

  useEffect(() => {
    try {
      localStorage.setItem('aksara_saved', JSON.stringify(saved))
    } catch {
      /* ignore */
    }
  }, [saved])

  useEffect(() => {
    try {
      localStorage.setItem('aksara_settings', JSON.stringify(settings))
    } catch {
      /* ignore */
    }
  }, [settings])

  useEffect(() => {
    if (prevCount.current !== digitalBookCount) {
      setCountPulse(true)
      const t = setTimeout(() => setCountPulse(false), 700)
      prevCount.current = digitalBookCount
      return () => clearTimeout(t)
    }
  }, [digitalBookCount])

  // allowed menu guard: sesuaikan menu aktif dengan peran
  useEffect(() => {
    if (!user) return
    const staff = user.role === 'admin' || user.role === 'pustakawan'
    const staffOnly = new Set(['Kelola Katalog'])
    const strictAdminOnly = new Set(['Daftar Member', 'Riwayat Email'])
    const nonAdminOnly = new Set(['Koleksi Saya'])
    if (user.role === 'admin' && nonAdminOnly.has(active)) setActive('Beranda')
    if (user.role !== 'admin' && strictAdminOnly.has(active)) setActive('Beranda')
    if (!staff && staffOnly.has(active)) setActive('Beranda')
  }, [user, active])

  useEffect(() => {
    function onDocClick(e: MouseEvent) {
      const t = e.target as Node
      if (menuRef.current && !menuRef.current.contains(t)) setMenuOpen(false)
      if (headerMenuRef.current && !headerMenuRef.current.contains(t)) setHeaderMenuOpen(false)
      if (notifRef.current && !notifRef.current.contains(t)) setNotifOpen(false)
    }
    document.addEventListener('mousedown', onDocClick)
    return () => document.removeEventListener('mousedown', onDocClick)
  }, [])

  const handleReaderProgress = useCallback(
    (currentPage: number, totalPages: number) => {
      if (!user || !readerTarget) return
      setReadingProgress((prev) =>
        updateReadingProgressAction(prev, {
          userEmail: user.email,
          bookTitle: readerTarget.book.title,
          currentPage,
          totalPages,
        }),
      )
    },
    [user, readerTarget],
  )

  const handleRecordReadingMinutes = useCallback(
    (minutes: number, pagesRead = 0) => {
      if (!user || minutes <= 0) return
      setReadingSessions((prev) => addReadingMinutesAction(prev, user.email, minutes, pagesRead))
    },
    [user],
  )

  if (!user) {
    return (
      <LoginPage
        onSuccess={(u) => {
          setUser(u)
          setNotice(true)
        }}
      />
    )
  }

  const roleLabel = roleLabelOf(user.role)
  const firstName = user.name.split(' ')[0]
  const showHomeContent =
    active === 'Beranda' ||
    active === 'Jelajahi Buku' ||
    active === 'Koleksi Saya' ||
    active === 'Kelola Katalog'

  const myActiveLoans = loans.filter(
    (l) => l.borrowerEmail.toLowerCase() === user.email.toLowerCase() && l.status === 'dipinjam',
  )
  const allActiveLoans = loans.filter((l) => l.status === 'dipinjam')
  const myActiveLoanByTitle = new Map(
    myActiveLoans.map((l) => [l.bookTitle.toLowerCase(), l]),
  )
  const activeCountByBookTitle = new Map<string, number>()
  for (const l of allActiveLoans) {
    const k = l.bookTitle.toLowerCase()
    activeCountByBookTitle.set(k, (activeCountByBookTitle.get(k) || 0) + 1)
  }
  const myProgressByTitle = new Map(
    readingProgress
      .filter((p) => p.userEmail.toLowerCase() === user.email.toLowerCase())
      .map((p) => [p.bookTitle.toLowerCase(), p]),
  )
  const streakInfo = getLast7DaysStreak(readingSessions, user.email)
  const currentMemberRecord: MemberRecord =
    members.find((m) => m.user.email.toLowerCase() === user.email.toLowerCase()) || {
      identifier: [user.email.toLowerCase()],
      password: '',
      user,
      status: 'aktif',
      joinedAt: new Date().toISOString(),
    }
  const supabaseConnected = isSupabaseConfigured()

  function getAvailableCopies(book: Book): { available: number; total: number } {
    const total = typeof book.totalCopies === 'number' ? book.totalCopies : 5
    const activeBorrowed = activeCountByBookTitle.get(book.title.toLowerCase()) || 0
    return { available: Math.max(0, total - activeBorrowed), total }
  }

  // Pusat Notifikasi dinamis: jatuh tempo, keterlambatan + denda, & antrean tersedia
  const isStaff = user.role === 'admin' || user.role === 'pustakawan'
  const isAdmin = user.role === 'admin'
  const alertSourceLoans = isStaff ? allActiveLoans : myActiveLoans
  const notifications: Array<{
    id: string
    kind: 'danger' | 'warn' | 'success'
    title: string
    detail: string
  }> = []

  for (const l of alertSourceLoans) {
    const eff = getEffectiveLoanStatus(l)
    const daysLeft = getDaysRemaining(l.dueAt)
    if (eff === 'terlambat') {
      const fine = getLoanFine(l)
      notifications.push({
        id: `overdue-${l.id}`,
        kind: 'danger',
        title: `Terlambat: ${l.bookTitle}`,
        detail: `${isStaff ? `${l.borrowerName} · ` : ''}Lewat ${Math.abs(daysLeft)} hari · Estimasi denda ${formatRupiah(fine)}`,
      })
    } else if (daysLeft <= 2) {
      notifications.push({
        id: `due-${l.id}`,
        kind: 'warn',
        title: `Segera jatuh tempo: ${l.bookTitle}`,
        detail:
          daysLeft <= 0
            ? `${isStaff ? `${l.borrowerName} · ` : ''}Jatuh tempo hari ini.`
            : `${isStaff ? `${l.borrowerName} · ` : ''}Sisa ${daysLeft} hari lagi.`,
      })
    }
  }
  for (const res of reservations) {
    if (
      res.status === 'tersedia' &&
      (isStaff || res.memberEmail.toLowerCase() === user.email.toLowerCase())
    ) {
      notifications.push({
        id: `res-${res.id}`,
        kind: 'success',
        title: `Antrean tersedia: ${res.bookTitle}`,
        detail: isStaff
          ? `Salinan siap dipinjam oleh ${res.memberName}.`
          : 'Salinan digital kini tersedia! Klik Pinjam Sekarang di tab Antrean Reservasi.',
      })
    }
  }

  const filtered = catalog.filter(
    (b) =>
      (category === 'Semua buku' || b.category === category) &&
      (active !== 'Koleksi Saya' || saved.includes(b.title)) &&
      `${b.title} ${b.author} ${b.synopsis}`.toLowerCase().includes(query.toLowerCase()),
  )

  function openEditProfile() {
    const rec =
      members.find((m) => m.user.email.toLowerCase() === user!.email.toLowerCase()) ||
      currentMemberRecord
    setEditName(rec.user.name || user!.name)
    setEditEmail(rec.user.email || user!.email)
    setEditPhone(rec.phone || user!.phone || '')
    setEditDepartment(rec.department || user!.department || '')
    setEditNim(rec.nim || user!.nim || '')
    setEditBio(rec.bio || user!.bio || '')
    setEditAvatar(rec.user.avatar ?? user!.avatar)
    setAvatarRemoved(false)
    setEditSaving(false)
    setEditError('')
    setEditSuccess('')
    setEditOpen(true)
    setMenuOpen(false)
    setHeaderMenuOpen(false)
  }

  function handleLogout() {
    setMenuOpen(false)
    setHeaderMenuOpen(false)
    setEditOpen(false)
    setUser(null)
    setActive('Beranda')
    setNotice(false)
  }

  async function handleAvatarFile(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    if (!file.type.startsWith('image/')) {
      setEditError('File harus berupa gambar (JPG, PNG, atau WebP).')
      return
    }
    if (file.size > 5 * 1024 * 1024) {
      setEditError('Ukuran foto maksimal 5 MB.')
      return
    }
    try {
      const optimized = await compressAvatarFile(file)
      setEditAvatar(optimized)
      setAvatarRemoved(false)
      setEditError('')
    } catch {
      setEditError('Gagal memproses foto profil. Coba gambar lain.')
    }
  }

  async function handleSaveProfile(e: FormEvent) {
    e.preventDefault()
    setEditError('')
    setEditSuccess('')
    const name = editName.trim()
    const email = editEmail.trim().toLowerCase()
    if (!name) {
      setEditError('Nama tidak boleh kosong.')
      return
    }
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setEditError('Email tidak valid.')
      return
    }

    setEditSaving(true)
    try {
      const result = await updateMemberProfileAsync(user!.email, {
        name,
        newEmail: email,
        avatar: avatarRemoved ? null : editAvatar,
        phone: editPhone,
        department: editDepartment,
        nim: editNim,
        bio: editBio,
      })

      setMembers(result.members)
      const savedUser = result.updated?.user || {
        ...user!,
        name,
        email,
        initials: makeInitials(name),
        avatar: avatarRemoved ? undefined : editAvatar,
        phone: editPhone.trim() || undefined,
        department: editDepartment.trim() || undefined,
        nim: editNim.trim() || undefined,
        bio: editBio.trim() || undefined,
      }
      setUser(savedUser)
      setEditSuccess(
        result.syncedToSupabase
          ? 'Foto profil & biodata tersimpan permanen di Supabase.'
          : 'Foto profil & biodata berhasil disimpan permanen.',
      )
      setProfileFlash(true)
      setTimeout(() => setProfileFlash(false), 1200)
      setTimeout(() => setEditOpen(false), 800)
    } catch {
      setEditError('Gagal menyimpan profil. Silakan coba lagi.')
    } finally {
      setEditSaving(false)
    }
  }

  function openAddBookModal() {
    setEditingOriginalTitle(null)
    setNewTitle('')
    setNewAuthor('')
    setNewCategory('Fiksi')
    setNewTag('Baru')
    setNewCopies(5)
    setNewCoverImage(undefined)
    setNewPdfUrl('')
    setNewEbookContent('')
    setNewSynopsis('')
    setBookFormError('')
    setAddOpen(true)
  }

  function openEditBookModal(book: Book) {
    setEditingOriginalTitle(book.title)
    setNewTitle(book.title)
    setNewAuthor(book.author)
    setNewCategory(book.category)
    setNewTag(book.tag)
    setNewCopies(typeof book.totalCopies === 'number' ? book.totalCopies : 5)
    setNewCoverImage(book.coverImage)
    setNewPdfUrl(book.pdfUrl || '')
    setNewEbookContent(book.ebookContent || '')
    setNewSynopsis(book.synopsis)
    setBookFormError('')
    setSelected(null)
    setAddOpen(true)
  }

  function handleCoverFileChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    if (!file.type.startsWith('image/')) {
      setBookFormError('Sampul harus berupa gambar JPG, PNG, atau WebP.')
      return
    }
    if (file.size > 2 * 1024 * 1024) {
      setBookFormError('Ukuran gambar sampul maksimal 2 MB.')
      return
    }
    const reader = new FileReader()
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setNewCoverImage(reader.result)
        setBookFormError('')
      }
    }
    reader.readAsDataURL(file)
  }

  function handleSaveBook(e: FormEvent) {
    e.preventDefault()
    setBookFormError('')
    const title = newTitle.trim()
    const author = newAuthor.trim()
    const synopsis = newSynopsis.trim()
    const copies = Math.max(0, Math.min(999, Number(newCopies) || 0))
    if (!title || !author) {
      setBookFormError('Judul dan penulis wajib diisi.')
      return
    }

    const isEditing = editingOriginalTitle !== null
    const duplicate = catalog.some(
      (b) =>
        b.title.toLowerCase() === title.toLowerCase() &&
        (!isEditing || b.title.toLowerCase() !== editingOriginalTitle.toLowerCase()),
    )
    if (duplicate) {
      setBookFormError('Judul buku tersebut sudah ada di katalog.')
      return
    }

    const label = title
      .split(' ')
      .slice(0, 3)
      .map((w) => w.toUpperCase())
      .join('\n')

    const existingBook = isEditing
      ? catalog.find((b) => b.title === editingOriginalTitle)
      : undefined
    const existingColor = existingBook?.color || COVER_COLORS[catalog.length % COVER_COLORS.length]

    const bookObj: Book = {
      id: existingBook?.id,
      title,
      author,
      category: newCategory,
      color: existingColor,
      label,
      sub: author.toUpperCase(),
      tag: newTag.trim(),
      synopsis:
        synopsis ||
        'Sinopsis belum diisi. Admin atau pustakawan dapat melengkapi deskripsi buku ini.',
      totalCopies: copies,
      coverImage: newCoverImage,
      pdfUrl: newPdfUrl.trim() || undefined,
      ebookContent: newEbookContent.trim() || undefined,
    }

    const sbPayload = {
      title: bookObj.title,
      author: bookObj.author,
      category: bookObj.category,
      color: bookObj.color,
      label: bookObj.label,
      sub: bookObj.sub,
      tag: bookObj.tag,
      synopsis: bookObj.synopsis,
      total_copies: copies,
      cover_image: bookObj.coverImage || null,
      pdf_url: bookObj.pdfUrl || null,
      ebook_content: bookObj.ebookContent || null,
    }

    if (isEditing && editingOriginalTitle) {
      const targetKey = existingBook?.id || editingOriginalTitle
      setCatalog((prev) => prev.map((b) => (b.title === editingOriginalTitle ? bookObj : b)))
      void updateBookViaApi(targetKey, bookObj).then((savedBook) => {
        if (savedBook?.id) {
          setCatalog((prev) =>
            prev.map((b) => (b.title === bookObj.title ? { ...b, id: savedBook.id } : b)),
          )
        }
      })
      void updateBookInSupabase(editingOriginalTitle, sbPayload)
    } else {
      setCatalog((prev) => [...prev, bookObj])
      void createBookViaApi(bookObj).then((savedBook) => {
        if (savedBook?.id) {
          setCatalog((prev) =>
            prev.map((b) => (b.title === bookObj.title ? { ...b, id: savedBook.id } : b)),
          )
        }
      })
      void upsertBookToSupabase(sbPayload)
      setActive('Jelajahi Buku')
      setCategory('Semua buku')
    }

    setEditingOriginalTitle(null)
    setAddOpen(false)
  }

  function handleConfirmDeleteBook(book: Book) {
    setCatalog((prev) => prev.filter((b) => b.title !== book.title))
    setSaved((prev) => prev.filter((t) => t !== book.title))
    void deleteBookViaApi(book.id || book.title)
    void deleteBookFromSupabase(book.title)
    if (selected?.title === book.title) setSelected(null)
    setDeleteConfirmBook(null)
  }

  function clearLocalData() {
    try {
      localStorage.removeItem('aksara_catalog')
      localStorage.removeItem('aksara_saved')
      localStorage.removeItem('aksara_settings')
    } catch {
      /* ignore */
    }
    setCatalog(INITIAL_BOOKS)
    setSaved([])
    setLoans(resetLoansToDefault())
    setSettings(DEFAULT_SETTINGS)
    setNotice(true)
  }

  function handleBorrowBook(book: Book): { ok: boolean; error?: string } {
    const { available } = getAvailableCopies(book)
    if (available <= 0) {
      const msg = 'Stok lisensi digital buku ini sedang habis. Silakan masuk antrean reservasi.'
      setModalLoanMsg({ type: 'err', text: msg })
      return { ok: false, error: msg }
    }
    const res = borrowBookAction(loans, {
      bookTitle: book.title,
      bookAuthor: book.author,
      bookCategory: book.category,
      bookColor: book.color,
      borrowerEmail: user!.email,
      borrowerName: user!.name,
    })
    if (!res.ok) {
      setModalLoanMsg({ type: 'err', text: res.error })
      return { ok: false, error: res.error }
    }
    setLoans(res.list)
    void logSystemEmail({
      recipientEmail: user!.email,
      subject: `Konfirmasi Peminjaman Buku: ${book.title}`,
      body: `Halo ${user!.name}, buku "${book.title}" karya ${book.author} berhasil dipinjam selama 7 hari (jatuh tempo: ${new Date(res.loan.dueAt).toLocaleDateString('id-ID')}).`,
      type: 'other',
      status: 'sent',
    })
    setModalLoanMsg({
      type: 'ok',
      text: `Berhasil meminjam "${book.title}" selama 7 hari.`,
    })
    return { ok: true }
  }

  function handleReturnLoan(loanId: string) {
    const target = loans.find((l) => l.id === loanId)
    setLoans((prev) => returnLoanAction(prev, loanId))
    if (target) {
      void logSystemEmail({
        recipientEmail: target.borrowerEmail,
        subject: `Buku Dikembalikan: ${target.bookTitle}`,
        body: `Terima kasih ${target.borrowerName}, buku "${target.bookTitle}" telah tercatat dikembalikan pada ${new Date().toLocaleDateString('id-ID')}.`,
        type: 'other',
        status: 'sent',
      })
      const promotedRes = promoteNextInWaitlist(reservations, target.bookTitle)
      setReservations(promotedRes.list)
      if (promotedRes.promoted) {
        void logSystemEmail({
          recipientEmail: promotedRes.promoted.memberEmail,
          subject: `Buku Antrean Tersedia: ${promotedRes.promoted.bookTitle}`,
          body: `Halo ${promotedRes.promoted.memberName}, buku "${promotedRes.promoted.bookTitle}" yang kamu reservasi kini tersedia! Buka menu Pinjaman Buku -> Antrean Reservasi untuk meminjam.`,
          type: 'other',
          status: 'sent',
        })
      }
    }
  }

  function handleExtendLoan(loanId: string): { ok: boolean; error?: string } {
    const res = extendLoanAction(loans, loanId)
    if (!res.ok) return { ok: false, error: res.error }
    setLoans(res.list)
    return { ok: true }
  }

  function handleJoinWaitlist(book: Book) {
    const res = createReservationAction(reservations, {
      bookTitle: book.title,
      bookAuthor: book.author,
      bookCategory: book.category,
      memberEmail: user!.email,
      memberName: user!.name,
    })
    if (!res.ok) {
      setModalLoanMsg({ type: 'err', text: res.error })
      return
    }
    setReservations(res.list)
    setModalLoanMsg({
      type: 'ok',
      text: `Kamu masuk antrean reservasi "${book.title}". Kamu akan diberi notifikasi begitu buku tersedia.`,
    })
  }

  function handleClaimReservation(resItem: BookReservation): { ok: boolean; error?: string } {
    const foundBook = catalog.find(
      (b) => b.title.toLowerCase() === resItem.bookTitle.toLowerCase(),
    ) || {
      title: resItem.bookTitle,
      author: resItem.bookAuthor,
      category: resItem.bookCategory,
      color: 'sea',
      label: resItem.bookTitle.toUpperCase(),
      sub: resItem.bookAuthor.toUpperCase(),
      tag: '',
      synopsis: '',
      totalCopies: 5,
    }
    const borrowOut = handleBorrowBook(foundBook)
    if (!borrowOut.ok) return borrowOut
    setReservations((prev) => updateReservationStatusAction(prev, resItem.id, 'selesai'))
    return { ok: true }
  }

  function openBookModal(book: Book) {
    setModalLoanMsg(null)
    setReviewSavedMsg('')
    const mine = reviews.find(
      (r) =>
        r.bookTitle.toLowerCase() === book.title.toLowerCase() &&
        r.reviewerEmail.toLowerCase() === user!.email.toLowerCase(),
    )
    setReviewRating(mine?.rating || 5)
    setReviewComment(mine?.comment || '')
    setSelected(book)
  }

  function openReaderByTitle(bookTitle: string, startInAudio = false) {
    const found = catalog.find((b) => b.title.toLowerCase() === bookTitle.toLowerCase())
    if (found) {
      setSelected(null)
      setReaderTarget({ book: found, startInAudio })
    }
  }

  function handleSubmitReview(e: FormEvent, bookTitle: string) {
    e.preventDefault()
    setReviews((prev) =>
      upsertReviewAction(prev, {
        bookTitle,
        reviewerEmail: user!.email,
        reviewerName: user!.name,
        rating: reviewRating,
        comment: reviewComment,
      }),
    )
    setReviewSavedMsg('Ulasan & rating kamu berhasil disimpan.')
  }

  const stats = [
    {
      icon: 'book',
      value: formatIdNumber(digitalBookCount),
      label: 'Buku digital tersedia',
      live: true,
    },
    {
      icon: 'grid',
      value: formatIdNumber(categoryCount),
      label: 'Kategori pilihan',
      live: false,
    },
    {
      icon: 'headphones',
      value: `${formatIdNumber(digitalBookCount)} judul`,
      label: 'Siap mode Audiobook',
      live: false,
    },
    {
      icon: 'clock',
      value: `${streakInfo.streakCount} hari`,
      label: 'Reading streak-mu',
      live: false,
    },
  ]

  /** Menu navigasi menyesuaikan peran akun */
  const navItems: Array<[string, string]> = isAdmin
    ? [
      ['home', 'Beranda'],
      ['book', 'Jelajahi Buku'],
      ['grid', 'Kelola Katalog'],
      ['users', 'Daftar Member'],
      ['clock', 'Pinjaman Buku'],
      ['mail', 'Riwayat Email'],
      ['settings', 'Pengaturan'],
      ['help', 'Bantuan'],
      ['info', 'Tentang'],
    ]
    : user.role === 'pustakawan'
      ? [
        ['home', 'Beranda'],
        ['book', 'Jelajahi Buku'],
        ['grid', 'Kelola Katalog'],
        ['clock', 'Pinjaman Buku'],
        ['bookmark', 'Koleksi Saya'],
        ['gift', 'Kode Referral'],
        ['settings', 'Pengaturan'],
        ['help', 'Bantuan'],
        ['info', 'Tentang'],
      ]
      : [
        ['home', 'Beranda'],
        ['book', 'Jelajahi Buku'],
        ['clock', 'Pinjaman Buku'],
        ['bookmark', 'Koleksi Saya'],
        ['gift', 'Kode Referral'],
        ['settings', 'Pengaturan'],
        ['help', 'Bantuan'],
        ['info', 'Tentang'],
      ]

  // Jika menu aktif tidak ada di peran ini (mis. setelah ganti akun), kembali ke Beranda
  const allowedLabels = new Set(navItems.map(([, l]) => l))
  if (!allowedLabels.has(active) && active !== 'Bantuan') {
    // jangan setState di render — fallback tampilan ke beranda content
  }

  return (
    <div className={`app-shell ${settings.compactList ? 'compact-list' : ''} ${mobileOpen ? 'mobile-nav-open' : ''}`}>
      {/* Overlay menu HP */}
      <button
        type="button"
        className="mobile-overlay"
        aria-label="Tutup menu"
        onClick={() => setMobileOpen(false)}
      />

      <aside className={`sidebar ${mobileOpen ? 'is-open' : ''}`}>
        <div className="sidebar-mobile-head">
          <span className="sidebar-mobile-title">Menu</span>
          <button type="button" className="sidebar-close-btn" onClick={() => setMobileOpen(false)} aria-label="Tutup">
            ×
          </button>
        </div>
        <a
          className="brand"
          href="#"
          onClick={(e) => {
            e.preventDefault()
            setActive('Beranda')
          }}
        >
          <span className="brand-icon">
            <Icon name="book" size={24} />
          </span>
          aksara
          <span className="brand-dot">.</span>
        </a>
        <div className="sidebar-label">
          {isAdmin ? 'PANEL ADMIN' : user.role === 'pustakawan' ? 'PANEL PUSTAKAWAN' : 'RUANG BACA DIGITALMU'}
        </div>
        <nav>
          {navItems.map(([icon, label]) => (
            <button
              key={label}
              type="button"
              className={`nav-item ${active === label ? 'active' : ''}`}
              onClick={() => {
                setActive(label)
                setMobileOpen(false)
                if (label === 'Jelajahi Buku' || label === 'Beranda') {
                  setCategory('Semua buku')
                  setQuery('')
                }
              }}
            >
              <Icon name={icon} />
              {label}
              {label === 'Koleksi Saya' && <span className="count">{saved.length}</span>}
              {label === 'Daftar Member' && <span className="count">{members.length}</span>}
              {label === 'Pinjaman Buku' && (
                <span className="count">
                  {isStaff ? allActiveLoans.length : myActiveLoans.length}
                </span>
              )}
            </button>
          ))}
        </nav>
        <div className="reading-card">
          <div className="reading-card-head">
            <span className="tiny-book">
              <Icon name="book" size={20} />
            </span>
            <span className="streak-pill">Streak {streakInfo.streakCount} hari</span>
          </div>
          <h3>
            Target baca harian:
            <br />
            {streakInfo.todayMinutes} / {DAILY_READING_GOAL_MINUTES} menit
          </h3>
          <p>
            {streakInfo.todayMinutes >= DAILY_READING_GOAL_MINUTES
              ? 'Target hari ini tercapai! Pertahankan kebiasaan baikmu.'
              : `Kurang ${DAILY_READING_GOAL_MINUTES - streakInfo.todayMinutes} menit lagi untuk menyalakan target hari ini.`}
          </p>
          <div className="reading-dots live-streak-dots">
            {streakInfo.days.map((d) => (
              <div
                key={d.dateKey}
                className="streak-day"
                title={`${d.label} (${d.dateKey}): ${d.minutes} menit`}
              >
                <i
                  className={`${d.reachedGoal ? 'is-done' : d.minutes > 0 ? 'is-partial' : ''} ${d.isToday ? 'is-today' : ''
                    }`}
                />
                <small>{d.label.slice(0, 1)}</small>
              </div>
            ))}
          </div>
          <div className="reading-card-actions">
            <button
              type="button"
              className="streak-quick-btn"
              onClick={() => handleRecordReadingMinutes(5, 1)}
            >
              +5 mnt baca
            </button>
            <button
              type="button"
              className="streak-quick-btn secondary"
              onClick={() => setCardMember(currentMemberRecord)}
            >
              Kartu QR
            </button>
          </div>
        </div>

        <div className="sidebar-bottom">
          <button type="button" onClick={() => setActive('Bantuan')}>
            <Icon name="help" />
            Bantuan & Panduan
          </button>

          <div className={`profile-wrap ${profileFlash ? 'flash' : ''}`} ref={menuRef}>
            <button
              type="button"
              className={`profile profile-trigger ${menuOpen ? 'open' : ''}`}
              onClick={() => setMenuOpen((v) => !v)}
              aria-expanded={menuOpen}
              aria-haspopup="menu"
            >
              <Avatar user={user} />
              <div className="profile-text">
                <strong>{user.name}</strong>
                <small>{roleLabel}</small>
              </div>
              <span className={`chevron-wrap ${menuOpen ? 'up' : ''}`}>
                <Icon name="chevron" size={16} />
              </span>
            </button>

            {menuOpen && (
              <div className="profile-menu" role="menu">
                <div className="profile-menu-head">
                  <Avatar user={user} />
                  <div>
                    <strong>{user.name}</strong>
                    <small>{user.email}</small>
                  </div>
                </div>
                <button type="button" role="menuitem" onClick={openEditProfile}>
                  <Icon name="edit" size={16} />
                  Edit profil & foto
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setCardMember(currentMemberRecord)
                    setMenuOpen(false)
                  }}
                >
                  <Icon name="card" size={16} />
                  Kartu Anggota (QR)
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setActive('Pengaturan')
                    setMenuOpen(false)
                  }}
                >
                  <Icon name="settings" size={16} />
                  Pengaturan
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setActive('Tentang')
                    setMenuOpen(false)
                  }}
                >
                  <Icon name="info" size={16} />
                  Tentang Aksara
                </button>
                <button type="button" role="menuitem" className="danger" onClick={handleLogout}>
                  <Icon name="logout" size={16} />
                  Keluar dari akun
                </button>
              </div>
            )}
          </div>
        </div>
      </aside>

      <main>
        <header>
          <div className="header-left">
            <button
              type="button"
              className="mobile-menu-btn"
              aria-label="Buka menu"
              onClick={() => setMobileOpen(true)}
            >
              <span /><span /><span />
            </button>
            <div className="breadcrumb">
              Perpustakaan <span>/</span> <strong>{active}</strong>
            </div>
          </div>
          <div className="header-right">
            <span className="date">
              {new Date().toLocaleDateString('id-ID', {
                weekday: 'long',
                day: 'numeric',
                month: 'long',
                year: 'numeric',
              })}
            </span>
            <div className="notif-wrap" ref={notifRef}>
              <button
                type="button"
                className="notification"
                aria-label="Notifikasi"
                aria-expanded={notifOpen}
                onClick={() => setNotifOpen((v) => !v)}
              >
                <Icon name="bell" />
                {notifications.length > 0 && (
                  <span className="notif-badge">{notifications.length}</span>
                )}
              </button>
              {notifOpen && (
                <div className="notif-popover" role="dialog" aria-label="Pusat notifikasi">
                  <div className="notif-popover-head">
                    <strong>Notifikasi ({notifications.length})</strong>
                    <button
                      type="button"
                      className="link-btn primary-link"
                      onClick={() => {
                        setNotifOpen(false)
                        setActive('Pinjaman Buku')
                      }}
                    >
                      Lihat pinjaman
                    </button>
                  </div>
                  {notifications.length === 0 ? (
                    <p className="notif-empty">
                      Semua pinjamanmu tepat waktu dan belum ada pemberitahuan baru.
                    </p>
                  ) : (
                    <ul className="notif-list">
                      {notifications.map((item) => (
                        <li key={item.id} className={`notif-item notif-${item.kind}`}>
                          <button
                            type="button"
                            onClick={() => {
                              setNotifOpen(false)
                              setActive('Pinjaman Buku')
                            }}
                          >
                            <strong>{item.title}</strong>
                            <span>{item.detail}</span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </div>
            <div className="header-profile" ref={headerMenuRef}>
              <button
                type="button"
                className="header-avatar-btn"
                onClick={() => setHeaderMenuOpen((v) => !v)}
                aria-label="Menu akun"
                aria-expanded={headerMenuOpen}
              >
                <Avatar user={user} size="small" />
              </button>
              {headerMenuOpen && (
                <div className="profile-menu header-menu" role="menu">
                  <div className="profile-menu-head">
                    <Avatar user={user} />
                    <div>
                      <strong>{user.name}</strong>
                      <small>{user.email}</small>
                    </div>
                  </div>
                  <button type="button" role="menuitem" onClick={openEditProfile}>
                    <Icon name="edit" size={16} />
                    Edit profil & foto
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setCardMember(currentMemberRecord)
                      setHeaderMenuOpen(false)
                    }}
                  >
                    <Icon name="card" size={16} />
                    Kartu Anggota (QR)
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setActive('Pengaturan')
                      setHeaderMenuOpen(false)
                    }}
                  >
                    <Icon name="settings" size={16} />
                    Pengaturan
                  </button>
                  <button type="button" role="menuitem" className="danger" onClick={handleLogout}>
                    <Icon name="logout" size={16} />
                    Keluar dari akun
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        {notice && (
          <div className="notice">
            Selamat datang di Aksara. Temukan buku, simpan ke koleksi, dan mulai perjalanan
            membacamu.
            <button type="button" onClick={() => setNotice(false)}>
              Tutup
            </button>
          </div>
        )}

        <div className="content">
          <div key={active} className="page-transition">
            {/* ========== HALAMAN FITUR ========== */}
            {active === 'Riwayat Email' && isAdmin && <EmailHistoryPage isAdmin={isAdmin} />}
            {active === 'Kode Referral' && (
              <ReferralPage userEmail={user.email} userName={user.name} />
            )}
            {active === 'Pinjaman Buku' && (
              <LoanHistoryPage
                loans={loans}
                reservations={reservations}
                currentUserEmail={user.email}
                isStaff={isStaff}
                onReturnLoan={handleReturnLoan}
                onExtendLoan={handleExtendLoan}
                onOpenReader={openReaderByTitle}
                onCancelReservation={(id) => {
                  setReservations((prev) => updateReservationStatusAction(prev, id, 'dibatalkan'))
                }}
                onClaimReservation={handleClaimReservation}
                onBrowseCatalog={() => {
                  setActive('Jelajahi Buku')
                  setCategory('Semua buku')
                }}
              />
            )}
            {active === 'Daftar Member' && isAdmin && (
              <AdminMembersPage
                members={members}
                loans={loans}
                currentAdminEmail={user.email}
                onUpdateMember={(email, patch) => {
                  setMembers(updateMemberAccount(email, patch))
                }}
                onAddMember={(record) => {
                  if (findAccountByIdentifier(record.user.email)) {
                    return { ok: false, error: 'Email tersebut sudah terdaftar.' }
                  }
                  if (record.username && findAccountByIdentifier(record.username)) {
                    return { ok: false, error: 'Username tersebut sudah dipakai.' }
                  }
                  if (record.nim && findAccountByIdentifier(record.nim)) {
                    return { ok: false, error: 'NIM tersebut sudah terdaftar.' }
                  }
                  setMembers(upsertMemberAccount(record))
                  void logSystemEmail({
                    recipientEmail: record.user.email,
                    subject: 'Akun Aksara Dibuat oleh Admin',
                    body: `Halo ${record.user.name}, akun ${record.user.role} kamu di Perpustakaan Digital Aksara telah didaftarkan oleh Admin.`,
                    type: 'verification',
                    status: 'sent',
                  })
                  return { ok: true }
                }}
                onOpenMemberCard={(member) => setCardMember(member)}
              />
            )}

            {active === 'Pengaturan' && (
              <section className="page-panel">
                <div className="page-panel-head">
                  <div className="eyebrow">AKUN</div>
                  <h1>Pengaturan</h1>
                  <p>Sesuaikan pengalaman membacamu di Aksara.</p>
                </div>

                <div className="settings-grid">
                  <article className="settings-card">
                    <h3>Notifikasi</h3>
                    <label className="settings-toggle">
                      <span>
                        <strong>Pengingat baca harian</strong>
                        <small>Ingatkan untuk membaca 15 menit setiap hari</small>
                      </span>
                      <input
                        type="checkbox"
                        checked={settings.notifyReminder}
                        onChange={(e) =>
                          setSettings((s) => ({ ...s, notifyReminder: e.target.checked }))
                        }
                      />
                    </label>
                    <label className="settings-toggle">
                      <span>
                        <strong>Info koleksi baru</strong>
                        <small>Beritahu saat ada buku baru di katalog</small>
                      </span>
                      <input
                        type="checkbox"
                        checked={settings.notifyPromo}
                        onChange={(e) =>
                          setSettings((s) => ({ ...s, notifyPromo: e.target.checked }))
                        }
                      />
                    </label>
                  </article>

                  <article className="settings-card">
                    <h3>Tampilan</h3>
                    <label className="settings-toggle">
                      <span>
                        <strong>Daftar buku ringkas</strong>
                        <small>Kurangi jarak antar kartu di katalog</small>
                      </span>
                      <input
                        type="checkbox"
                        checked={settings.compactList}
                        onChange={(e) =>
                          setSettings((s) => ({ ...s, compactList: e.target.checked }))
                        }
                      />
                    </label>
                  </article>

                  <article className="settings-card">
                    <h3>Profil</h3>
                    <p className="settings-desc">
                      Ubah nama, email, dan foto profil yang tampil di sidebar serta header.
                    </p>
                    <button type="button" className="primary-button settings-btn" onClick={openEditProfile}>
                      <Icon name="edit" size={16} />
                      Edit profil & foto
                    </button>
                  </article>

                  <article className="settings-card">
                    <h3>Database Supabase</h3>
                    <p className="settings-desc">
                      {supabaseConnected
                        ? 'Terhubung ke Supabase PostgreSQL. Data katalog, member, dan pinjaman buku disinkronkan otomatis.'
                        : 'Berjalan dalam mode penyimpanan browser. Isi VITE_SUPABASE_URL & VITE_SUPABASE_ANON_KEY di .env serta jalankan supabase/schema.sql untuk menghubungkan ke akun Supabase.'}
                    </p>
                    <span className={`pill ${supabaseConnected ? 'status-sent' : ''}`}>
                      {supabaseConnected ? 'Supabase Terhubung' : 'Mode Lokal (Browser)'}
                    </span>
                  </article>

                  <article className="settings-card danger-zone">
                    <h3>Data lokal</h3>
                    <p className="settings-desc">
                      Menghapus katalog tambahan, koleksi, dan pengaturan di perangkat ini. Akun demo
                      dan buku bawaan akan dimuat ulang.
                    </p>
                    <button type="button" className="btn-ghost danger-btn" onClick={clearLocalData}>
                      Pulihkan data default
                    </button>
                  </article>
                </div>
              </section>
            )}


            {/* ========== BANTUAN & PANDUAN ========== */}
            {active === 'Bantuan' && (
              <section className="page-panel help-panel">
                <div className="page-panel-head">
                  <div className="eyebrow">PANDUAN</div>
                  <h1>Bantuan & Panduan</h1>
                  <p>
                    Panduan singkat memakai Aksara: masuk, mencari buku, mengelola koleksi, dan
                    fitur untuk pustakawan/admin.
                  </p>
                </div>

                <div className="help-grid">
                  <article className="help-card">
                    <span className="help-num">01</span>
                    <h3>Masuk ke akun</h3>
                    <p>
                      Gunakan email, NIM, atau username beserta password. Centang <strong>Ingat
                        saya</strong> agar email tersimpan di perangkat ini. Pilih peran{' '}
                      <strong>Deteksi otomatis</strong> jika tidak yakin.
                    </p>
                    <ul>
                      <li>Akun demo: aditya@aksara.id / Aksara123</li>
                      <li>Belum punya akun? Klik <strong>Daftar akun baru</strong></li>
                      <li>Lupa password? Gunakan tautan di samping field password</li>
                    </ul>
                  </article>

                  <article className="help-card">
                    <span className="help-num">02</span>
                    <h3>Menjelajahi katalog</h3>
                    <p>
                      Dari <strong>Beranda</strong> atau <strong>Jelajahi Buku</strong>, saring
                      menurut genre, atau ketik judul/penulis/sinopsis di kotak pencarian.
                    </p>
                    <ul>
                      <li>Klik sampul atau judul untuk membaca sinopsis</li>
                      <li>Ikon bookmark menyimpan buku ke <strong>Koleksi Saya</strong></li>
                      <li>Angka &quot;Buku digital tersedia&quot; mengikuti jumlah katalog secara realtime</li>
                    </ul>
                  </article>

                  <article className="help-card">
                    <span className="help-num">03</span>
                    <h3>Profil & foto</h3>
                    <p>
                      Klik avatar di sidebar atau header, lalu pilih <strong>Edit profil &amp;
                        foto</strong>. Unggah gambar JPG/PNG/WebP (maks. 2 MB).
                    </p>
                    <ul>
                      <li>Nama dan email dapat diubah kapan saja</li>
                      <li>Peran akun tidak dapat diubah sendiri</li>
                      <li>Keluar dari akun mengakhiri sesi di tab ini</li>
                    </ul>
                  </article>

                  <article className="help-card">
                    <span className="help-num">04</span>
                    <h3>Pengaturan</h3>
                    <p>
                      Menu <strong>Pengaturan</strong> mengatur notifikasi, tampilan daftar ringkas,
                      dan pemulihan data lokal di browser.
                    </p>
                    <ul>
                      <li>Pengingat baca harian (simulasi preferensi)</li>
                      <li>Info koleksi baru</li>
                      <li>Pulihkan data default jika katalog terlihat aneh</li>
                    </ul>
                  </article>

                  <article className="help-card">
                    <span className="help-num">05</span>
                    <h3>Untuk pustakawan &amp; admin</h3>
                    <p>
                      Login sebagai pustakawan atau admin untuk menambah buku ke katalog, termasuk
                      genre dan <strong>sinopsis</strong>.
                    </p>
                    <ul>
                      <li>pustakawan@aksara.id / Aksara123</li>
                      <li>grayraven1006@gmail.com / Aksara123</li>
                      <li>Tombol <strong>Tambah buku</strong> muncul di area katalog</li>
                    </ul>
                  </article>

                  <article className="help-card help-card-tip">
                    <span className="help-num">?</span>
                    <h3>Tips &amp; masalah umum</h3>
                    <ul>
                      <li>
                        <strong>Tulisan terlalu kecil / CSS lama:</strong> hard refresh dengan
                        Ctrl+Shift+R (Windows) atau Cmd+Shift+R (Mac).
                      </li>
                      <li>
                        <strong>Login gagal berulang:</strong> setelah 5 kali salah, tunggu sebentar
                        atau pastikan password minimal 8 karakter.
                      </li>
                      <li>
                        <strong>Buku hilang setelah refresh:</strong> data disimpan di localStorage
                        browser; jangan hapus data situs.
                      </li>
                      <li>
                        <strong>Prototipe:</strong> belum ada backend produksi — semua berjalan di
                        browser untuk demonstrasi.
                      </li>
                    </ul>
                  </article>
                </div>
              </section>
            )}

            {/* ========== TENTANG ========== */}
            {active === 'Tentang' && (
              <section className="page-panel about-panel">
                <div className="page-panel-head">
                  <div className="eyebrow">AKSARA</div>
                  <h1>Tentang website ini</h1>
                  <p>Perancangan, pembangunan, dan tujuan Sistem Perpustakaan Digital Aksara.</p>
                </div>

                <div className="about-grid">
                  <article className="about-card">
                    <h3>Apa itu Aksara?</h3>
                    <p>
                      Aksara adalah prototipe <strong>Sistem Perpustakaan Digital</strong> yang
                      dirancang sebagai ruang baca modern: anggota dapat menjelajah katalog,
                      menyimpan koleksi, dan mengelola profil; pustakawan serta admin dapat menambah
                      buku beserta sinopsisnya.
                    </p>
                  </article>

                  <article className="about-card">
                    <h3>Perancangan</h3>
                    <p>
                      Desain UI dimulai dari konsep Figma dengan nuansa tenang perpustakaan: hijau
                      hutan <code>#245943</code>, aksen krem/emas <code>#c29559</code>, tipografi DM
                      Sans + Playfair Display, dan layout sidebar + area baca yang mobile-friendly.
                    </p>
                    <ul>
                      <li>Mobile-first dan responsif</li>
                      <li>Hierarki visual jelas (brand → form → aksi utama)</li>
                      <li>Aksesibilitas: label, kontras, navigasi keyboard</li>
                    </ul>
                  </article>

                  <article className="about-card">
                    <h3>Pembangunan</h3>
                    <p>
                      Dibangun bertahap untuk mata kuliah / proyek multi-platform. Tahap web
                      menggunakan:
                    </p>
                    <ul>
                      <li>
                        <strong>Frontend:</strong> React 19, Vite, TypeScript, Tailwind CSS
                      </li>
                      <li>
                        <strong>Alur auth:</strong> login → daftar → lupa password (simulasi klien)
                      </li>
                      <li>
                        <strong>Data:</strong> state React + localStorage / sessionStorage
                      </li>
                      <li>
                        <strong>Roadmap:</strong> API backend, desktop (Electron/Tauri), mobile (RN/PWA)
                      </li>
                    </ul>
                  </article>

                  <article className="about-card">
                    <h3>Alur Input → Proses → Output</h3>
                    <p>
                      Modul login dirancang mengikuti pola IPO: validasi input, sanitasi, proses
                      autentikasi (simulasi), lalu output sukses/gagal dengan pesan yang aman dan
                      status loading yang jelas.
                    </p>
                  </article>

                  <article className="about-card about-meta">
                    <h3>Identitas proyek</h3>
                    <dl>
                      <div>
                        <dt>Nama sistem</dt>
                        <dd>Aksara — Perpustakaan Digital</dd>
                      </div>
                      <div>
                        <dt>Pengguna</dt>
                        <dd>Anggota, Pustakawan, Admin</dd>
                      </div>
                      <div>
                        <dt>Versi UI</dt>
                        <dd>1.2 · Frontend prototipe</dd>
                      </div>
                      <div>
                        <dt>Catatan</dt>
                        <dd>
                          Ini prototipe pembelajaran. Data tersimpan di browser; belum terhubung
                          database produksi.
                        </dd>
                      </div>
                    </dl>
                  </article>
                </div>
              </section>
            )}

            {/* ========== BERANDA / KATALOG ========== */}
            {showHomeContent && (
              <>
                {active === 'Beranda' && (
                  <>
                    <section className="greeting">
                      <div>
                        <div className="eyebrow">SELALU ADA CERITA BARU</div>
                        <h1>
                          {isAdmin
                            ? `Halo, ${firstName}. Pantau & kelola perpustakaan hari ini.`
                            : user.role === 'pustakawan'
                              ? `Halo, ${firstName}. Siap mengelola koleksi hari ini?`
                              : `Halo, ${firstName}. Mau baca apa hari ini?`}
                        </h1>
                        <p>
                          {isAdmin
                            ? 'Tambah buku, lengkapi sinopsis, dan jaga kualitas katalog digital.'
                            : user.role === 'pustakawan'
                              ? 'Perbarui katalog, bantu anggota menemukan bacaan terbaik.'
                              : 'Jelajahi dunia lewat ribuan buku. Satu halaman, sejuta kemungkinan.'}
                        </p>
                      </div>
                      <span className="member-badge">
                        <i /> Akses tanpa batas
                      </span>
                    </section>

                    <section className="hero">
                      <div className="hero-copy">
                        <div className="hero-kicker">
                          <span /> PERPUSTAKAAN DALAM GENGGAMAN
                        </div>
                        <h2>
                          Buka buku.
                          <br />
                          Buka <em>dunia baru.</em>
                        </h2>
                        <p>
                          Dari cerita yang menginspirasi hingga ilmu yang mengubah
                          <br className="desktop" /> cara pandang. Temukan bacaan berikutnya di sini.
                        </p>
                        <button
                          type="button"
                          onClick={() => {
                            setActive('Jelajahi Buku')
                            document.getElementById('catalog')?.scrollIntoView({ behavior: 'smooth' })
                          }}
                        >
                          Jelajahi koleksi <Icon name="arrow" size={18} />
                        </button>
                        <div className="hero-social">
                          <div className="avatar-stack">
                            <span>R</span>
                            <span>N</span>
                            <span>D</span>
                            <span>A</span>
                          </div>
                          <span>
                            Bersama <strong>12.000+</strong> pembaca lainnya
                          </span>
                        </div>
                      </div>
                      <div className="hero-art" aria-hidden="true">
                        <div className="orbit orbit-one" />
                        <div className="orbit orbit-two" />
                        <span className="spark s1">✦</span>
                        <span className="spark s2">✧</span>
                        <div className="art-book back-book">
                          <span>THE ART OF</span>
                          <strong>
                            slow
                            <br />
                            living
                          </strong>
                          <small>FIND BEAUTY IN EVERYDAY</small>
                          <div className="sun" />
                        </div>
                        <div className="art-book front-book">
                          <small>SEBUAH PERJALANAN MENEMUKAN DIRI</small>
                          <strong>
                            Halaman
                            <br />
                            berikutnya.
                          </strong>
                          <div className="book-window">
                            <div />
                            <i />
                          </div>
                          <span>CERITA UNTUK TUMBUH</span>
                        </div>
                        <div className="floating-label">
                          <Icon name="book" size={17} />
                          <span>Petualangan baru menantimu</span>
                        </div>
                      </div>
                    </section>

                    <section className="stats">
                      {stats.map((s) => (
                        <div className="stat" key={s.label}>
                          <span className="stat-icon">
                            <Icon name={s.icon} size={22} />
                          </span>
                          <div>
                            <strong
                              className={s.live && countPulse ? 'stat-value pulse' : 'stat-value'}
                            >
                              {s.value}
                              {s.live && <span className="live-dot" title="Realtime" />}
                            </strong>
                            <span>{s.label}</span>
                          </div>
                        </div>
                      ))}
                    </section>

                    {/* Ringkasan Cepat Pinjaman Aktif / Panel Admin di Beranda */}
                    {isAdmin ? (
                      <section className="quick-loan-banner">
                        <div>
                          <span className="eyebrow">RINGKASAN ADMIN</span>
                          <h3>
                            {members.length} member terdaftar · {allActiveLoans.length} buku sedang dipinjam
                          </h3>
                          <p>
                            Kelola keanggotaan di menu Daftar Member atau pantau sirkulasi buku aktif.
                          </p>
                        </div>
                        <div className="quick-loan-actions">
                          <button
                            type="button"
                            className="btn-ghost compact-btn"
                            onClick={() => setActive('Pinjaman Buku')}
                          >
                            Lihat Pinjaman ({allActiveLoans.length})
                          </button>
                          <button
                            type="button"
                            className="primary-button compact-btn"
                            onClick={() => setActive('Daftar Member')}
                          >
                            <Icon name="users" size={16} />
                            Daftar Member ({members.length})
                          </button>
                        </div>
                      </section>
                    ) : (
                      myActiveLoans.length > 0 && (
                        <section className="quick-loan-banner">
                          <div>
                            <span className="eyebrow">SEDANG KAMU PINJAM</span>
                            <h3>
                              Kamu sedang meminjam {myActiveLoans.length} buku:{' '}
                              {myActiveLoans.map((l) => l.bookTitle).join(', ')}
                            </h3>
                            <p>
                              Pantau batas pengembalian, perpanjang masa pinjam, atau kembalikan buku
                              kapan saja.
                            </p>
                          </div>
                          <button
                            type="button"
                            className="primary-button compact-btn"
                            onClick={() => setActive('Pinjaman Buku')}
                          >
                            <Icon name="clock" size={16} />
                            History Buku Dipinjam
                          </button>
                        </section>
                      )
                    )}
                  </>
                )}

                <section id="catalog">
                  <div className="section-heading">
                    <div>
                      <h2>
                        {active === 'Koleksi Saya'
                          ? 'Koleksi pribadi'
                          : active === 'Kelola Katalog'
                            ? 'Kelola katalog perpustakaan'
                            : active === 'Jelajahi Buku'
                              ? 'Jelajahi seluruh katalog'
                              : 'Temukan bacaan favoritmu'}
                      </h2>
                      <p>
                        {formatIdNumber(digitalBookCount)} buku · {formatIdNumber(categoryCount)}{' '}
                        genre tersedia
                      </p>
                    </div>
                    <div className="heading-actions">
                      {isStaff && (
                        <button type="button" className="add-book-btn" onClick={openAddBookModal}>
                          <Icon name="plus" size={16} />
                          Tambah buku
                        </button>
                      )}
                      <label className="search">
                        <Icon name="search" size={18} />
                        <input
                          value={query}
                          onChange={(e) => setQuery(e.target.value)}
                          placeholder="Cari judul, penulis, sinopsis..."
                        />
                        <span>⌘ K</span>
                      </label>
                    </div>
                  </div>

                  <div className="category-row">
                    {CATEGORIES.map((c) => (
                      <button
                        key={c}
                        type="button"
                        className={category === c ? 'selected' : ''}
                        onClick={() => setCategory(c)}
                      >
                        {c}
                      </button>
                    ))}
                  </div>


                  {active === 'Kelola Katalog' && (
                    <div className="staff-banner notice" style={{ margin: '0 0 18px' }}>
                      Mode {user.role === 'admin' ? 'admin' : 'pustakawan'}: kamu dapat menambah,
                      mengedit sampul/stok/konten e-book, serta menghapus buku dari katalog.
                    </div>
                  )}

                  <div className="collection-heading">
                    <h3>
                      {category === 'Semua buku' ? 'Rekomendasi untukmu' : category}
                      <span>DIPILIH DENGAN HATI</span>
                    </h3>
                    <button
                      type="button"
                      onClick={() => {
                        setActive('Jelajahi Buku')
                        setCategory('Semua buku')
                        setQuery('')
                      }}
                    >
                      Lihat semua <Icon name="arrow" size={16} />
                    </button>
                  </div>

                  <div className="book-grid">
                    {filtered.map((book, idx) => {
                      const { available, total } = getAvailableCopies(book)
                      const ratingStats = getBookRatingStats(reviews, book.title)
                      const prog = myProgressByTitle.get(book.title.toLowerCase())
                      const isBorrowedByMe = myActiveLoanByTitle.has(book.title.toLowerCase())

                      return (
                        <article className="book-card anim-card" style={{ animationDelay: `${Math.min(idx, 12) * 40}ms` }} key={book.title}>
                          <div className={`cover-area ${book.color}`} onClick={() => openBookModal(book)}>
                            {book.coverImage ? (
                              <img src={book.coverImage} alt={book.title} className="uploaded-cover-img" />
                            ) : (
                              <div className="book-cover">
                                <span className="cover-author">{book.sub}</span>
                                <strong>
                                  {book.label.split('\n').map((line, i) => (
                                    <span key={i}>{line}</span>
                                  ))}
                                </strong>
                                <div className="cover-illustration" />
                                <small>
                                  {book.synopsis
                                    ? book.synopsis.slice(0, 48) + (book.synopsis.length > 48 ? '…' : '')
                                    : 'Sebuah buku untuk perjalananmu'}
                                </small>
                              </div>
                            )}
                            {book.tag && <span className="book-tag">{book.tag}</span>}
                            <button
                              type="button"
                              className={`save-button ${saved.includes(book.title) ? 'is-saved' : ''}`}
                              aria-label={`Simpan ${book.title}`}
                              onClick={(e) => {
                                e.stopPropagation()
                                const already = saved.includes(book.title)
                                setSaved((s) =>
                                  already ? s.filter((t) => t !== book.title) : [...s, book.title],
                                )
                                void toggleSavedBookInSupabase(user.email, book.title, !already)
                              }}
                            >
                              <Icon name="bookmark" size={16} />
                            </button>
                          </div>
                          <div className="book-info">
                            <div className="book-info-top">
                              <span className="book-category">{book.category}</span>
                              {ratingStats.count > 0 && (
                                <span className="rating-chip" title={`${ratingStats.count} ulasan`}>
                                  ★ {ratingStats.average} ({ratingStats.count})
                                </span>
                              )}
                            </div>
                            <button type="button" className="book-title" onClick={() => openBookModal(book)}>
                              {book.title}
                            </button>
                            <p>{book.author}</p>
                            <div className="book-meta">
                              {isBorrowedByMe ? (
                                <span className="borrowed-pill">Sedang dipinjam</span>
                              ) : available > 0 ? (
                                <span className="available">
                                  Tersedia {available}/{total}
                                </span>
                              ) : (
                                <span className="waitlist-pill">Stok habis · Antre</span>
                              )}
                              {prog && prog.percent > 0 && (
                                <span className="progress-chip">Dibaca {prog.percent}%</span>
                              )}
                            </div>
                            {isStaff && active === 'Kelola Katalog' && (
                              <div className="card-staff-actions">
                                <button
                                  type="button"
                                  className="link-btn primary-link"
                                  onClick={() => openEditBookModal(book)}
                                >
                                  <Icon name="edit" size={13} /> Edit
                                </button>
                                <button
                                  type="button"
                                  className="link-btn danger-link"
                                  onClick={() => setDeleteConfirmBook(book)}
                                >
                                  <Icon name="trash" size={13} /> Hapus
                                </button>
                              </div>
                            )}
                          </div>
                        </article>
                      )
                    })}
                  </div>
                  {filtered.length === 0 && (
                    <div className="empty">
                      Belum ada buku di sini. Coba genre lain atau simpan buku ke koleksimu.
                    </div>
                  )}
                </section>
              </>
            )}

          </div>
          <footer>
            <span>Ruang untuk membaca. Ruang untuk bertumbuh.</span>
            <span>aksara — perpustakaan digital</span>
          </footer>
        </div>
      </main>

      {/* Modal detail buku + reader + peminjaman/waitlist + ulasan + rekomendasi serupa */}
      {selected && (() => {
        const activeLoan = myActiveLoanByTitle.get(selected.title.toLowerCase())
        const { available, total } = getAvailableCopies(selected)
        const bookReviews = reviews.filter(
          (r) => r.bookTitle.toLowerCase() === selected.title.toLowerCase(),
        )
        const ratingStats = getBookRatingStats(reviews, selected.title)
        const myReservation = reservations.find(
          (r) =>
            r.bookTitle.toLowerCase() === selected.title.toLowerCase() &&
            r.memberEmail.toLowerCase() === user.email.toLowerCase() &&
            (r.status === 'menunggu' || r.status === 'tersedia'),
        )
        const prog = myProgressByTitle.get(selected.title.toLowerCase())
        const similarBooks = catalog
          .filter((b) => b.title.toLowerCase() !== selected.title.toLowerCase())
          .sort((a, b) => {
            const sameA = a.category === selected.category ? 1 : 0
            const sameB = b.category === selected.category ? 1 : 0
            if (sameA !== sameB) return sameB - sameA
            return (
              getBookRatingStats(reviews, b.title).average -
              getBookRatingStats(reviews, a.title).average
            )
          })
          .slice(0, 3)

        return (
          <div className="modal-backdrop anim-backdrop" onClick={() => setSelected(null)}>
            <section className="modal modal-wide book-detail-modal anim-modal" onClick={(e) => e.stopPropagation()}>
              <button type="button" className="modal-close" onClick={() => setSelected(null)}>
                ×
              </button>
              <span className="eyebrow">KENALI BACAAN BERIKUTNYA</span>
              <h2>{selected.title}</h2>
              <p>Oleh {selected.author}</p>
              <div className="modal-detail">
                <span>{selected.category}</span>
                <span>
                  {activeLoan
                    ? `Dipinjam (${getDaysRemaining(activeLoan.dueAt)} hari tersisa)`
                    : available > 0
                      ? `Tersedia ${available} / ${total} salinan`
                      : `Stok habis (0/${total})`}
                </span>
                {ratingStats.count > 0 && (
                  <span>★ {ratingStats.average} ({ratingStats.count} ulasan)</span>
                )}
                {prog && prog.percent > 0 && <span>Progres baca {prog.percent}%</span>}
              </div>

              <div className="synopsis-block">
                <h4>Sinopsis</h4>
                <p>
                  {selected.synopsis ||
                    'Sinopsis belum tersedia untuk buku ini.'}
                </p>
              </div>

              {modalLoanMsg && (
                <div
                  className={`login-alert ${modalLoanMsg.type === 'ok' ? 'success' : 'error'}`}
                  role="status"
                  style={{ marginBottom: 12 }}
                >
                  <span>{modalLoanMsg.text}</span>
                </div>
              )}

              {/* Tombol Baca E-Book & Dengar Audiobook */}
              <div className="reader-launch-row">
                <button
                  type="button"
                  className="primary-button compact-btn"
                  onClick={() => openReaderByTitle(selected.title, false)}
                >
                  <Icon name="book" size={16} />
                  {prog && prog.percent > 0 ? `Lanjut Baca (${prog.percent}%)` : 'Baca E-Book'}
                </button>
                <button
                  type="button"
                  className="btn-ghost compact-btn"
                  onClick={() => openReaderByTitle(selected.title, true)}
                >
                  <Icon name="headphones" size={16} />
                  Dengar Audiobook
                </button>
                {isStaff && (
                  <>
                    <button
                      type="button"
                      className="btn-ghost compact-btn"
                      onClick={() => openEditBookModal(selected)}
                    >
                      <Icon name="edit" size={15} />
                      Edit Buku
                    </button>
                    <button
                      type="button"
                      className="btn-ghost compact-btn danger-link"
                      onClick={() => setDeleteConfirmBook(selected)}
                    >
                      <Icon name="trash" size={15} />
                      Hapus
                    </button>
                  </>
                )}
              </div>

              <div className="modal-dual-actions" style={{ marginTop: 10 }}>
                {activeLoan ? (
                  <button
                    type="button"
                    className="primary-button"
                    onClick={() => {
                      handleReturnLoan(activeLoan.id)
                      setModalLoanMsg({
                        type: 'ok',
                        text: `Buku "${selected.title}" telah dikembalikan.`,
                      })
                    }}
                  >
                    Kembalikan buku
                    <Icon name="clock" size={18} />
                  </button>
                ) : available > 0 ? (
                  <button
                    type="button"
                    className="primary-button"
                    onClick={() => handleBorrowBook(selected)}
                  >
                    Pinjam buku (7 hari)
                    <Icon name="book" size={18} />
                  </button>
                ) : myReservation ? (
                  <button
                    type="button"
                    className="btn-ghost modal-save-btn"
                    onClick={() => {
                      setSelected(null)
                      setActive('Pinjaman Buku')
                    }}
                  >
                    {myReservation.status === 'tersedia'
                      ? 'Antrean tersedia — Klaim di Pinjaman Buku'
                      : 'Kamu sudah dalam antrean reservasi'}
                  </button>
                ) : (
                  <button
                    type="button"
                    className="primary-button"
                    onClick={() => handleJoinWaitlist(selected)}
                  >
                    Stok Habis — Masuk Antrean (Reservasi)
                    <Icon name="clock" size={18} />
                  </button>
                )}

                <button
                  type="button"
                  className="btn-ghost modal-save-btn"
                  onClick={() => {
                    const already = saved.includes(selected.title)
                    setSaved((s) =>
                      already
                        ? s.filter((t) => t !== selected.title)
                        : [...s, selected.title],
                    )
                    void toggleSavedBookInSupabase(user.email, selected.title, !already)
                  }}
                >
                  {saved.includes(selected.title) ? 'Tersimpan di koleksi' : 'Simpan ke koleksi'}
                  <Icon name="bookmark" size={18} />
                </button>
              </div>

              {/* Rating & Ulasan Pembaca */}
              <div className="modal-section-box">
                <h4>Rating & Ulasan Pembaca ({bookReviews.length})</h4>
                <form
                  className="review-form"
                  onSubmit={(e) => handleSubmitReview(e, selected.title)}
                >
                  <div className="star-picker" role="radiogroup" aria-label="Beri rating">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <button
                        key={star}
                        type="button"
                        className={`star-btn ${reviewRating >= star ? 'active' : ''}`}
                        onClick={() => setReviewRating(star)}
                        aria-label={`${star} bintang`}
                      >
                        ★
                      </button>
                    ))}
                    <span className="star-label">{reviewRating} / 5 bintang</span>
                  </div>
                  <textarea
                    rows={2}
                    value={reviewComment}
                    onChange={(e) => setReviewComment(e.target.value)}
                    placeholder="Bagikan kesan atau ulasan singkatmu tentang buku ini…"
                  />
                  <div className="review-form-foot">
                    {reviewSavedMsg ? (
                      <small className="review-ok">{reviewSavedMsg}</small>
                    ) : (
                      <small className="cell-sub">Tersimpan langsung ke Supabase.</small>
                    )}
                    <button type="submit" className="primary-button compact-btn">
                      Simpan Ulasan
                    </button>
                  </div>
                </form>

                {bookReviews.length > 0 && (
                  <ul className="review-list">
                    {bookReviews.map((rev) => (
                      <li key={rev.id}>
                        <div className="review-item-head">
                          <strong>{rev.reviewerName}</strong>
                          <span className="review-stars">
                            {'★'.repeat(rev.rating)}
                            {'☆'.repeat(5 - rev.rating)}
                          </span>
                        </div>
                        {rev.comment && <p>{rev.comment}</p>}
                        <div className="review-item-foot">
                          <small>{new Date(rev.createdAt).toLocaleDateString('id-ID')}</small>
                          {(isAdmin ||
                            rev.reviewerEmail.toLowerCase() === user.email.toLowerCase()) && (
                              <button
                                type="button"
                                className="link-btn danger-link"
                                onClick={() =>
                                  setReviews((prev) =>
                                    deleteReviewAction(prev, selected.title, rev.reviewerEmail),
                                  )
                                }
                              >
                                Hapus
                              </button>
                            )}
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              {/* Rekomendasi Buku Serupa */}
              {similarBooks.length > 0 && (
                <div className="modal-section-box">
                  <h4>Rekomendasi Buku Serupa</h4>
                  <div className="similar-books-row">
                    {similarBooks.map((sb) => {
                      const sbRating = getBookRatingStats(reviews, sb.title)
                      return (
                        <button
                          key={sb.title}
                          type="button"
                          className="similar-book-card"
                          onClick={() => openBookModal(sb)}
                        >
                          <span className={`mini-cover-dot ${sb.color}`} />
                          <div>
                            <strong>{sb.title}</strong>
                            <small>
                              {sb.author}
                              {sbRating.count > 0 ? ` · ★ ${sbRating.average}` : ''}
                            </small>
                          </div>
                        </button>
                      )
                    })}
                  </div>
                </div>
              )}
            </section>
          </div>
        )
      })()}

      {/* Modal edit profil + foto + biodata permanen */}
      {editOpen && (
        <div className="modal-backdrop anim-backdrop" onClick={() => setEditOpen(false)}>
          <section className="modal profile-modal modal-wide anim-modal" onClick={(e) => e.stopPropagation()}>
            <button type="button" className="modal-close" onClick={() => setEditOpen(false)}>
              ×
            </button>
            <span className="eyebrow">AKUN AKSARA</span>
            <h2>Edit profil & biodata</h2>
            <p className="modal-sub">
              Foto profil dan biodata yang kamu simpan akan tersimpan permanen di database Supabase
              dan tetap ada saat login kembali.
            </p>

            <div className="edit-avatar-preview">
              <div className="avatar-edit-wrap">
                <Avatar
                  user={{
                    name: editName || user.name,
                    initials: makeInitials(editName || user.name),
                    avatar: editAvatar,
                  }}
                  size="large"
                />
                <button
                  type="button"
                  className="avatar-camera-btn"
                  onClick={() => fileInputRef.current?.click()}
                  aria-label="Ubah foto profil"
                >
                  <Icon name="camera" size={14} />
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="sr-only"
                  onChange={handleAvatarFile}
                />
              </div>
              <div>
                <strong>{editName || user.name}</strong>
                <small>{roleLabel}</small>
                <div className="avatar-actions">
                  <button
                    type="button"
                    className="link-btn primary-link"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={editSaving}
                  >
                    Ganti foto
                  </button>
                  {editAvatar && (
                    <button
                      type="button"
                      className="link-btn"
                      onClick={() => {
                        setEditAvatar(undefined)
                        setAvatarRemoved(true)
                      }}
                      disabled={editSaving}
                    >
                      Hapus foto
                    </button>
                  )}
                </div>
              </div>
            </div>

            <form className="edit-form" onSubmit={handleSaveProfile}>
              <div className="member-detail-controls">
                <label>
                  Nama lengkap
                  <input
                    type="text"
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    autoComplete="name"
                    disabled={editSaving}
                    required
                  />
                </label>
                <label>
                  Email
                  <input
                    type="email"
                    value={editEmail}
                    onChange={(e) => setEditEmail(e.target.value)}
                    autoComplete="email"
                    disabled={editSaving}
                    required
                  />
                </label>
              </div>

              <div className="member-detail-controls">
                <label>
                  Nomor HP / WhatsApp
                  <input
                    type="tel"
                    value={editPhone}
                    onChange={(e) => setEditPhone(e.target.value)}
                    placeholder="Contoh: 081234567890"
                    disabled={editSaving}
                  />
                </label>
                <label>
                  NIM / NIP / ID
                  <input
                    type="text"
                    value={editNim}
                    onChange={(e) => setEditNim(e.target.value)}
                    placeholder="Contoh: 240511002"
                    disabled={editSaving}
                  />
                </label>
              </div>

              <div className="member-detail-controls">
                <label>
                  Program Studi / Instansi / Jabatan
                  <input
                    type="text"
                    value={editDepartment}
                    onChange={(e) => setEditDepartment(e.target.value)}
                    placeholder="Contoh: Teknik Informatika / Kepala Perpustakaan"
                    disabled={editSaving}
                  />
                </label>
                <label className="readonly-field">
                  Peran
                  <input type="text" value={roleLabel} readOnly disabled />
                </label>
              </div>

              <label>
                Biodata / Tentang saya
                <textarea
                  rows={3}
                  value={editBio}
                  onChange={(e) => setEditBio(e.target.value)}
                  placeholder="Tuliskan deskripsi singkat, minat baca, atau catatan profilmu..."
                  className="synopsis-input"
                  disabled={editSaving}
                />
              </label>

              {editError && (
                <p className="edit-msg error" role="alert">
                  {editError}
                </p>
              )}
              {editSuccess && (
                <p className="edit-msg success" role="status">
                  {editSuccess}
                </p>
              )}

              <div className="edit-actions">
                <button
                  type="button"
                  className="btn-ghost"
                  onClick={() => setEditOpen(false)}
                  disabled={editSaving}
                >
                  Batal
                </button>
                <button type="submit" className="primary-button" disabled={editSaving}>
                  {editSaving ? 'Menyimpan ke database…' : 'Simpan perubahan'}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}

      {/* Modal Tambah & Edit Buku (CRUD Katalog lengkap) */}
      {addOpen && (
        <div className="modal-backdrop anim-backdrop" onClick={() => setAddOpen(false)}>
          <section className="modal profile-modal modal-wide anim-modal" onClick={(e) => e.stopPropagation()}>
            <button type="button" className="modal-close" onClick={() => setAddOpen(false)}>
              ×
            </button>
            <span className="eyebrow">KELOLA KATALOG</span>
            <h2>{editingOriginalTitle ? 'Edit buku digital' : 'Tambah buku digital'}</h2>
            <p className="modal-sub">
              {editingOriginalTitle
                ? 'Perbarui metadata buku, jumlah stok salinan, sampul, sinopsis, atau konten bacaan.'
                : `Lengkapi data buku termasuk stok salinan dan sinopsis. Jumlah katalog saat ini: ${formatIdNumber(digitalBookCount)}.`}
            </p>
            <form className="edit-form" onSubmit={handleSaveBook}>
              <div className="member-detail-controls">
                <label>
                  Judul buku
                  <input
                    type="text"
                    value={newTitle}
                    onChange={(e) => setNewTitle(e.target.value)}
                    placeholder="Contoh: Laskar Pelangi"
                    required
                  />
                </label>
                <label>
                  Penulis
                  <input
                    type="text"
                    value={newAuthor}
                    onChange={(e) => setNewAuthor(e.target.value)}
                    placeholder="Contoh: Andrea Hirata"
                    required
                  />
                </label>
              </div>

              <div className="member-detail-controls">
                <label>
                  Genre / kategori
                  <select value={newCategory} onChange={(e) => setNewCategory(e.target.value)}>
                    {CATEGORIES.filter((c) => c !== 'Semua buku').map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Stok salinan digital
                  <input
                    type="number"
                    min={0}
                    max={999}
                    value={newCopies}
                    onChange={(e) => setNewCopies(Number(e.target.value))}
                    required
                  />
                </label>
                <label>
                  Label / Tag (opsional)
                  <input
                    type="text"
                    value={newTag}
                    onChange={(e) => setNewTag(e.target.value)}
                    placeholder="Terpopuler / Baru"
                  />
                </label>
              </div>

              <label>
                Sampul buku kustom (opsional, JPG/PNG/WebP maks. 2 MB)
                <div className="cover-upload-row">
                  <button
                    type="button"
                    className="btn-ghost compact-btn"
                    onClick={() => coverFileInputRef.current?.click()}
                  >
                    <Icon name="camera" size={15} />
                    {newCoverImage ? 'Ganti gambar sampul' : 'Unggah gambar sampul'}
                  </button>
                  {newCoverImage && (
                    <>
                      <img src={newCoverImage} alt="Pratinjau sampul" className="cover-thumb-preview" />
                      <button
                        type="button"
                        className="link-btn danger-link"
                        onClick={() => setNewCoverImage(undefined)}
                      >
                        Hapus sampul
                      </button>
                    </>
                  )}
                  <input
                    ref={coverFileInputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    className="sr-only"
                    onChange={handleCoverFileChange}
                  />
                </div>
              </label>

              <label>
                Tautan PDF / E-Book eksternal (opsional)
                <input
                  type="url"
                  value={newPdfUrl}
                  onChange={(e) => setNewPdfUrl(e.target.value)}
                  placeholder="https://.../contoh-ebook.pdf"
                />
              </label>

              <label>
                Sinopsis / deskripsi isi buku
                <textarea
                  value={newSynopsis}
                  onChange={(e) => setNewSynopsis(e.target.value)}
                  placeholder="Tuliskan ringkasan isi buku, tema utama, dan untuk siapa buku ini cocok..."
                  rows={3}
                  className="synopsis-input"
                />
              </label>

              <label>
                Konten teks E-Book / Bab (opsional — pisahkan antar bab dengan baris `---`)
                <textarea
                  value={newEbookContent}
                  onChange={(e) => setNewEbookContent(e.target.value)}
                  placeholder={'Bab 1 — Pembuka\n\nParagraf pertama...\n\n---\n\nBab 2 — Lanjutan\n\nParagraf berikutnya...'}
                  rows={4}
                  className="synopsis-input"
                />
              </label>

              {bookFormError && (
                <p className="edit-msg error" role="alert">
                  {bookFormError}
                </p>
              )}

              <div className="edit-actions">
                <button type="button" className="btn-ghost" onClick={() => setAddOpen(false)}>
                  Batal
                </button>
                <button type="submit" className="primary-button">
                  {editingOriginalTitle ? 'Simpan perubahan buku' : 'Tambahkan ke katalog'}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}

      {/* Dialog Konfirmasi Hapus Buku */}
      {deleteConfirmBook && (
        <div className="modal-backdrop anim-backdrop" onClick={() => setDeleteConfirmBook(null)}>
          <section className="modal anim-modal" onClick={(e) => e.stopPropagation()}>
            <button type="button" className="modal-close" onClick={() => setDeleteConfirmBook(null)}>
              ×
            </button>
            <span className="eyebrow">KONFIRMASI HAPUS</span>
            <h2>Hapus &ldquo;{deleteConfirmBook.title}&rdquo;?</h2>
            <p className="modal-sub">
              Buku ini akan dihapus permanen dari katalog lokal dan database Supabase. Riwayat
              peminjaman terdahulu tetap tersimpan untuk arsip.
            </p>
            <div className="edit-actions" style={{ marginTop: 18 }}>
              <button
                type="button"
                className="btn-ghost"
                onClick={() => setDeleteConfirmBook(null)}
              >
                Batal
              </button>
              <button
                type="button"
                className="primary-button danger-solid-btn"
                onClick={() => handleConfirmDeleteBook(deleteConfirmBook)}
              >
                Ya, Hapus Buku
              </button>
            </div>
          </section>
        </div>
      )}

      {/* Modal In-App E-Book Reader & Audiobook Player */}
      {readerTarget && (
        <BookReaderModal
          book={readerTarget.book}
          initialPage={
            myProgressByTitle.get(readerTarget.book.title.toLowerCase())?.currentPage || 1
          }
          startInAudioMode={readerTarget.startInAudio}
          onClose={() => setReaderTarget(null)}
          onProgressChange={handleReaderProgress}
          onRecordMinutes={handleRecordReadingMinutes}
        />
      )}

      {/* Modal Kartu Anggota Digital (QR Code) */}
      {cardMember && (
        <MemberCardModal
          member={cardMember}
          activeLoansCount={
            loans.filter(
              (l) =>
                l.borrowerEmail.toLowerCase() === cardMember.user.email.toLowerCase() &&
                l.status === 'dipinjam',
            ).length
          }
          streakCount={getLast7DaysStreak(readingSessions, cardMember.user.email).streakCount}
          onClose={() => setCardMember(null)}
        />
      )}

      {/* Navigasi bawah khusus HP */}
      <nav className="mobile-bottom-nav" aria-label="Menu utama">
        {(isAdmin
          ? ([['home', 'Beranda'], ['grid', 'Katalog'], ['users', 'Member'], ['clock', 'Pinjaman']] as const)
          : user.role === 'pustakawan'
            ? ([['home', 'Beranda'], ['book', 'Buku'], ['grid', 'Katalog'], ['clock', 'Pinjaman']] as const)
            : ([['home', 'Beranda'], ['book', 'Buku'], ['clock', 'Pinjaman'], ['bookmark', 'Koleksi']] as const)
        ).map(([icon, label]) => {
          const full =
            label === 'Buku'
              ? 'Jelajahi Buku'
              : label === 'Katalog'
                ? 'Kelola Katalog'
                : label === 'Member'
                  ? 'Daftar Member'
                  : label === 'Pinjaman'
                    ? 'Pinjaman Buku'
                    : label === 'Koleksi'
                      ? 'Koleksi Saya'
                      : label
          return (
            <button
              key={label}
              type="button"
              className={active === full ? 'active' : ''}
              onClick={() => {
                setActive(full)
                setMobileOpen(false)
                if (full === 'Jelajahi Buku' || full === 'Beranda') {
                  setCategory('Semua buku')
                  setQuery('')
                }
              }}
            >
              <Icon name={icon} size={20} />
              <span>{label}</span>
            </button>
          )
        })}
      </nav>
    </div>
  )
}