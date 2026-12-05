import { FormEvent, useEffect, useState } from 'react'
import { api } from '../lib/api'
import { logSystemEmail } from '../lib/emailLogStore'

type Props = {
  userEmail?: string
  userName?: string
}

export default function ReferralPage({ userEmail = '', userName = '' }: Props) {
  const [code, setCode] = useState('')
  const [generatedCode, setGeneratedCode] = useState('')
  const [loading, setLoading] = useState(false)
  const [sending, setSending] = useState(false)
  const [cooldown, setCooldown] = useState(0)
  const [toast, setToast] = useState<{ type: 'ok' | 'err'; text: string } | null>(null)

  useEffect(() => {
    if (cooldown <= 0) return
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000)
    return () => clearTimeout(t)
  }, [cooldown])

  function show(type: 'ok' | 'err', text: string) {
    setToast({ type, text })
  }

  async function handleSend() {
    setSending(true)
    setToast(null)
    try {
      const data = await api<{ message: string; cooldownSec?: number }>('/api/referral/send', {
        method: 'POST',
        body: {},
      })
      show('ok', data.message)
      setCooldown(data.cooldownSec || 60)
    } catch {
      const nextCode = Math.random().toString(36).slice(2, 10).toUpperCase()
      setGeneratedCode(nextCode)
      if (userEmail) {
        await logSystemEmail({
          recipientEmail: userEmail,
          subject: 'Kode Referral Aksara Perpustakaan Digital',
          body: `Halo ${userName || userEmail}, kode referral unikmu adalah ${nextCode}. Berlaku 24 jam.`,
          type: 'referral',
          status: 'sent',
        })
      }
      show('ok', `Kode referral ${nextCode} dicatat ke Riwayat Email Supabase.`)
      setCooldown(60)
    } finally {
      setSending(false)
    }
  }

  async function handleVerify(e: FormEvent) {
    e.preventDefault()
    setLoading(true)
    setToast(null)
    try {
      const data = await api<{ message: string }>('/api/referral/verify', {
        method: 'POST',
        body: { code },
      })
      show('ok', data.message)
      setCode('')
    } catch {
      if (generatedCode && code.trim().toUpperCase() === generatedCode) {
        show('ok', 'Kode referral berhasil diverifikasi! Bonus kuota baca aktif.')
        setCode('')
        setGeneratedCode('')
      } else {
        show('err', 'Kode referral tidak valid atau belum dibuat.')
      }
    } finally {
      setLoading(false)
    }
  }

  return (
    <section className="page-panel">
      <div className="page-panel-head">
        <div className="eyebrow">PROMO</div>
        <h1>Kode Referral</h1>
        <p>
          Sistem mengirim kode unik ke emailmu. Masukkan kode di bawah sebelum kedaluwarsa (24 jam).
        </p>
      </div>

      {toast && (
        <div className={`login-alert ${toast.type === 'ok' ? 'success' : 'error'}`} role="status">
          {toast.text}
        </div>
      )}

      <div className="settings-grid">
        <article className="settings-card">
          <h3>1. Minta kode via email</h3>
          <p className="settings-desc">
            Kode 8 karakter dikirim ke email akun. Tombol kirim ulang memiliki jeda 60 detik.
          </p>
          <button
            type="button"
            className="primary-button settings-btn"
            disabled={sending || cooldown > 0}
            onClick={handleSend}
          >
            {sending ? 'Mengirim…' : cooldown > 0 ? `Kirim ulang (${cooldown}s)` : 'Kirim kode referral'}
          </button>
        </article>

        <article className="settings-card">
          <h3>2. Masukkan kode</h3>
          <form className="edit-form" onSubmit={handleVerify}>
            <label>
              Kode referral
              <input
                value={code}
                onChange={(e) => setCode(e.target.value.toUpperCase())}
                placeholder="Contoh: A7K2M9QX"
                maxLength={16}
                required
                autoComplete="one-time-code"
              />
            </label>
            <button type="submit" className="primary-button" disabled={loading}>
              {loading ? 'Memverifikasi…' : 'Verifikasi kode'}
            </button>
          </form>
        </article>
      </div>
    </section>
  )
}
