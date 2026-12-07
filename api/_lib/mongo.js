import mongoose from 'mongoose'

export const SEED_BOOKS = [
  {
    title: 'Laut Bercerita',
    author: 'Leila S. Chudori',
    category: 'Fiksi',
    color: 'sea',
    label: 'LAUT\nBERCERITA',
    sub: 'LEILA S. CHUDORI',
    tag: 'Terpopuler',
    totalCopies: 5,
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
    totalCopies: 5,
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
    totalCopies: 5,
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
    totalCopies: 5,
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
    totalCopies: 5,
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
    totalCopies: 5,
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
    totalCopies: 5,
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
    totalCopies: 5,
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
    totalCopies: 5,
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
    totalCopies: 5,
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
    totalCopies: 5,
    synopsis:
      'Kehidupan Albert Einstein: kejeniusan, imajinasi, dan sisi manusiawi ilmuwan yang mengubah fisika modern.',
  },
]

const bookSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, unique: true, index: true },
    author: { type: String, required: true, trim: true },
    category: { type: String, required: true, default: 'Fiksi', trim: true, index: true },
    color: { type: String, default: 'sea', trim: true },
    label: { type: String, required: true },
    sub: { type: String, default: '' },
    tag: { type: String, default: '' },
    synopsis: { type: String, default: '' },
    totalCopies: { type: Number, default: 5, min: 0, max: 999 },
    coverImage: { type: String, default: null },
    pdfUrl: { type: String, default: null },
    ebookContent: { type: String, default: null },
  },
  {
    timestamps: true,
    versionKey: false,
  },
)

export const BookModel = mongoose.models.Book || mongoose.model('Book', bookSchema, 'books')

export function isMongoConfigured() {
  const uri = (process.env.MONGODB_URI || '').trim()
  return Boolean(uri && /^mongodb(\+srv)?:\/\//i.test(uri))
}

export async function connectMongo() {
  if (!isMongoConfigured()) return null
  if (mongoose.connection.readyState === 1) return mongoose

  const g = globalThis
  if (!g.__aksaraMongoPromise) {
    const uri = (process.env.MONGODB_URI || '').trim()
    const dbName = (process.env.MONGODB_DB_NAME || 'aksara').trim() || 'aksara'
    g.__aksaraMongoPromise = mongoose
      .connect(uri, { dbName, serverSelectionTimeoutMS: 6000 })
      .catch((err) => {
        g.__aksaraMongoPromise = null
        throw err
      })
  }
  return g.__aksaraMongoPromise
}

export function escapeRegex(s) {
  return String(s || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

export function makeDefaultLabel(title) {
  return String(title || '')
    .trim()
    .split(/\s+/)
    .slice(0, 3)
    .map((w) => w.toUpperCase())
    .join('\n')
}

export function serializeBook(doc) {
  return {
    id: String(doc._id ?? doc.id ?? ''),
    title: String(doc.title ?? ''),
    author: String(doc.author ?? ''),
    category: String(doc.category ?? 'Fiksi'),
    color: String(doc.color ?? 'sea'),
    label: String(doc.label ?? doc.title ?? ''),
    sub: String(doc.sub ?? ''),
    tag: String(doc.tag ?? ''),
    synopsis: String(doc.synopsis ?? ''),
    totalCopies: typeof doc.totalCopies === 'number' ? doc.totalCopies : 5,
    coverImage: typeof doc.coverImage === 'string' && doc.coverImage ? doc.coverImage : undefined,
    pdfUrl: typeof doc.pdfUrl === 'string' && doc.pdfUrl ? doc.pdfUrl : undefined,
    ebookContent:
      typeof doc.ebookContent === 'string' && doc.ebookContent ? doc.ebookContent : undefined,
    createdAt: doc.createdAt ? new Date(doc.createdAt).toISOString() : undefined,
    updatedAt: doc.updatedAt ? new Date(doc.updatedAt).toISOString() : undefined,
  }
}

export async function findBookByIdOrTitle(rawParam) {
  const decoded = decodeURIComponent(String(rawParam || '')).trim()
  if (!decoded) return null
  if (mongoose.Types.ObjectId.isValid(decoded)) {
    const byId = await BookModel.findById(decoded)
    if (byId) return byId
  }
  return BookModel.findOne({
    title: { $regex: new RegExp(`^${escapeRegex(decoded)}$`, 'i') },
  })
}

export function parseJsonBody(req) {
  if (typeof req.body === 'string') {
    try {
      return JSON.parse(req.body || '{}')
    } catch {
      return {}
    }
  }
  return req.body && typeof req.body === 'object' ? req.body : {}
}
