import { useEffect, useRef, useState } from 'react'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { AnimatePresence, motion } from 'motion/react'
import { ArrowUpRight } from 'lucide-react'
import { fetchPaymentPackages } from '../lib/api'

gsap.registerPlugin(ScrollTrigger)

const EASE_EDITORIAL = [0.22, 1, 0.36, 1]

const FALLBACK_PACKAGES = [
  {
    code: 'starter',
    name: 'Starter',
    description: 'Eksplorasi strategis untuk kebutuhan riset awal & validasi ide.',
    tokens: 100,
    price_idr: 25000,
    estimated_pro_reports: 4,
  },
  {
    code: 'growth',
    name: 'Growth',
    description: 'Pilihan utama untuk founder & tim yang memantau pasar setiap pekan.',
    tokens: 300,
    price_idr: 60000,
    estimated_pro_reports: 12,
  },
  {
    code: 'business',
    name: 'Business',
    description: 'Kuota luas untuk agensi, konsultan, dan unit riset bisnis.',
    tokens: 1000,
    price_idr: 150000,
    estimated_pro_reports: 40,
  },
]

const SHOWCASE_STAGES = [
  {
    id: 'query',
    label: 'Query',
    title: 'Perencanaan riset yang memahami konteks bahasa Anda.',
    detail:
      'Mode Gratis mengekstrak akar kata melalui Sastrawi NLP (tokenizing, stopword, stemming). Mode Pro mengirim pertanyaan utuh ke Gemini AI Query Planner untuk menyusun sudut pencarian pasar.',
    metaLeft: 'Input · "Peluang skincare lokal berbahan alami untuk Gen Z"',
    metaRight: 'Output · 3 query berita, 4 kata kunci tren, 3 metrik target',
    metric: '1.8s',
    metricLabel: 'Rata-rata perencanaan query',
  },
  {
    id: 'scrape',
    label: 'Scraping',
    title: 'Data segar diambil langsung saat Anda bertanya.',
    detail:
      'Menggabungkan Google News RSS Indonesia (1 tahun terakhir), indeks mingguan Google Trends (12 bulan), serta ekstraksi Markdown dari artikel web — tersimpan terisolasi per job_id dengan Redis cache 12 jam.',
    metaLeft: 'Sumber · Google News RSS, PyTrends 12-M, Web Markdown',
    metaRight: 'Cache · Redis 12 jam (auto-fallback SQLite)',
    metric: '44+',
    metricLabel: 'Dokumen & titik sinyal per sesi',
  },
  {
    id: 'forecast',
    label: 'Forecast',
    title: 'Proyeksi statistik di atas seri waktu yang bersih.',
    detail:
      'Pilih Linear Regression, ARIMA, atau Prophet (dengan fallback otomatis Holt-Winters). Seri mingguan yang fluktuatif dihaluskan dengan EWMA sehingga arah proyeksi 6 minggu tetap rasional dan konsisten.',
    metaLeft: 'Model · ARIMA(1, 1, 1) · R² 0.41 · RMSE 13.0',
    metaRight: 'Horizon · 6 minggu ke depan + rentang kepercayaan',
    metric: '3 Model',
    metricLabel: 'Linear, ARIMA, Prophet / Holt-Winters',
  },
  {
    id: 'report',
    label: 'Laporan',
    title: 'Narasi strategis & PDF editorial siap presentasi.',
    detail:
      'Gemini AI Business Strategist merangkum KPI, sentimen berita, peluang, mitigasi risiko, dan rencana aksi 30–60–90 hari — dibungkus bersama 3 grafik resolusi tinggi menjadi file PDF satu klik.',
    metaLeft: 'Visual · 3 grafik Matplotlib/Seaborn resolusi 200 DPI',
    metaRight: 'Ekspor · Jinja2 + WeasyPrint / xhtml2pdf',
    metric: '1 Klik',
    metricLabel: 'Unduh laporan PDF lengkap',
  },
]

const CAPABILITIES = [
  {
    num: '01',
    title: 'On-Demand Scraping & NLP',
    discipline: 'Ekstraksi & Pemrosesan Bahasa',
    desc: 'Tanpa database statis yang cepat usang. Setiap sesi mengumpulkan liputan berita pasar terbaru, memvalidasi seri Google Trends agar bebas data kosong, lalu membersihkan duplikasi dan noise media sebelum dianalisis.',
  },
  {
    num: '02',
    title: 'Antrean Asinkron & Caching',
    discipline: 'Flask · Celery · Redis',
    desc: 'Pekerjaan scraping dan pemodelan berjalan di latar belakang dengan pembaruan progres real-time melalui Flask-SocketIO. Query serupa dalam 12 jam otomatis memanfaatkan cache sehingga hasil muncul jauh lebih cepat.',
  },
  {
    num: '03',
    title: 'Peramalan Time-Series',
    discipline: 'Scikit-learn · Statsmodels',
    desc: 'Data historis dan korpus teks dipisahkan agar skala tidak bercampur. Seri mingguan diseragamkan dan diproyeksikan 6 minggu ke depan menggunakan Linear Regression, ARIMA, atau Prophet/Holt-Winters.',
  },
  {
    num: '04',
    title: 'AI Strategist & Dokumen PDF',
    discipline: 'Gemini AI · WeasyPrint',
    desc: 'Temuan kuantitatif diterjemahkan menjadi rekomendasi bisnis konkret 30–60–90 hari dan matriks risiko, lengkap dengan visualisasi grafik bergaya editorial dan dokumen PDF yang siap dibagikan ke tim.',
  },
]

const MANIFESTO_TEXT =
  'Kami membangun Meridian untuk menghilangkan jeda berhari-hari antara pertanyaan bisnis dan keputusan yang terukur. Satu kalimat Anda memicu scraping web, pemodelan statistik, analisis sentimen, hingga laporan PDF editorial — tanpa spreadsheet yang berantakan.'

function formatRupiah(amount) {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(amount)
}

export default function LandingPage({ onOpenAuth }) {
  const rootRef = useRef(null)
  const plateRef = useRef(null)
  const manifestoRef = useRef(null)
  const [packages, setPackages] = useState(FALLBACK_PACKAGES)
  const [activeStage, setActiveStage] = useState('query')
  const [openCap, setOpenCap] = useState(0)
  const [scrolled, setScrolled] = useState(false)

  useEffect(() => {
    let active = true
    fetchPaymentPackages()
      .then((data) => {
        if (active && data?.packages?.length) {
          setPackages(
            data.packages.map((p) => ({
              ...p,
              name: p.code.charAt(0).toUpperCase() + p.code.slice(1),
            }))
          )
        }
      })
      .catch(() => {})
    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 32)
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  useEffect(() => {
    const ctx = gsap.context(() => {
      // Masked hero headline reveal
      gsap.from('.hero-line-inner', {
        yPercent: 108,
        duration: 1.15,
        stagger: 0.11,
        ease: 'power4.out',
      })

      gsap.from('.hero-subtle', {
        y: 20,
        opacity: 0,
        duration: 0.9,
        stagger: 0.08,
        delay: 0.35,
        ease: 'power3.out',
      })

      // Gentle vertical parallax scrub on the dark editorial dossier plate
      if (plateRef.current) {
        gsap.fromTo(
          plateRef.current,
          { y: 36, scale: 0.985 },
          {
            y: -24,
            scale: 1,
            ease: 'none',
            scrollTrigger: {
              trigger: plateRef.current,
              start: 'top bottom',
              end: 'bottom top',
              scrub: 1.2,
            },
          }
        )
      }

      // Word-by-word scroll-scrub opacity on manifesto statement
      if (manifestoRef.current) {
        const words = manifestoRef.current.querySelectorAll('.manifesto-word')
        gsap.fromTo(
          words,
          { opacity: 0.22 },
          {
            opacity: 1,
            stagger: 0.06,
            ease: 'none',
            scrollTrigger: {
              trigger: manifestoRef.current,
              start: 'top 78%',
              end: 'bottom 48%',
              scrub: true,
            },
          }
        )
      }

      // Section reveals
      gsap.utils.toArray('.ed-reveal').forEach((el) => {
        gsap.from(el, {
          y: 36,
          opacity: 0,
          duration: 0.95,
          ease: 'power3.out',
          clearProps: 'transform,opacity',
          scrollTrigger: {
            trigger: el,
            start: 'top 84%',
            once: true,
          },
        })
      })
    }, rootRef)

    return () => ctx.revert()
  }, [])

  const scrollTo = (id) => {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' })
  }

  const currentStage = SHOWCASE_STAGES.find((s) => s.id === activeStage) || SHOWCASE_STAGES[0]

  return (
    <div ref={rootRef} className="min-h-screen bg-[#f4efea] text-[#141413]">
      {/* Quiet, transparent Weichie-style header */}
      <header
        className={`fixed inset-x-0 top-0 z-40 transition-all duration-500 ${
          scrolled
            ? 'border-b border-[#d6cdc2] bg-[#f4efea]/90 py-4 backdrop-blur-md'
            : 'border-b border-transparent bg-transparent py-6'
        }`}
      >
        <div className="mx-auto flex max-w-[1440px] items-center justify-between px-6 md:px-14">
          <a
            href="#top"
            className="text-[20px] font-semibold tracking-[-0.04em] text-[#141413]"
          >
            meridian<span className="text-[#ff4f31]">.</span>
          </a>

          <nav className="hidden items-center gap-10 text-[13.5px] font-medium text-[#141413] md:flex">
            <button type="button" onClick={() => scrollTo('kapabilitas')} className="editorial-link">
              Kapabilitas
            </button>
            <button type="button" onClick={() => scrollTo('pendekatan')} className="editorial-link">
              Mode Akses
            </button>
            <button type="button" onClick={() => scrollTo('tarif')} className="editorial-link">
              Paket Token
            </button>
          </nav>

          <div className="flex items-center gap-6">
            <button
              type="button"
              onClick={() => onOpenAuth('login')}
              className="editorial-link text-[13.5px] font-medium text-[#141413]"
            >
              Masuk
            </button>
            <button
              type="button"
              onClick={() => onOpenAuth('register')}
              data-cursor="Start"
              className="btn-sweep inline-flex items-center gap-2 rounded-full bg-[#141413] px-5 py-2.5 text-[13px] font-medium text-[#f4efea] transition-colors"
            >
              <span>Mulai analisis</span>
              <ArrowUpRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </header>

      {/* Hero — Airy, Monumental, Mixed Manrope + Instrument Serif */}
      <section
        id="top"
        className="mx-auto flex min-h-[88vh] max-w-[1440px] flex-col justify-end px-6 pb-16 pt-36 md:px-14 md:pb-24"
      >
        <div className="hero-subtle mb-10 text-[13px] font-medium text-[#5f5952]">
          Studio inteligensi pasar · On-demand scraping &amp; peramalan bisnis
        </div>

        <h1 className="max-w-[1280px] text-[44px] font-light leading-[0.98] tracking-[-0.035em] text-[#141413] sm:text-[74px] lg:text-[106px]">
          <span className="line-mask">
            <span className="hero-line-inner block">Inteligensi pasar yang</span>
          </span>
          <span className="line-mask">
            <span className="hero-line-inner block">
              dibentuk oleh{' '}
              <em className="font-editorial text-[1.09em] italic tracking-[-0.01em] text-[#141413]">
                data langsung
              </em>
            </span>
          </span>
          <span className="line-mask">
            <span className="hero-line-inner block">
              dan kejelasan{' '}
              <em className="font-editorial text-[1.09em] italic tracking-[-0.01em] text-[#ff4f31]">
                editorial.
              </em>
            </span>
          </span>
        </h1>

        <div className="mt-16 grid grid-cols-1 gap-8 border-t border-[#d6cdc2] pt-8 md:mt-24 lg:grid-cols-12 lg:items-end">
          <div className="hero-subtle lg:col-span-5">
            <p className="max-w-md text-[15px] leading-[1.68] text-[#5f5952]">
              Masukkan satu pertanyaan bisnis. Meridian menjalankan scraping web terbaru,
              peramalan statistik, dan menyusun laporan rekomendasi PDF secara real-time.
            </p>
          </div>

          <div className="hero-subtle flex flex-wrap items-center gap-6 lg:col-span-4">
            <button
              type="button"
              onClick={() => onOpenAuth('register')}
              data-cursor="Explore"
              className="btn-sweep inline-flex items-center gap-2.5 rounded-full bg-[#141413] px-7 py-3.5 text-[14px] font-medium text-[#f4efea]"
            >
              <span>Buat akun gratis</span>
              <ArrowUpRight className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => scrollTo('kapabilitas')}
              className="editorial-link text-[14px] font-medium text-[#141413]"
            >
              Lihat cara kerja
            </button>
          </div>

          <div className="hero-subtle text-[12.5px] text-[#5f5952] lg:col-span-3 lg:text-right">
            Akun baru mendapat 50 token gratis
            <br />
            <span className="text-[#8a8279]">Setara 2 laporan Mode Pro</span>
          </div>
        </div>
      </section>

      {/* Full-Width Obsidian Editorial Plate (GSAP Parallax + Motion layoutId) */}
      <section className="mx-auto max-w-[1440px] px-4 pb-20 md:px-10 md:pb-32">
        <div
          ref={plateRef}
          className="rounded-[12px] bg-[#141413] px-6 py-12 text-[#f4efea] md:px-14 md:py-20"
        >
          {/* Stage Navigation with Motion layoutId shared underline */}
          <div className="flex flex-wrap items-center justify-between gap-6 border-b border-[#2c2926] pb-6">
            <div className="flex flex-wrap items-center gap-6 sm:gap-10">
              {SHOWCASE_STAGES.map((stage, idx) => {
                const isActive = stage.id === activeStage
                return (
                  <button
                    key={stage.id}
                    type="button"
                    onClick={() => setActiveStage(stage.id)}
                    className={`relative pb-2 text-[14px] font-medium transition-colors ${
                      isActive ? 'text-[#f4efea]' : 'text-[#8a8279] hover:text-[#d6cdc2]'
                    }`}
                  >
                    <span className="font-editorial mr-1.5 italic text-[#ff4f31]">0{idx + 1}</span>
                    {stage.label}
                    {isActive && (
                      <motion.span
                        layoutId="showcase-stage-underline"
                        transition={{ duration: 0.45, ease: EASE_EDITORIAL }}
                        className="absolute inset-x-0 -bottom-[25px] h-[2px] bg-[#ff4f31]"
                      />
                    )}
                  </button>
                )
              })}
            </div>
            <div className="text-[12.5px] text-[#8a8279]">Alur pipeline real-time</div>
          </div>

          {/* Animated Stage Content */}
          <div className="min-h-[290px] pt-12 md:min-h-[320px] md:pt-16">
            <AnimatePresence mode="wait">
              <motion.div
                key={currentStage.id}
                initial={{ opacity: 0, y: 18 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -14 }}
                transition={{ duration: 0.45, ease: EASE_EDITORIAL }}
                className="grid grid-cols-1 gap-12 lg:grid-cols-12 lg:items-end"
              >
                <div className="lg:col-span-8">
                  <h2 className="font-editorial text-[34px] leading-[1.08] tracking-[-0.015em] text-[#f4efea] sm:text-[52px]">
                    {currentStage.title}
                  </h2>
                  <p className="mt-6 max-w-2xl text-[15.5px] leading-[1.72] text-[#a79f95]">
                    {currentStage.detail}
                  </p>
                </div>

                <div className="border-t border-[#2c2926] pt-6 lg:col-span-4 lg:border-l lg:border-t-0 lg:pl-10 lg:pt-0">
                  <div className="font-editorial tabular-nums-strict text-[64px] leading-none text-[#f4efea] sm:text-[80px]">
                    {currentStage.metric}
                  </div>
                  <div className="mt-3 text-[13.5px] text-[#a79f95]">
                    {currentStage.metricLabel}
                  </div>
                </div>
              </motion.div>
            </AnimatePresence>
          </div>

          <div className="mt-14 flex flex-col justify-between gap-2 border-t border-[#2c2926] pt-6 text-[12.5px] text-[#8a8279] sm:flex-row">
            <span>{currentStage.metaLeft}</span>
            <span>{currentStage.metaRight}</span>
          </div>
        </div>
      </section>

      {/* Asymmetric Manifesto Statement — GSAP Word-by-Word Scroll Scrub */}
      <section className="mx-auto max-w-[1440px] px-6 py-24 md:px-14 md:py-36">
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          <div className="text-[13px] font-medium text-[#5f5952] lg:col-span-3 lg:pt-3">
            Tentang Meridian
          </div>
          <div ref={manifestoRef} className="lg:col-span-9">
            <p className="text-[28px] font-light leading-[1.28] tracking-[-0.025em] text-[#141413] sm:text-[40px] lg:text-[46px]">
              {MANIFESTO_TEXT.split(' ').map((word, idx) => (
                <span key={idx} className="manifesto-word mr-[0.26em] inline-block">
                  {word}
                </span>
              ))}
            </p>
          </div>
        </div>
      </section>

      {/* Capabilities — Full-Width Open Editorial Ledger */}
      <section id="kapabilitas" className="mx-auto max-w-[1440px] px-6 py-16 md:px-14 md:py-28">
        <div className="ed-reveal mb-14 flex flex-col justify-between gap-6 md:flex-row md:items-end">
          <h2 className="text-[36px] font-light leading-[1.06] tracking-[-0.03em] text-[#141413] sm:text-[54px]">
            Arsitektur &amp;{' '}
            <em className="font-editorial text-[1.08em] italic">kapabilitas</em>
          </h2>
          <p className="max-w-sm text-[14px] leading-relaxed text-[#5f5952]">
            Setiap lapisan dirancang agar transparan, terisolasi per sesi, dan siap dijalankan di
            home server via Docker.
          </p>
        </div>

        <div className="border-t border-[#141413]">
          {CAPABILITIES.map((cap, idx) => {
            const isOpen = openCap === idx
            return (
              <div
                key={cap.num}
                className="group border-b border-[#d6cdc2] transition-colors duration-400 hover:bg-[#e9e1d8]/65"
              >
                <button
                  type="button"
                  data-cursor={isOpen ? 'Close' : 'Read'}
                  onClick={() => setOpenCap(isOpen ? -1 : idx)}
                  className="grid w-full grid-cols-12 items-baseline gap-4 px-2 py-8 text-left md:px-4 md:py-10"
                >
                  <span className="font-editorial col-span-2 text-[22px] italic text-[#ff4f31] md:col-span-1">
                    {cap.num}
                  </span>
                  <span className="col-span-8 text-[22px] font-medium tracking-[-0.025em] text-[#141413] transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:translate-x-2 sm:text-[32px] md:col-span-6">
                    {cap.title}
                  </span>
                  <span className="hidden text-[13.5px] text-[#5f5952] md:col-span-4 md:block">
                    {cap.discipline}
                  </span>
                  <span className="col-span-2 flex justify-end md:col-span-1">
                    <motion.span
                      animate={{ rotate: isOpen ? 45 : 0 }}
                      transition={{ duration: 0.35, ease: EASE_EDITORIAL }}
                      className="inline-flex text-[#141413]"
                    >
                      <ArrowUpRight className="h-5 w-5" />
                    </motion.span>
                  </span>
                </button>

                <AnimatePresence initial={false}>
                  {isOpen && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: 'auto', opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.45, ease: EASE_EDITORIAL }}
                      className="overflow-hidden"
                    >
                      <div className="grid grid-cols-12 px-2 pb-10 md:px-4">
                        <div className="col-span-12 md:col-span-6 md:col-start-2">
                          <p className="text-[15px] leading-[1.72] text-[#4c4640]">{cap.desc}</p>
                        </div>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            )
          })}
        </div>
      </section>

      {/* Dual Mode — Quiet Unboxed Two-Column Editorial Comparison */}
      <section id="pendekatan" className="mx-auto max-w-[1440px] px-6 py-24 md:px-14 md:py-32">
        <div className="ed-reveal grid grid-cols-1 gap-16 border-t border-[#d6cdc2] pt-16 lg:grid-cols-2 lg:gap-24">
          <div className="flex flex-col justify-between">
            <div>
              <div className="text-[13px] font-medium text-[#5f5952]">Mode Gratis · 0 token</div>
              <h3 className="font-editorial mt-4 text-[42px] leading-[1.05] text-[#141413] sm:text-[52px]">
                Riset lokal <em className="italic">tanpa batas.</em>
              </h3>
              <p className="mt-5 max-w-md text-[15px] leading-[1.68] text-[#5f5952]">
                Untuk eksplorasi cepat tanpa menyentuh kuota token. Tetap aktif meski saldo Pro Anda
                habis.
              </p>
              <ul className="mt-10 divide-y divide-[#d6cdc2] border-y border-[#d6cdc2] text-[14px] text-[#141413]">
                <li className="py-3.5">NLP klasik Sastrawi (tokenizing hingga stemming)</li>
                <li className="py-3.5">Google News RSS &amp; Google Trends 12 bulan</li>
                <li className="py-3.5">Linear Regression, ARIMA, dan Prophet / Holt-Winters</li>
                <li className="py-3.5">Tampilan persentase KPI &amp; 3 grafik Pyplot (ekspor PDF)</li>
                <li className="py-3.5 text-[#8a8279]">Tanpa rekomendasi bisnis AI &amp; mitigasi risiko</li>
              </ul>
            </div>
            <div className="mt-10">
              <button
                type="button"
                onClick={() => onOpenAuth('register')}
                className="editorial-link text-[14px] font-medium text-[#141413]"
              >
                Coba Mode Gratis sekarang →
              </button>
            </div>
          </div>

          <div className="flex flex-col justify-between">
            <div>
              <div className="text-[13px] font-medium text-[#ff4f31]">
                Mode Pro · 25 token per laporan
              </div>
              <h3 className="font-editorial mt-4 text-[42px] leading-[1.05] text-[#141413] sm:text-[52px]">
                Didorong <em className="italic">Gemini AI Agent.</em>
              </h3>
              <p className="mt-5 max-w-md text-[15px] leading-[1.68] text-[#5f5952]">
                Konteks web yang lebih kaya dan rekomendasi strategis yang ditulis khusus membaca
                angka proyeksi Anda.
              </p>
              <ul className="mt-10 divide-y divide-[#d6cdc2] border-y border-[#d6cdc2] text-[14px] text-[#141413]">
                <li className="py-3.5">AI Query Planner (Gemini) tanpa stemming</li>
                <li className="py-3.5">Ekstraksi Markdown web mendalam + berita &amp; tren</li>
                <li className="py-3.5">Rekomendasi bisnis 30–60–90 hari &amp; matriks risiko</li>
                <li className="py-3.5">Auto-refund token otomatis bila terjadi kegagalan</li>
              </ul>
            </div>
            <div className="mt-10">
              <button
                type="button"
                onClick={() => onOpenAuth('register')}
                data-cursor="Claim"
                className="btn-sweep inline-flex items-center gap-2.5 rounded-full bg-[#141413] px-6 py-3 text-[13.5px] font-medium text-[#f4efea]"
              >
                <span>Klaim 50 token gratis</span>
                <ArrowUpRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Token Rate Sheet — Bespoke Editorial Ledger (No generic 3-col SaaS cards) */}
      <section id="tarif" className="mx-auto max-w-[1440px] px-6 py-20 md:px-14 md:py-28">
        <div className="ed-reveal mb-12 grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-end">
          <div className="lg:col-span-7">
            <div className="text-[13px] font-medium text-[#5f5952]">Paket token · Midtrans Snap</div>
            <h2 className="mt-3 text-[36px] font-light leading-[1.06] tracking-[-0.03em] text-[#141413] sm:text-[54px]">
              Bayar sesuai{' '}
              <em className="font-editorial text-[1.08em] italic">pemakaian.</em>
            </h2>
          </div>
          <div className="text-[13.5px] leading-relaxed text-[#5f5952] lg:col-span-5 lg:text-right">
            Mendukung QRIS, Virtual Account, e-wallet, dan kartu kredit. Saldo langsung masuk &amp;
            membuka Mode Pro otomatis.
          </div>
        </div>

        <div className="border-t border-[#141413]">
          {packages.map((pkg) => (
            <div
              key={pkg.code}
              onClick={() => onOpenAuth('register')}
              data-cursor="Select"
              className="group grid cursor-pointer grid-cols-12 items-center gap-4 border-b border-[#d6cdc2] px-2 py-8 transition-colors duration-400 hover:bg-[#141413] hover:text-[#f4efea] md:px-6 md:py-10"
            >
              <div className="col-span-6 md:col-span-3">
                <div className="font-editorial text-[34px] leading-none sm:text-[42px]">
                  {pkg.name}
                </div>
                <div className="mt-1.5 text-[12.5px] text-[#5f5952] transition-colors group-hover:text-[#a79f95]">
                  {pkg.tokens.toLocaleString('id-ID')} token · {pkg.estimated_pro_reports}× laporan
                  Pro
                </div>
              </div>

              <div className="hidden text-[14px] text-[#5f5952] transition-colors group-hover:text-[#c7bfb5] md:col-span-5 md:block">
                {pkg.description}
              </div>

              <div className="tabular-nums-strict col-span-4 text-right text-[20px] font-medium tracking-[-0.02em] sm:text-[26px] md:col-span-3">
                {formatRupiah(pkg.price_idr)}
              </div>

              <div className="col-span-2 flex justify-end md:col-span-1">
                <ArrowUpRight className="h-5 w-5 transition-transform duration-300 group-hover:translate-x-1 group-hover:-translate-y-1 group-hover:text-[#ff4f31]" />
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Monumental Obsidian Footer with Massive Cropped Wordmark */}
      <footer className="mt-12 overflow-hidden bg-[#141413] text-[#f4efea]">
        <div className="mx-auto max-w-[1440px] px-6 pb-8 pt-24 md:px-14 md:pt-36">
          <div className="ed-reveal grid grid-cols-1 gap-12 lg:grid-cols-12 lg:items-end">
            <div className="lg:col-span-8">
              <div className="text-[13px] text-[#8a8279]">Siap memulai?</div>
              <h2 className="font-editorial mt-4 text-[48px] leading-[1.0] tracking-[-0.015em] sm:text-[78px] lg:text-[96px]">
                Baca pasar lebih{' '}
                <em className="italic text-[#ff4f31]">jernih</em> hari ini.
              </h2>
            </div>

            <div className="flex flex-wrap items-center gap-5 lg:col-span-4 lg:justify-end">
              <button
                type="button"
                onClick={() => onOpenAuth('register')}
                data-cursor="Join"
                style={{ '--sweep-color': '#f4efea' }}
                className="btn-sweep inline-flex items-center gap-2.5 rounded-full bg-[#ff4f31] px-8 py-4 text-[14px] font-medium text-[#f4efea] transition-colors hover:text-[#141413]"
              >
                <span>Daftar gratis</span>
                <ArrowUpRight className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="mt-20 flex flex-col justify-between gap-4 border-t border-[#2c2926] pt-8 text-[12.5px] text-[#8a8279] sm:flex-row">
            <span>© 2026 Meridian Analytics.</span>
            <span>Flask · Celery · Redis · Gemini AI · Midtrans</span>
          </div>

          {/* Massive studio wordmark */}
          <div
            aria-hidden="true"
            className="pointer-events-none -mb-6 mt-10 select-none text-center text-[20vw] font-semibold leading-[0.82] tracking-[-0.06em] text-[#1f1d1b] md:-mb-12"
          >
            meridian
          </div>
        </div>
      </footer>
    </div>
  )
}
