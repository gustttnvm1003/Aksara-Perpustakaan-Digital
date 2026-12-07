import 'dotenv/config'
import express from 'express'
import cors from 'cors'
import helmet from 'helmet'
import otpRoutes from './routes/otp.js'
import booksRoutes from './routes/books.js'
import { connectMongo, isMongoConfigured, isMongoConnected } from './config/mongo.js'

const app = express()
const port = Number(process.env.PORT || 4000)

app.set('trust proxy', process.env.TRUST_PROXY === '1' || process.env.TRUST_PROXY === 'true' ? 1 : false)
app.use(helmet())
app.use(
  cors({
    origin: process.env.CORS_ORIGIN?.split(',') || true,
    credentials: true,
  }),
)
app.use(express.json({ limit: '2mb' }))

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    service: 'aksara-server',
    database: 'mongodb',
    mongodbConfigured: isMongoConfigured(),
    mongodbConnected: isMongoConnected(),
    smtpConfigured: Boolean(process.env.SMTP_USER && process.env.SMTP_PASS?.replace(/\s+/g, '')),
    smtpUser: process.env.SMTP_USER || null,
  })
})

// Endpoint CRUD Buku (Express + MongoDB via Mongoose)
app.use('/api/books', booksRoutes)

// Endpoint OTP SMTP Gmail (selalu aktif)
app.use('/api/otp', otpRoutes)

async function mountOptionalPrismaRoutes() {
  if (!process.env.DATABASE_URL?.trim()) return
  try {
    const [
      { default: emailHistoryRoutes },
      { default: referralRoutes },
      { default: passwordResetRoutes },
      { default: membersRoutes },
      { default: loansRoutes },
    ] = await Promise.all([
      import('./routes/emailHistory.js'),
      import('./routes/referral.js'),
      import('./routes/passwordReset.js'),
      import('./routes/members.js'),
      import('./routes/loans.js'),
    ])
    app.use('/api/email-history', emailHistoryRoutes)
    app.use('/api/referral', referralRoutes)
    app.use('/api/auth', passwordResetRoutes)
    app.use('/api/members', membersRoutes)
    app.use('/api/loans', loansRoutes)
  } catch (err) {
    console.warn('[server] Route Prisma dilewati (jalankan `npx prisma generate` bila butuh ORM):', err)
  }
}

app.use((err: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error(err)
  res.status(500).json({ error: 'Terjadi kesalahan server.' })
})

if (isMongoConfigured()) {
  void connectMongo().catch(() => undefined)
}

void mountOptionalPrismaRoutes().then(() => {
  app.listen(port, () => {
    console.log(`Aksara Express API listening on http://localhost:${port}`)
  })
})
