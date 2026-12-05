import { useMemo } from 'react'
import type { MemberRecord } from '../lib/memberStore'

type Props = {
  member: MemberRecord
  activeLoansCount: number
  streakCount: number
  onClose: () => void
}

/** Menghasilkan matriks QR 21x21 deterministik dengan pola finder standar */
function generateDeterministicQrMatrix(payload: string): boolean[][] {
  const size = 21
  const matrix: boolean[][] = Array.from({ length: size }, () => Array(size).fill(false))
  const reserved: boolean[][] = Array.from({ length: size }, () => Array(size).fill(false))

  function placeFinder(r0: number, c0: number) {
    for (let r = -1; r <= 7; r++) {
      for (let c = -1; c <= 7; c++) {
        const rr = r0 + r
        const cc = c0 + c
        if (rr < 0 || rr >= size || cc < 0 || cc >= size) continue
        reserved[rr][cc] = true
        if (r === -1 || r === 7 || c === -1 || c === 7) {
          matrix[rr][cc] = false
        } else if (
          r === 0 ||
          r === 6 ||
          c === 0 ||
          c === 6 ||
          (r >= 2 && r <= 4 && c >= 2 && c <= 4)
        ) {
          matrix[rr][cc] = true
        } else {
          matrix[rr][cc] = false
        }
      }
    }
  }

  placeFinder(0, 0)
  placeFinder(0, size - 7)
  placeFinder(size - 7, 0)

  // Timing patterns
  for (let i = 8; i < size - 8; i++) {
    reserved[6][i] = true
    matrix[6][i] = i % 2 === 0
    reserved[i][6] = true
    matrix[i][6] = i % 2 === 0
  }

  // PRNG deterministik berbasis payload
  let seed = 2166136261
  for (let i = 0; i < payload.length; i++) {
    seed ^= payload.charCodeAt(i)
    seed = Math.imul(seed, 16777619)
  }

  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (reserved[r][c]) continue
      seed = Math.imul(seed ^ (seed >>> 15), 2246822507)
      seed = Math.imul(seed ^ (seed >>> 13), 3266489909)
      matrix[r][c] = ((seed >>> 16) & 1) === 1
    }
  }

  return matrix
}

function makeMemberCode(member: MemberRecord): string {
  const year = new Date(member.joinedAt).getFullYear() || 2026
  if (member.nim) return `AKS-${year}-${member.nim}`
  let hash = 0
  for (let i = 0; i < member.user.email.length; i++) {
    hash = (hash * 31 + member.user.email.charCodeAt(i)) % 100000
  }
  return `AKS-${year}-${String(Math.abs(hash)).padStart(5, '0')}`
}

export default function MemberCardModal({
  member,
  activeLoansCount,
  streakCount,
  onClose,
}: Props) {
  const memberCode = useMemo(() => makeMemberCode(member), [member])
  const qrPayload = useMemo(
    () => `AKSARA|${memberCode}|${member.user.email}|${member.user.role}|${member.status}`,
    [memberCode, member],
  )
  const matrix = useMemo(() => generateDeterministicQrMatrix(qrPayload), [qrPayload])

  const joinedLabel = new Date(member.joinedAt).toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })

  const roleLabel =
    member.user.role === 'admin'
      ? 'Admin Perpustakaan'
      : member.user.role === 'pustakawan'
        ? 'Pustakawan'
        : 'Anggota Perpustakaan'

  function handlePrintCard() {
    window.print()
  }

  return (
    <div className="modal-backdrop anim-backdrop" onClick={onClose}>
      <section
        className="modal modal-wide anim-modal"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-label="Kartu Anggota Digital Aksara"
      >
        <button type="button" className="modal-close" onClick={onClose}>
          ×
        </button>
        <span className="eyebrow">IDENTITAS PERPUSTAKAAN</span>
        <h2>Kartu Anggota Digital</h2>
        <p className="modal-sub">
          Tunjukkan kode QR ini untuk verifikasi keanggotaan atau peminjaman di perpustakaan kampus.
        </p>

        <div className="digital-member-card">
          <div className="dmc-top">
            <div className="dmc-brand">
              aksara<span>.</span>
              <small>PERPUSTAKAAN DIGITAL</small>
            </div>
            <span className={`dmc-status dmc-status-${member.status}`}>
              {member.status.toUpperCase()}
            </span>
          </div>

          <div className="dmc-main">
            <div className="dmc-info">
              <div className="dmc-person">
                <div className="dmc-avatar">
                  {member.user.avatar ? (
                    <img src={member.user.avatar} alt={member.user.name} />
                  ) : (
                    member.user.initials
                  )}
                </div>
                <div>
                  <h3>{member.user.name}</h3>
                  <p>{roleLabel}</p>
                </div>
              </div>

              <dl className="dmc-meta">
                <div>
                  <dt>ID Anggota</dt>
                  <dd>{memberCode}</dd>
                </div>
                <div>
                  <dt>Email</dt>
                  <dd>{member.user.email}</dd>
                </div>
                <div>
                  <dt>NIM / Username</dt>
                  <dd>{member.nim || `@${member.username || member.user.email.split('@')[0]}`}</dd>
                </div>
                <div>
                  <dt>Bergabung</dt>
                  <dd>{joinedLabel}</dd>
                </div>
              </dl>
            </div>

            <div className="dmc-qr-box">
              <svg
                viewBox="0 0 21 21"
                width="116"
                height="116"
                shapeRendering="crispEdges"
                aria-label={`QR Code ${memberCode}`}
              >
                <rect width="21" height="21" fill="#ffffff" />
                {matrix.map((row, r) =>
                  row.map((on, c) =>
                    on ? <rect key={`${r}-${c}`} x={c} y={r} width="1" height="1" fill="#1b3a2e" /> : null,
                  ),
                )}
              </svg>
              <span>{memberCode}</span>
            </div>
          </div>

          <div className="dmc-footer">
            <span>Pinjaman aktif: <strong>{activeLoansCount} buku</strong></span>
            <span>Reading streak: <strong>{streakCount} hari</strong></span>
          </div>
        </div>

        <div className="edit-actions" style={{ marginTop: 18 }}>
          <button type="button" className="btn-ghost" onClick={onClose}>
            Tutup
          </button>
          <button type="button" className="primary-button" onClick={handlePrintCard}>
            Cetak / Simpan PDF Kartu
          </button>
        </div>
      </section>
    </div>
  )
}
