import { useEffect, useMemo, useRef, useState } from 'react'

export type ReadableBook = {
  title: string
  author: string
  category: string
  synopsis: string
  ebookContent?: string
  pdfUrl?: string
}

type Props = {
  book: ReadableBook
  initialPage?: number
  startInAudioMode?: boolean
  onClose: () => void
  onProgressChange: (currentPage: number, totalPages: number) => void
  onRecordMinutes: (minutes: number, pagesRead?: number) => void
}

type ReaderTheme = 'light' | 'sepia' | 'dark'

type ChapterPage = {
  heading: string
  paragraphs: string[]
}

function buildBookPages(book: ReadableBook): ChapterPage[] {
  if (book.ebookContent && book.ebookContent.trim().length > 0) {
    const rawSections = book.ebookContent
      .split(/\n---+\n/)
      .map((s) => s.trim())
      .filter(Boolean)
    if (rawSections.length > 0) {
      return rawSections.map((sec, idx) => {
        const lines = sec
          .split(/\n{2,}/)
          .map((p) => p.trim())
          .filter(Boolean)
        const first = lines[0] || `Bagian ${idx + 1}`
        const isHeading = first.length < 70 && lines.length > 1
        return {
          heading: isHeading ? first : `Bagian ${idx + 1} — ${book.title}`,
          paragraphs: isHeading ? lines.slice(1) : lines,
        }
      })
    }
  }

  // Konten bacaan terstruktur bawaan untuk setiap buku di katalog
  return [
    {
      heading: `Pengantar — ${book.title}`,
      paragraphs: [
        book.synopsis ||
          `${book.title} karya ${book.author} merupakan salah satu bacaan pilihan di kategori ${book.category} pada Perpustakaan Digital Aksara.`,
        `Sebelum memulai bab pertama, luangkan waktu sejenak untuk membaca dengan tenang tanpa gangguan. Perpustakaan digital Aksara otomatis menyimpan halaman terakhir yang kamu buka sehingga kamu bisa melanjutkan kapan saja dari perangkat mana pun.`,
        `Tips membaca efektif: gunakan tema Sepia atau Gelap jika membaca di malam hari, atau aktifkan Mode Audiobook di bilah atas untuk mendengarkan narasi teks secara langsung.`,
      ],
    },
    {
      heading: 'Bab 1 — Memulai Perjalanan Gagasan',
      paragraphs: [
        `Dalam "${book.title}", ${book.author} mengajak pembaca menelusuri tema utama di ranah ${book.category} dengan sudut pandang yang dekat dengan keseharian. Setiap gagasan besar sering kali bermula dari pengamatan kecil yang sebelumnya luput dari perhatian.`,
        `Saat membaca, perhatikan bagaimana konflik, pola pikir, dan keputusan tokoh atau studi kasus diuraikan secara bertahap. Pendekatan yang jernih membuat pembaca tidak hanya memahami isi teks, tetapi juga mampu mengaitkannya dengan pengalaman pribadi.`,
        `Cobalah mencatat satu kalimat paling berkesan dari bab ini. Refleksi singkat setelah membaca terbukti meningkatkan daya ingat terhadap inti bacaan hingga berkali lipat.`,
      ],
    },
    {
      heading: 'Bab 2 — Inti Pemikiran & Sudut Pandang',
      paragraphs: [
        `Memasuki bagian tengah karya ini, pembahasan berkembang semakin dalam. ${book.author} memperlihatkan bahwa perubahan bermakna jarang terjadi secara instan; ia tumbuh melalui konsistensi, keberanian mengambil sikap, dan kesediaan belajar dari kegagalan.`,
        `Di berbagai momen penting, pembaca diundang untuk mempertanyakan asumsi lama. Baik melalui alur cerita maupun kerangka analisis, buku dalam kategori ${book.category} seperti ini melatih empati sekaligus ketajaman berpikir kritis.`,
        `Luangkan 15 menit setiap hari untuk menuntaskan satu hingga dua bagian. Target baca harian di sidebar Aksara akan otomatis mencatat progres dan streak membacamu.`,
      ],
    },
    {
      heading: 'Bab 3 — Refleksi & Penerapan Nyata',
      paragraphs: [
        `Bagian penutup merangkum benang merah dari keseluruhan isi "${book.title}". Nilai utama dari sebuah buku tidak berhenti pada halaman terakhir, melainkan pada bagaimana wawasan baru tersebut memengaruhi cara kita melihat dunia esok hari.`,
        `Setelah menuntaskan bacaan ini, kamu dapat memberikan rating bintang dan ulasan di halaman detail buku agar anggota Aksara lainnya terbantu menemukan referensi terbaik.`,
        `Terima kasih telah membaca melalui Ruang Baca Digital Aksara. Selamat melanjutkan petualangan literasimu ke judul berikutnya!`,
      ],
    },
  ]
}

export default function BookReaderModal({
  book,
  initialPage = 1,
  startInAudioMode = false,
  onClose,
  onProgressChange,
  onRecordMinutes,
}: Props) {
  const pages = useMemo(() => buildBookPages(book), [book])
  const totalPages = pages.length
  const [page, setPage] = useState(() => Math.max(1, Math.min(totalPages, initialPage)))
  const [fontSize, setFontSize] = useState(17)
  const [theme, setTheme] = useState<ReaderTheme>('sepia')
  const [showPdf, setShowPdf] = useState(false)

  // Audiobook TTS State
  const [audioOpen, setAudioOpen] = useState(startInAudioMode)
  const [isSpeaking, setIsSpeaking] = useState(false)
  const [isPaused, setIsPaused] = useState(false)
  const [rate, setRate] = useState(1)
  const [audioSupported] = useState(
    () => typeof window !== 'undefined' && 'speechSynthesis' in window,
  )

  // Timer baca otomatis untuk Reading Streak
  const [sessionSeconds, setSessionSeconds] = useState(0)
  const recordedMinutesRef = useRef(0)
  const pagesTurnedRef = useRef(1)

  const currentChapter = pages[page - 1] || pages[0]
  const percent = Math.round((page / totalPages) * 100)

  // Simpan progres halaman setiap kali berpindah halaman
  useEffect(() => {
    onProgressChange(page, totalPages)
  }, [page, totalPages, onProgressChange])

  // Hitung durasi baca aktif setiap detik & simpan tiap kelipatan 1 menit
  useEffect(() => {
    const interval = window.setInterval(() => {
      setSessionSeconds((s) => {
        const next = s + 1
        if (next % 60 === 0) {
          recordedMinutesRef.current += 1
          onRecordMinutes(1, 0)
        }
        return next
      })
    }, 1000)

    return () => {
      window.clearInterval(interval)
      // Jika user membaca minimal 15 detik tapi belum mencapai 1 menit penuh, tetap catat 1 menit
      if (recordedMinutesRef.current === 0) {
        onRecordMinutes(1, pagesTurnedRef.current)
      }
    }
  }, [onRecordMinutes])

  // Bersihkan speechSynthesis saat tutup / ganti halaman
  useEffect(() => {
    return () => {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel()
      }
    }
  }, [])

  function stopAudio() {
    if (audioSupported) {
      window.speechSynthesis.cancel()
    }
    setIsSpeaking(false)
    setIsPaused(false)
  }

  function playCurrentChapter(targetPage = page, targetRate = rate) {
    if (!audioSupported) return
    const chapter = pages[targetPage - 1]
    if (!chapter) return
    window.speechSynthesis.cancel()
    const text = `${chapter.heading}. ${chapter.paragraphs.join(' ')}`
    const utter = new SpeechSynthesisUtterance(text)
    utter.lang = 'id-ID'
    utter.rate = targetRate
    utter.onstart = () => {
      setIsSpeaking(true)
      setIsPaused(false)
    }
    utter.onend = () => {
      setIsSpeaking(false)
      setIsPaused(false)
      if (targetPage < totalPages) {
        const nextP = targetPage + 1
        setPage(nextP)
        pagesTurnedRef.current += 1
      }
    }
    utter.onerror = () => {
      setIsSpeaking(false)
      setIsPaused(false)
    }
    window.speechSynthesis.speak(utter)
  }

  function togglePlayPause() {
    if (!audioSupported) return
    if (isSpeaking && !isPaused) {
      window.speechSynthesis.pause()
      setIsPaused(true)
      return
    }
    if (isSpeaking && isPaused) {
      window.speechSynthesis.resume()
      setIsPaused(false)
      return
    }
    playCurrentChapter(page, rate)
  }

  function goToPage(nextPage: number) {
    const clamped = Math.max(1, Math.min(totalPages, nextPage))
    if (clamped !== page) {
      stopAudio()
      setPage(clamped)
      pagesTurnedRef.current += 1
    }
  }

  const mm = String(Math.floor(sessionSeconds / 60)).padStart(2, '0')
  const ss = String(sessionSeconds % 60).padStart(2, '0')

  return (
    <div className="modal-backdrop anim-backdrop reader-backdrop" onClick={onClose}>
      <section
        className={`reader-modal theme-${theme} anim-modal`}
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-label={`Membaca ${book.title}`}
      >
        <div className="reader-topbar">
          <div className="reader-title-group">
            <span className="reader-category">{book.category}</span>
            <h2>{book.title}</h2>
            <small>
              {book.author} · Waktu baca sesi ini {mm}:{ss}
            </small>
          </div>
          <div className="reader-controls">
            <button
              type="button"
              className={`reader-chip ${audioOpen ? 'active' : ''}`}
              onClick={() => {
                if (audioOpen) stopAudio()
                setAudioOpen((v) => !v)
              }}
            >
              Audiobook
            </button>
            {book.pdfUrl && (
              <button
                type="button"
                className={`reader-chip ${showPdf ? 'active' : ''}`}
                onClick={() => setShowPdf((v) => !v)}
              >
                {showPdf ? 'Mode Teks' : 'Pratinjau PDF'}
              </button>
            )}
            <div className="reader-font-group" aria-label="Ukuran huruf">
              <button
                type="button"
                onClick={() => setFontSize((f) => Math.max(14, f - 1))}
                title="Perkecil huruf"
              >
                A-
              </button>
              <span>{fontSize}</span>
              <button
                type="button"
                onClick={() => setFontSize((f) => Math.min(24, f + 1))}
                title="Perbesar huruf"
              >
                A+
              </button>
            </div>
            <div className="reader-theme-group" aria-label="Tema baca">
              {(['light', 'sepia', 'dark'] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  className={`theme-dot theme-dot-${t} ${theme === t ? 'selected' : ''}`}
                  onClick={() => setTheme(t)}
                  title={t === 'light' ? 'Terang' : t === 'sepia' ? 'Sepia' : 'Gelap'}
                />
              ))}
            </div>
            <button
              type="button"
              className="reader-close-btn"
              onClick={() => {
                stopAudio()
                onClose()
              }}
              aria-label="Tutup pembaca"
            >
              ×
            </button>
          </div>
        </div>

        {/* Bilah Pemutar Audiobook (TTS) */}
        {audioOpen && (
          <div className="audiobook-bar">
            {!audioSupported ? (
              <span>Browser ini tidak mendukung Web Speech Audiobook.</span>
            ) : (
              <>
                <div className="audiobook-controls">
                  <button
                    type="button"
                    className="primary-button compact-btn"
                    onClick={togglePlayPause}
                  >
                    {isSpeaking && !isPaused
                      ? 'Jeda Audio'
                      : isPaused
                        ? 'Lanjutkan Audio'
                        : 'Putar Narasi Bab Ini'}
                  </button>
                  {isSpeaking && (
                    <button type="button" className="btn-ghost compact-btn" onClick={stopAudio}>
                      Hentikan
                    </button>
                  )}
                </div>
                <div className="audiobook-speed">
                  <span>Kecepatan:</span>
                  {[0.75, 1, 1.25, 1.5].map((r) => (
                    <button
                      key={r}
                      type="button"
                      className={rate === r ? 'active' : ''}
                      onClick={() => {
                        setRate(r)
                        if (isSpeaking) playCurrentChapter(page, r)
                      }}
                    >
                      {r}x
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>
        )}

        {/* Progress Bar */}
        <div className="reader-progress-track">
          <div className="reader-progress-fill" style={{ width: `${percent}%` }} />
        </div>

        {/* Area Bacaan atau Pratinjau PDF */}
        <div className="reader-body">
          {showPdf && book.pdfUrl ? (
            <div className="reader-pdf-wrap">
              <div className="reader-pdf-bar">
                <span>Menampilkan sumber PDF eksternal</span>
                <a href={book.pdfUrl} target="_blank" rel="noreferrer" className="primary-link">
                  Buka di tab baru ↗
                </a>
              </div>
              <iframe src={book.pdfUrl} title={`PDF ${book.title}`} className="reader-pdf-frame" />
            </div>
          ) : (
            <article className="reader-page" style={{ fontSize: `${fontSize}px` }}>
              <div className="reader-page-meta">
                Halaman {page} dari {totalPages} · {percent}% selesai
              </div>
              <h3>{currentChapter.heading}</h3>
              {currentChapter.paragraphs.map((para, idx) => (
                <p key={idx}>{para}</p>
              ))}
            </article>
          )}
        </div>

        {/* Navigasi Halaman & Tombol Streak */}
        <div className="reader-footer">
          <button
            type="button"
            className="btn-ghost compact-btn"
            disabled={page <= 1}
            onClick={() => goToPage(page - 1)}
          >
            ← Halaman Sebelumnya
          </button>

          <div className="reader-page-dots">
            {pages.map((ch, i) => (
              <button
                key={ch.heading}
                type="button"
                className={`reader-dot-btn ${page === i + 1 ? 'active' : ''}`}
                onClick={() => goToPage(i + 1)}
                title={ch.heading}
              >
                {i + 1}
              </button>
            ))}
          </div>

          <button
            type="button"
            className="primary-button compact-btn"
            disabled={page >= totalPages}
            onClick={() => goToPage(page + 1)}
          >
            Halaman Berikutnya →
          </button>
        </div>
      </section>
    </div>
  )
}
