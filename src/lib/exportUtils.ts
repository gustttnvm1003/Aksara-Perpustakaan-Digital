/** Utilitas Ekspor Laporan Admin: CSV (UTF-8 BOM untuk Excel) & Cetak/PDF */

function escapeCsvCell(value: unknown): string {
  const s = value === null || value === undefined ? '' : String(value)
  if (/[",\r\n]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`
  }
  return s
}

export function exportToCsv(
  filename: string,
  headers: string[],
  rows: Array<Array<string | number | null | undefined>>,
): void {
  const lines = [
    headers.map(escapeCsvCell).join(','),
    ...rows.map((r) => r.map(escapeCsvCell).join(',')),
  ]
  const csvContent = '\uFEFF' + lines.join('\r\n')
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename.endsWith('.csv') ? filename : `${filename}.csv`
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

export function printHtmlReport(params: {
  title: string
  subtitle: string
  headers: string[]
  rows: Array<Array<string | number | null | undefined>>
  summaryLines?: string[]
}): void {
  const win = window.open('', '_blank', 'width=960,height=720')
  if (!win) {
    window.print()
    return
  }

  const nowStr = new Date().toLocaleString('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })

  const thead = params.headers.map((h) => `<th>${escapeHtml(h)}</th>`).join('')
  const tbody = params.rows
    .map(
      (row) =>
        `<tr>${row.map((c) => `<td>${escapeHtml(c == null ? '—' : String(c))}</td>`).join('')}</tr>`,
    )
    .join('')

  const summaryHtml =
    params.summaryLines && params.summaryLines.length > 0
      ? `<div class="summary">${params.summaryLines.map((l) => `<span>${escapeHtml(l)}</span>`).join('')}</div>`
      : ''

  win.document.write(`<!doctype html>
<html lang="id">
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(params.title)} — Aksara</title>
  <style>
    body { font-family: 'Segoe UI', system-ui, sans-serif; color: #1f332c; padding: 28px; margin: 0; }
    .head { display: flex; justify-content: space-between; align-items: flex-end; border-bottom: 2px solid #245943; padding-bottom: 14px; margin-bottom: 18px; }
    .brand { font-size: 22px; font-weight: 800; color: #245943; letter-spacing: -0.5px; }
    .brand span { color: #c29559; }
    h1 { margin: 4px 0 2px; font-size: 20px; }
    p { margin: 0; font-size: 13px; color: #5f6b63; }
    .meta { text-align: right; font-size: 12px; color: #6b756e; }
    .summary { display: flex; flex-wrap: wrap; gap: 10px; margin-bottom: 16px; }
    .summary span { background: #f2f6f2; border: 1px solid #d9e4da; border-radius: 8px; padding: 6px 12px; font-size: 12px; font-weight: 600; color: #245943; }
    table { width: 100%; border-collapse: collapse; font-size: 12px; }
    th, td { border: 1px solid #dfe5df; padding: 8px 10px; text-align: left; }
    th { background: #245943; color: #fff; font-weight: 600; }
    tr:nth-child(even) td { background: #f9fbf9; }
    .foot { margin-top: 20px; font-size: 11px; color: #7e8780; text-align: right; }
    @media print { body { padding: 12px; } }
  </style>
</head>
<body>
  <div class="head">
    <div>
      <div class="brand">aksara<span>.</span></div>
      <h1>${escapeHtml(params.title)}</h1>
      <p>${escapeHtml(params.subtitle)}</p>
    </div>
    <div class="meta">Dicetak pada:<br/><strong>${escapeHtml(nowStr)}</strong></div>
  </div>
  ${summaryHtml}
  <table>
    <thead><tr>${thead}</tr></thead>
    <tbody>${tbody}</tbody>
  </table>
  <div class="foot">Aksara — Sistem Perpustakaan Digital · Laporan dihasilkan otomatis</div>
  <script>window.onload = function () { setTimeout(function () { window.print(); }, 250); };</script>
</body>
</html>`)
  win.document.close()
}
