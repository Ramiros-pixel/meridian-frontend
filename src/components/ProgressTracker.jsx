import { useEffect, useRef, useState } from 'react'
import { motion } from 'motion/react'
import { Check, Loader2 } from 'lucide-react'

const STAGES = [
  { id: 'scraping', label: 'Scraping', desc: 'Query & ekstraksi web' },
  { id: 'cleaning', label: 'Cleaning', desc: 'Normalisasi & sentimen' },
  { id: 'modeling', label: 'Modeling', desc: 'Forecast & key insights' },
  { id: 'rendering', label: 'Rendering', desc: 'Grafik, AI & PDF' },
]

const STAGE_ORDER = {
  queued: 0,
  scraping: 1,
  cleaning: 2,
  modeling: 3,
  rendering: 4,
  completed: 5,
}

export default function ProgressTracker({ progressState }) {
  const [displayPct, setDisplayPct] = useState(0)
  const rafRef = useRef(null)
  const targetPct = Math.min(100, Math.max(0, Number(progressState?.progress ?? 0)))

  useEffect(() => {
    const start = displayPct
    const diff = targetPct - start
    if (diff === 0) return
    const t0 = performance.now()

    const step = (now) => {
      const elapsed = Math.min(1, (now - t0) / 380)
      const eased = 1 - Math.pow(1 - elapsed, 3)
      setDisplayPct(Math.round(start + diff * eased))
      if (elapsed < 1) rafRef.current = requestAnimationFrame(step)
    }

    rafRef.current = requestAnimationFrame(step)
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [targetPct])

  if (!progressState) return null

  const currentRank = STAGE_ORDER[progressState.stage] ?? 0
  const isFailed = progressState.status === 'failed'

  return (
    <motion.section
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -12 }}
      className="mx-auto max-w-[1440px] px-4 pb-16 md:px-10"
    >
      <div className="rounded-[12px] bg-[#141413] px-6 py-10 text-[#f4efea] md:px-12 md:py-14">
        <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
          <div>
            <div className="text-[12.5px] text-[#8a8279]">
              {progressState.job_id}
              {progressState.cache_hit ? ' · Cache hit (melewati scraping)' : ''}
            </div>
            <h2 className="font-editorial mt-2 text-[34px] leading-tight sm:text-[42px]">
              {isFailed ? 'Pipeline terhenti.' : 'Menyusun laporan analisis Anda…'}
            </h2>
            <p className="mt-2 text-[14px] text-[#a79f95]">
              {progressState.message || 'Menunggu respons worker backend...'}
            </p>
          </div>

          <div className="font-editorial tabular-nums-strict text-[64px] leading-none text-[#f4efea] md:text-[78px]">
            {displayPct}
            <span className="text-[32px] italic text-[#ff4f31]">%</span>
          </div>
        </div>

        <div className="my-8 h-[2px] w-full overflow-hidden bg-[#2c2926]">
          <motion.div
            animate={{ width: `${displayPct}%` }}
            transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
            className={`h-full ${isFailed ? 'bg-red-500' : 'bg-[#ff4f31]'}`}
          />
        </div>

        <div className="grid grid-cols-2 gap-6 md:grid-cols-4">
          {STAGES.map((stage, idx) => {
            const rank = idx + 1
            const isDone = currentRank > rank || progressState.status === 'completed'
            const isActive = currentRank === rank && progressState.status !== 'completed' && !isFailed

            return (
              <div
                key={stage.id}
                className={`border-t pt-4 transition-opacity ${
                  isActive
                    ? 'border-[#ff4f31] opacity-100'
                    : isDone
                      ? 'border-[#f4efea]/40 opacity-90'
                      : 'border-[#2c2926] opacity-40'
                }`}
              >
                <div className="mb-1.5 flex items-center justify-between">
                  <span className="font-editorial italic text-[#ff4f31]">0{rank}</span>
                  {isDone ? (
                    <Check className="h-3.5 w-3.5 text-[#f4efea]" />
                  ) : isActive ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin text-[#ff4f31]" />
                  ) : null}
                </div>
                <div className="text-[14px] font-medium text-[#f4efea]">{stage.label}</div>
                <div className="mt-0.5 text-[12px] text-[#8a8279]">{stage.desc}</div>
              </div>
            )
          })}
        </div>
      </div>
    </motion.section>
  )
}
