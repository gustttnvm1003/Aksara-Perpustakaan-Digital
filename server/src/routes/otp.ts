import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { Router } from 'express'
import { z } from 'zod'
import rateLimit from 'express-rate-limit'
import nodemailer from 'nodemailer'
import { otpEmailHtml } from '../templates/emailHtml.js'

const router = Router()

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const LOGO_CANDIDATES = [
  path.resolve(__dirname, '../../../public/aksara-logo-otp.png'),
  path.resolve(__dirname, '../../public/aksara-logo-otp.png'),
  path.resolve(process.cwd(), '../public/aksara-logo-otp.png'),
]

function findLogoPath(): string | null {
  for (const p of LOGO_CANDIDATES) {
    if (fs.existsSync(p)) return p
  }
  return null
}

const otpLimiter = rateLimit({
  windowMs: 5 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Terlalu banyak permintaan OTP. Tunggu beberapa menit.' },
})

const sendOtpSchema = z.object({
  email: z.string().email(),
  name: z.string().min(1).max(120).optional(),
  code: z.string().regex(/^\d{6}$/, 'Kode OTP harus 6 digit angka'),
  purpose: z.enum(['login', 'register', 'reset_password']).default('login'),
})

const SUBJECT_MAP = {
  login: '[Aksara Perpustakaan Digital] Pemberitahuan Resmi: Kode Verifikasi Login (OTP)',
  register: '[Aksara Perpustakaan Digital] Pemberitahuan Resmi: Verifikasi Pendaftaran Akun',
  reset_password: '[Aksara Perpustakaan Digital] Pemberitahuan Resmi: Kode Reset Kata Sandi (OTP)',
}

const ACTIVITY_LABEL = {
  login: 'Verifikasi Masuk Akun (Login)',
  register: 'Verifikasi Pendaftaran Anggota Baru',
  reset_password: 'Pengaturan Ulang Kata Sandi',
}

router.post('/send', otpLimiter, async (req, res) => {
  const parsed = sendOtpSchema.safeParse(req.body)
  if (!parsed.success) {
    return res.status(400).json({ error: 'Data pengiriman OTP tidak valid.' })
  }

  const smtpUser = (process.env.SMTP_USER || '').trim()
  // Hapus spasi otomatis jika Sandi Aplikasi Google ditempel dalam format "xxxx xxxx xxxx xxxx"
  const smtpPass = (process.env.SMTP_PASS || '').replace(/\s+/g, '').trim()
  const smtpHost = (process.env.SMTP_HOST || 'smtp.gmail.com').trim()
  const smtpPort = Number(process.env.SMTP_PORT || 587)
  const smtpSecure = process.env.SMTP_SECURE === 'true' || smtpPort === 465

  if (!smtpUser || !smtpPass) {
    return res.status(503).json({
      ok: false,
      configured: false,
      error: 'Layanan email SMTP belum dikonfigurasi (SMTP_PASS belum diisi di server/.env).',
    })
  }

  const { email, name, code, purpose } = parsed.data
  const displayName = name?.trim() || email.split('@')[0]
  const from =
    process.env.EMAIL_FROM || `"Aksara Perpustakaan Digital" <${smtpUser}>`
  const subject = SUBJECT_MAP[purpose]
  const requestTimeWib = `${new Date().toLocaleString('id-ID', {
    timeZone: 'Asia/Jakarta',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })} WIB`

  const logoPath = findLogoPath()
  const html = otpEmailHtml({
    name: displayName,
    email,
    code,
    purpose,
    expiresMin: 10,
    senderEmail: smtpUser,
    requestTimeWib,
    hasInlineLogo: Boolean(logoPath),
  })

  const plainText = [
    'PEMBERITAHUAN KEAMANAN RESMI — AKSARA PERPUSTAKAAN DIGITAL',
    '==========================================================',
    '',
    `Yth. ${displayName},`,
    '',
    `Kami menerima permintaan untuk: ${ACTIVITY_LABEL[purpose]}.`,
    `Kode Verifikasi (OTP) Anda: ${code}`,
    'Masa berlaku: 10 menit sejak email ini dikirim.',
    '',
    `Email Terdaftar  : ${email}`,
    `Waktu Permintaan : ${requestTimeWib}`,
    `Pengirim Resmi   : ${smtpUser}`,
    '',
    'PERINGATAN KEAMANAN:',
    'Kode OTP ini bersifat rahasia. JANGAN PERNAH membagikan kode ini kepada siapa pun,',
    'termasuk pihak yang mengaku sebagai Admin atau Pustakawan Aksara.',
    '',
    'Hormat kami,',
    'Tim Pengelola Sistem — Aksara Perpustakaan Digital',
  ].join('\n')

  try {
    const transporter = nodemailer.createTransport({
      host: smtpHost,
      port: smtpPort,
      secure: smtpSecure,
      auth: {
        user: smtpUser,
        pass: smtpPass,
      },
    })

    await transporter.sendMail({
      from,
      to: email,
      subject,
      html,
      text: plainText,
      attachments: logoPath
        ? [
            {
              filename: 'aksara-logo.png',
              path: logoPath,
              cid: 'aksara-logo',
            },
          ]
        : undefined,
    })

    return res.json({
      ok: true,
      sent: true,
      sender: smtpUser,
      message: `Kode OTP resmi berhasil dikirim ke ${email} dari ${smtpUser}.`,
    })
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Gagal mengirim email OTP via SMTP.'
    console.error('[otp:smtp]', msg)
    return res.status(502).json({
      ok: false,
      configured: true,
      error: `Gagal mengirim email lewat Gmail (${smtpUser}): ${msg}`,
    })
  }
})

export default router
