import {
  BookModel,
  connectMongo,
  escapeRegex,
  findBookByIdOrTitle,
  isMongoConfigured,
  parseJsonBody,
  serializeBook,
} from '../_lib/mongo.js'

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*')
  res.setHeader('Access-Control-Allow-Methods', 'GET, PUT, PATCH, DELETE, OPTIONS')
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

  const rawId = Array.isArray(req.query?.id) ? req.query.id[0] : req.query?.id
  if (!rawId) {
    return res.status(400).json({ ok: false, error: 'Parameter ID buku wajib disertakan.' })
  }

  if (req.method === 'GET') {
    try {
      const doc = await findBookByIdOrTitle(rawId)
      if (!doc) {
        return res.status(404).json({ ok: false, error: 'Buku tidak ditemukan.' })
      }
      return res.status(200).json({
        ok: true,
        source: 'mongodb',
        data: serializeBook(doc.toObject()),
      })
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal membaca detail buku.'
      return res.status(500).json({ ok: false, error: msg })
    }
  }

  if (req.method === 'PUT' || req.method === 'PATCH') {
    const body = parseJsonBody(req)
    try {
      const existing = await findBookByIdOrTitle(rawId)
      if (!existing) {
        return res.status(404).json({ ok: false, error: 'Buku tidak ditemukan.' })
      }

      if (typeof body.title === 'string' && body.title.trim()) {
        const nextTitle = body.title.trim()
        if (nextTitle.toLowerCase() !== existing.title.toLowerCase()) {
          const dup = await BookModel.findOne({
            _id: { $ne: existing._id },
            title: { $regex: new RegExp(`^${escapeRegex(nextTitle)}$`, 'i') },
          })
          if (dup) {
            return res.status(409).json({ ok: false, error: 'Judul buku lain dengan nama tersebut sudah ada.' })
          }
        }
        existing.title = nextTitle
      }
      if (typeof body.author === 'string' && body.author.trim()) existing.author = body.author.trim()
      if (typeof body.category === 'string' && body.category.trim()) existing.category = body.category.trim()
      if (typeof body.color === 'string' && body.color.trim()) existing.color = body.color.trim()
      if (typeof body.label === 'string' && body.label.trim()) existing.label = body.label
      if (typeof body.sub === 'string') existing.sub = body.sub
      if (typeof body.tag === 'string') existing.tag = body.tag.trim()
      if (typeof body.synopsis === 'string') existing.synopsis = body.synopsis.trim()
      if (body.totalCopies !== undefined) {
        existing.totalCopies = Math.max(0, Math.min(999, Number(body.totalCopies) || 0))
      }
      if (body.coverImage !== undefined) existing.coverImage = body.coverImage || null
      if (body.pdfUrl !== undefined) existing.pdfUrl = body.pdfUrl || null
      if (body.ebookContent !== undefined) existing.ebookContent = body.ebookContent || null

      await existing.save()
      return res.status(200).json({
        ok: true,
        source: 'mongodb',
        data: serializeBook(existing.toObject()),
      })
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal memperbarui buku.'
      return res.status(500).json({ ok: false, error: msg })
    }
  }

  if (req.method === 'DELETE') {
    try {
      const existing = await findBookByIdOrTitle(rawId)
      if (!existing) {
        return res.status(404).json({ ok: false, error: 'Buku tidak ditemukan.' })
      }
      const deletedId = String(existing._id)
      const deletedTitle = existing.title
      await existing.deleteOne()
      return res.status(200).json({
        ok: true,
        source: 'mongodb',
        deletedId,
        deletedTitle,
      })
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal menghapus buku.'
      return res.status(500).json({ ok: false, error: msg })
    }
  }

  return res.status(405).json({ ok: false, error: 'Method tidak diizinkan.' })
}
