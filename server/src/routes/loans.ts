import { Router } from 'express'
import { z } from 'zod'
import { prisma } from '../lib/prisma.js'
import { requireAuth } from '../middleware/auth.js'

const router = Router()

const querySchema = z.object({
  status: z.enum(['dipinjam', 'dikembalikan', 'terlambat']).optional(),
  q: z.string().max(200).optional(),
})

router.get('/', requireAuth, async (req, res) => {
  const parsed = querySchema.safeParse(req.query)
  if (!parsed.success) {
    return res.status(400).json({ error: 'Parameter tidak valid' })
  }
  const isStaff = req.user!.role === 'admin' || req.user!.role === 'pustakawan'
  const where: Record<string, unknown> = {}
  if (!isStaff) {
    where.borrowerEmail = req.user!.email.toLowerCase()
  }
  if (parsed.data.status) {
    where.status = parsed.data.status
  }
  if (parsed.data.q?.trim()) {
    const term = parsed.data.q.trim()
    where.OR = [
      { bookTitle: { contains: term, mode: 'insensitive' } },
      { bookAuthor: { contains: term, mode: 'insensitive' } },
      { borrowerName: { contains: term, mode: 'insensitive' } },
      { borrowerEmail: { contains: term, mode: 'insensitive' } },
    ]
  }

  const items = await prisma.bookLoan.findMany({
    where,
    orderBy: { borrowedAt: 'desc' },
  })

  res.json({ items })
})

const createLoanSchema = z.object({
  bookTitle: z.string().min(1).max(200),
  bookAuthor: z.string().min(1).max(200),
  bookCategory: z.string().max(100).default('Fiksi'),
  bookColor: z.string().max(50).default('sea'),
  durationDays: z.number().int().min(1).max(30).default(7),
})

router.post('/', requireAuth, async (req, res) => {
  const parsed = createLoanSchema.safeParse(req.body)
  if (!parsed.success) {
    return res.status(400).json({ error: 'Data peminjaman tidak valid' })
  }
  const email = req.user!.email.toLowerCase()

  const activeDuplicate = await prisma.bookLoan.findFirst({
    where: {
      borrowerEmail: email,
      bookTitle: { equals: parsed.data.bookTitle, mode: 'insensitive' },
      status: 'dipinjam',
    },
  })
  if (activeDuplicate) {
    return res.status(409).json({ error: 'Buku ini sedang kamu pinjam.' })
  }

  const dueAt = new Date(Date.now() + parsed.data.durationDays * 24 * 60 * 60 * 1000)
  const item = await prisma.bookLoan.create({
    data: {
      userId: req.user!.id,
      bookTitle: parsed.data.bookTitle,
      bookAuthor: parsed.data.bookAuthor,
      bookCategory: parsed.data.bookCategory,
      bookColor: parsed.data.bookColor,
      borrowerEmail: email,
      borrowerName: req.user!.name,
      dueAt,
      status: 'dipinjam',
    },
  })

  res.status(201).json({ item })
})

router.patch('/:id/return', requireAuth, async (req, res) => {
  const loan = await prisma.bookLoan.findUnique({ where: { id: req.params.id } })
  if (!loan) return res.status(404).json({ error: 'Data peminjaman tidak ditemukan' })

  const isStaff = req.user!.role === 'admin' || req.user!.role === 'pustakawan'
  if (!isStaff && loan.borrowerEmail !== req.user!.email.toLowerCase()) {
    return res.status(403).json({ error: 'Tidak diizinkan mengubah peminjaman ini' })
  }

  const updated = await prisma.bookLoan.update({
    where: { id: loan.id },
    data: {
      status: 'dikembalikan',
      returnedAt: new Date(),
    },
  })
  res.json({ item: updated })
})

router.patch('/:id/extend', requireAuth, async (req, res) => {
  const loan = await prisma.bookLoan.findUnique({ where: { id: req.params.id } })
  if (!loan) return res.status(404).json({ error: 'Data peminjaman tidak ditemukan' })
  if (loan.status === 'dikembalikan') {
    return res.status(400).json({ error: 'Buku yang sudah dikembalikan tidak bisa diperpanjang' })
  }
  if (loan.extendedCount >= 2) {
    return res.status(400).json({ error: 'Batas perpanjangan maksimal 2 kali telah tercapai' })
  }

  const isStaff = req.user!.role === 'admin' || req.user!.role === 'pustakawan'
  if (!isStaff && loan.borrowerEmail !== req.user!.email.toLowerCase()) {
    return res.status(403).json({ error: 'Tidak diizinkan memperpanjang peminjaman ini' })
  }

  const baseDate = loan.dueAt > new Date() ? loan.dueAt : new Date()
  const nextDue = new Date(baseDate.getTime() + 7 * 24 * 60 * 60 * 1000)

  const updated = await prisma.bookLoan.update({
    where: { id: loan.id },
    data: {
      dueAt: nextDue,
      extendedCount: loan.extendedCount + 1,
      status: 'dipinjam',
    },
  })
  res.json({ item: updated })
})

export default router
