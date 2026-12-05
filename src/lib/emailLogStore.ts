import { isSupabaseConfigured, supabaseRest } from './supabase'

export type EmailLogType = 'referral' | 'reset_password' | 'verification' | 'otp' | 'other'
export type EmailLogStatus = 'pending' | 'sent' | 'failed'

export type EmailLogRecord = {
  id: string
  recipientEmail: string
  subject: string
  body: string
  type: EmailLogType
  status: EmailLogStatus
  errorMessage?: string | null
  sentAt?: string | null
  createdAt: string
}

const EMAIL_LOGS_KEY = 'aksara_email_logs_v1'

type SupabaseEmailLogRow = {
  id: string
  recipient_email: string
  subject: string
  body: string
  type: EmailLogType
  status: EmailLogStatus
  error_message: string | null
  sent_at: string | null
  created_at: string
}

function loadLocalEmailLogs(): EmailLogRecord[] {
  try {
    const raw = localStorage.getItem(EMAIL_LOGS_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw) as EmailLogRecord[]
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

function saveLocalEmailLogs(list: EmailLogRecord[]) {
  try {
    localStorage.setItem(EMAIL_LOGS_KEY, JSON.stringify(list.slice(0, 200)))
  } catch {
    /* ignore */
  }
}

/**
 * Catat aktivitas pengiriman email sistem langsung ke tabel public.email_logs Supabase
 * (dengan fallback cache lokal). Kode sensitif seperti OTP / reset password otomatis disensor.
 */
export async function logSystemEmail(params: {
  recipientEmail: string
  subject: string
  body: string
  type: EmailLogType
  status?: EmailLogStatus
  errorMessage?: string | null
}): Promise<EmailLogRecord> {
  const nowIso = new Date().toISOString()
  const status: EmailLogStatus = params.status || 'sent'
  const safeBody =
    params.type === 'reset_password' || params.type === 'otp'
      ? params.body.replace(/\b\d{6}\b/g, '[kode disembunyikan]')
      : params.body

  const localRecord: EmailLogRecord = {
    id: `mail-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    recipientEmail: params.recipientEmail.trim().toLowerCase(),
    subject: params.subject.trim(),
    body: safeBody,
    type: params.type,
    status,
    errorMessage: params.errorMessage ?? null,
    sentAt: status === 'sent' ? nowIso : null,
    createdAt: nowIso,
  }

  const prev = loadLocalEmailLogs()
  saveLocalEmailLogs([localRecord, ...prev])

  if (isSupabaseConfigured()) {
    try {
      const inserted = await supabaseRest<SupabaseEmailLogRow[]>('email_logs', {
        method: 'POST',
        prefer: 'return=representation',
        body: {
          recipient_email: localRecord.recipientEmail,
          subject: localRecord.subject,
          body: localRecord.body,
          type: localRecord.type,
          status: localRecord.status,
          error_message: localRecord.errorMessage,
          sent_at: localRecord.sentAt,
          created_at: localRecord.createdAt,
        },
      })
      if (Array.isArray(inserted) && inserted.length > 0) {
        return {
          id: inserted[0].id,
          recipientEmail: inserted[0].recipient_email,
          subject: inserted[0].subject,
          body: inserted[0].body,
          type: inserted[0].type,
          status: inserted[0].status,
          errorMessage: inserted[0].error_message,
          sentAt: inserted[0].sent_at,
          createdAt: inserted[0].created_at,
        }
      }
    } catch {
      /* fallback cache lokal tetap tersimpan */
    }
  }

  return localRecord
}

export async function fetchEmailLogs(filters: {
  type?: string
  status?: string
  q?: string
  page?: number
  limit?: number
}): Promise<{
  items: EmailLogRecord[]
  total: number
  totalPages: number
  source: 'supabase' | 'local'
}> {
  const page = Math.max(1, filters.page || 1)
  const limit = Math.max(1, Math.min(50, filters.limit || 10))
  const q = (filters.q || '').trim().toLowerCase()

  let all: EmailLogRecord[] = []
  let source: 'supabase' | 'local' = 'local'

  if (isSupabaseConfigured()) {
    try {
      const params: string[] = ['select=*', 'order=created_at.desc', 'limit=250']
      if (filters.type) params.push(`type=eq.${encodeURIComponent(filters.type)}`)
      if (filters.status) params.push(`status=eq.${encodeURIComponent(filters.status)}`)

      const rows = await supabaseRest<SupabaseEmailLogRow[]>(`email_logs?${params.join('&')}`)
      if (Array.isArray(rows)) {
        source = 'supabase'
        all = rows.map((r) => ({
          id: r.id,
          recipientEmail: r.recipient_email,
          subject: r.subject,
          body: r.body,
          type: r.type,
          status: r.status,
          errorMessage: r.error_message,
          sentAt: r.sent_at,
          createdAt: r.created_at,
        }))
        if (!filters.type && !filters.status && !q) {
          saveLocalEmailLogs(all)
        }
      }
    } catch {
      source = 'local'
      all = loadLocalEmailLogs()
    }
  } else {
    all = loadLocalEmailLogs()
  }

  // Terapkan filter pencarian & fallback filter lokal
  const filtered = all.filter((item) => {
    if (filters.type && item.type !== filters.type) return false
    if (filters.status && item.status !== filters.status) return false
    if (!q) return true
    return `${item.recipientEmail} ${item.subject} ${item.body}`.toLowerCase().includes(q)
  })

  const total = filtered.length
  const totalPages = Math.max(1, Math.ceil(total / limit))
  const start = (page - 1) * limit
  return {
    items: filtered.slice(start, start + limit),
    total,
    totalPages,
    source,
  }
}
