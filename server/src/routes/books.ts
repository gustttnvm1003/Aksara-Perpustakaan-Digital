import { Router } from 'express'
import mongoose from 'mongoose'
import { z } from 'zod'
import { connectMongo, isMongoConfigured } from '../config/mongo.js'
import { BookModel, serializeBook } from '../models/Book.js'
import { SEED_BOOKS } from '../data/seedBooks.js'

const router = Router()

const createBookSchema = z.object({
  title: z.string().trim().min(1, 'Judul buku wajib diisi.').max(200),
  author: z.string().trim().min(1, 'Penulis wajib diisi.').max(160),
  category: z.string().trim().min(1).max(80).default('Fiksi'),
  color: z.string().trim().min(1).max(40).default('sea'),
  label: z.string().trim().min(1).max(120).optional(),
  sub: z.string().trim().max(160).optional(),
  tag: z.string().trim().max(60).optional().default(''),
  synopsis: z.string().trim().max(4000).optional().default(''),
  totalCopies: z.coerce.number().int().min(0).max(999).default(5),
  coverImage: z.string().max(1_500_000).nullable().optional(),
  pdfUrl: z.string().max(1000).nullable().optional(),
  ebookContent: z.string().max(500_000).nullable().optional(),
})

const updateBookSchema = createBookSchema.partial()

function makeDefaultLabel(title: string): string {
  return title
    .split(/\s+/)
    .slice(0, 3)
    .map((w) => w.toUpperCase())
    .join('\n')
}

function escapeRegex(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

async function ensureMongoReady() {
  if (!isMongoConfigured()) {
    return {
      ok: false as const,
      status: 503,
      error: 'MONGODB_URI belum dikonfigurasi pada server/.env.',
    }
  }
  try {
    await connectMongo()
    return { ok: true as const }
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Gagal terhubung ke MongoDB.'
    return { ok: false as const, status: 503, error: `Koneksi MongoDB gagal: ${msg}` }
  }
}

async function findBookByIdOrTitle(rawParam: string) {
  const decoded = decodeURIComponent(rawParam).trim()
  if (!decoded) return null
  if (mongoose.Types.ObjectId.isValid(decoded)) {
    const byId = await BookModel.findById(decoded)
    if (byId) return byId
  }
  return BookModel.findOne({
    title: { $regex: new RegExp(`^${escapeRegex(decoded)}$`, 'i') },
  })
}

/** READ: GET /api/books (mendukung filter ?category= dan pencarian ?q=) */
router.get('/', async (req, res) => {
  const ready = await ensureMongoReady()
  if (!ready.ok) {
    return res.status(ready.status).json({ ok: false, configured: isMongoConfigured(), error: ready.error })
  }

  try {
    const total = await BookModel.countDocuments()
    if (total === 0) {
      await BookModel.insertMany(SEED_BOOKS, { ordered: false }).catch(() => undefined)
    }

    const filter: Record<string, unknown> = {}
    const category = typeof req.query.category === 'string' ? req.query.category.trim() : ''
    const q = typeof req.query.q === 'string' ? req.query.q.trim() : ''

    if (category && category.toLowerCase() !== 'semua buku') {
      filter.category = category
    }
    if (q) {
      const rx = new RegExp(escapeRegex(q), 'i')
      filter.$or = [{ title: rx }, { author: rx }, { category: rx }, { synopsis: rx }]
    }

    const docs = await BookModel.find(filter).sort({ createdAt: 1 }).lean()
    return res.json({
      ok: true,
      source: 'mongodb',
      count: docs.length,
      data: docs.map((d) => serializeBook(d as Record<string, unknown>)),
    })
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Gagal memuat katalog buku dari MongoDB.'
    return res.status(500).json({ ok: false, error: msg })
  }
})

/** READ ONE: GET /api/books/:id */
router.get('/:id', async (req, res) => {
  const ready = await ensureMongoReady()
  if (!ready.ok) {
    return res.status(ready.status).json({ ok: false, error: ready.error })
  }

  try {
    const doc = await findBookByIdOrTitle(req.params.id)
    if (!doc) {
      return res.status(404).json({ ok: false, error: 'Buku tidak ditemukan.' })
    }
    return res.json({
      ok: true,
      source: 'mongodb',
      data: serializeBook(doc.toObject()),
    })
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Gagal membaca detail buku.'
    return res.status(500).json({ ok: false, error: msg })
  }
})

/** CREATE: POST /api/books */
router.post('/', async (req, res) => {
  const ready = await ensureMongoReady()
  if (!ready.ok) {
    return res.status(ready.status).json({ ok: false, error: ready.error })
  }

  const parsed = createBookSchema.safeParse(req.body)
  if (!parsed.success) {
    return res.status(400).json({
      ok: false,
      error: parsed.error.issues[0]?.message || 'Data buku tidak valid.',
    })
  }

  const input = parsed.data
  try {
    const existing = await BookModel.findOne({
      title: { $regex: new RegExp(`^${escapeRegex(input.title)}$`, 'i') },
    })
    if (existing) {
      return res.status(409).json({
        ok: false,
        error: 'Judul buku tersebut sudah ada di katalog MongoDB.',
      })
    }

    const created = await BookModel.create({
      title: input.title,
      author: input.author,
      category: input.category,
      color: input.color,
      label: input.label || makeDefaultLabel(input.title),
      sub: input.sub || input.author.toUpperCase(),
      tag: input.tag,
      synopsis:
        input.synopsis ||
        'Sinopsis belum diisi. Admin atau pustakawan dapat melengkapi deskripsi buku ini.',
      totalCopies: input.totalCopies,
      coverImage: input.coverImage || null,
      pdfUrl: input.pdfUrl || null,
      ebookContent: input.ebookContent || null,
    })

    return res.status(201).json({
      ok: true,
      source: 'mongodb',
      data: serializeBook(created.toObject()),
    })
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Gagal menambahkan buku ke MongoDB.'
    return res.status(500).json({ ok: false, error: msg })
  }
})

/** UPDATE: PUT /api/books/:id dan PATCH /api/books/:id */
async function handleUpdateBook(req: import('express').Request, res: import('express').Response) {
  const ready = await ensureMongoReady()
  if (!ready.ok) {
    return res.status(ready.status).json({ ok: false, error: ready.error })
  }

  const parsed = updateBookSchema.safeParse(req.body)
  if (!parsed.success) {
    return res.status(400).json({
      ok: false,
      error: parsed.error.issues[0]?.message || 'Data pembaruan buku tidak valid.',
    })
  }

  try {
    const existing = await findBookByIdOrTitle(req.params.id)
    if (!existing) {
      return res.status(404).json({ ok: false, error: 'Buku tidak ditemukan di MongoDB.' })
    }

    const patch = parsed.data
    if (patch.title && patch.title.toLowerCase() !== existing.title.toLowerCase()) {
      const duplicate = await BookModel.findOne({
        _id: { $ne: existing._id },
        title: { $regex: new RegExp(`^${escapeRegex(patch.title)}$`, 'i') },
      })
      if (duplicate) {
        return res.status(409).json({
          ok: false,
          error: 'Judul buku lain dengan nama tersebut sudah ada.',
        })
      }
    }

    if (patch.title !== undefined) existing.title = patch.title
    if (patch.author !== undefined) existing.author = patch.author
    if (patch.category !== undefined) existing.category = patch.category
    if (patch.color !== undefined) existing.color = patch.color
    if (patch.label !== undefined) existing.label = patch.label
    if (patch.sub !== undefined) existing.sub = patch.sub
    if (patch.tag !== undefined) existing.tag = patch.tag
    if (patch.synopsis !== undefined) existing.synopsis = patch.synopsis
    if (patch.totalCopies !== undefined) existing.totalCopies = patch.totalCopies
    if (patch.coverImage !== undefined) existing.coverImage = patch.coverImage || null
    if (patch.pdfUrl !== undefined) existing.pdfUrl = patch.pdfUrl || null
    if (patch.ebookContent !== undefined) existing.ebookContent = patch.ebookContent || null

    await existing.save()

    return res.json({
      ok: true,
      source: 'mongodb',
      data: serializeBook(existing.toObject()),
    })
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Gagal memperbarui buku di MongoDB.'
    return res.status(500).json({ ok: false, error: msg })
  }
}

router.put('/:id', handleUpdateBook)
router.patch('/:id', handleUpdateBook)

/** DELETE: DELETE /api/books/:id */
router.delete('/:id', async (req, res) => {
  const ready = await ensureMongoReady()
  if (!ready.ok) {
    return res.status(ready.status).json({ ok: false, error: ready.error })
  }

  try {
    const existing = await findBookByIdOrTitle(req.params.id)
    if (!existing) {
      return res.status(404).json({ ok: false, error: 'Buku tidak ditemukan di MongoDB.' })
    }

    const deletedId = String(existing._id)
    const deletedTitle = existing.title
    await existing.deleteOne()

    return res.json({
      ok: true,
      source: 'mongodb',
      deletedId,
      deletedTitle,
    })
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Gagal menghapus buku dari MongoDB.'
    return res.status(500).json({ ok: false, error: msg })
  }
})

export default router
