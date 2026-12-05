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
  logoUrl?: string
}

export function otpEmailHtml(opts: OtpEmailOptions): string {
  const {
    name,
    email,
    code,
    purpose,
    expiresMin = 10,
    senderEmail = 'aksaraperpus@gmail.com',
    logoUrl = 'https://aksara-perpustakaan-digital.vercel.app/aksara-logo-email.png',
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
  const logoCells = logoUrl
    ? `<td width="48" valign="middle" style="width:48px;vertical-align:middle;">
         <img class="header-logo" src="${escapeHtml(logoUrl)}" width="48" height="48" alt="Aksara" style="display:block;width:48px;height:48px;max-width:48px;border:1px solid rgba(255,255,255,0.28);border-radius:10px;outline:none;text-decoration:none;-ms-interpolation-mode:bicubic;" />
       </td>
       <td width="12" style="width:12px;font-size:0;line-height:0;">&nbsp;</td>`
    : ''

  return `<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1.0" />
  <meta name="x-apple-disable-message-reformatting" />
  <meta name="format-detection" content="telephone=no,date=no,address=no,email=no" />
  <meta name="color-scheme" content="light" />
  <meta name="supported-color-schemes" content="light" />
  <title>${metaMap.subjectTitle}</title>
  <style type="text/css">
    @media only screen and (max-width: 520px) {
      .email-outer { padding: 12px 8px !important; }
      .email-card { border-radius: 12px !important; }
      .email-header { padding: 18px 16px !important; }
      .email-body { padding: 20px 16px 18px !important; }
      .email-footer { padding: 14px 16px !important; }
      .otp-code { font-size: 28px !important; letter-spacing: 6px !important; padding-left: 6px !important; }
      .header-logo { width: 44px !important; height: 44px !important; }
    }
  </style>
</head>
<body style="margin:0;padding:0;background:#eef2ee;-webkit-text-size-adjust:100%;-ms-text-size-adjust:100%;font-family:'Segoe UI',Roboto,Arial,Helvetica,sans-serif;color:#1f332c;">
  <div style="display:none;max-height:0;overflow:hidden;opacity:0;mso-hide:all;">
    Kode verifikasi OTP Aksara Anda adalah ${escapeHtml(code)} (berlaku ${expiresMin} menit). Jangan bagikan kode ini kepada siapa pun.
  </div>
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background:#eef2ee;border-collapse:collapse;">
    <tr>
      <td class="email-outer" align="center" style="padding:24px 12px;">
        <table role="presentation" class="email-card" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width:560px;width:100%;background:#ffffff;border-radius:14px;overflow:hidden;border:1px solid #dce4dc;border-collapse:separate;">
          <!-- Header Resmi -->
          <tr>
            <td class="email-header" style="background-color:#1e4d3a;background-image:linear-gradient(135deg,#1b4332 0%,#245943 100%);padding:20px 24px;color:#ffffff;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="border-collapse:collapse;">
                <tr>
                  ${logoCells}
                  <td valign="middle" style="vertical-align:middle;">
                    <div style="font-size:10px;font-weight:700;letter-spacing:1.2px;color:#e3bc7c;text-transform:uppercase;line-height:1.3;">
                      PEMBERITAHUAN KEAMANAN RESMI
                    </div>
                    <div style="font-size:21px;font-weight:700;letter-spacing:-0.3px;color:#ffffff;line-height:1.2;margin-top:3px;">
                      aksara<span style="color:#d8a962;">.</span>
                    </div>
                    <div style="font-size:12px;font-weight:500;color:#d8e6df;line-height:1.3;margin-top:2px;">
                      Perpustakaan Digital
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
            <td class="email-body" style="padding:24px 24px 22px;">
              <p style="margin:0 0 12px;font-size:15px;line-height:1.5;color:#1f332c;">
                Yth. <strong>${escapeHtml(name)}</strong>,
              </p>
              <p style="margin:0 0 20px;font-size:14px;line-height:1.65;color:#41544c;">
                ${metaMap.opening}
              </p>

              <!-- Kotak Kode OTP -->
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin:0 0 20px;border-collapse:separate;">
                <tr>
                  <td align="center" style="background:#f3f7f4;border:1.5px solid #245943;border-radius:12px;padding:18px 14px;">
                    <div style="font-size:11px;font-weight:700;letter-spacing:1.2px;color:#5a6e65;text-transform:uppercase;margin-bottom:8px;">
                      KODE VERIFIKASI SATU KALI PAKAI (OTP)
                    </div>
                    <div class="otp-code" style="font-family:'Courier New',Consolas,monospace;font-size:32px;font-weight:700;letter-spacing:8px;color:#1d4b38;padding-left:8px;white-space:nowrap;line-height:1.2;">
                      ${escapeHtml(code)}
                    </div>
                    <div style="font-size:12px;color:#687870;margin-top:10px;line-height:1.45;">
                      Kode ini berlaku selama <strong>${expiresMin} menit</strong> sejak email ini diterbitkan.
                    </div>
                  </td>
                </tr>
              </table>

              <!-- Rincian Permintaan Keamanan (Mobile-Friendly Stacked) -->
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin:0 0 18px;border:1px solid #e5ebe5;border-radius:10px;overflow:hidden;border-collapse:separate;">
                <tr>
                  <td style="background:#f7f9f7;padding:10px 14px;font-weight:700;font-size:11px;letter-spacing:0.8px;text-transform:uppercase;color:#5c6d65;border-bottom:1px solid #e5ebe5;">
                    Rincian Permintaan Keamanan
                  </td>
                </tr>
                <tr>
                  <td style="padding:10px 14px;border-bottom:1px solid #eef2ee;">
                    <div style="font-size:11px;color:#6b7a73;margin-bottom:2px;">Jenis Aktivitas</div>
                    <div style="font-size:13.5px;color:#1f332c;font-weight:600;line-height:1.4;">${metaMap.activity}</div>
                  </td>
                </tr>
                <tr>
                  <td style="padding:10px 14px;border-bottom:1px solid #eef2ee;">
                    <div style="font-size:11px;color:#6b7a73;margin-bottom:2px;">Email Terdaftar</div>
                    <div style="font-size:13.5px;color:#1f332c;font-weight:600;line-height:1.4;word-break:break-word;overflow-wrap:anywhere;">
                      <span style="color:#1f332c;text-decoration:none;">${escapeHtml(email)}</span>
                    </div>
                  </td>
                </tr>
                <tr>
                  <td style="padding:10px 14px;border-bottom:1px solid #eef2ee;">
                    <div style="font-size:11px;color:#6b7a73;margin-bottom:2px;">Waktu Permintaan</div>
                    <div style="font-size:13.5px;color:#1f332c;font-weight:600;line-height:1.4;">${escapeHtml(requestTimeWib)}</div>
                  </td>
                </tr>
                <tr>
                  <td style="padding:10px 14px;">
                    <div style="font-size:11px;color:#6b7a73;margin-bottom:2px;">Pengirim Resmi</div>
                    <div style="font-size:13.5px;color:#245943;font-weight:600;line-height:1.4;word-break:break-word;overflow-wrap:anywhere;">
                      <span style="color:#245943;text-decoration:none;">${escapeHtml(senderEmail)}</span>
                    </div>
                  </td>
                </tr>
              </table>

              <!-- Peringatan Keamanan -->
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin:0 0 20px;border-collapse:collapse;">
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
            <td class="email-footer" style="padding:15px 24px;background:#f6f8f6;border-top:1px solid #e6ece6;font-size:11.5px;color:#7c8881;line-height:1.6;text-align:center;">
              Email ini merupakan pemberitahuan otomatis dari sistem keamanan <strong>Aksara Perpustakaan Digital</strong>. Mohon tidak membalas pesan ini secara langsung.<br />
              &copy; ${year} Aksara Perpustakaan Digital &middot; Layanan Resmi: ${escapeHtml(senderEmail)}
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
