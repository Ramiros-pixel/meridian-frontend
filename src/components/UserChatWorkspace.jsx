import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import {
  ArrowDownToLine,
  ArrowUp,
  Check,
  Coins,
  Loader2,
  Lock,
  LogOut,
  Menu,
  MessageSquare,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  RefreshCw,
  Shield,
  X,
} from 'lucide-react'
import { resolvePdfUrl } from '../lib/api'
import BentoDashboard from './BentoDashboard'

const EASE = [0.22, 1, 0.36, 1]

const SUGGESTIONS = [
  {
    tag: 'F&B',
    title: 'Kopi kekinian & matcha',
    prompt: 'Tren bisnis kopi kekinian dan minuman matcha di Indonesia',
  },
  {
    tag: 'Kecantikan',
    title: 'Skincare lokal Gen Z',
    prompt: 'Peluang pasar skincare lokal berbahan alami untuk Gen Z',
  },
  {
    tag: 'Otomotif',
    title: 'Pasar motor listrik',
    prompt: 'Pertumbuhan penjualan motor listrik dan ekosistem baterai di kota besar',
  },
  {
    tag: 'Kuliner',
    title: 'Cloud kitchen diet sehat',
    prompt: 'Strategi bisnis cloud kitchen makanan sehat dan katering diet',
  },
]

const METHODS = [
  { id: 'linear_regression', label: 'Linear Regression' },
  { id: 'arima', label: 'ARIMA' },
  { id: 'prophet', label: 'Prophet / Holt-Winters' },
]

const STAGES = [
  { id: 'scraping', label: 'Scraping web & tren' },
  { id: 'cleaning', label: 'Pembersihan & sentimen' },
  { id: 'modeling', label: 'Pemodelan forecast' },
  { id: 'rendering', label: 'Narasi AI & PDF' },
]

const STAGE_ORDER = {
  queued: 0,
  scraping: 1,
  cleaning: 2,
  modeling: 3,
  rendering: 4,
  completed: 5,
}

function getInitials(name = '') {
  return (
    name
      .split(' ')
      .filter(Boolean)
      .slice(0, 2)
      .map((s) => s[0].toUpperCase())
      .join('') || 'U'
  )
}

function groupJobsByDate(jobs) {
  const today = new Date().toDateString()
  const todayList = []
  const olderList = []
  for (const j of jobs) {
    const d = j.created_at ? new Date(j.created_at).toDateString() : ''
    if (d === today) todayList.push(j)
    else olderList.push(j)
  }
  return { todayList, olderList }
}

function ChatComposer({
  query,
  setQuery,
  effectiveMode,
  setAccessMode,
  isProLocked,
  isAdmin,
  tokenCost,
  predictionMethod,
  setPredictionMethod,
  forceRefresh,
  setForceRefresh,
  isSubmitting,
  onSubmit,
  onOpenTopUp,
  textareaRef,
  compact = false,
}) {
  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      if (query.trim() && !isSubmitting) onSubmit()
    }
  }

  return (
    <div
      className={`w-full rounded-2xl border border-[#d6cdc2] bg-[#faf7f4] transition-shadow duration-200 focus-within:border-[#141413] focus-within:shadow-[0_12px_36px_rgba(20,20,19,0.08)] ${
        compact
          ? 'p-3 shadow-[0_6px_24px_rgba(20,20,19,0.06)]'
          : 'p-4 shadow-[0_14px_40px_rgba(20,20,19,0.07)]'
      }`}
    >
      <textarea
        ref={textareaRef}
        rows={compact ? 1 : 2}
        maxLength={400}
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        onKeyDown={handleKeyDown}
        placeholder="Tanyakan tren pasar, peluang bisnis, atau proyeksi permintaan…"
        className="max-h-36 w-full resize-none bg-transparent px-1 text-[15px] leading-relaxed text-[#141413] placeholder:text-[#9c9388] focus:outline-none"
      />

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#ebe4dc] pt-2.5">
        <div className="flex flex-wrap items-center gap-2">
          {/* Segmented Mode Pill */}
          <div className="inline-flex rounded-full border border-[#d6cdc2] bg-[#f4efea] p-0.5 text-[12px]">
            <button
              type="button"
              onClick={() => setAccessMode('free')}
              className={`relative rounded-full px-3 py-1 font-medium transition-colors ${
                effectiveMode === 'free' ? 'text-[#f4efea]' : 'text-[#5f5952] hover:text-[#141413]'
              }`}
            >
              {effectiveMode === 'free' && (
                <motion.span
                  layoutId="composer-mode-pill"
                  transition={{ duration: 0.3, ease: EASE }}
                  className="absolute inset-0 -z-0 rounded-full bg-[#141413]"
                />
              )}
              <span className="relative z-10">Gratis</span>
            </button>

            <button
              type="button"
              onClick={() => {
                if (isProLocked) {
                  onOpenTopUp()
                  return
                }
                setAccessMode('pro')
              }}
              className={`relative inline-flex items-center gap-1 rounded-full px-3 py-1 font-medium transition-colors ${
                isProLocked
                  ? 'text-[#ff4f31] hover:bg-[#ff4f31]/10'
                  : effectiveMode === 'pro'
                    ? 'text-[#f4efea]'
                    : 'text-[#5f5952] hover:text-[#141413]'
              }`}
            >
              {effectiveMode === 'pro' && !isProLocked && (
                <motion.span
                  layoutId="composer-mode-pill"
                  transition={{ duration: 0.3, ease: EASE }}
                  className="absolute inset-0 -z-0 rounded-full bg-[#ff4f31]"
                />
              )}
              <span className="relative z-10 inline-flex items-center gap-1">
                {isProLocked && <Lock className="h-3 w-3" />}
                {isProLocked ? 'Pro · Top-Up' : isAdmin ? 'Pro · ∞' : `Pro · ≥${tokenCost} tok`}
              </span>
            </button>
          </div>

          {/* Prediction Method Select */}
          <select
            value={predictionMethod}
            onChange={(e) => setPredictionMethod(e.target.value)}
            aria-label="Metode prediksi"
            className="cursor-pointer rounded-full border border-[#d6cdc2] bg-[#f4efea] px-3 py-1.5 text-[12px] font-medium text-[#141413] hover:border-[#141413] focus:outline-none"
          >
            {METHODS.map((m) => (
              <option key={m.id} value={m.id}>
                {m.label}
              </option>
            ))}
          </select>

          {/* Force Refresh Toggle */}
          <button
            type="button"
            onClick={() => setForceRefresh((v) => !v)}
            title="Lewati cache (paksa scraping baru)"
            className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1.5 text-[11.5px] font-medium transition-colors ${
              forceRefresh
                ? 'border-[#141413] bg-[#141413] text-[#f4efea]'
                : 'border-transparent text-[#5f5952] hover:border-[#d6cdc2] hover:text-[#141413]'
            }`}
          >
            <RefreshCw className="h-3 w-3" />
            <span className="hidden sm:inline">Segarkan data</span>
          </button>
        </div>

        {/* Send Button */}
        <button
          type="button"
          disabled={!query.trim() || isSubmitting}
          onClick={onSubmit}
          aria-label="Kirim analisis"
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#141413] text-[#f4efea] transition-all duration-200 hover:bg-[#ff4f31] disabled:cursor-not-allowed disabled:opacity-35"
        >
          {isSubmitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <ArrowUp className="h-4 w-4" />}
        </button>
      </div>
    </div>
  )
}

export default function UserChatWorkspace({
  user,
  history,
  activeJobData,
  pendingPrompt,
  progressState,
  isSubmitting,
  submitError,
  onSubmitAnalysis,
  onSelectJob,
  onNewChat,
  onOpenTopUp,
  onSwitchToAdmin,
  onLogout,
}) {
  const isAdmin = user?.role === 'admin'
  const isProLocked = Boolean(user?.is_pro_locked && !isAdmin)
  const tokenCost = user?.pro_min_token_cost ?? user?.pro_report_token_cost ?? 15

  const [query, setQuery] = useState('')
  const [accessMode, setAccessMode] = useState(isProLocked ? 'free' : 'pro')
  const [predictionMethod, setPredictionMethod] = useState('linear_regression')
  const [forceRefresh, setForceRefresh] = useState(false)
  const [sidebarOpen, setSidebarOpen] = useState(true)
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)

  const textareaRef = useRef(null)
  const scrollEndRef = useRef(null)

  const effectiveMode = isProLocked && accessMode === 'pro' ? 'free' : accessMode
  const hasConversation = Boolean(activeJobData || progressState || pendingPrompt)
  const { todayList, olderList } = groupJobsByDate(history || [])

  useEffect(() => {
    if (progressState || activeJobData) {
      scrollEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
    }
  }, [progressState?.progress, activeJobData?.job_id, progressState, activeJobData])

  const triggerSubmit = (overrideText) => {
    const text = (typeof overrideText === 'string' ? overrideText : query).trim()
    if (!text || isSubmitting) return
    setQuery('')
    onSubmitAnalysis({
      query: text,
      prediction_method: predictionMethod,
      access_mode: effectiveMode,
      force_refresh: forceRefresh,
    })
  }

  const handleSelectThread = (jobId) => {
    setMobileMenuOpen(false)
    onSelectJob(jobId)
  }

  const handleStartNew = () => {
    setMobileMenuOpen(false)
    onNewChat()
    setTimeout(() => textareaRef.current?.focus(), 60)
  }

  const currentRank = STAGE_ORDER[progressState?.stage] ?? 0
  const displayUserPrompt = pendingPrompt?.query || activeJobData?.query || ''
  const displayUserMeta = pendingPrompt
    ? `${pendingPrompt.access_mode === 'pro' ? 'Mode Pro' : 'Mode Gratis'} · ${pendingPrompt.prediction_method.replace(/_/g, ' ')}`
    : activeJobData
      ? `${activeJobData.access_mode === 'pro' ? 'Mode Pro' : 'Mode Gratis'} · ${(activeJobData.prediction_method || '').replace(/_/g, ' ')}`
      : ''

  const sidebarContent = (
    <div className="flex h-full flex-col bg-[#ebe4dc] text-[#141413]">
      {/* Brand + Collapse */}
      <div className="flex items-center justify-between px-4 py-4">
        <button
          type="button"
          onClick={handleStartNew}
          className="text-[19px] font-semibold tracking-[-0.04em] text-[#141413]"
        >
          meridian<span className="text-[#ff4f31]">.</span>
        </button>
        <button
          type="button"
          onClick={() => {
            setSidebarOpen(false)
            setMobileMenuOpen(false)
          }}
          className="rounded-lg p-1.5 text-[#5f5952] hover:bg-[#dfd6cc] hover:text-[#141413]"
          title="Tutup sidebar"
        >
          <PanelLeftClose className="hidden h-4 w-4 md:block" />
          <X className="h-4 w-4 md:hidden" />
        </button>
      </div>

      {/* Primary Action: New Analysis */}
      <div className="px-3 pb-3">
        <button
          type="button"
          onClick={handleStartNew}
          className="flex w-full items-center gap-2 rounded-xl bg-[#141413] px-3.5 py-2.5 text-[13px] font-medium text-[#f4efea] transition-colors hover:bg-[#ff4f31]"
        >
          <Plus className="h-4 w-4" />
          <span>Analisis baru</span>
        </button>

        {isAdmin && onSwitchToAdmin && (
          <button
            type="button"
            onClick={() => {
              setMobileMenuOpen(false)
              onSwitchToAdmin()
            }}
            className="mt-2 flex w-full items-center gap-2 rounded-xl border border-[#cfc5b9] bg-[#faf7f4] px-3.5 py-2 text-[12.5px] font-medium text-[#141413] transition-colors hover:border-[#141413]"
          >
            <Shield className="h-3.5 w-3.5 text-[#ff4f31]" />
            <span>Kembali ke Admin Console</span>
          </button>
        )}
      </div>

      {/* History List */}
      <div className="flex-1 overflow-y-auto px-3 py-2">
        {todayList.length === 0 && olderList.length === 0 ? (
          <div className="px-2 py-8 text-center text-[12.5px] text-[#7a7268]">
            Belum ada riwayat riset. Mulai dengan mengetik pertanyaan di sebelah kanan.
          </div>
        ) : (
          <div className="space-y-5">
            {[
              { label: 'Hari ini', items: todayList },
              { label: 'Sebelumnya', items: olderList },
            ]
              .filter((g) => g.items.length > 0)
              .map((group) => (
                <div key={group.label}>
                  <div className="mb-1.5 px-2 text-[11px] font-medium text-[#7a7268]">
                    {group.label}
                  </div>
                  <div className="space-y-0.5">
                    {group.items.map((job) => {
                      const active = activeJobData?.job_id === job.job_id && !progressState
                      return (
                        <button
                          key={job.job_id}
                          type="button"
                          onClick={() => handleSelectThread(job.job_id)}
                          className={`group flex w-full items-start gap-2.5 rounded-xl px-2.5 py-2 text-left transition-colors ${
                            active
                              ? 'bg-[#faf7f4] text-[#141413] shadow-[0_1px_3px_rgba(20,20,19,0.06)]'
                              : 'text-[#3d3833] hover:bg-[#e1d8ce]'
                          }`}
                        >
                          <MessageSquare
                            className={`mt-0.5 h-3.5 w-3.5 shrink-0 ${
                              job.access_mode === 'pro' ? 'text-[#ff4f31]' : 'text-[#8a8279]'
                            }`}
                          />
                          <div className="min-w-0 flex-1">
                            <div className="truncate text-[13px] font-medium leading-snug">
                              {job.headline || job.query}
                            </div>
                            <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-[#7a7268]">
                              <span>{job.access_mode === 'pro' ? 'Pro' : 'Gratis'}</span>
                              <span>·</span>
                              <span className="truncate capitalize">
                                {(job.prediction_method || '').replace(/_/g, ' ')}
                              </span>
                            </div>
                          </div>
                        </button>
                      )
                    })}
                  </div>
                </div>
              ))}
          </div>
        )}
      </div>

      {/* Bottom Wallet Card & User Profile */}
      <div className="border-t border-[#d6cdc2] p-3">
        {!isAdmin && (
          <div
            className={`mb-2.5 rounded-xl border p-3 ${
              isProLocked
                ? 'border-[#ff4f31]/40 bg-[#ff4f31]/8'
                : 'border-[#d6cdc2] bg-[#faf7f4]'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-[12px] font-medium text-[#141413]">
                {isProLocked ? (
                  <Lock className="h-3.5 w-3.5 text-[#ff4f31]" />
                ) : (
                  <Coins className="h-3.5 w-3.5 text-[#ff4f31]" />
                )}
                <span className="tabular-nums-strict">
                  {(user?.token_balance ?? 0).toLocaleString('id-ID')} token
                </span>
              </div>
              <button
                type="button"
                onClick={onOpenTopUp}
                className={`rounded-full px-2.5 py-1 text-[11px] font-medium transition-colors ${
                  isProLocked
                    ? 'bg-[#ff4f31] text-[#f4efea] hover:bg-[#141413]'
                    : 'bg-[#141413] text-[#f4efea] hover:bg-[#ff4f31]'
                }`}
              >
                {isProLocked ? 'Buka Pro' : 'Top-Up'}
              </button>
            </div>
            <div className="mt-1 text-[11px] text-[#5f5952]">
              {isProLocked
                ? `Mode Pro terkunci (minimal ${tokenCost} token).`
                : 'Biaya dinamis: mulai 15 tok sesuai data scrape & AI.'}
            </div>
          </div>
        )}

        <div className="flex items-center justify-between gap-2 rounded-xl px-1.5 py-1">
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#141413] text-[11.5px] font-semibold text-[#f4efea]">
              {getInitials(user?.name)}
            </div>
            <div className="min-w-0">
              <div className="truncate text-[13px] font-medium leading-tight text-[#141413]">
                {user?.name}
              </div>
              <div className="truncate text-[11px] text-[#7a7268]">{user?.email}</div>
            </div>
          </div>
          <button
            type="button"
            onClick={onLogout}
            className="rounded-lg p-1.5 text-[#5f5952] hover:bg-[#dfd6cc] hover:text-[#141413]"
            title="Keluar"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  )

  return (
    <div className="flex h-screen w-full overflow-hidden bg-[#f4efea] text-[#141413]">
      {/* Desktop Sidebar */}
      {sidebarOpen && (
        <aside className="hidden h-full w-[276px] shrink-0 border-r border-[#d6cdc2] md:block">
          {sidebarContent}
        </aside>
      )}

      {/* Mobile Slide-Over Sidebar */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex bg-[#141413]/50 backdrop-blur-xs md:hidden"
            onClick={() => setMobileMenuOpen(false)}
          >
            <motion.aside
              initial={{ x: -280 }}
              animate={{ x: 0 }}
              exit={{ x: -280 }}
              transition={{ duration: 0.3, ease: EASE }}
              className="h-full w-[276px] border-r border-[#d6cdc2]"
              onClick={(e) => e.stopPropagation()}
            >
              {sidebarContent}
            </motion.aside>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Main Chat Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Slim Top Header */}
        <header className="flex h-14 shrink-0 items-center justify-between border-b border-[#e2d9cf] bg-[#f4efea]/90 px-4 backdrop-blur-sm">
          <div className="flex min-w-0 items-center gap-2.5">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="rounded-lg p-1.5 text-[#5f5952] hover:bg-[#e5dcd2] hover:text-[#141413] md:hidden"
              aria-label="Buka menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            {!sidebarOpen && (
              <button
                type="button"
                onClick={() => setSidebarOpen(true)}
                className="hidden rounded-lg p-1.5 text-[#5f5952] hover:bg-[#e5dcd2] hover:text-[#141413] md:block"
                title="Buka sidebar"
              >
                <PanelLeftOpen className="h-4 w-4" />
              </button>
            )}
            <span className="truncate text-[13.5px] font-medium text-[#141413]">
              {hasConversation
                ? activeJobData?.report?.recommendations?.editorial_headline ||
                  displayUserPrompt ||
                  'Sesi analisis'
                : 'Meridian Assistant'}
            </span>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            {!isAdmin && (
              <button
                type="button"
                onClick={onOpenTopUp}
                className="rounded-full border border-[#d6cdc2] bg-[#faf7f4] px-3 py-1 text-[12px] font-medium text-[#141413] hover:border-[#141413] md:hidden"
              >
                {user?.token_balance ?? 0} tok
              </button>
            )}
            {activeJobData?.report?.pdf_url && !progressState && (
              <a
                href={resolvePdfUrl(activeJobData.report.pdf_url)}
                download
                className="inline-flex items-center gap-1.5 rounded-full bg-[#141413] px-3.5 py-1.5 text-[12px] font-medium text-[#f4efea] transition-colors hover:bg-[#ff4f31]"
              >
                <ArrowDownToLine className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Unduh PDF</span>
              </a>
            )}
          </div>
        </header>

        {/* Scrollable Content / Messages */}
        {!hasConversation ? (
          /* Empty State — Centered Claude-style Greeting + Composer */
          <div className="flex flex-1 flex-col items-center justify-center overflow-y-auto px-4 py-10">
            <div className="w-full max-w-[740px]">
              <motion.div
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.55, ease: EASE }}
                className="mb-8 text-center"
              >
                <h1 className="font-editorial text-[42px] leading-[1.06] text-[#141413] sm:text-[54px]">
                  Halo, <em className="italic">{user?.name?.split(' ')[0]}</em>.
                </h1>
                <p className="mt-2 text-[15px] text-[#5f5952]">
                  Pasar apa yang ingin kita analisis hari ini?
                </p>
              </motion.div>

              <motion.div
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.55, delay: 0.08, ease: EASE }}
              >
                <ChatComposer
                  query={query}
                  setQuery={setQuery}
                  effectiveMode={effectiveMode}
                  setAccessMode={setAccessMode}
                  isProLocked={isProLocked}
                  isAdmin={isAdmin}
                  tokenCost={tokenCost}
                  predictionMethod={predictionMethod}
                  setPredictionMethod={setPredictionMethod}
                  forceRefresh={forceRefresh}
                  setForceRefresh={setForceRefresh}
                  isSubmitting={isSubmitting}
                  onSubmit={() => triggerSubmit()}
                  onOpenTopUp={onOpenTopUp}
                  textareaRef={textareaRef}
                />
              </motion.div>

              {submitError && (
                <div className="mt-4 rounded-xl border border-[#ff4f31]/30 bg-[#ff4f31]/8 px-4 py-2.5 text-[13px] text-[#b32d16]">
                  {submitError}
                </div>
              )}

              {/* Quick Suggestion Cards */}
              <motion.div
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.55, delay: 0.16, ease: EASE }}
                className="mt-6 grid grid-cols-1 gap-2.5 sm:grid-cols-2"
              >
                {SUGGESTIONS.map((item) => (
                  <button
                    key={item.title}
                    type="button"
                    onClick={() => triggerSubmit(item.prompt)}
                    className="group rounded-xl border border-[#d6cdc2] bg-[#faf7f4]/70 px-4 py-3 text-left transition-all duration-200 hover:border-[#141413] hover:bg-[#faf7f4]"
                  >
                    <div className="text-[11px] font-medium text-[#ff4f31]">{item.tag}</div>
                    <div className="mt-0.5 text-[13.5px] font-medium text-[#141413]">
                      {item.title}
                    </div>
                    <div className="mt-0.5 line-clamp-1 text-[12px] text-[#6d665e]">
                      {item.prompt}
                    </div>
                  </button>
                ))}
              </motion.div>
            </div>
          </div>
        ) : (
          /* Active Conversation Thread + Sticky Bottom Composer */
          <>
            <div className="flex-1 overflow-y-auto px-4 py-6 md:px-8">
              <div className="mx-auto max-w-[920px] space-y-6 pb-8">
                {/* User Message Bubble */}
                <div className="flex justify-end">
                  <div className="max-w-[82%] rounded-2xl rounded-tr-sm bg-[#141413] px-5 py-3.5 text-[#f4efea] shadow-xs">
                    <div className="text-[15px] leading-relaxed">{displayUserPrompt}</div>
                    <div className="mt-1.5 text-[11px] capitalize text-[#a79f95]">
                      {displayUserMeta}
                    </div>
                  </div>
                </div>

                {/* Assistant Message */}
                <div className="flex items-start gap-3.5">
                  <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[#d6cdc2] bg-[#faf7f4] text-[13px] font-semibold tracking-[-0.04em] text-[#141413]">
                    m<span className="text-[#ff4f31]">.</span>
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="mb-2 text-[12.5px] font-medium text-[#5f5952]">
                      Meridian Analyst
                    </div>

                    {progressState && (
                      <div className="rounded-2xl border border-[#d6cdc2] bg-[#faf7f4] p-5">
                        <div className="flex items-center justify-between gap-4">
                          <div>
                            <div className="text-[14px] font-medium text-[#141413]">
                              {progressState.status === 'failed'
                                ? 'Analisis terhenti'
                                : 'Sedang menganalisis pasar…'}
                            </div>
                            <div className="mt-0.5 text-[12.5px] text-[#5f5952]">
                              {progressState.message}
                            </div>
                          </div>
                          <div className="font-editorial tabular-nums-strict text-[32px] leading-none text-[#ff4f31]">
                            {progressState.progress ?? 0}%
                          </div>
                        </div>

                        <div className="my-4 h-1.5 w-full overflow-hidden rounded-full bg-[#e6ddd3]">
                          <motion.div
                            animate={{ width: `${progressState.progress ?? 0}%` }}
                            transition={{ duration: 0.4, ease: EASE }}
                            className={`h-full rounded-full ${
                              progressState.status === 'failed' ? 'bg-red-600' : 'bg-[#ff4f31]'
                            }`}
                          />
                        </div>

                        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                          {STAGES.map((st, idx) => {
                            const rank = idx + 1
                            const done = currentRank > rank
                            const active = currentRank === rank && progressState.status !== 'failed'
                            return (
                              <div
                                key={st.id}
                                className={`flex items-center gap-2 rounded-lg px-2.5 py-2 text-[12px] ${
                                  active
                                    ? 'bg-[#f4efea] font-medium text-[#141413]'
                                    : done
                                      ? 'text-[#141413]/75'
                                      : 'text-[#9c9388]'
                                }`}
                              >
                                {done ? (
                                  <Check className="h-3.5 w-3.5 shrink-0 text-emerald-700" />
                                ) : active ? (
                                  <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin text-[#ff4f31]" />
                                ) : (
                                  <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#c8beb2]" />
                                )}
                                <span className="truncate">{st.label}</span>
                              </div>
                            )
                          })}
                        </div>
                      </div>
                    )}

                    {submitError && !progressState && (
                      <div className="rounded-xl border border-[#ff4f31]/30 bg-[#ff4f31]/8 px-4 py-3 text-[13px] text-[#b32d16]">
                        {submitError}
                      </div>
                    )}

                    {activeJobData?.report && !progressState && (
                      <BentoDashboard
                        key={activeJobData.job_id}
                        jobData={activeJobData}
                        onUpgradePro={() => {
                          if (isProLocked) {
                            onOpenTopUp()
                          } else {
                            setAccessMode('pro')
                            textareaRef.current?.focus()
                          }
                        }}
                      />
                    )}
                  </div>
                </div>

                <div ref={scrollEndRef} />
              </div>
            </div>

            {/* Sticky Bottom Composer */}
            <div className="shrink-0 border-t border-[#e2d9cf] bg-[#f4efea] px-4 py-3">
              <div className="mx-auto max-w-[920px]">
                <ChatComposer
                  query={query}
                  setQuery={setQuery}
                  effectiveMode={effectiveMode}
                  setAccessMode={setAccessMode}
                  isProLocked={isProLocked}
                  isAdmin={isAdmin}
                  tokenCost={tokenCost}
                  predictionMethod={predictionMethod}
                  setPredictionMethod={setPredictionMethod}
                  forceRefresh={forceRefresh}
                  setForceRefresh={setForceRefresh}
                  isSubmitting={isSubmitting}
                  onSubmit={() => triggerSubmit()}
                  onOpenTopUp={onOpenTopUp}
                  textareaRef={textareaRef}
                  compact
                />
                <div className="mt-1.5 text-center text-[11px] text-[#8a8279]">
                  Tekan Enter untuk mengirim · Shift + Enter untuk baris baru
                </div>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  )
}
