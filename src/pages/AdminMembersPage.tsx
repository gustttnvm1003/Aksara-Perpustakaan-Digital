import { FormEvent, useEffect, useMemo, useState } from 'react'
import {
  fetchLoginLogsFromSupabase,
  makeInitials,
  type LoginLogEntry,
  type MemberRecord,
  type MemberRole,
  type MemberStatus,
} from '../lib/memberStore'
import { getEffectiveLoanStatus, type BookLoanItem } from '../lib/loanStore'
import { exportToCsv, printHtmlReport } from '../lib/exportUtils'

type Props = {
  members: MemberRecord[]
  loans: BookLoanItem[]
  currentAdminEmail: string
  onUpdateMember: (
    email: string,
    patch: { status?: MemberStatus; role?: MemberRole },
  ) => void
  onAddMember: (record: MemberRecord) => { ok: boolean; error?: string }
  onOpenMemberCard?: (member: MemberRecord) => void
}

function formatJoinDate(iso: string): string {
  return new Date(iso).toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })
}

function formatDateTimeId(iso: string | null | undefined): string {
  if (!iso) return 'Belum pernah login'
  return new Date(iso).toLocaleString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

function roleBadgeLabel(role: MemberRole): string {
  if (role === 'admin') return 'Admin'
  if (role === 'pustakawan') return 'Pustakawan'
  return 'Anggota'
}

function statusBadgeLabel(status: MemberStatus): string {
  if (status === 'aktif') return 'Aktif'
  if (status === 'nonaktif') return 'Nonaktif'
  return 'Diblokir'
}

export default function AdminMembersPage({
  members,
  loans,
  currentAdminEmail,
  onUpdateMember,
  onAddMember,
  onOpenMemberCard,
}: Props) {
  const [query, setQuery] = useState('')
  const [roleFilter, setRoleFilter] = useState<'' | MemberRole>('')
  const [statusFilter, setStatusFilter] = useState<'' | MemberStatus>('')
  const [selectedEmail, setSelectedEmail] = useState<string | null>(null)
  const [selectedLoginLogs, setSelectedLoginLogs] = useState<LoginLogEntry[]>([])
  const [logsLoading, setLogsLoading] = useState(false)
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null)

  useEffect(() => {
    if (!selectedEmail) {
      setSelectedLoginLogs([])
      return
    }
    let active = true
    setLogsLoading(true)
    void fetchLoginLogsFromSupabase(selectedEmail).then((logs) => {
      if (!active) return
      setSelectedLoginLogs(logs)
      setLogsLoading(false)
    })
    return () => {
      active = false
    }
  }, [selectedEmail])

  // Modal Tambah Member oleh Admin
  const [addOpen, setAddOpen] = useState(false)
  const [newName, setNewName] = useState('')
  const [newEmail, setNewEmail] = useState('')
  const [newUsername, setNewUsername] = useState('')
  const [newNim, setNewNim] = useState('')
  const [newRole, setNewRole] = useState<MemberRole>('anggota')
  const [newPassword, setNewPassword] = useState('Aksara123')
  const [addError, setAddError] = useState('')

  const loanStatsByEmail = useMemo(() => {
    const map = new Map<string, { active: number; overdue: number; total: number }>()
    for (const loan of loans) {
      const key = loan.borrowerEmail.toLowerCase()
      const prev = map.get(key) || { active: 0, overdue: 0, total: 0 }
      prev.total += 1
      if (loan.status === 'dipinjam') {
        prev.active += 1
        if (getEffectiveLoanStatus(loan) === 'terlambat') prev.overdue += 1
      }
      map.set(key, prev)
    }
    return map
  }, [loans])

  const activeMembersCount = useMemo(
    () => members.filter((m) => m.status === 'aktif').length,
    [members],
  )

  const inactiveOrBlockedCount = useMemo(
    () => members.filter((m) => m.status !== 'aktif').length,
    [members],
  )

  const borrowingMembersCount = useMemo(() => {
    let count = 0
    for (const m of members) {
      const stat = loanStatsByEmail.get(m.user.email.toLowerCase())
      if (stat && stat.active > 0) count += 1
    }
    return count
  }, [members, loanStatsByEmail])

  const filteredMembers = useMemo(() => {
    const q = query.trim().toLowerCase()
    return members.filter((m) => {
      if (roleFilter && m.user.role !== roleFilter) return false
      if (statusFilter && m.status !== statusFilter) return false
      if (!q) return true
      return `${m.user.name} ${m.user.email} ${m.username || ''} ${m.nim || ''} ${m.identifier.join(' ')}`
        .toLowerCase()
        .includes(q)
    })
  }, [members, roleFilter, statusFilter, query])

  const selectedMember = useMemo(
    () =>
      selectedEmail
        ? members.find((m) => m.user.email.toLowerCase() === selectedEmail.toLowerCase()) || null
        : null,
    [members, selectedEmail],
  )

  const selectedMemberLoans = useMemo(() => {
    if (!selectedMember) return []
    const key = selectedMember.user.email.toLowerCase()
    return loans.filter((l) => l.borrowerEmail.toLowerCase() === key)
  }, [loans, selectedMember])

  function handleChangeStatus(member: MemberRecord, nextStatus: MemberStatus) {
    if (member.user.email.toLowerCase() === currentAdminEmail.toLowerCase() && nextStatus !== 'aktif') {
      setFeedback({ type: 'err', text: 'Tidak dapat menonaktifkan atau memblokir akun sendiri.' })
      return
    }
    onUpdateMember(member.user.email, { status: nextStatus })
    setFeedback({
      type: 'ok',
      text: `Status akun ${member.user.name} diubah menjadi "${statusBadgeLabel(nextStatus)}".`,
    })
  }

  function handleChangeRole(member: MemberRecord, nextRole: MemberRole) {
    if (member.user.email.toLowerCase() === currentAdminEmail.toLowerCase() && nextRole !== 'admin') {
      setFeedback({ type: 'err', text: 'Tidak dapat menurunkan peran akun admin yang sedang dipakai.' })
      return
    }
    onUpdateMember(member.user.email, { role: nextRole })
    setFeedback({
      type: 'ok',
      text: `Peran ${member.user.name} diperbarui menjadi "${roleBadgeLabel(nextRole)}".`,
    })
  }

  function handleCreateMember(e: FormEvent) {
    e.preventDefault()
    setAddError('')
    const name = newName.trim()
    const email = newEmail.trim().toLowerCase()
    const username = (newUsername.trim() || email.split('@')[0]).toLowerCase()
    const nim = newNim.trim()

    if (name.length < 3) {
      setAddError('Nama lengkap minimal 3 karakter.')
      return
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setAddError('Format email tidak valid.')
      return
    }
    if (newPassword.length < 8) {
      setAddError('Password minimal 8 karakter.')
      return
    }

    const identifiers = [email, username]
    if (nim) identifiers.push(nim)

    const res = onAddMember({
      identifier: identifiers,
      password: newPassword,
      username,
      nim: nim || undefined,
      user: {
        name,
        email,
        role: newRole,
        initials: makeInitials(name),
      },
      status: 'aktif',
      joinedAt: new Date().toISOString(),
    })

    if (!res.ok) {
      setAddError(res.error || 'Gagal menambahkan member.')
      return
    }

    setNewName('')
    setNewEmail('')
    setNewUsername('')
    setNewNim('')
    setNewRole('anggota')
    setNewPassword('Aksara123')
    setAddOpen(false)
    setFeedback({ type: 'ok', text: `Member baru "${name}" berhasil ditambahkan.` })
  }

  function handleExportMembersCsv() {
    const headers = [
      'Nama',
      'Email',
      'Username',
      'NIM',
      'Peran',
      'Status',
      'Tanggal Bergabung',
      'Login Terakhir',
      'Jumlah Login',
      'Pinjaman Aktif',
      'Total Riwayat Pinjam',
    ]
    const rows = filteredMembers.map((m) => {
      const stat = loanStatsByEmail.get(m.user.email.toLowerCase()) || {
        active: 0,
        overdue: 0,
        total: 0,
      }
      return [
        m.user.name,
        m.user.email,
        m.username || '',
        m.nim || '',
        roleBadgeLabel(m.user.role),
        statusBadgeLabel(m.status),
        formatJoinDate(m.joinedAt),
        formatDateTimeId(m.lastLoginAt),
        m.loginCount || 0,
        stat.active,
        stat.total,
      ]
    })
    const stamp = new Date().toISOString().slice(0, 10)
    exportToCsv(`aksara-daftar-member-${stamp}.csv`, headers, rows)
    setFeedback({ type: 'ok', text: `Daftar member (${rows.length} akun) diekspor ke CSV.` })
  }

  function handlePrintMembersReport() {
    const headers = ['Nama', 'Email', 'NIM / Username', 'Peran', 'Status', 'Login Terakhir', 'Pinjaman Aktif']
    const rows = filteredMembers.map((m) => {
      const stat = loanStatsByEmail.get(m.user.email.toLowerCase()) || {
        active: 0,
        overdue: 0,
        total: 0,
      }
      return [
        m.user.name,
        m.user.email,
        m.nim || `@${m.username || ''}`,
        roleBadgeLabel(m.user.role),
        statusBadgeLabel(m.status),
        formatDateTimeId(m.lastLoginAt),
        `${stat.active} aktif (${stat.total} total)`,
      ]
    })
    printHtmlReport({
      title: 'Laporan Daftar Member Perpustakaan',
      subtitle: 'Rekap data anggota, pustakawan, admin, status keanggotaan, dan sirkulasi aktif',
      headers,
      rows,
      summaryLines: [
        `Total Ditampilkan: ${filteredMembers.length}`,
        `Akun Aktif: ${activeMembersCount}`,
        `Sedang Meminjam: ${borrowingMembersCount}`,
        `Nonaktif/Diblokir: ${inactiveOrBlockedCount}`,
      ],
    })
  }

  return (
    <section className="page-panel">
      <div className="page-panel-head">
        <div className="eyebrow">MANAJEMEN PENGGUNA</div>
        <h1>Daftar Member Perpustakaan</h1>
        <p>
          Kelola seluruh akun anggota, pustakawan, dan admin. Pantau status keanggotaan serta buku
          yang sedang dipinjam masing-masing member.
        </p>
      </div>

      {/* Ringkasan KPI Member */}
      <div className="summary-kpi-grid">
        <div className="summary-kpi-card">
          <span className="summary-kpi-label">Total Terdaftar</span>
          <strong className="summary-kpi-value">{members.length}</strong>
          <small>Anggota, pustakawan & admin</small>
        </div>
        <div className="summary-kpi-card">
          <span className="summary-kpi-label">Akun Aktif</span>
          <strong className="summary-kpi-value">{activeMembersCount}</strong>
          <small>Dapat masuk & meminjam buku</small>
        </div>
        <div className="summary-kpi-card">
          <span className="summary-kpi-label">Sedang Meminjam</span>
          <strong className="summary-kpi-value">{borrowingMembersCount}</strong>
          <small>Member dengan pinjaman aktif</small>
        </div>
        <div className={`summary-kpi-card ${inactiveOrBlockedCount > 0 ? 'kpi-warn' : ''}`}>
          <span className="summary-kpi-label">Nonaktif / Diblokir</span>
          <strong className="summary-kpi-value">{inactiveOrBlockedCount}</strong>
          <small>Memerlukan perhatian admin</small>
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

      <div className="filter-bar">
        <input
          type="search"
          placeholder="Cari nama, email, NIM, atau username member…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <select value={roleFilter} onChange={(e) => setRoleFilter(e.target.value as '' | MemberRole)}>
          <option value="">Semua peran</option>
          <option value="anggota">Anggota</option>
          <option value="pustakawan">Pustakawan</option>
          <option value="admin">Admin</option>
        </select>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as '' | MemberStatus)}
        >
          <option value="">Semua status</option>
          <option value="aktif">Aktif</option>
          <option value="nonaktif">Nonaktif</option>
          <option value="diblokir">Diblokir</option>
        </select>
        <button type="button" className="btn-ghost compact-btn" onClick={handleExportMembersCsv}>
          Ekspor CSV
        </button>
        <button type="button" className="btn-ghost compact-btn" onClick={handlePrintMembersReport}>
          Cetak / PDF
        </button>
        <button type="button" className="primary-button compact-btn" onClick={() => setAddOpen(true)}>
          + Tambah Member
        </button>
      </div>

      {filteredMembers.length === 0 ? (
        <div className="empty">Tidak ada data member yang sesuai dengan pencarian/filter.</div>
      ) : (
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Member</th>
                <th>NIM / Username</th>
                <th>Peran</th>
                <th>Bergabung / Login</th>
                <th>Pinjaman Buku</th>
                <th>Status</th>
                <th>Aksi</th>
              </tr>
            </thead>
            <tbody>
              {filteredMembers.map((m) => {
                const emailKey = m.user.email.toLowerCase()
                const isSelf = emailKey === currentAdminEmail.toLowerCase()
                const stat = loanStatsByEmail.get(emailKey) || { active: 0, overdue: 0, total: 0 }

                return (
                  <tr key={emailKey}>
                    <td>
                      <div className="member-cell">
                        <div className={`avatar small ${m.user.avatar ? 'has-photo' : ''}`}>
                          {m.user.avatar ? <img src={m.user.avatar} alt="" /> : m.user.initials}
                        </div>
                        <div>
                          <strong>
                            {m.user.name}{' '}
                            {isSelf && <span className="self-tag">(Anda)</span>}
                          </strong>
                          <small className="cell-sub">{m.user.email}</small>
                        </div>
                      </div>
                    </td>
                    <td>
                      <div>{m.nim ? <strong>{m.nim}</strong> : <span className="muted-dash">—</span>}</div>
                      <small className="cell-sub">@{m.username || emailKey.split('@')[0]}</small>
                    </td>
                    <td>
                      <span className={`pill role-${m.user.role}`}>
                        {roleBadgeLabel(m.user.role)}
                      </span>
                    </td>
                    <td>
                      <div>{formatJoinDate(m.joinedAt)}</div>
                      <small className="cell-sub">
                        {m.lastLoginAt
                          ? `Login: ${formatDateTimeId(m.lastLoginAt)} (${m.loginCount || 1}x)`
                          : 'Belum pernah login'}
                      </small>
                    </td>
                    <td>
                      {stat.active > 0 ? (
                        <div>
                          <span className={`pill ${stat.overdue > 0 ? 'status-terlambat' : 'status-dipinjam'}`}>
                            {stat.active} sedang dipinjam
                          </span>
                          <small className="cell-sub">{stat.total} total riwayat</small>
                        </div>
                      ) : stat.total > 0 ? (
                        <small className="cell-sub">0 aktif · {stat.total} selesai</small>
                      ) : (
                        <span className="muted-dash">Belum ada</span>
                      )}
                    </td>
                    <td>
                      <span className={`pill member-status-${m.status}`}>
                        {statusBadgeLabel(m.status)}
                      </span>
                    </td>
                    <td>
                      <div className="table-row-actions">
                        <button
                          type="button"
                          className="link-btn primary-link"
                          onClick={() => setSelectedEmail(m.user.email)}
                        >
                          Detail
                        </button>
                        {!isSelf && m.status !== 'aktif' && (
                          <button
                            type="button"
                            className="link-btn primary-link"
                            onClick={() => handleChangeStatus(m, 'aktif')}
                          >
                            Aktifkan
                          </button>
                        )}
                        {!isSelf && m.status === 'aktif' && (
                          <button
                            type="button"
                            className="link-btn"
                            onClick={() => handleChangeStatus(m, 'nonaktif')}
                          >
                            Nonaktifkan
                          </button>
                        )}
                        {!isSelf && m.status !== 'diblokir' && (
                          <button
                            type="button"
                            className="link-btn danger-link"
                            onClick={() => handleChangeStatus(m, 'diblokir')}
                          >
                            Blokir
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Modal Detail Member & Riwayat Pinjamannya */}
      {selectedMember && (
        <div className="modal-backdrop anim-backdrop" onClick={() => setSelectedEmail(null)}>
          <section
            className="modal profile-modal modal-wide anim-modal"
            onClick={(e) => e.stopPropagation()}
          >
            <button type="button" className="modal-close" onClick={() => setSelectedEmail(null)}>
              ×
            </button>
            <span className="eyebrow">DETAIL MEMBER</span>
            <div className="edit-avatar-preview" style={{ marginTop: 8 }}>
              <div className={`avatar large ${selectedMember.user.avatar ? 'has-photo' : ''}`}>
                {selectedMember.user.avatar ? (
                  <img src={selectedMember.user.avatar} alt={selectedMember.user.name} />
                ) : (
                  selectedMember.user.initials
                )}
              </div>
              <div>
                <h2 style={{ margin: 0, fontSize: '1.35rem' }}>{selectedMember.user.name}</h2>
                <small style={{ display: 'block', color: '#6b756e' }}>
                  {selectedMember.user.email}
                  {selectedMember.nim ? ` · NIM/ID ${selectedMember.nim}` : ''}
                  {selectedMember.username ? ` · @${selectedMember.username}` : ''}
                </small>
                {(selectedMember.phone || selectedMember.department) && (
                  <small style={{ display: 'block', color: '#4d5d54', marginTop: 2 }}>
                    {[selectedMember.department, selectedMember.phone].filter(Boolean).join(' · ')}
                  </small>
                )}
                {selectedMember.bio && (
                  <small style={{ display: 'block', color: '#5c6b62', marginTop: 4 }}>
                    “{selectedMember.bio}”
                  </small>
                )}
                <small style={{ display: 'block', color: '#8d958e', marginTop: 2 }}>
                  Bergabung sejak {formatJoinDate(selectedMember.joinedAt)} · Login terakhir:{' '}
                  {formatDateTimeId(selectedMember.lastLoginAt)}
                  {selectedMember.loginCount ? ` (${selectedMember.loginCount}x)` : ''}
                </small>
                {onOpenMemberCard && (
                  <button
                    type="button"
                    className="link-btn primary-link"
                    style={{ marginTop: 6 }}
                    onClick={() => {
                      const target = selectedMember
                      setSelectedEmail(null)
                      onOpenMemberCard(target)
                    }}
                  >
                    Lihat Kartu Anggota Digital (QR) →
                  </button>
                )}
              </div>
            </div>

            <div className="member-detail-controls">
              <label>
                Peran Akun
                <select
                  value={selectedMember.user.role}
                  disabled={
                    selectedMember.user.email.toLowerCase() === currentAdminEmail.toLowerCase()
                  }
                  onChange={(e) =>
                    handleChangeRole(selectedMember, e.target.value as MemberRole)
                  }
                >
                  <option value="anggota">Anggota</option>
                  <option value="pustakawan">Pustakawan</option>
                  <option value="admin">Admin</option>
                </select>
              </label>

              <label>
                Status Keanggotaan
                <select
                  value={selectedMember.status}
                  disabled={
                    selectedMember.user.email.toLowerCase() === currentAdminEmail.toLowerCase()
                  }
                  onChange={(e) =>
                    handleChangeStatus(selectedMember, e.target.value as MemberStatus)
                  }
                >
                  <option value="aktif">Aktif</option>
                  <option value="nonaktif">Nonaktif</option>
                  <option value="diblokir">Diblokir</option>
                </select>
              </label>
            </div>

            <div className="synopsis-block" style={{ marginTop: 16 }}>
              <h4>Buku yang Dipinjam Member Ini ({selectedMemberLoans.length})</h4>
              {selectedMemberLoans.length === 0 ? (
                <p>Member ini belum memiliki riwayat peminjaman buku.</p>
              ) : (
                <ul className="member-loan-list">
                  {selectedMemberLoans.map((loan) => {
                    const eff = getEffectiveLoanStatus(loan)
                    return (
                      <li key={loan.id}>
                        <div>
                          <strong>{loan.bookTitle}</strong>
                          <small>
                            {loan.bookAuthor} · Dipinjam {formatJoinDate(loan.borrowedAt)} · Jatuh
                            tempo {formatJoinDate(loan.dueAt)}
                          </small>
                        </div>
                        <span className={`pill status-${eff}`}>
                          {eff === 'dipinjam'
                            ? 'Sedang dipinjam'
                            : eff === 'terlambat'
                              ? 'Terlambat'
                              : 'Dikembalikan'}
                        </span>
                      </li>
                    )
                  })}
                </ul>
              )}
            </div>

            <div className="synopsis-block" style={{ marginTop: 14 }}>
              <h4>Riwayat Login Terbaru (Supabase)</h4>
              {logsLoading ? (
                <p>Memuat riwayat login…</p>
              ) : selectedLoginLogs.length === 0 ? (
                <p>Belum ada riwayat login tercatat di database untuk member ini.</p>
              ) : (
                <ul className="member-loan-list">
                  {selectedLoginLogs.slice(0, 6).map((log) => (
                    <li key={log.id}>
                      <div>
                        <strong>{formatDateTimeId(log.loggedInAt)}</strong>
                        <small>Masuk via: {log.loginIdentifier}</small>
                      </div>
                      <span className={`pill ${log.isFirstLogin ? 'status-dipinjam' : ''}`}>
                        {log.isFirstLogin ? 'Login pertama' : 'Login'}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </section>
        </div>
      )}

      {/* Modal Tambah Member Baru */}
      {addOpen && (
        <div className="modal-backdrop anim-backdrop" onClick={() => setAddOpen(false)}>
          <section
            className="modal profile-modal modal-wide anim-modal"
            onClick={(e) => e.stopPropagation()}
          >
            <button type="button" className="modal-close" onClick={() => setAddOpen(false)}>
              ×
            </button>
            <span className="eyebrow">REGISTRASI OLEH ADMIN</span>
            <h2>Tambah Member Baru</h2>
            <p className="modal-sub">
              Daftarkan akun anggota atau pustakawan baru secara langsung.
            </p>
            <form className="edit-form" onSubmit={handleCreateMember}>
              <label>
                Nama lengkap
                <input
                  type="text"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="Contoh: Farhan Maulana"
                  required
                />
              </label>
              <label>
                Email
                <input
                  type="email"
                  value={newEmail}
                  onChange={(e) => setNewEmail(e.target.value)}
                  placeholder="farhan@aksara.id"
                  required
                />
              </label>
              <div className="member-detail-controls">
                <label>
                  Username
                  <input
                    type="text"
                    value={newUsername}
                    onChange={(e) => setNewUsername(e.target.value)}
                    placeholder="farhanm"
                  />
                </label>
                <label>
                  NIM (opsional)
                  <input
                    type="text"
                    value={newNim}
                    onChange={(e) => setNewNim(e.target.value)}
                    placeholder="23115088"
                  />
                </label>
              </div>
              <div className="member-detail-controls">
                <label>
                  Peran
                  <select
                    value={newRole}
                    onChange={(e) => setNewRole(e.target.value as MemberRole)}
                  >
                    <option value="anggota">Anggota</option>
                    <option value="pustakawan">Pustakawan</option>
                    <option value="admin">Admin</option>
                  </select>
                </label>
                <label>
                  Password awal
                  <input
                    type="text"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    required
                  />
                </label>
              </div>
              {addError && (
                <p className="edit-msg error" role="alert">
                  {addError}
                </p>
              )}
              <div className="edit-actions">
                <button type="button" className="btn-ghost" onClick={() => setAddOpen(false)}>
                  Batal
                </button>
                <button type="submit" className="primary-button">
                  Simpan Member
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
    </section>
  )
}
