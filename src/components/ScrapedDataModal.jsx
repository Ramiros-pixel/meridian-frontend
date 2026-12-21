import { useMemo, useState } from 'react'
import { motion } from 'motion/react'
import { ChevronDown, ChevronUp, Database, ExternalLink, Search, X } from 'lucide-react'

const EASE = [0.22, 1, 0.36, 1]

export default function ScrapedDataModal({ data, onClose }) {
  const [tab, setTab] = useState('clean') // clean | raw
  const [engineFilter, setEngineFilter] = useState('all')
  const [search, setSearch] = useState('')
  const [expandedId, setExpandedId] = useState(null)

  const job = data?.job || {}
  const counts = tab === 'clean' ? data?.clean_counts || [] : data?.raw_counts || []
  const rows = useMemo(() => {
    const src = tab === 'clean' ? data?.clean_data || [] : data?.raw_data || []
    const q = search.trim().toLowerCase()
    return src.filter((r) => {
      if (engineFilter !== 'all' && r.source_engine !== engineFilter) return false
      if (!q) return true
      const hay = `${r.title || ''} ${r.source_name || ''} ${r.clean_text || r.raw_content || ''} ${r.query_used || ''}`.toLowerCase()
      return hay.includes(q)
    })
  }, [data, tab, engineFilter, search])

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#141413]/75 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <motion.div
        initial={{ y: 20, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        exit={{ y: 12, opacity: 0 }}
        transition={{ duration: 0.3, ease: EASE }}
        className="flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl bg-[#f4efea] text-[#141413]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="shrink-0 border-b border-[#d6cdc2] bg-[#faf7f4] px-6 py-4">
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2 text-[11.5px] text-[#5f5952]">
                <Database className="h-3.5 w-3.5 text-[#ff4f31]" />
                <span className="font-medium text-[#141413]">{job.job_id}</span>
                <span>·</span>
                <span>
                  {job.owner_name} ({job.owner_email})
                </span>
                <span>·</span>
                <span>{job.access_mode === 'pro' ? 'Mode Pro' : 'Mode Gratis'}</span>
                {job.cache_hit && <span className="text-[#ff4f31]">· Cache hit</span>}
              </div>
              <h3 className="mt-1 truncate text-[17px] font-semibold text-[#141413]">
                Data Scraping: {job.query}
              </h3>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="rounded-full bg-[#141413] p-1.5 text-[#f4efea] hover:bg-[#ff4f31]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Search Queries executed by pipeline */}
          {job.query_plan?.search_queries?.length > 0 && (
            <div className="mt-3 rounded-xl bg-[#f4efea] px-3.5 py-2.5 text-[11.5px] text-[#4c4640]">
              <span className="font-semibold text-[#141413]">
                Query yang dikirim ke scraper ({job.query_plan?.engine}):
              </span>
              <div className="mt-1 flex flex-wrap gap-1.5">
                {job.query_plan.search_queries.map((q, i) => (
                  <span
                    key={i}
                    className="rounded-full border border-[#d6cdc2] bg-[#faf7f4] px-2.5 py-0.5 text-[11px]"
                  >
                    {i + 1}. {q}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Tabs + Filters */}
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex rounded-full border border-[#d6cdc2] bg-[#f4efea] p-0.5 text-[12px]">
              <button
                type="button"
                onClick={() => {
                  setTab('clean')
                  setEngineFilter('all')
                  setExpandedId(null)
                }}
                className={`rounded-full px-3.5 py-1 font-medium transition-colors ${
                  tab === 'clean' ? 'bg-[#141413] text-[#f4efea]' : 'text-[#5f5952] hover:text-[#141413]'
                }`}
              >
                Clean Data ({data?.clean_total ?? 0})
              </button>
              <button
                type="button"
                onClick={() => {
                  setTab('raw')
                  setEngineFilter('all')
                  setExpandedId(null)
                }}
                className={`rounded-full px-3.5 py-1 font-medium transition-colors ${
                  tab === 'raw' ? 'bg-[#141413] text-[#f4efea]' : 'text-[#5f5952] hover:text-[#141413]'
                }`}
              >
                Raw Data ({data?.raw_total ?? 0})
              </button>
            </div>

            <div className="relative min-w-[200px] flex-1 max-w-xs">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#8a8279]" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari judul, sumber, teks…"
                className="w-full rounded-full border border-[#d6cdc2] bg-[#f4efea] py-1.5 pl-8 pr-3 text-[12px] focus:border-[#141413] focus:outline-none"
              />
            </div>
          </div>

          {/* Engine Filter Pills */}
          <div className="mt-3 flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setEngineFilter('all')}
              className={`rounded-full px-2.5 py-1 text-[11px] font-medium ${
                engineFilter === 'all'
                  ? 'bg-[#141413] text-[#f4efea]'
                  : 'border border-[#d6cdc2] bg-[#f4efea] text-[#5f5952] hover:text-[#141413]'
              }`}
            >
              Semua ({rows.length})
            </button>
            {counts.map((c) => (
              <button
                key={c.engine}
                type="button"
                onClick={() => setEngineFilter(c.engine)}
                className={`rounded-full px-2.5 py-1 text-[11px] font-medium ${
                  engineFilter === c.engine
                    ? 'bg-[#ff4f31] text-[#f4efea]'
                    : 'border border-[#d6cdc2] bg-[#f4efea] text-[#5f5952] hover:text-[#141413]'
                }`}
              >
                {c.engine}: {c.count}
              </button>
            ))}
          </div>
        </div>

        {/* Scrollable Records */}
        <div className="flex-1 overflow-y-auto p-5">
          {rows.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[#d6cdc2] bg-[#faf7f4] p-10 text-center text-[13px] text-[#6d665e]">
              {tab === 'raw' && job.cache_hit
                ? 'Job ini menggunakan Cache Hit sehingga tahap scraping mentah dilewati (lihat tab Clean Data).'
                : 'Tidak ada data yang cocok dengan filter.'}
            </div>
          ) : (
            <div className="space-y-2.5">
              {rows.map((row) => {
                const isOpen = expandedId === `${tab}-${row.id}`
                const sent = Number(row.sentiment_score ?? 0)
                const sentBadge =
                  sent >= 0.15
                    ? 'bg-emerald-700/12 text-emerald-800'
                    : sent <= -0.15
                      ? 'bg-[#ff4f31]/14 text-[#b32d16]'
                      : 'bg-[#e6ddd3] text-[#4c4640]'
                const bodyText = tab === 'clean' ? row.clean_text : row.raw_content

                return (
                  <div
                    key={`${tab}-${row.id}`}
                    className="rounded-xl border border-[#d6cdc2] bg-[#faf7f4] p-3.5 text-[12.5px]"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <div className="mb-1 flex flex-wrap items-center gap-1.5 text-[11px]">
                          <span className="rounded-full bg-[#141413] px-2 py-0.5 font-medium text-[#f4efea]">
                            {row.source_engine}
                          </span>
                          <span className="font-medium text-[#5f5952]">{row.source_name || '-'}</span>
                          <span className="text-[#8a8279]">
                            · {tab === 'clean' ? row.record_date : row.published_at || 'tanpa tanggal'}
                          </span>
                          {tab === 'clean' && row.source_engine !== 'pytrends' && row.source_engine !== 'aggregated_signal' && (
                            <span className={`rounded-full px-2 py-0.5 font-semibold ${sentBadge}`}>
                              sentimen {sent >= 0 ? `+${sent.toFixed(2)}` : sent.toFixed(2)}
                            </span>
                          )}
                          {tab === 'clean' && (
                            <span className="text-[#5f5952]">· idx {Number(row.interest_index).toFixed(1)}</span>
                          )}
                          {tab === 'raw' && row.numeric_value !== null && row.numeric_value !== undefined && (
                            <span className="font-medium text-[#141413]">· val {row.numeric_value}</span>
                          )}
                        </div>

                        <div className="font-semibold leading-snug text-[#141413]">
                          {row.title || '(Tanpa judul)'}
                        </div>

                        {tab === 'raw' && row.query_used && (
                          <div className="mt-0.5 text-[11px] text-[#6d665e]">
                            Query: “{row.query_used}”
                          </div>
                        )}

                        {tab === 'clean' && row.keywords?.length > 0 && (
                          <div className="mt-1.5 flex flex-wrap gap-1">
                            {row.keywords.map((kw, i) => (
                              <span
                                key={i}
                                className="rounded bg-[#f4efea] px-1.5 py-0.5 text-[10.5px] text-[#5f5952]"
                              >
                                #{kw}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>

                      <div className="flex shrink-0 items-center gap-1.5">
                        {row.url && (
                          <a
                            href={row.url}
                            target="_blank"
                            rel="noreferrer"
                            className="rounded-lg border border-[#d6cdc2] p-1.5 text-[#5f5952] hover:border-[#141413] hover:text-[#141413]"
                            title="Buka URL asli"
                          >
                            <ExternalLink className="h-3.5 w-3.5" />
                          </a>
                        )}
                        {bodyText && (
                          <button
                            type="button"
                            onClick={() => setExpandedId(isOpen ? null : `${tab}-${row.id}`)}
                            className="rounded-lg border border-[#d6cdc2] p-1.5 text-[#5f5952] hover:border-[#141413] hover:text-[#141413]"
                            title={isOpen ? 'Tutup teks' : 'Lihat isi teks'}
                          >
                            {isOpen ? (
                              <ChevronUp className="h-3.5 w-3.5" />
                            ) : (
                              <ChevronDown className="h-3.5 w-3.5" />
                            )}
                          </button>
                        )}
                      </div>
                    </div>

                    {isOpen && bodyText && (
                      <div className="mt-3 max-h-60 overflow-y-auto whitespace-pre-wrap rounded-lg border border-[#e2d9cf] bg-[#f4efea] p-3 text-[12px] leading-relaxed text-[#3d3833]">
                        {bodyText}
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          )}
        </div>
      </motion.div>
    </motion.div>
  )
}
