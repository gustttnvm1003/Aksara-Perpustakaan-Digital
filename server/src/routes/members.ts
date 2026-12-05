import { Router } from 'express'
import { z } from 'zod'
import { prisma } from '../lib/prisma.js'
import { requireAuth, requireAdmin } from '../middleware/auth.js'

const router = Router()

const listQuerySchema = z.object({
  q: z.string().max(200).optional(),
  role: z.enum(['anggota', 'pustakawan', 'admin']).optional(),
  status: z.enum(['aktif', 'nonaktif', 'diblokir']).optional(),
})

router.get('/', requireAuth, requireAdmin, async (req, res) => {
  const parsed = listQuerySchema.safeParse(req.query)
  if (!parsed.success) {
    return res.status(400).json({ error: 'Parameter pencarian tidak valid' })
  }
  const { q, role, status } = parsed.data
  const where: Record<string, unknown> = {}
  if (role) where.role = role
  if (status) where.status = status
  if (q?.trim()) {
    const term = q.trim()
    where.OR = [
      { name: { contains: term, mode: 'insensitive' } },
      { email: { contains: term, mode: 'insensitive' } },
      { username: { contains: term, mode: 'insensitive' } },
      { nim: { contains: term, mode: 'insensitive' } },
    ]
  }

  const users = await prisma.user.findMany({
    where,
    orderBy: { createdAt: 'desc' },
    select: {
      id: true,
      email: true,
      username: true,
      nim: true,
      name: true,
      role: true,
      status: true,
      initials: true,
      avatar: true,
      createdAt: true,
      _count: {
        select: {
          bookLoans: { where: { status: 'dipinjam' } },
        },
      },
    },
  })

  res.json({ items: users })
})

const patchMemberSchema = z.object({
  status: z.enum(['aktif', 'nonaktif', 'diblokir']).optional(),
  role: z.enum(['anggota', 'pustakawan', 'admin']).optional(),
})

router.patch('/:id', requireAuth, requireAdmin, async (req, res) => {
  const parsed = patchMemberSchema.safeParse(req.body)
  if (!parsed.success) {
    return res.status(400).json({ error: 'Data pembaruan member tidak valid' })
  }
  if (req.params.id === req.user!.id && parsed.data.status && parsed.data.status !== 'aktif') {
    return res.status(400).json({ error: 'Tidak dapat menonaktifkan atau memblokir akun sendiri.' })
  }
  const updated = await prisma.user.update({
    where: { id: req.params.id },
    data: parsed.data,
    select: {
      id: true,
      email: true,
      username: true,
      nim: true,
      name: true,
      role: true,
      status: true,
    },
  })
  res.json({ item: updated })
})

export default router
