import { useEffect, useRef, useState } from 'react'
import gsap from 'gsap'
import { motion } from 'motion/react'
import { ArrowUpRight, Lock } from 'lucide-react'

const EASE = [0.22, 1, 0.36, 1]

const SAMPLE_QUERIES = [
  'Tren bisnis kopi kekinian dan minuman matcha di Indonesia',
  'Peluang pasar skincare lokal berbahan alami untuk Gen Z',
  'Pertumbuhan penjualan motor listrik di kota besar',
  'Strategi bisnis cloud kitchen makanan sehat dan katering diet',
]

const PREDICTION_METHODS = [
  { id: 'linear_regression', label: 'Linear Regression', note: 'Scikit-learn · arah tren linear' },
  { id: 'arima', label: 'ARIMA', note: 'Statsmodels · fluktuasi autoregresif' },
  { id: 'prophet', label: 'Prophet', note: 'Holt-Winters · dekomposisi tren' },
]

export default function AnalysisForm({ user, onSubmit, onOpenTopUp, isSubmitting, error }) {
  const isAdmin = user?.role === 'admin'
  const isProLocked = Boolean(user?.is_pro_locked && !isAdmin)
  const [query, setQuery] = useState('')
  const [predictionMethod, setPredictionMethod] = useState('linear_regression')
  const [accessMode, setAccessMode] = useState(isProLocked ? 'free' : 'pro')
  const [forceRefresh, setForceRefresh] = useState(false)
  const effectiveAccessMode = isProLocked && accessMode === 'pro' ? 'free' : accessMode

  const heroRef = useRef(null)

  useEffect(() => {
    const ctx = gsap.context(() => {
      gsap.from('.ws-reveal', {
        y: 28,
        opacity: 0,
        duration: 0.85,
        stagger: 0.08,
        ease: 'power3.out',
        clearProps: 'transform,opacity',
      })
    }, heroRef)
    return () => ctx.revert()
  }, [])

  const handleSubmit = (e) => {
    e.preventDefault()
    if (!query.trim() || isSubmitting) return
    onSubmit({
      query: query.trim(),
      prediction_method: predictionMethod,
      access_mode: effectiveAccessMode,
      force_refresh: forceRefresh,
    })
  }

  return (
    <section
      ref={heroRef}
      id="analyze"
      className="mx-auto max-w-[1440px] px-6 pb-20 pt-14 md:px-14 md:pt-24"
    >
      <div className="ws-reveal mb-14 grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-end">
        <div className="lg:col-span-8">
          <div className="mb-4 text-[13px] text-[#5f5952]">
            Halo, {user?.name} — mulai sesi riset baru
          </div>
          <h1 className="text-[38px] font-light leading-[1.03] tracking-[-0.035em] text-[#141413] sm:text-[60px] lg:text-[72px]">
            Pasar apa yang ingin Anda{' '}
            <em className="font-editorial text-[1.08em] italic">pahami</em> hari ini?
          </h1>
        </div>
        <div className="text-[14px] leading-relaxed text-[#5f5952] lg:col-span-4 lg:text-right">
          {isAdmin
            ? 'Akses Admin aktif — Mode Pro tidak terbatas.'
            : `Mode Pro memakai ${user?.pro_report_token_cost ?? 25} token per laporan. Sisa saldo Anda ${user?.token_balance ?? 0} token.`}
        </div>
      </div>

      {/* Open Editorial Form — directly on warm paper canvas, divided by hairlines */}
      <form onSubmit={handleSubmit} className="ws-reveal border-t border-[#141413] pt-10">
        {/* Query input */}
        <div className="border-b border-[#d6cdc2] pb-8">
          <div className="mb-3 flex items-center justify-between text-[12.5px] text-[#5f5952]">
            <label htmlFor="business-query">Pertanyaan bisnis atau topik pasar</label>
            <span className="tabular-nums-strict text-[#8a8279]">{query.length} / 400</span>
          </div>
          <textarea
            id="business-query"
            rows={2}
            maxLength={400}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Contoh: Peluang pasar skincare lokal berbahan alami untuk Gen Z di Indonesia..."
            className="font-editorial w-full resize-none bg-transparent text-[28px] leading-[1.2] text-[#141413] placeholder:text-[#b2a89c] focus:outline-none sm:text-[38px]"
          />

          <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 text-[12.5px] text-[#5f5952]">
            <span className="text-[#8a8279]">Coba:</span>
            {SAMPLE_QUERIES.map((sample) => (
              <button
                key={sample}
                type="button"
                onClick={() => setQuery(sample)}
                className="editorial-link text-left text-[#141413]"
              >
                {sample.length > 42 ? `${sample.slice(0, 42)}…` : sample}
              </button>
            ))}
          </div>
        </div>

        {/* Mode & Prediction Method selectors */}
        <div className="grid grid-cols-1 gap-10 border-b border-[#d6cdc2] py-10 lg:grid-cols-12">
          {/* Mode */}
          <div className="lg:col-span-5">
            <div className="mb-4 text-[12.5px] font-medium text-[#5f5952]">Mode akses</div>
            <div className="flex flex-wrap gap-3">
              {[
                { id: 'free', label: 'Mode Gratis', sub: '0 token · lokal' },
                {
                  id: 'pro',
                  label: 'Mode Pro',
                  sub: isProLocked ? 'Terkunci · top-up' : `${isAdmin ? '∞' : (user?.pro_report_token_cost ?? 25)} token · Gemini AI`,
                },
              ].map((m) => {
                const locked = m.id === 'pro' && isProLocked
                const active = effectiveAccessMode === m.id && !locked
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => {
                      if (locked) {
                        onOpenTopUp?.()
                        return
                      }
                      setAccessMode(m.id)
                    }}
                    className={`relative rounded-full px-5 py-3 text-left transition-colors ${
                      locked
                        ? 'border border-[#ff4f31] text-[#ff4f31] hover:bg-[#ff4f31] hover:text-[#f4efea]'
                        : active
                          ? 'text-[#f4efea]'
                          : 'border border-[#c5bbb0] text-[#141413] hover:border-[#141413]'
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="mode-pill-bg"
                        transition={{ duration: 0.4, ease: EASE }}
                        className="absolute inset-0 -z-10 rounded-full bg-[#141413]"
                      />
                    )}
                    <div className="flex items-center gap-1.5 text-[13.5px] font-medium">
                      {locked && <Lock className="h-3.5 w-3.5" />}
                      <span>{m.label}</span>
                    </div>
                    <div className={`text-[11px] ${active ? 'text-[#c7bfb5]' : 'opacity-75'}`}>
                      {m.sub}
                    </div>
                  </button>
                )
              })}
            </div>
          </div>

          {/* Prediction Method */}
          <div className="lg:col-span-7">
            <div className="mb-4 text-[12.5px] font-medium text-[#5f5952]">Metode peramalan</div>
            <div className="flex flex-wrap gap-3">
              {PREDICTION_METHODS.map((m) => {
                const active = predictionMethod === m.id
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setPredictionMethod(m.id)}
                    className={`relative rounded-full px-5 py-3 text-left transition-colors ${
                      active
                        ? 'text-[#f4efea]'
                        : 'border border-[#c5bbb0] text-[#141413] hover:border-[#141413]'
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="method-pill-bg"
                        transition={{ duration: 0.4, ease: EASE }}
                        className="absolute inset-0 -z-10 rounded-full bg-[#141413]"
                      />
                    )}
                    <div className="text-[13.5px] font-medium">{m.label}</div>
                    <div className={`text-[11px] ${active ? 'text-[#c7bfb5]' : 'text-[#5f5952]'}`}>
                      {m.note}
                    </div>
                  </button>
                )
              })}
            </div>
          </div>
        </div>

        {/* Submit row */}
        <div className="flex flex-col items-start justify-between gap-5 pt-8 sm:flex-row sm:items-center">
          <label className="flex cursor-pointer items-center gap-2.5 text-[13px] text-[#5f5952] select-none">
            <input
              type="checkbox"
              checked={forceRefresh}
              onChange={(e) => setForceRefresh(e.target.checked)}
              className="h-4 w-4 accent-[#141413]"
            />
            <span>Lewati cache (paksa scraping baru)</span>
          </label>

          <button
            type="submit"
            disabled={!query.trim() || isSubmitting}
            data-cursor="Run"
            className="btn-sweep inline-flex items-center gap-2.5 rounded-full bg-[#141413] px-8 py-4 text-[14px] font-medium text-[#f4efea] disabled:cursor-not-allowed disabled:opacity-40"
          >
            <span>{isSubmitting ? 'Memproses pipeline...' : 'Jalankan analisis'}</span>
            <ArrowUpRight className="h-4 w-4" />
          </button>
        </div>

        {error && (
          <div className="mt-6 border-l-2 border-[#ff4f31] bg-[#ff4f31]/8 px-4 py-3 text-[13px] text-[#b32d16]">
            {error}
          </div>
        )}
      </form>
    </section>
  )
}
