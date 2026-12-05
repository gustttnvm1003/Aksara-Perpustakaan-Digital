import fs from 'node:fs'
import path from 'node:path'
import nodemailer from 'nodemailer'

const SUBJECT_MAP = {
  login: '[Aksara Perpustakaan Digital] Pemberitahuan Resmi: Kode Verifikasi Login (OTP)',
  register: '[Aksara Perpustakaan Digital] Pemberitahuan Resmi: Verifikasi Pendaftaran Akun',
  reset_password: '[Aksara Perpustakaan Digital] Pemberitahuan Resmi: Kode Reset Kata Sandi (OTP)',
}

const META_MAP = {
  login: {
    subjectTitle: 'Pemberitahuan Kode Verifikasi Masuk (Login)',
    activity: 'Verifikasi Masuk Akun (Login)',
    opening:
      'Sistem keamanan Perpustakaan Digital Aksara menerima permintaan masuk (login) menggunakan akun Anda. Untuk memastikan keamanan akses, silakan masukkan kode verifikasi satu kali pakai (OTP) berikut pada halaman masuk Aksara:',
  },
  register: {
    subjectTitle: 'Pemberitahuan Verifikasi Pendaftaran Akun Baru',
    activity: 'Verifikasi Pendaftaran Anggota Baru',
    opening:
      'Terima kasih telah mendaftar di Perpustakaan Digital Aksara. Untuk mengaktifkan akun dan memverifikasi kepemilikan alamat email Anda, silakan masukkan kode verifikasi satu kali pakai (OTP) berikut:',
  },
  reset_password: {
    subjectTitle: 'Pemberitahuan Permintaan Pengaturan Ulang Kata Sandi',
    activity: 'Pengaturan Ulang Kata Sandi (Reset Password)',
    opening:
      'Kami menerima permintaan pengaturan ulang kata sandi untuk akun Perpustakaan Digital Aksara Anda. Apabila permintaan ini benar dilakukan oleh Anda, silakan masukkan kode verifikasi (OTP) berikut untuk melanjutkan:',
  },
}

function escapeHtml(s) {
  return String(s || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

function buildOfficialOtpHtml({
  name,
  email,
  code,
  purpose,
  senderEmail,
  requestTimeWib,
  logoSrc,
}) {
  const meta = META_MAP[purpose] || META_MAP.login
  const year = new Date().getFullYear()
  const logoCell = logoSrc
    ? `<td width="56" valign="middle" style="padding-right:14px;">
         <img src="${logoSrc}" width="48" height="48" alt="Logo Aksara" style="display:block;border-radius:10px;border:1px solid rgba(255,255,255,0.22);" />
       </td>`
    : ''

  return `<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>${meta.subjectTitle}</title>
</head>
<body style="margin:0;padding:0;background:#eef2ee;font-family:'Segoe UI',Arial,Helvetica,sans-serif;color:#1f332c;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#eef2ee;padding:28px 12px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:580px;background:#ffffff;border-radius:14px;overflow:hidden;border:1px solid #dce4dc;">
          <tr>
            <td style="background:#1e4d3a;background-image:linear-gradient(135deg,#1b4332 0%,#245943 100%);padding:22px 26px;color:#ffffff;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
                <tr>
                  ${logoCell}
                  <td valign="middle">
                    <div style="font-size:10px;font-weight:700;letter-spacing:1.6px;color:#e3bc7c;text-transform:uppercase;">
                      PEMBERITAHUAN KEAMANAN RESMI
                    </div>
                    <div style="font-size:21px;font-weight:700;letter-spacing:-0.3px;margin-top:2px;color:#ffffff;">
                      aksara<span style="color:#d8a962;">.</span>
                      <span style="font-size:13px;font-weight:500;opacity:0.9;margin-left:6px;">Perpustakaan Digital</span>
                    </div>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          <tr>
            <td style="height:3px;background:#c29559;font-size:0;line-height:0;">&nbsp;</td>
          </tr>
          <tr>
            <td style="padding:28px 26px 24px;">
              <p style="margin:0 0 14px;font-size:15px;color:#1f332c;">
                Yth. <strong>${escapeHtml(name)}</strong>,
              </p>
              <p style="margin:0 0 22px;font-size:14px;line-height:1.7;color:#41544c;">
                ${meta.opening}
              </p>
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin:0 0 22px;">
                <tr>
                  <td align="center" style="background:#f3f7f4;border:1.5px solid #245943;border-radius:12px;padding:20px 18px;">
                    <div style="font-size:11px;font-weight:700;letter-spacing:1.4px;color:#5a6e65;text-transform:uppercase;margin-bottom:8px;">
                      KODE VERIFIKASI SATU KALI PAKAI (OTP)
                    </div>
                    <div style="font-family:'Courier New',Consolas,monospace;font-size:34px;font-weight:700;letter-spacing:10px;color:#1d4b38;padding-left:10px;">
                      ${escapeHtml(code)}
                    </div>
                    <div style="font-size:12px;color:#687870;margin-top:10px;">
                      Kode ini berlaku selama <strong>10 menit</strong> sejak email ini diterbitkan.
                    </div>
                  </td>
                </tr>
              </table>
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin:0 0 20px;border:1px solid #e5ebe5;border-radius:10px;overflow:hidden;font-size:13px;">
                <tr>
                  <td colspan="2" style="background:#f7f9f7;padding:9px 14px;font-weight:700;font-size:11px;letter-spacing:0.8px;text-transform:uppercase;color:#5c6d65;border-bottom:1px solid #e5ebe5;">
                    Rincian Permintaan Keamanan
                  </td>
                </tr>
                <tr>
                  <td width="38%" style="padding:9px 14px;color:#6b7a73;border-bottom:1px solid #eef2ee;">Jenis Aktivitas</td>
                  <td style="padding:9px 14px;color:#1f332c;font-weight:600;border-bottom:1px solid #eef2ee;">${meta.activity}</td>
                </tr>
                <tr>
                  <td style="padding:9px 14px;color:#6b7a73;border-bottom:1px solid #eef2ee;">Email Terdaftar</td>
                  <td style="padding:9px 14px;color:#1f332c;font-weight:600;border-bottom:1px solid #eef2ee;">${escapeHtml(email)}</td>
                </tr>
                <tr>
                  <td style="padding:9px 14px;color:#6b7a73;border-bottom:1px solid #eef2ee;">Waktu Permintaan</td>
                  <td style="padding:9px 14px;color:#1f332c;border-bottom:1px solid #eef2ee;">${escapeHtml(requestTimeWib)}</td>
                </tr>
                <tr>
                  <td style="padding:9px 14px;color:#6b7a73;">Pengirim Resmi</td>
                  <td style="padding:9px 14px;color:#245943;font-weight:600;">${escapeHtml(senderEmail)}</td>
                </tr>
              </table>
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin:0 0 22px;">
                <tr>
                  <td style="background:#fdf6ee;border-left:4px solid #c29559;border-radius:6px;padding:12px 14px;font-size:12.5px;line-height:1.6;color:#654a24;">
                    <strong>Peringatan Keamanan:</strong> Kode OTP ini bersifat rahasia dan pribadi.
                    <strong>Jangan pernah</strong> memberitahukan kode ini kepada siapa pun, termasuk pihak yang mengaku sebagai Admin atau Pustakawan Aksara. Jika Anda tidak merasa melakukan permintaan ini, harap abaikan email ini.
                  </td>
                </tr>
              </table>
              <p style="margin:0;font-size:13.5px;line-height:1.6;color:#41544c;">
                Hormat kami,<br />
                <strong style="color:#1f332c;">Tim Pengelola Sistem — Aksara Perpustakaan Digital</strong>
              </p>
            </td>
          </tr>
          <tr>
            <td style="padding:16px 26px;background:#f6f8f6;border-top:1px solid #e6ece6;font-size:11.5px;color:#7c8881;line-height:1.6;text-align:center;">
              Email ini merupakan pemberitahuan otomatis dari sistem keamanan <strong>Aksara Perpustakaan Digital</strong>. Mohon tidak membalas pesan ini secara langsung.<br />
              &copy; ${year} Aksara Perpustakaan Digital · Layanan Resmi: ${escapeHtml(senderEmail)}
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`
}

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*')
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS')
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type')

  if (req.method === 'OPTIONS') {
    return res.status(204).end()
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ ok: false, error: 'Method tidak diizinkan.' })
  }

  const body =
    typeof req.body === 'string'
      ? JSON.parse(req.body || '{}')
      : req.body && typeof req.body === 'object'
        ? req.body
        : {}

  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : ''
  const code = typeof body.code === 'string' ? body.code.trim() : ''
  const name = typeof body.name === 'string' && body.name.trim() ? body.name.trim() : email.split('@')[0]
  const purpose = ['login', 'register', 'reset_password'].includes(body.purpose)
    ? body.purpose
    : 'login'

  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !/^\d{6}$/.test(code)) {
    return res.status(400).json({ ok: false, error: 'Data pengiriman OTP tidak valid.' })
  }

  const smtpUser = (process.env.SMTP_USER || '').trim()
  const smtpPass = (process.env.SMTP_PASS || '').replace(/\s+/g, '').trim()
  const smtpHost = (process.env.SMTP_HOST || 'smtp.gmail.com').trim()
  const smtpPort = Number(process.env.SMTP_PORT || 587)
  const smtpSecure = process.env.SMTP_SECURE === 'true' || smtpPort === 465

  if (!smtpUser || !smtpPass) {
    return res.status(503).json({
      ok: false,
      configured: false,
      error:
        'Layanan email SMTP belum dikonfigurasi di Environment Variables Vercel (SMTP_USER & SMTP_PASS).',
    })
  }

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

  const localLogoPath = path.resolve(process.cwd(), 'public/aksara-logo-otp.png')
  const hasDiskLogo = fs.existsSync(localLogoPath)
  const proto = req.headers['x-forwarded-proto'] || 'https'
  const host = req.headers['x-forwarded-host'] || req.headers.host || ''
  const logoSrc = hasDiskLogo
    ? 'cid:aksara-logo'
    : host
      ? `${proto}://${host}/aksara-logo-otp.png`
      : ''

  const html = buildOfficialOtpHtml({
    name,
    email,
    code,
    purpose,
    senderEmail: smtpUser,
    requestTimeWib,
    logoSrc,
  })

  const meta = META_MAP[purpose] || META_MAP.login
  const plainText = [
    'PEMBERITAHUAN KEAMANAN RESMI — AKSARA PERPUSTAKAAN DIGITAL',
    '==========================================================',
    '',
    `Yth. ${name},`,
    '',
    `Kami menerima permintaan untuk: ${meta.activity}.`,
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
      attachments: hasDiskLogo
        ? [
            {
              filename: 'aksara-logo.png',
              path: localLogoPath,
              cid: 'aksara-logo',
            },
          ]
        : undefined,
    })

    return res.status(200).json({
      ok: true,
      sent: true,
      sender: smtpUser,
      message: `Kode OTP resmi berhasil dikirim ke ${email} dari ${smtpUser}.`,
    })
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Gagal mengirim email OTP via SMTP.'
    console.error('[vercel-otp:smtp]', msg)
    return res.status(502).json({
      ok: false,
      configured: true,
      error: `Gagal mengirim email lewat Gmail (${smtpUser}): ${msg}`,
    })
  }
}
