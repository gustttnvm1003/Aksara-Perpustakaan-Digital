/** Template HTML email responsif (bahasa Indonesia) */

function shell(title: string, content: string): string {
  return `<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>${title}</title>
</head>
<body style="margin:0;padding:0;background:#f4f6f3;font-family:Arial,Helvetica,sans-serif;color:#273b35;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#f4f6f3;padding:24px 12px;">
    <tr><td align="center">
      <table role="presentation" width="100%" style="max-width:560px;background:#ffffff;border-radius:12px;overflow:hidden;border:1px solid #e6eae4;">
        <tr>
          <td style="background:#245943;padding:20px 24px;color:#fff;">
            <strong style="font-size:20px;letter-spacing:-0.5px;">aksara</strong>
            <span style="color:#c29559;">.</span>
            <div style="font-size:12px;opacity:.85;margin-top:4px;">Perpustakaan Digital</div>
          </td>
        </tr>
        <tr><td style="padding:28px 24px;">${content}</td></tr>
        <tr>
          <td style="padding:16px 24px;background:#f7f9f6;font-size:12px;color:#8d958e;line-height:1.5;">
            Email ini dikirim otomatis oleh sistem Aksara. Jangan bagikan kode kepada siapa pun.
          </td>
        </tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`
}

export function referralEmailHtml(name: string, code: string, expiresHours: number): string {
  return shell(
    'Kode Referral Aksara',
    `
    <p style="margin:0 0 12px;font-size:16px;">Halo <strong>${escapeHtml(name)}</strong>,</p>
    <p style="margin:0 0 16px;font-size:14px;line-height:1.6;color:#4a5c55;">
      Berikut kode referral unik milikmu. Masukkan di menu <strong>Kode Referral</strong> sebelum kedaluwarsa.
    </p>
    <div style="text-align:center;margin:24px 0;">
      <div style="display:inline-block;background:#edf3ed;border:1px dashed #245943;border-radius:10px;padding:14px 28px;font-size:28px;font-weight:700;letter-spacing:4px;color:#245943;">
        ${escapeHtml(code)}
      </div>
    </div>
    <p style="margin:0;font-size:13px;color:#8d958e;">Berlaku ${expiresHours} jam sejak dikirim. Jangan bagikan kode ini.</p>
  `,
  )
}

export function resetPasswordEmailHtml(name: string, code: string, expiresMin: number): string {
  return shell(
    'Kode Reset Password',
    `
    <p style="margin:0 0 12px;font-size:16px;">Halo <strong>${escapeHtml(name)}</strong>,</p>
    <p style="margin:0 0 16px;font-size:14px;line-height:1.6;color:#4a5c55;">
      Kami menerima permintaan reset password. Gunakan kode berikut di halaman reset password.
    </p>
    <div style="text-align:center;margin:24px 0;">
      <div style="display:inline-block;background:#edf3ed;border:1px dashed #245943;border-radius:10px;padding:14px 28px;font-size:28px;font-weight:700;letter-spacing:6px;color:#245943;">
        ${escapeHtml(code)}
      </div>
    </div>
    <p style="margin:0 0 8px;font-size:13px;color:#8d958e;">Kode berlaku ${expiresMin} menit. Jika kamu tidak meminta reset, abaikan email ini.</p>
  `,
  )
}

export type OtpEmailOptions = {
  name: string
  email: string
  code: string
  purpose: 'login' | 'register' | 'reset_password'
  expiresMin?: number
  senderEmail?: string
  requestTimeWib?: string
  hasInlineLogo?: boolean
}

export function otpEmailHtml(opts: OtpEmailOptions): string {
  const {
    name,
    email,
    code,
    purpose,
    expiresMin = 10,
    senderEmail = 'aksaraperpus@gmail.com',
    hasInlineLogo = false,
  } = opts

  const requestTimeWib =
    opts.requestTimeWib ||
    `${new Date().toLocaleString('id-ID', {
      timeZone: 'Asia/Jakarta',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    })} WIB`

  const metaMap = {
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
  }[purpose]

  const year = new Date().getFullYear()
  const logoCell = hasInlineLogo
    ? `<td width="56" valign="middle" style="padding-right:14px;">
         <img src="cid:aksara-logo" width="48" height="48" alt="Logo Aksara" style="display:block;border-radius:10px;border:1px solid rgba(255,255,255,0.22);" />
       </td>`
    : ''

  return `<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>${metaMap.subjectTitle}</title>
</head>
<body style="margin:0;padding:0;background:#eef2ee;font-family:'Segoe UI',Arial,Helvetica,sans-serif;color:#1f332c;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#eef2ee;padding:28px 12px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:580px;background:#ffffff;border-radius:14px;overflow:hidden;border:1px solid #dce4dc;">
          <!-- Header Resmi -->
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

          <!-- Garis Aksen Emas -->
          <tr>
            <td style="height:3px;background:#c29559;font-size:0;line-height:0;">&nbsp;</td>
          </tr>

          <!-- Isi Pemberitahuan Resmi -->
          <tr>
            <td style="padding:28px 26px 24px;">
              <p style="margin:0 0 14px;font-size:15px;color:#1f332c;">
                Yth. <strong>${escapeHtml(name)}</strong>,
              </p>
              <p style="margin:0 0 22px;font-size:14px;line-height:1.7;color:#41544c;">
                ${metaMap.opening}
              </p>

              <!-- Kotak Kode OTP -->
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
                      Kode ini berlaku selama <strong>${expiresMin} menit</strong> sejak email ini diterbitkan.
                    </div>
                  </td>
                </tr>
              </table>

              <!-- Tabel Rincian Permintaan -->
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin:0 0 20px;border:1px solid #e5ebe5;border-radius:10px;overflow:hidden;font-size:13px;">
                <tr>
                  <td colspan="2" style="background:#f7f9f7;padding:9px 14px;font-weight:700;font-size:11px;letter-spacing:0.8px;text-transform:uppercase;color:#5c6d65;border-bottom:1px solid #e5ebe5;">
                    Rincian Permintaan Keamanan
                  </td>
                </tr>
                <tr>
                  <td width="38%" style="padding:9px 14px;color:#6b7a73;border-bottom:1px solid #eef2ee;">Jenis Aktivitas</td>
                  <td style="padding:9px 14px;color:#1f332c;font-weight:600;border-bottom:1px solid #eef2ee;">${metaMap.activity}</td>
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

              <!-- Peringatan Keamanan -->
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin:0 0 22px;">
                <tr>
                  <td style="background:#fdf6ee;border-left:4px solid #c29559;border-radius:6px;padding:12px 14px;font-size:12.5px;line-height:1.6;color:#654a24;">
                    <strong>Peringatan Keamanan:</strong> Kode OTP ini bersifat rahasia dan pribadi.
                    <strong>Jangan pernah</strong> memberitahukan kode ini kepada siapa pun, termasuk pihak yang mengaku sebagai Admin atau Pustakawan Aksara. Jika Anda tidak merasa melakukan permintaan ini, harap abaikan email ini dan segera perbarui kata sandi akun Anda.
                  </td>
                </tr>
              </table>

              <p style="margin:0;font-size:13.5px;line-height:1.6;color:#41544c;">
                Hormat kami,<br />
                <strong style="color:#1f332c;">Tim Pengelola Sistem — Aksara Perpustakaan Digital</strong>
              </p>
            </td>
          </tr>

          <!-- Footer Resmi -->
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

export function passwordChangedEmailHtml(name: string): string {
  return shell(
    'Password Berhasil Diubah',
    `
    <p style="margin:0 0 12px;font-size:16px;">Halo <strong>${escapeHtml(name)}</strong>,</p>
    <p style="margin:0;font-size:14px;line-height:1.6;color:#4a5c55;">
      Password akun Aksara-mu telah berhasil diubah. Semua sesi aktif telah diakhiri demi keamanan.
      Jika ini bukan kamu, segera hubungi admin perpustakaan.
    </p>
  `,
  )
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}
