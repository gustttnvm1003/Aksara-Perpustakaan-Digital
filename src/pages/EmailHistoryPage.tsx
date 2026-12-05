import { useCallback, useEffect, useState } from 'react'
import { fetchEmailLogs, type EmailLogRecord } from '../lib/emailLogStore'
import { exportToCsv } from '../lib/exportUtils'

type Props = { isAdmin: boolean }

function typeLabel(t: string): string {
  if (t === 'otp') return 'OTP Login'
  if (t === 'referral') return 'Referral'
  if (t === 'reset_password') return 'Reset Password'
  if (t === 'verification') return 'Verifikasi'
  return 'Notifikasi'
}

export default function EmailHistoryPage({ isAdmin }: Props) {
  const [items, setItems] = useState<EmailLogRecord[]>([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const [totalPages, setTotalPages] = useState(1)
  const [source, setSource] = useState<'supabase' | 'local'>('supabase')
  const [type, setType] = useState('')
  const [status, setStatus] = useState('')
  const [q, setQ] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [detail, setDetail] = useState<EmailLogRecord | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const data = await fetchEmailLogs({ page, limit: 10, type, status, q })
      setItems(data.items)
      setTotal(data.total)
      setTotalPages(data.totalPages)
      setSource(data.source)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Gagal memuat riwayat email')
      setItems([])
    } finally {
      setLoading(false)
    }
  }, [page, type, status, q])

  useEffect(() => {
    void load()
  }, [load])

  async function handleExportCsv() {
    const all = await fetchEmailLogs({ page: 1, limit: 50, type, status, q })
    const headers = ['Penerima', 'Subjek', 'Tipe', 'Status', 'Waktu Kirim', 'Isi Log', 'Error']
    const rows = all.items.map((r) => [
      r.recipientEmail,
      r.subject,
      typeLabel(r.type),
      r.status,
      new Date(r.createdAt).toLocaleString('id-ID'),
      r.body,
      r.errorMessage || '',
    ])
    const stamp = new Date().toISOString().slice(0, 10)
    exportToCsv(`aksara-riwayat-email-${stamp}.csv`, headers, rows)
  }

  return (
    <section className="page-panel">
      <div className="page-panel-head">
        <div className="eyebrow">PANEL ADMIN · AUDIT SISTEM</div>
        <h1>Riwayat Email</h1>
        <p>
          {isAdmin
            ? 'Catatan seluruh email otomatis sistem (OTP, verifikasi, reset password, referral, dan notifikasi sirkulasi) yang tersimpan di tabel Supabase public.email_logs.'
            : 'Riwayat email akun.'}
        </p>
      </div>

      <div className="subtab-row">
        <span className={`pill ${source === 'supabase' ? 'status-sent' : ''}`}>
          {source === 'supabase'
            ? `Terhubung ke Supabase · ${total} log email`
            : `Mode Lokal · ${total} log email`}
        </span>
        <div className="quick-loan-actions">
          <button type="button" className="btn-ghost compact-btn" onClick={() => void load()}>
            Muat Ulang
          </button>
          <button type="button" className="primary-button compact-btn" onClick={() => void handleExportCsv()}>
            Ekspor CSV
          </button>
        </div>
      </div>

      <div className="filter-bar">
        <input
          type="search"
          placeholder="Cari email penerima, subjek, atau isi log…"
          value={q}
          onChange={(e) => {
            setPage(1)
            setQ(e.target.value)
          }}
        />
        <select
          value={type}
          onChange={(e) => {
            setPage(1)
            setType(e.target.value)
          }}
        >
          <option value="">Semua tipe</option>
          <option value="otp">OTP Login</option>
          <option value="verification">Verifikasi</option>
          <option value="reset_password">Reset password</option>
          <option value="referral">Referral</option>
          <option value="other">Notifikasi lainnya</option>
        </select>
        <select
          value={status}
          onChange={(e) => {
            setPage(1)
            setStatus(e.target.value)
          }}
        >
          <option value="">Semua status</option>
          <option value="sent">Terkirim</option>
          <option value="pending">Pending</option>
          <option value="failed">Gagal</option>
        </select>
      </div>

      {error && (
        <div className="login-alert error" role="alert">
          {error}
        </div>
      )}

      {loading ? (
        <p className="empty">Memuat riwayat email dari Supabase…</p>
      ) : items.length === 0 ? (
        <div className="empty">Belum ada riwayat email yang sesuai filter.</div>
      ) : (
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Penerima</th>
                <th>Subjek</th>
                <th>Tipe</th>
                <th>Status</th>
                <th>Waktu</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {items.map((row) => (
                <tr key={row.id}>
                  <td>
                    <strong>{row.recipientEmail}</strong>
                  </td>
                  <td>{row.subject}</td>
                  <td>
                    <span className="pill">{typeLabel(row.type)}</span>
                  </td>
                  <td>
                    <span className={`pill status-${row.status}`}>{row.status}</span>
                  </td>
                  <td>{new Date(row.createdAt).toLocaleString('id-ID')}</td>
                  <td>
                    <button
                      type="button"
                      className="link-btn primary-link"
                      onClick={() => setDetail(row)}
                    >
                      Detail
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className="pager">
        <button type="button" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
          Sebelumnya
        </button>
        <span>
          Halaman {page} / {totalPages}
        </span>
        <button type="button" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}>
          Berikutnya
        </button>
      </div>

      {detail && (
        <div className="modal-backdrop anim-backdrop" onClick={() => setDetail(null)}>
          <section className="modal anim-modal" onClick={(e) => e.stopPropagation()}>
            <button type="button" className="modal-close" onClick={() => setDetail(null)}>
              ×
            </button>
            <span className="eyebrow">DETAIL LOG EMAIL</span>
            <h2>{detail.subject}</h2>
            <p className="modal-sub">
              Ke: {detail.recipientEmail} · {typeLabel(detail.type)} · {detail.status}
            </p>
            <div className="synopsis-block">
              <h4>Isi (log)</h4>
              <p style={{ whiteSpace: 'pre-wrap' }}>{detail.body}</p>
            </div>
            {detail.errorMessage && (
              <p className="edit-msg error">Error: {detail.errorMessage}</p>
            )}
          </section>
        </div>
      )}
    </section>
  )
}
