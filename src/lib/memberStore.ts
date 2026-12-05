import { isSupabaseConfigured, supabaseRest } from './supabase'

export type MemberRole = 'anggota' | 'pustakawan' | 'admin'
export type MemberStatus = 'aktif' | 'nonaktif' | 'diblokir'

export type MemberUser = {
  name: string
  email: string
  role: MemberRole
  initials: string
  avatar?: string
  phone?: string
  department?: string
  bio?: string
  nim?: string
  username?: string
}

export type MemberRecord = {
  identifier: string[]
  password: string
  user: MemberUser
  status: MemberStatus
  username?: string
  nim?: string
  phone?: string
  department?: string
  bio?: string
  joinedAt: string
  lastLoginAt?: string | null
  loginCount?: number
  lastLoginIdentifier?: string
  updatedAt?: string
}

export type LoginLogEntry = {
  id: number
  memberId: number | null
  email: string
  name: string
  username: string | null
  nim: string | null
  role: MemberRole
  loginIdentifier: string
  isFirstLogin: boolean
  userAgent: string | null
  loggedInAt: string
}

const STORAGE_KEY = 'aksara_registered_accounts'

function daysAgoIso(days: number): string {
  return new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString()
}

export function makeInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return '?'
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase()
}

async function sha256Hex(input: string): Promise<string> {
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const bytes = new TextEncoder().encode(input)
    const digest = await crypto.subtle.digest('SHA-256', bytes)
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('')
  }
  // Fallback ringan jika non-secure context tanpa crypto.subtle
  let hash = 2166136261
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i)
    hash = Math.imul(hash, 16777619)
  }
  return (hash >>> 0).toString(16).padStart(8, '0')
}

export async function hashPasswordLocal(plain: string): Promise<string> {
  if (plain.startsWith('sha256$')) return plain
  const saltBytes = new Uint8Array(8)
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(saltBytes)
  } else {
    for (let i = 0; i < saltBytes.length; i++) saltBytes[i] = Math.floor(Math.random() * 256)
  }
  const salt = Array.from(saltBytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
  const hex = await sha256Hex(`${salt}:${plain}`)
  return `sha256$${salt}$${hex}`
}

export async function verifyPasswordLocal(plain: string, stored: string): Promise<boolean> {
  if (!stored) return false
  if (stored.startsWith('sha256$')) {
    const parts = stored.split('$')
    if (parts.length !== 3) return false
    const computed = await sha256Hex(`${parts[1]}:${plain}`)
    return computed === parts[2]
  }
  // Kompatibilitas akun demo / akun lama sebelum hashing
  return stored === plain
}

export const DEFAULT_ACCOUNTS: MemberRecord[] = [
  {
    identifier: ['aditya@aksara.id', '23115001', 'aditya'],
    password: 'Aksara123',
    username: 'aditya',
    nim: '23115001',
    user: {
      name: 'Aditya Pratama',
      email: 'aditya@aksara.id',
      role: 'anggota',
      initials: 'AP',
    },
    status: 'aktif',
    joinedAt: daysAgoIso(95),
  },
  {
    identifier: ['nadia.putri@aksara.id', '23115014', 'nadiaputri'],
    password: 'Aksara123',
    username: 'nadiaputri',
    nim: '23115014',
    user: {
      name: 'Nadia Putri Maharani',
      email: 'nadia.putri@aksara.id',
      role: 'anggota',
      initials: 'NM',
    },
    status: 'aktif',
    joinedAt: daysAgoIso(62),
  },
  {
    identifier: ['rizky.akbar@aksara.id', '23115027', 'rizkyakbar'],
    password: 'Aksara123',
    username: 'rizkyakbar',
    nim: '23115027',
    user: {
      name: 'Rizky Akbar Ramadhan',
      email: 'rizky.akbar@aksara.id',
      role: 'anggota',
      initials: 'RR',
    },
    status: 'aktif',
    joinedAt: daysAgoIso(44),
  },
  {
    identifier: ['dinda.ayu@aksara.id', '23115039', 'dindaayu'],
    password: 'Aksara123',
    username: 'dindaayu',
    nim: '23115039',
    user: {
      name: 'Dinda Ayu Lestari',
      email: 'dinda.ayu@aksara.id',
      role: 'anggota',
      initials: 'DL',
    },
    status: 'nonaktif',
    joinedAt: daysAgoIso(18),
  },
  {
    identifier: ['pustakawan@aksara.id', 'pustakawan'],
    password: 'Aksara123',
    username: 'pustakawan',
    user: {
      name: 'Sari Wulandari',
      email: 'pustakawan@aksara.id',
      role: 'pustakawan',
      initials: 'SW',
    },
    status: 'aktif',
    joinedAt: daysAgoIso(180),
  },
  {
    identifier: ['grayraven1006@gmail.com', 'admin'],
    password: 'Aksara123',
    username: 'admin',
    user: {
      name: 'Arya Bayu',
      email: 'grayraven1006@gmail.com',
      role: 'admin',
      initials: 'AB',
    },
    status: 'aktif',
    joinedAt: daysAgoIso(240),
  },
]

function normalizeStored(raw: Partial<MemberRecord>): MemberRecord | null {
  if (!raw.user?.email || !raw.user?.name) return null
  const email = raw.user.email.toLowerCase()
  const identifiers = Array.isArray(raw.identifier) && raw.identifier.length > 0
    ? raw.identifier
    : [email]
  const inferredUsername =
    raw.username ||
    identifiers.find((x) => !x.includes('@') && !/^\d+$/.test(x)) ||
    email.split('@')[0]
  const inferredNim =
    raw.nim || identifiers.find((x) => /^\d{6,}$/.test(x)) || undefined

  const phone = raw.phone ?? raw.user.phone
  const department = raw.department ?? raw.user.department
  const bio = raw.bio ?? raw.user.bio

  return {
    identifier: identifiers,
    password: raw.password || 'Aksara123',
    username: inferredUsername,
    nim: inferredNim,
    phone,
    department,
    bio,
    user: {
      name: raw.user.name,
      email,
      role: raw.user.role || 'anggota',
      initials: raw.user.initials || makeInitials(raw.user.name),
      avatar: raw.user.avatar,
      phone,
      department,
      bio,
      nim: inferredNim,
      username: inferredUsername,
    },
    status: raw.status || 'aktif',
    joinedAt: raw.joinedAt || new Date().toISOString(),
    lastLoginAt: raw.lastLoginAt ?? null,
    loginCount: typeof raw.loginCount === 'number' ? raw.loginCount : 0,
    lastLoginIdentifier: raw.lastLoginIdentifier,
    updatedAt: raw.updatedAt,
  }
}

const LEGACY_ADMIN_EMAIL = 'admin@aksara.id'
const CURRENT_ADMIN_EMAIL = 'grayraven1006@gmail.com'

export function loadRegisteredOverrides(): MemberRecord[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw) as Array<Partial<MemberRecord>>
    if (!Array.isArray(parsed)) return []
    const normalized = parsed
      .map(normalizeStored)
      .filter((m): m is MemberRecord => m !== null)

    // Migrasi otomatis cache lokal akun admin lama (admin@aksara.id -> grayraven1006@gmail.com)
    const hasLegacy = normalized.some((m) => m.user.email.toLowerCase() === LEGACY_ADMIN_EMAIL)
    if (!hasLegacy) return normalized

    const hasNewAdmin = normalized.some((m) => m.user.email.toLowerCase() === CURRENT_ADMIN_EMAIL)
    const migrated: MemberRecord[] = []
    for (const item of normalized) {
      if (item.user.email.toLowerCase() === LEGACY_ADMIN_EMAIL) {
        if (hasNewAdmin) continue
        const nextIds = Array.from(
          new Set(
            item.identifier
              .map((id) => (id.toLowerCase() === LEGACY_ADMIN_EMAIL ? CURRENT_ADMIN_EMAIL : id))
              .concat([CURRENT_ADMIN_EMAIL, 'admin']),
          ),
        )
        migrated.push({
          ...item,
          identifier: nextIds,
          user: {
            ...item.user,
            email: CURRENT_ADMIN_EMAIL,
          },
        })
      } else {
        migrated.push(item)
      }
    }
    saveRegisteredOverrides(migrated)
    return migrated
  } catch {
    return []
  }
}

export function saveRegisteredOverrides(list: MemberRecord[]): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(list))
  } catch {
    /* ignore */
  }
}

/** Gabungkan akun bawaan + akun terdaftar/override (tanpa duplikasi email) */
export function getAllMembers(): MemberRecord[] {
  const overrides = loadRegisteredOverrides()
  const byEmail = new Map<string, MemberRecord>()

  for (const base of DEFAULT_ACCOUNTS) {
    byEmail.set(base.user.email.toLowerCase(), base)
  }
  for (const item of overrides) {
    const key = item.user.email.toLowerCase()
    const existing = byEmail.get(key)
    byEmail.set(key, existing ? { ...existing, ...item, joinedAt: item.joinedAt || existing.joinedAt } : item)
  }

  return Array.from(byEmail.values()).sort(
    (a, b) => new Date(b.joinedAt).getTime() - new Date(a.joinedAt).getTime(),
  )
}

export function findAccountByIdentifier(id: string): MemberRecord | undefined {
  const key = id.trim().toLowerCase()
  if (!key) return undefined
  return getAllMembers().find(
    (a) =>
      a.user.email.toLowerCase() === key ||
      a.username?.toLowerCase() === key ||
      a.nim?.toLowerCase() === key ||
      a.identifier.some((x) => x.toLowerCase() === key),
  )
}

export function upsertMemberAccount(record: MemberRecord): MemberRecord[] {
  const email = record.user.email.toLowerCase()
  const overrides = loadRegisteredOverrides().filter(
    (m) => m.user.email.toLowerCase() !== email,
  )
  overrides.push({
    ...record,
    user: { ...record.user, email },
  })
  saveRegisteredOverrides(overrides)
  void pushMemberToSupabase(record)
  return getAllMembers()
}

export async function upsertMemberAccountAsync(record: MemberRecord): Promise<MemberRecord[]> {
  const email = record.user.email.toLowerCase()
  const overrides = loadRegisteredOverrides().filter(
    (m) => m.user.email.toLowerCase() !== email,
  )
  overrides.push({
    ...record,
    user: { ...record.user, email },
  })
  saveRegisteredOverrides(overrides)
  await pushMemberToSupabase(record)
  return getAllMembers()
}

export function updateMemberAccount(
  email: string,
  patch: {
    status?: MemberStatus
    role?: MemberRole
    name?: string
    avatar?: string | null
    phone?: string
    department?: string
    bio?: string
    nim?: string
    password?: string
  },
): MemberRecord[] {
  const key = email.toLowerCase()
  const current = getAllMembers().find((m) => m.user.email.toLowerCase() === key)
  if (!current) return getAllMembers()

  const nextName = patch.name ?? current.user.name
  const nextAvatar =
    patch.avatar === null
      ? undefined
      : patch.avatar !== undefined
        ? patch.avatar
        : current.user.avatar
  const nextPhone = patch.phone !== undefined ? patch.phone.trim() || undefined : current.phone
  const nextDepartment =
    patch.department !== undefined ? patch.department.trim() || undefined : current.department
  const nextBio = patch.bio !== undefined ? patch.bio.trim() || undefined : current.bio
  const nextNim = patch.nim !== undefined ? patch.nim.trim() || undefined : current.nim

  const ids = new Set(current.identifier.map((x) => x.toLowerCase()))
  ids.add(key)
  if (current.username) ids.add(current.username.toLowerCase())
  if (nextNim) ids.add(nextNim)

  const nowIso = new Date().toISOString()
  const updated: MemberRecord = {
    ...current,
    identifier: Array.from(ids),
    password: patch.password ?? current.password,
    status: patch.status ?? current.status,
    nim: nextNim,
    phone: nextPhone,
    department: nextDepartment,
    bio: nextBio,
    updatedAt: nowIso,
    user: {
      ...current.user,
      name: nextName,
      initials: makeInitials(nextName),
      role: patch.role ?? current.user.role,
      avatar: nextAvatar,
      phone: nextPhone,
      department: nextDepartment,
      bio: nextBio,
      nim: nextNim,
      username: current.username,
    },
  }

  return upsertMemberAccount(updated)
}

/**
 * Simpan perubahan profil & biodata secara permanen (menunggu konfirmasi Supabase
 * agar tidak terjadi race condition yang menimpa foto/biodata pengguna).
 */
export async function updateMemberProfileAsync(
  currentEmail: string,
  patch: {
    name: string
    newEmail?: string
    avatar?: string | null
    phone?: string
    department?: string
    bio?: string
    nim?: string
  },
): Promise<{
  members: MemberRecord[]
  updated: MemberRecord | null
  syncedToSupabase: boolean
}> {
  const oldKey = currentEmail.trim().toLowerCase()
  const nextEmail = (patch.newEmail || oldKey).trim().toLowerCase()
  const current = getAllMembers().find((m) => m.user.email.toLowerCase() === oldKey)
  const nowIso = new Date().toISOString()

  const nextName = patch.name.trim()
  const nextAvatar =
    patch.avatar === null
      ? undefined
      : patch.avatar !== undefined
        ? patch.avatar
        : current?.user.avatar
  const nextPhone = patch.phone !== undefined ? patch.phone.trim() || undefined : current?.phone
  const nextDepartment =
    patch.department !== undefined ? patch.department.trim() || undefined : current?.department
  const nextBio = patch.bio !== undefined ? patch.bio.trim() || undefined : current?.bio
  const nextNim = patch.nim !== undefined ? patch.nim.trim() || undefined : current?.nim
  const nextUsername = current?.username || nextEmail.split('@')[0]

  const idSet = new Set<string>([nextEmail, nextUsername])
  if (nextNim) idSet.add(nextNim)

  const updated: MemberRecord = {
    identifier: Array.from(idSet),
    password: current?.password || 'Aksara123',
    username: nextUsername,
    nim: nextNim,
    phone: nextPhone,
    department: nextDepartment,
    bio: nextBio,
    status: current?.status || 'aktif',
    joinedAt: current?.joinedAt || nowIso,
    lastLoginAt: current?.lastLoginAt ?? null,
    loginCount: current?.loginCount || 0,
    lastLoginIdentifier: current?.lastLoginIdentifier,
    updatedAt: nowIso,
    user: {
      name: nextName,
      email: nextEmail,
      role: current?.user.role || 'anggota',
      initials: makeInitials(nextName),
      avatar: nextAvatar,
      phone: nextPhone,
      department: nextDepartment,
      bio: nextBio,
      nim: nextNim,
      username: nextUsername,
    },
  }

  // Simpan dulu ke localStorage
  const overrides = loadRegisteredOverrides().filter(
    (m) => m.user.email.toLowerCase() !== oldKey && m.user.email.toLowerCase() !== nextEmail,
  )
  overrides.push(updated)
  saveRegisteredOverrides(overrides)

  // Simpan permanen ke Supabase dan tunggu responsnya
  let syncedToSupabase = false
  if (isSupabaseConfigured()) {
    try {
      if (oldKey !== nextEmail) {
        const encOld = encodeURIComponent(oldKey)
        await supabaseRest(`members?email=eq.${encOld}`, {
          method: 'PATCH',
          prefer: 'return=representation',
          body: {
            email: nextEmail,
            name: updated.user.name,
            initials: updated.user.initials,
            avatar: updated.user.avatar ?? null,
            phone: updated.phone ?? null,
            department: updated.department ?? null,
            bio: updated.bio ?? null,
            nim: updated.nim ?? null,
            updated_at: nowIso,
          },
        })
        syncedToSupabase = true
      } else {
        const saved = await pushMemberToSupabase(updated)
        syncedToSupabase = Boolean(saved)
      }
    } catch {
      syncedToSupabase = false
    }
  }

  return {
    members: getAllMembers(),
    updated,
    syncedToSupabase,
  }
}

type SupabaseMemberRow = {
  id?: number
  email: string
  username: string | null
  nim: string | null
  name: string
  role: MemberRole
  status: MemberStatus
  initials: string
  avatar: string | null
  phone?: string | null
  department?: string | null
  bio?: string | null
  joined_at: string
  last_login_at?: string | null
  login_count?: number | null
  last_login_identifier?: string | null
  updated_at?: string | null
}

type SupabaseLoginLogRow = {
  id: number
  member_id: number | null
  email: string
  name: string
  username: string | null
  nim: string | null
  role: MemberRole
  login_identifier: string
  is_first_login: boolean
  user_agent: string | null
  logged_in_at: string
}

async function pushMemberToSupabase(member: MemberRecord): Promise<SupabaseMemberRow | null> {
  if (!isSupabaseConfigured()) return null
  try {
    const rows = await supabaseRest<SupabaseMemberRow[]>('members?on_conflict=email', {
      method: 'POST',
      prefer: 'resolution=merge-duplicates,return=representation',
      body: {
        email: member.user.email.toLowerCase(),
        username: member.username || null,
        nim: member.nim || null,
        name: member.user.name,
        role: member.user.role,
        status: member.status,
        initials: member.user.initials,
        avatar: member.user.avatar ?? null,
        phone: member.phone ?? null,
        department: member.department ?? null,
        bio: member.bio ?? null,
        joined_at: member.joinedAt,
        ...(member.lastLoginAt !== undefined ? { last_login_at: member.lastLoginAt } : {}),
        ...(typeof member.loginCount === 'number' ? { login_count: member.loginCount } : {}),
        ...(member.lastLoginIdentifier
          ? { last_login_identifier: member.lastLoginIdentifier }
          : {}),
        updated_at: member.updatedAt || new Date().toISOString(),
      },
    })
    return Array.isArray(rows) && rows.length > 0 ? rows[0] : null
  } catch {
    /* fallback lokal */
    return null
  }
}

/**
 * Catat login pengguna ke Supabase TANPA menimpa foto profil / biodata yang sudah tersimpan:
 * 1. Tarik data profil terbaru dari public.members bila sudah ada (avatar, nama, phone, department, bio, nim).
 * 2. Hanya perbarui last_login_at, login_count, last_login_identifier (atau insert jika akun benar-benar baru).
 * 3. Catat aktivitas ke public.login_logs dan kembalikan profil lengkap agar langsung tampil di aplikasi.
 */
export async function recordUserLoginToSupabase(
  user: MemberUser,
  loginIdentifier: string,
): Promise<MemberRecord> {
  const emailKey = user.email.toLowerCase()
  const nowIso = new Date().toISOString()
  const cleanId = loginIdentifier.trim() || emailKey
  const localRecord =
    getAllMembers().find((m) => m.user.email.toLowerCase() === emailKey) || {
      identifier: [emailKey],
      password: 'Aksara123',
      username: emailKey.split('@')[0],
      user: { ...user, email: emailKey },
      status: 'aktif' as MemberStatus,
      joinedAt: nowIso,
      loginCount: 0,
    }

  let remoteRow: SupabaseMemberRow | null = null
  if (isSupabaseConfigured()) {
    try {
      const encoded = encodeURIComponent(emailKey)
      const existing = await supabaseRest<SupabaseMemberRow[]>(
        `members?select=*&email=eq.${encoded}&limit=1`,
      )
      if (Array.isArray(existing) && existing.length > 0) {
        remoteRow = existing[0]
      }
    } catch {
      /* lanjut gunakan data lokal */
    }
  }

  const remoteCount = Math.max(localRecord.loginCount || 0, remoteRow?.login_count || 0)
  const isFirstLogin = remoteCount === 0
  const nextCount = remoteCount + 1

  // Pertahankan foto profil & biodata yang sudah pernah disimpan (prioritaskan yang non-kosong dari Supabase / lokal)
  const preservedName = remoteRow?.name || localRecord.user.name || user.name
  const preservedAvatar = remoteRow?.avatar || localRecord.user.avatar || user.avatar || undefined
  const preservedPhone = remoteRow?.phone || localRecord.phone || user.phone || undefined
  const preservedDepartment =
    remoteRow?.department || localRecord.department || user.department || undefined
  const preservedBio = remoteRow?.bio || localRecord.bio || user.bio || undefined
  const preservedNim = remoteRow?.nim || localRecord.nim || user.nim || undefined
  const preservedUsername =
    remoteRow?.username || localRecord.username || user.username || emailKey.split('@')[0]
  const preservedRole = remoteRow?.role || localRecord.user.role || user.role
  const preservedStatus = remoteRow?.status || localRecord.status || 'aktif'
  const preservedJoinedAt = remoteRow?.joined_at || localRecord.joinedAt || nowIso

  const idSet = new Set<string>([emailKey, preservedUsername.toLowerCase()])
  if (preservedNim) idSet.add(preservedNim)

  const updatedRecord: MemberRecord = {
    ...localRecord,
    identifier: Array.from(idSet),
    username: preservedUsername,
    nim: preservedNim,
    phone: preservedPhone,
    department: preservedDepartment,
    bio: preservedBio,
    status: preservedStatus,
    joinedAt: preservedJoinedAt,
    lastLoginAt: nowIso,
    loginCount: nextCount,
    lastLoginIdentifier: cleanId,
    updatedAt: remoteRow?.updated_at || localRecord.updatedAt,
    user: {
      name: preservedName,
      email: emailKey,
      role: preservedRole,
      initials: makeInitials(preservedName),
      avatar: preservedAvatar,
      phone: preservedPhone,
      department: preservedDepartment,
      bio: preservedBio,
      nim: preservedNim,
      username: preservedUsername,
    },
  }

  // Perbarui cache lokal tanpa menghapus foto/biodata
  const overrides = loadRegisteredOverrides().filter(
    (m) => m.user.email.toLowerCase() !== emailKey,
  )
  overrides.push(updatedRecord)
  saveRegisteredOverrides(overrides)

  // Simpan ke Supabase: jika row sudah ada, PATCH hanya field login agar biodata tidak pernah terganggu
  if (isSupabaseConfigured()) {
    let resolvedMemberId: number | null = remoteRow?.id ?? null
    if (remoteRow) {
      try {
        const enc = encodeURIComponent(emailKey)
        await supabaseRest(`members?email=eq.${enc}`, {
          method: 'PATCH',
          prefer: 'return=minimal',
          body: {
            last_login_at: nowIso,
            login_count: nextCount,
            last_login_identifier: cleanId,
          },
        })
      } catch {
        /* fallback */
      }
    } else {
      const savedRow = await pushMemberToSupabase(updatedRecord)
      resolvedMemberId = savedRow?.id ?? null
    }

    try {
      await supabaseRest('login_logs', {
        method: 'POST',
        prefer: 'return=minimal',
        body: {
          member_id: resolvedMemberId,
          email: emailKey,
          name: updatedRecord.user.name,
          username: updatedRecord.username || null,
          nim: updatedRecord.nim || null,
          role: updatedRecord.user.role,
          login_identifier: cleanId,
          is_first_login: isFirstLogin,
          user_agent:
            typeof navigator !== 'undefined' && navigator.userAgent
              ? navigator.userAgent.slice(0, 250)
              : null,
          logged_in_at: nowIso,
        },
      })
    } catch {
      /* fallback jika offline */
    }
  }

  return updatedRecord
}

export async function fetchLoginLogsFromSupabase(email?: string): Promise<LoginLogEntry[]> {
  if (!isSupabaseConfigured()) return []
  try {
    const filter = email ? `&email=eq.${encodeURIComponent(email.toLowerCase())}` : ''
    const rows = await supabaseRest<SupabaseLoginLogRow[]>(
      `login_logs?select=*${filter}&order=logged_in_at.desc&limit=30`,
    )
    if (!Array.isArray(rows)) return []
    return rows.map((r) => ({
      id: r.id,
      memberId: r.member_id,
      email: r.email,
      name: r.name,
      username: r.username,
      nim: r.nim,
      role: r.role,
      loginIdentifier: r.login_identifier,
      isFirstLogin: r.is_first_login,
      userAgent: r.user_agent,
      loggedInAt: r.logged_in_at,
    }))
  } catch {
    return []
  }
}

export async function syncMembersFromSupabase(): Promise<MemberRecord[] | null> {
  if (!isSupabaseConfigured()) return null
  try {
    const rows = await supabaseRest<SupabaseMemberRow[]>(
      'members?select=*&order=joined_at.desc',
    )
    if (!Array.isArray(rows) || rows.length === 0) return null

    const localByEmail = new Map(
      getAllMembers().map((m) => [m.user.email.toLowerCase(), m]),
    )

    const mapped: MemberRecord[] = rows.map((r) => {
      const emailKey = r.email.toLowerCase()
      const existingLocal = localByEmail.get(emailKey)
      // Jangan timpa perubahan profil lokal yang lebih baru jika remote belum selesai/masih lebih lama
      const localTs = existingLocal?.updatedAt ? new Date(existingLocal.updatedAt).getTime() : 0
      const remoteTs = r.updated_at ? new Date(r.updated_at).getTime() : 0
      const preferLocalProfile = Boolean(existingLocal && localTs > remoteTs + 1000)

      const resolvedName = preferLocalProfile ? existingLocal!.user.name : r.name
      const resolvedAvatar = preferLocalProfile
        ? existingLocal!.user.avatar
        : remoteTs > localTs
          ? r.avatar || undefined
          : r.avatar || existingLocal?.user.avatar || undefined
      const resolvedPhone = preferLocalProfile
        ? existingLocal!.phone
        : r.phone ?? existingLocal?.phone ?? undefined
      const resolvedDepartment = preferLocalProfile
        ? existingLocal!.department
        : r.department ?? existingLocal?.department ?? undefined
      const resolvedBio = preferLocalProfile
        ? existingLocal!.bio
        : r.bio ?? existingLocal?.bio ?? undefined
      const resolvedNim = preferLocalProfile
        ? existingLocal!.nim
        : r.nim || existingLocal?.nim || undefined
      const resolvedUsername = r.username || existingLocal?.username || undefined

      const ids = [emailKey]
      if (resolvedUsername) ids.push(resolvedUsername.toLowerCase())
      if (resolvedNim) ids.push(resolvedNim)

      return {
        identifier: ids,
        password: existingLocal?.password || 'Aksara123',
        username: resolvedUsername,
        nim: resolvedNim,
        phone: resolvedPhone,
        department: resolvedDepartment,
        bio: resolvedBio,
        user: {
          name: resolvedName,
          email: emailKey,
          role: r.role,
          initials: makeInitials(resolvedName),
          avatar: resolvedAvatar,
          phone: resolvedPhone,
          department: resolvedDepartment,
          bio: resolvedBio,
          nim: resolvedNim,
          username: resolvedUsername,
        },
        status: r.status,
        joinedAt: r.joined_at,
        lastLoginAt: r.last_login_at ?? existingLocal?.lastLoginAt ?? null,
        loginCount: Math.max(r.login_count || 0, existingLocal?.loginCount || 0),
        lastLoginIdentifier: r.last_login_identifier || existingLocal?.lastLoginIdentifier,
        updatedAt: preferLocalProfile ? existingLocal!.updatedAt : r.updated_at || existingLocal?.updatedAt,
      }
    })
    saveRegisteredOverrides(mapped)
    return getAllMembers()
  } catch {
    return null
  }
}
