import {
  BookModel,
  SEED_BOOKS,
  connectMongo,
  escapeRegex,
  isMongoConfigured,
  makeDefaultLabel,
  parseJsonBody,
  serializeBook,
} from '../_lib/mongo.js'

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*')
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS')
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization')

  if (req.method === 'OPTIONS') {
    return res.status(204).end()
  }

  if (!isMongoConfigured()) {
    return res.status(503).json({
      ok: false,
      configured: false,
      error: 'MONGODB_URI belum dikonfigurasi pada Environment Variables Vercel.',
    })
  }

  try {
    await connectMongo()
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Gagal terhubung ke MongoDB.'
    return res.status(503).json({ ok: false, configured: true, error: `Koneksi MongoDB gagal: ${msg}` })
  }

  if (req.method === 'GET') {
    try {
      const total = await BookModel.countDocuments()
      if (total === 0) {
        await BookModel.insertMany(SEED_BOOKS, { ordered: false }).catch(() => undefined)
      }

      const filter = {}
      const category = typeof req.query?.category === 'string' ? req.query.category.trim() : ''
      const q = typeof req.query?.q === 'string' ? req.query.q.trim() : ''

      if (category && category.toLowerCase() !== 'semua buku') {
        filter.category = category
      }
      if (q) {
        const rx = new RegExp(escapeRegex(q), 'i')
        filter.$or = [{ title: rx }, { author: rx }, { category: rx }, { synopsis: rx }]
      }

      const docs = await BookModel.find(filter).sort({ createdAt: 1 }).lean()
      return res.status(200).json({
        ok: true,
        source: 'mongodb',
        count: docs.length,
        data: docs.map(serializeBook),
      })
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal membaca katalog buku.'
      return res.status(500).json({ ok: false, error: msg })
    }
  }

  if (req.method === 'POST') {
    const body = parseJsonBody(req)
    const title = typeof body.title === 'string' ? body.title.trim() : ''
    const author = typeof body.author === 'string' ? body.author.trim() : ''
    if (!title || !author) {
      return res.status(400).json({ ok: false, error: 'Judul dan penulis wajib diisi.' })
    }

    try {
      const existing = await BookModel.findOne({
        title: { $regex: new RegExp(`^${escapeRegex(title)}$`, 'i') },
      })
      if (existing) {
        return res.status(409).json({ ok: false, error: 'Judul buku tersebut sudah ada di katalog.' })
      }

      const copies = Math.max(0, Math.min(999, Number(body.totalCopies ?? 5) || 0))
      const created = await BookModel.create({
        title,
        author,
        category: typeof body.category === 'string' && body.category.trim() ? body.category.trim() : 'Fiksi',
        color: typeof body.color === 'string' && body.color.trim() ? body.color.trim() : 'sea',
        label: typeof body.label === 'string' && body.label.trim() ? body.label : makeDefaultLabel(title),
        sub: typeof body.sub === 'string' && body.sub.trim() ? body.sub : author.toUpperCase(),
        tag: typeof body.tag === 'string' ? body.tag.trim() : '',
        synopsis:
          typeof body.synopsis === 'string' && body.synopsis.trim()
            ? body.synopsis.trim()
            : 'Sinopsis belum diisi. Admin atau pustakawan dapat melengkapi deskripsi buku ini.',
        totalCopies: copies,
        coverImage: typeof body.coverImage === 'string' && body.coverImage ? body.coverImage : null,
        pdfUrl: typeof body.pdfUrl === 'string' && body.pdfUrl.trim() ? body.pdfUrl.trim() : null,
        ebookContent:
          typeof body.ebookContent === 'string' && body.ebookContent.trim()
            ? body.ebookContent.trim()
            : null,
      })

      return res.status(201).json({
        ok: true,
        source: 'mongodb',
        data: serializeBook(created.toObject()),
      })
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal menambahkan buku.'
      return res.status(500).json({ ok: false, error: msg })
    }
  }

  return res.status(405).json({ ok: false, error: 'Method tidak diizinkan.' })
}
