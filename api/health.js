import { isMongoConfigured } from './_lib/mongo.js'

export default function handler(_req, res) {
  const smtpUser = (process.env.SMTP_USER || '').trim()
  const smtpPass = (process.env.SMTP_PASS || '').replace(/\s+/g, '').trim()
  res.status(200).json({
    ok: true,
    service: 'aksara-vercel-api',
    database: 'mongodb',
    mongodbConfigured: isMongoConfigured(),
    smtpConfigured: Boolean(smtpUser && smtpPass),
    smtpUser: smtpUser || null,
  })
}
