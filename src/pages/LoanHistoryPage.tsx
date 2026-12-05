import { useMemo, useState } from 'react'
import {
  FINE_PER_DAY_IDR,
  formatRupiah,
  getDaysRemaining,
  getEffectiveLoanStatus,
  getLoanFine,
  getOverdueDays,
  MAX_ACTIVE_LOANS_PER_MEMBER,
  MAX_EXTENSIONS,
  type BookLoanItem,
  type EffectiveLoanStatus,
} from '../lib/loanStore'
import type { BookReservation } from '../lib/reservationStore'
import { exportToCsv, printHtmlReport } from '../lib/exportUtils'

type Props = {
  loans: BookLoanItem[]
  reservations: BookReservation[]
  currentUserEmail: string
  isStaff: boolean
  onReturnLoan: (loanId: string) => void
  onExtendLoan: (loanId: string) => { ok: boolean; error?: string }
  onOpenReader: (bookTitle: string, startInAudio?: boolean) => void
  onCancelReservation: (reservationId: string) => void
  onClaimReservation: (reservation: BookReservation) => { ok: boolean; error?: string }
  onBrowseCatalog: () => void
}

function formatDateId(iso: string | null): string {
  if (!iso) return '—'
  return new Date(iso).toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })
}

function statusLabelOf(status: EffectiveLoanStatus): string {
  if (status === 'dipinjam') return 'Sedang dipinjam'
  if (status === 'terlambat') return 'Terlambat'
  return 'Dikembalikan'
}

export default function LoanHistoryPage({
  loans,
  reservations,
  currentUserEmail,
  isStaff,
  onReturnLoan,
  onExtendLoan,
  onOpenReader,
  onCancelReservation,
  onClaimReservation,
  onBrowseCatalog,
}: Props) {
  const [tab, setTab] = useState<'active' | 'history' | 'waitlist'>('active')
  const [statusFilter, setStatusFilter] = useState<'' | EffectiveLoanStatus>('')
  const [query, setQuery] = useState('')
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null)

  const scopedLoans = useMemo(() => {
    if (isStaff) return loans
    const key = currentUserEmail.toLowerCase()
    return loans.filter((l) => l.borrowerEmail.toLowerCase() === key)
  }, [loans, currentUserEmail, isStaff])

  const scopedReservations = useMemo(() => {
    const activeOnes = reservations.filter(
      (r) => r.status === 'menunggu' || r.status === 'tersedia',
    )
    if (isStaff) return activeOnes
    const key = currentUserEmail.toLowerCase()
    return activeOnes.filter((r) => r.memberEmail.toLowerCase() === key)
  }, [reservations, currentUserEmail, isStaff])

  const activeLoans = useMemo(
    () => scopedLoans.filter((l) => l.status === 'dipinjam'),
    [scopedLoans],
  )

  const overdueLoans = useMemo(
    () => activeLoans.filter((l) => getEffectiveLoanStatus(l) === 'terlambat'),
    [activeLoans],
  )

  const totalActiveFines = useMemo(
    () => overdueLoans.reduce((acc, l) => acc + getLoanFine(l), 0),
    [overdueLoans],
  )

  const returnedCount = useMemo(
    () => scopedLoans.filter((l) => getEffectiveLoanStatus(l) === 'dikembalikan').length,
    [scopedLoans],
  )

  const filteredHistory = useMemo(() => {
    const q = query.trim().toLowerCase()
    return scopedLoans.filter((l) => {
      const eff = getEffectiveLoanStatus(l)
      if (statusFilter && eff !== statusFilter) return false
      if (!q) return true
      return `${l.bookTitle} ${l.bookAuthor} ${l.bookCategory} ${l.borrowerName} ${l.borrowerEmail}`
        .toLowerCase()
        .includes(q)
    })
  }, [scopedLoans, statusFilter, query])

  const filteredActive = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return activeLoans
    return activeLoans.filter((l) =>
      `${l.bookTitle} ${l.bookAuthor} ${l.bookCategory} ${l.borrowerName} ${l.borrowerEmail}`
        .toLowerCase()
        .includes(q),
    )
  }, [activeLoans, query])

  function getQueuePosition(res: BookReservation): number {
    const sameBook = reservations
      .filter(
        (r) =>
          r.bookTitle.toLowerCase() === res.bookTitle.toLowerCase() &&
          (r.status === 'menunggu' || r.status === 'tersedia'),
      )
      .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime())
    const idx = sameBook.findIndex((r) => r.id === res.id)
    return idx >= 0 ? idx + 1 : 1
  }

  function handleReturn(loan: BookLoanItem) {
    onReturnLoan(loan.id)
    setFeedback({
      type: 'ok',
      text: `Buku "${loan.bookTitle}" berhasil ditandai dikembalikan.`,
    })
  }

  function handleExtend(loan: BookLoanItem) {
    const res = onExtendLoan(loan.id)
    if (!res.ok) {
      setFeedback({ type: 'err', text: res.error || 'Gagal memperpanjang peminjaman.' })
    } else {
      setFeedback({
        type: 'ok',
        text: `Masa pinjam "${loan.bookTitle}" diperpanjang +7 hari.`,
      })
    }
  }

  function handleExportCsv() {
    const headers = [
      'ID Pinjaman',
      'Judul Buku',
      'Penulis',
      'Kategori',
      'Nama Peminjam',
      'Email Peminjam',
      'Tanggal Pinjam',
      'Jatuh Tempo',
      'Tanggal Kembali',
      'Status',
      'Hari Terlambat',
      'Denda (Rp)',
    ]
    const rows = filteredHistory.map((row) => {
      const eff = getEffectiveLoanStatus(row)
      const overdue = getOverdueDays(row)
      const fine = getLoanFine(row)
      return [
        row.id,
        row.bookTitle,
        row.bookAuthor,
        row.bookCategory,
        row.borrowerName,
        row.borrowerEmail,
        formatDateId(row.borrowedAt),
        formatDateId(row.dueAt),
        formatDateId(row.returnedAt),
        statusLabelOf(eff),
        overdue,
        fine,
      ]
    })
    const stamp = new Date().toISOString().slice(0, 10)
    exportToCsv(`aksara-laporan-pinjaman-${stamp}.csv`, headers, rows)
    setFeedback({ type: 'ok', text: `Laporan CSV (${rows.length} baris) berhasil diunduh.` })
  }

  function handlePrintReport() {
    const headers = [
      'Judul Buku',
      'Peminjam',
      'Tgl Pinjam',
      'Jatuh Tempo',
      'Dikembalikan',
      'Status',
      'Denda',
    ]
    const rows = filteredHistory.map((row) => {
      const eff = getEffectiveLoanStatus(row)
      const fine = getLoanFine(row)
      return [
        `${row.bookTitle} (${row.bookAuthor})`,
        `${row.borrowerName} (${row.borrowerEmail})`,
        formatDateId(row.borrowedAt),
        formatDateId(row.dueAt),
        formatDateId(row.returnedAt),
        statusLabelOf(eff),
        fine > 0 ? formatRupiah(fine) : 'Rp 0',
      ]
    })
    printHtmlReport({
      title: 'Laporan Sirkulasi & Peminjaman Buku',
      subtitle: 'Rekap buku sedang dipinjam, keterlambatan, denda, dan riwayat pengembalian',
      headers,
      rows,
      summaryLines: [
        `Total Transaksi: ${filteredHistory.length}`,
        `Sedang Dipinjam: ${activeLoans.length}`,
        `Terlambat: ${overdueLoans.length}`,
        `Estimasi Denda Aktif: ${formatRupiah(totalActiveFines)}`,
      ],
    })
  }

  return (
    <section className="page-panel">
      <div className="page-panel-head">
        <div className="eyebrow">{isStaff ? 'SIRKULASI PERPUSTAKAAN' : 'SIRKULASI BACAANMU'}</div>
        <h1>{isStaff ? 'Pinjaman, Denda & Antrean Member' : 'Pinjaman & Riwayat Buku'}</h1>
        <p>
          {isStaff
            ? `Pantau buku yang sedang dipinjam seluruh member, estimasi denda keterlambatan (${formatRupiah(FINE_PER_DAY_IDR)}/hari), antrean reservasi, dan ekspor laporan.`
            : `Pantau buku yang sedang kamu pinjam (maks. ${MAX_ACTIVE_LOANS_PER_MEMBER} buku aktif), baca langsung di E-Book Reader, cek denda keterlambatan, atau kelola antrean reservasi.`}
        </p>
      </div>

      {/* Ringkasan Statistik Pinjaman */}
      <div className="summary-kpi-grid">
        <div className="summary-kpi-card">
          <span className="summary-kpi-label">Sedang Dipinjam</span>
          <strong className="summary-kpi-value">{activeLoans.length}</strong>
          <small>
            {isStaff
              ? 'Pinjaman aktif seluruh member'
              : `Dari kuota ${MAX_ACTIVE_LOANS_PER_MEMBER} buku aktif`}
          </small>
        </div>
        <div className={`summary-kpi-card ${overdueLoans.length > 0 ? 'kpi-warn' : ''}`}>
          <span className="summary-kpi-label">Terlambat & Denda</span>
          <strong className="summary-kpi-value">
            {overdueLoans.length > 0 ? formatRupiah(totalActiveFines) : 'Rp 0'}
          </strong>
          <small>
            {overdueLoans.length > 0
              ? `${overdueLoans.length} pinjaman terlambat (${formatRupiah(FINE_PER_DAY_IDR)}/hari)`
              : 'Semua tepat waktu · bebas denda'}
          </small>
        </div>
        <div className="summary-kpi-card">
          <span className="summary-kpi-label">Antrean Reservasi</span>
          <strong className="summary-kpi-value">{scopedReservations.length}</strong>
          <small>Menunggu / siap dipinjam</small>
        </div>
        <div className="summary-kpi-card">
          <span className="summary-kpi-label">Sudah Dikembalikan</span>
          <strong className="summary-kpi-value">{returnedCount}</strong>
          <small>Dari total {scopedLoans.length} transaksi</small>
        </div>
      </div>

      {feedback && (
        <div
          className={`login-alert ${feedback.type === 'ok' ? 'success' : 'error'}`}
          role="status"
          style={{ marginBottom: 16 }}
        >
          <span>{feedback.text}</span>
        </div>
      )}

      {/* Tab & Aksi */}
      <div className="subtab-row">
        <div className="subtabs" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'active'}
            className={`subtab-btn ${tab === 'active' ? 'active' : ''}`}
            onClick={() => setTab('active')}
          >
            Sedang Dipinjam <span className="subtab-badge">{activeLoans.length}</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'history'}
            className={`subtab-btn ${tab === 'history' ? 'active' : ''}`}
            onClick={() => setTab('history')}
          >
            Semua Riwayat <span className="subtab-badge">{scopedLoans.length}</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'waitlist'}
            className={`subtab-btn ${tab === 'waitlist' ? 'active' : ''}`}
            onClick={() => setTab('waitlist')}
          >
            Antrean Reservasi <span className="subtab-badge">{scopedReservations.length}</span>
          </button>
        </div>

        <div className="quick-loan-actions">
          {isStaff ? (
            <>
              <button type="button" className="btn-ghost compact-btn" onClick={handleExportCsv}>
                Ekspor CSV
              </button>
              <button type="button" className="primary-button compact-btn" onClick={handlePrintReport}>
                Cetak / PDF Laporan
              </button>
            </>
          ) : (
            <button type="button" className="primary-button compact-btn" onClick={onBrowseCatalog}>
              + Pinjam Buku Baru
            </button>
          )}
        </div>
      </div>

      {tab !== 'waitlist' && (
        <div className="filter-bar">
          <input
            type="search"
            placeholder={
              isStaff
                ? 'Cari judul buku, penulis, atau nama/email peminjam…'
                : 'Cari judul buku, penulis, atau kategori…'
            }
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          {tab === 'history' && (
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as '' | EffectiveLoanStatus)}
            >
              <option value="">Semua status</option>
              <option value="dipinjam">Sedang dipinjam</option>
              <option value="terlambat">Terlambat</option>
              <option value="dikembalikan">Dikembalikan</option>
            </select>
          )}
        </div>
      )}

      {/* TAB 1: BUKU YANG SEDANG DIPINJAM */}
      {tab === 'active' && (
        <>
          {filteredActive.length === 0 ? (
            <div className="empty">
              <p style={{ marginBottom: 12 }}>
                {query
                  ? 'Tidak ada buku aktif yang cocok dengan pencarianmu.'
                  : isStaff
                    ? 'Saat ini tidak ada buku yang sedang dipinjam oleh member.'
                    : 'Kamu belum memiliki buku yang sedang dipinjam saat ini.'}
              </p>
              {!isStaff && !query && (
                <button type="button" className="primary-button compact-btn" onClick={onBrowseCatalog}>
                  Jelajahi Katalog Buku
                </button>
              )}
            </div>
          ) : (
            <div className="active-loan-grid">
              {filteredActive.map((loan) => {
                const eff = getEffectiveLoanStatus(loan)
                const daysLeft = getDaysRemaining(loan.dueAt)
                const fine = getLoanFine(loan)
                const canExtend = loan.extendedCount < MAX_EXTENSIONS

                return (
                  <article className="loan-card" key={loan.id}>
                    <div className={`loan-spine ${loan.bookColor}`}>
                      <span>{loan.bookTitle.slice(0, 2).toUpperCase()}</span>
                    </div>
                    <div className="loan-card-body">
                      <div className="loan-card-top">
                        <span className="book-category">{loan.bookCategory}</span>
                        <span className={`pill status-${eff}`}>
                          {eff === 'terlambat'
                            ? `Terlambat ${Math.abs(daysLeft)} hari`
                            : daysLeft === 0
                              ? 'Jatuh tempo hari ini'
                              : `Sisa ${daysLeft} hari`}
                        </span>
                      </div>
                      <h3 className="loan-book-title">{loan.bookTitle}</h3>
                      <p className="loan-book-author">{loan.bookAuthor}</p>

                      {isStaff && (
                        <div className="loan-borrower-tag">
                          Peminjam: <strong>{loan.borrowerName}</strong> ({loan.borrowerEmail})
                        </div>
                      )}

                      {fine > 0 && (
                        <div className="loan-fine-alert">
                          Estimasi denda keterlambatan: <strong>{formatRupiah(fine)}</strong>
                        </div>
                      )}

                      <dl className="loan-dates">
                        <div>
                          <dt>Dipinjam</dt>
                          <dd>{formatDateId(loan.borrowedAt)}</dd>
                        </div>
                        <div>
                          <dt>Jatuh tempo</dt>
                          <dd>{formatDateId(loan.dueAt)}</dd>
                        </div>
                        <div>
                          <dt>Perpanjangan</dt>
                          <dd>
                            {loan.extendedCount}/{MAX_EXTENSIONS}x
                          </dd>
                        </div>
                      </dl>

                      <div className="loan-card-actions">
                        <button
                          type="button"
                          className="btn-ghost compact-btn"
                          onClick={() => onOpenReader(loan.bookTitle, false)}
                        >
                          Baca
                        </button>
                        <button
                          type="button"
                          className="btn-ghost compact-btn"
                          disabled={!canExtend}
                          onClick={() => handleExtend(loan)}
                          title={
                            canExtend
                              ? 'Perpanjang masa pinjam 7 hari'
                              : 'Batas perpanjangan tercapai'
                          }
                        >
                          +7 hari
                        </button>
                        <button
                          type="button"
                          className="primary-button compact-btn"
                          onClick={() => handleReturn(loan)}
                        >
                          Kembalikan
                        </button>
                      </div>
                    </div>
                  </article>
                )
              })}
            </div>
          )}
        </>
      )}

      {/* TAB 2: TABEL SEMUA RIWAYAT PEMINJAMAN */}
      {tab === 'history' && (
        <>
          {filteredHistory.length === 0 ? (
            <div className="empty">Belum ada riwayat peminjaman buku yang sesuai filter.</div>
          ) : (
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Buku</th>
                    {isStaff && <th>Peminjam</th>}
                    <th>Tanggal Pinjam</th>
                    <th>Jatuh Tempo</th>
                    <th>Dikembalikan</th>
                    <th>Status</th>
                    <th>Denda</th>
                    <th>Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredHistory.map((row) => {
                    const eff = getEffectiveLoanStatus(row)
                    const isActive = row.status === 'dipinjam'
                    const fine = getLoanFine(row)
                    return (
                      <tr key={row.id}>
                        <td>
                          <div className="table-book-cell">
                            <span className={`mini-cover-dot ${row.bookColor}`} />
                            <div>
                              <strong>{row.bookTitle}</strong>
                              <small className="cell-sub">
                                {row.bookAuthor} · {row.bookCategory}
                              </small>
                            </div>
                          </div>
                        </td>
                        {isStaff && (
                          <td>
                            <strong>{row.borrowerName}</strong>
                            <small className="cell-sub">{row.borrowerEmail}</small>
                          </td>
                        )}
                        <td>{formatDateId(row.borrowedAt)}</td>
                        <td>{formatDateId(row.dueAt)}</td>
                        <td>{formatDateId(row.returnedAt)}</td>
                        <td>
                          <span className={`pill status-${eff}`}>{statusLabelOf(eff)}</span>
                        </td>
                        <td>
                          {fine > 0 ? (
                            <strong style={{ color: '#9b3b2e' }}>{formatRupiah(fine)}</strong>
                          ) : (
                            <span className="muted-dash">Rp 0</span>
                          )}
                        </td>
                        <td>
                          {isActive ? (
                            <div className="table-row-actions">
                              <button
                                type="button"
                                className="link-btn primary-link"
                                onClick={() => handleReturn(row)}
                              >
                                Kembalikan
                              </button>
                              {row.extendedCount < MAX_EXTENSIONS && (
                                <button
                                  type="button"
                                  className="link-btn"
                                  onClick={() => handleExtend(row)}
                                >
                                  +7 hari
                                </button>
                              )}
                            </div>
                          ) : (
                            <span className="muted-dash">Selesai</span>
                          )}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}

      {/* TAB 3: ANTREAN RESERVASI (WAITLIST) */}
      {tab === 'waitlist' && (
        <>
          {scopedReservations.length === 0 ? (
            <div className="empty">
              <p style={{ marginBottom: 10 }}>
                {isStaff
                  ? 'Belum ada member yang sedang mengantre reservasi buku.'
                  : 'Kamu belum memiliki antrean reservasi buku. Jika stok salinan digital buku sedang habis, klik "Masuk Antrean" pada detail buku.'}
              </p>
              {!isStaff && (
                <button type="button" className="primary-button compact-btn" onClick={onBrowseCatalog}>
                  Jelajahi Katalog Buku
                </button>
              )}
            </div>
          ) : (
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Buku</th>
                    {isStaff && <th>Member</th>}
                    <th>Posisi Antrean</th>
                    <th>Tanggal Daftar</th>
                    <th>Status</th>
                    <th>Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {scopedReservations.map((res) => {
                    const pos = getQueuePosition(res)
                    const isMine =
                      res.memberEmail.toLowerCase() === currentUserEmail.toLowerCase()
                    return (
                      <tr key={res.id}>
                        <td>
                          <strong>{res.bookTitle}</strong>
                          <small className="cell-sub">
                            {res.bookAuthor} · {res.bookCategory}
                          </small>
                        </td>
                        {isStaff && (
                          <td>
                            <strong>{res.memberName}</strong>
                            <small className="cell-sub">{res.memberEmail}</small>
                          </td>
                        )}
                        <td>
                          <strong>Antrean #{pos}</strong>
                        </td>
                        <td>{formatDateId(res.createdAt)}</td>
                        <td>
                          <span
                            className={`pill ${
                              res.status === 'tersedia' ? 'status-sent' : 'member-status-nonaktif'
                            }`}
                          >
                            {res.status === 'tersedia' ? 'Tersedia! Siap dipinjam' : 'Menunggu giliran'}
                          </span>
                        </td>
                        <td>
                          <div className="table-row-actions">
                            {res.status === 'tersedia' && isMine && (
                              <button
                                type="button"
                                className="link-btn primary-link"
                                onClick={() => {
                                  const out = onClaimReservation(res)
                                  setFeedback({
                                    type: out.ok ? 'ok' : 'err',
                                    text: out.ok
                                      ? `Berhasil meminjam "${res.bookTitle}" dari antrean reservasi!`
                                      : out.error || 'Gagal memproses pinjaman.',
                                  })
                                }}
                              >
                                Pinjam Sekarang
                              </button>
                            )}
                            <button
                              type="button"
                              className="link-btn danger-link"
                              onClick={() => {
                                onCancelReservation(res.id)
                                setFeedback({
                                  type: 'ok',
                                  text: `Antrean reservasi "${res.bookTitle}" dibatalkan.`,
                                })
                              }}
                            >
                              Batalkan
                            </button>
                          </div>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </section>
  )
}
