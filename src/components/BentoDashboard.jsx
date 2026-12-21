import { useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { ArrowDownToLine, ArrowUpRight, ExternalLink, Lock, Maximize2, X } from 'lucide-react'
import { resolveAssetUrl, resolvePdfUrl } from '../lib/api'

const EASE = [0.22, 1, 0.36, 1]

export default function BentoDashboard({ jobData, onUpgradePro }) {
  const [tab, setTab] = useState('overview') // overview | strategy | sources
  const [lightboxChart, setLightboxChart] = useState(null)

  if (!jobData || !jobData.report) return null

  const { forecast, report, query_plan } = jobData
  const isProReport = jobData.access_mode === 'pro'
  const metrics = forecast?.metrics || {}
  const insights = report?.key_insights || {}
  const rec = report?.recommendations || {}
  const charts = report?.charts || []
  const sentimentDist = insights?.sentiment_distribution || {}
  const growthPct = Number(metrics.growth_pct ?? 0)
  const methodLabel = (forecast?.executed_method || jobData.prediction_method).replace(/_/g, ' ')

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, ease: EASE }}
      className="rounded-2xl border border-[#d6cdc2] bg-[#faf7f4] p-5 text-[#141413] shadow-[0_2px_12px_rgba(20,20,19,0.04)] sm:p-6"
    >
      {/* Masthead */}
      <div className="flex flex-col justify-between gap-4 border-b border-[#e5ddd4] pb-5 sm:flex-row sm:items-start">
        <div className="min-w-0">
          <div className="mb-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11.5px] text-[#5f5952]">
            <span className={jobData.access_mode === 'pro' ? 'font-semibold text-[#ff4f31]' : 'font-medium text-[#141413]'}>
              {jobData.access_mode === 'pro' ? 'Mode Pro' : 'Mode Gratis'}
            </span>
            <span>·</span>
            <span className="capitalize">{methodLabel}</span>
            {jobData.cache_hit && (
              <>
                <span>·</span>
                <span className="text-[#ff4f31]">Cache hit</span>
              </>
            )}
            {isProReport && jobData.billing_breakdown && (
              <>
                <span>·</span>
                <span className="font-medium text-[#141413]">
                  {jobData.billing_breakdown.final_charged || jobData.billing_breakdown.computed_total} token
                </span>
              </>
            )}
          </div>
          <h2 className="font-editorial text-[28px] leading-[1.12] text-[#141413] sm:text-[34px]">
            {rec.editorial_headline || `Laporan Analisis: ${insights.topic}`}
          </h2>
          <p className="mt-2.5 text-[14px] leading-[1.68] text-[#4c4640]">
            {rec.executive_summary}
          </p>
        </div>

        {report.pdf_url && (
          <a
            href={resolvePdfUrl(report.pdf_url)}
            download
            className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-[#141413] px-4 py-2 text-[12px] font-medium text-[#f4efea] transition-colors hover:bg-[#ff4f31]"
          >
            <ArrowDownToLine className="h-3.5 w-3.5" />
            <span>PDF</span>
          </a>
        )}
      </div>

      {/* Compact 4-KPI Row */}
      <div className="grid grid-cols-2 gap-3 border-b border-[#e5ddd4] py-4 sm:grid-cols-4">
        <div className="rounded-xl bg-[#f4efea] p-3.5">
          <div className="text-[11px] text-[#5f5952]">Proyeksi 6 minggu</div>
          <div className="font-editorial tabular-nums-strict mt-1 text-[30px] leading-none text-[#ff4f31]">
            {growthPct >= 0 ? '+' : ''}
            {growthPct.toFixed(2)}%
          </div>
          <div className="mt-1 text-[11px] text-[#6d665e]">{insights.trend_direction}</div>
        </div>
        <div className="rounded-xl bg-[#f4efea] p-3.5">
          <div className="text-[11px] text-[#5f5952]">Skor peluang</div>
          <div className="font-editorial tabular-nums-strict mt-1 text-[30px] leading-none text-[#141413]">
            {insights.opportunity_score}
            <span className="text-[15px] text-[#8a8279]">/100</span>
          </div>
          <div className="mt-1 text-[11px] text-[#6d665e]">Komposit pasar</div>
        </div>
        <div className="rounded-xl bg-[#f4efea] p-3.5">
          <div className="text-[11px] text-[#5f5952]">Sentimen berita</div>
          <div className="font-editorial tabular-nums-strict mt-1 text-[30px] leading-none text-[#141413]">
            {Number(insights.avg_sentiment ?? 0) >= 0 ? '+' : ''}
            {Number(insights.avg_sentiment ?? 0).toFixed(2)}
          </div>
          <div className="mt-1 text-[11px] text-[#6d665e]">
            +{sentimentDist.positive_pct ?? 0}% / -{sentimentDist.negative_pct ?? 0}%
          </div>
        </div>
        <div className="rounded-xl bg-[#f4efea] p-3.5">
          <div className="text-[11px] text-[#5f5952]">Data &amp; RMSE</div>
          <div className="font-editorial tabular-nums-strict mt-1 text-[30px] leading-none text-[#141413]">
            {insights.total_clean_records}
          </div>
          <div className="mt-1 text-[11px] text-[#6d665e]">
            RMSE {metrics.rmse} · R² {metrics.r2}
          </div>
        </div>
      </div>

      {/* Report Tabs */}
      <div className="flex items-center gap-6 border-b border-[#e5ddd4] pt-2">
        {[
          { id: 'overview', label: isProReport ? 'Ringkasan & Grafik' : 'Persentase & Grafik' },
          ...(isProReport
            ? [{ id: 'strategy', label: 'Strategi & Risiko' }]
            : [{ id: 'strategy', label: 'Strategi & Risiko', locked: true }]),
          { id: 'sources', label: `Sumber Data (${insights.sample_articles?.length || 0})` },
        ].map((t) => {
          const active = tab === t.id
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`relative inline-flex items-center gap-1.5 py-2.5 text-[13px] font-medium transition-colors ${
                active
                  ? 'text-[#141413]'
                  : t.locked
                    ? 'text-[#9c9388] hover:text-[#ff4f31]'
                    : 'text-[#7a7268] hover:text-[#141413]'
              }`}
            >
              {t.locked && <Lock className="h-3 w-3" />}
              {t.label}
              {active && (
                <motion.span
                  layoutId={`report-tab-${jobData.job_id}`}
                  transition={{ duration: 0.3, ease: EASE }}
                  className="absolute inset-x-0 -bottom-[1px] h-[2px] bg-[#141413]"
                />
              )}
            </button>
          )
        })}
      </div>

      {/* Tab Content */}
      <div className="pt-5">
        {tab === 'overview' && (
          <div className="space-y-6">
            {/* Key Takeaways — Pro only */}
            {isProReport && (rec.key_takeaways?.length > 0 || insights.highlights?.length > 0) && (
              <div>
                <div className="mb-2.5 text-[12px] font-semibold text-[#5f5952]">Temuan kunci</div>
                <ul className="space-y-2 text-[13.5px] leading-[1.65] text-[#141413]">
                  {(rec.key_takeaways?.length ? rec.key_takeaways : insights.highlights || []).map((item, idx) => (
                    <li key={idx} className="flex items-start gap-2.5">
                      <span className="font-editorial text-[17px] italic text-[#ff4f31]">
                        0{idx + 1}
                      </span>
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* Charts Grid */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {charts.map((chart, idx) => (
                <div
                  key={chart.id}
                  className={`rounded-xl border border-[#e2d9cf] bg-[#f4efea] p-3 ${
                    idx === 0 ? 'sm:col-span-2' : ''
                  }`}
                >
                  <div className="mb-2 flex items-start justify-between gap-2">
                    <div>
                      <div className="text-[13px] font-semibold text-[#141413]">{chart.title}</div>
                      <div className="text-[11px] text-[#5f5952]">{chart.subtitle}</div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setLightboxChart(chart)}
                      className="rounded-lg p-1 text-[#5f5952] hover:bg-[#e5dcd2] hover:text-[#141413]"
                      title="Perbesar grafik"
                    >
                      <Maximize2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <img
                    src={resolveAssetUrl(chart.url)}
                    alt={chart.title}
                    onClick={() => setLightboxChart(chart)}
                    className="w-full cursor-zoom-in rounded-lg object-contain"
                  />
                  {idx === 0 && isProReport && rec.recommended_chart_focus && (
                    <div className="mt-2.5 border-t border-[#e2d9cf] pt-2 text-[12.5px] leading-relaxed text-[#4c4640]">
                      <strong className="text-[#141413]">Pembacaan grafik AI:</strong>{' '}
                      {rec.recommended_chart_focus}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {tab === 'strategy' && !isProReport && (
          <div className="rounded-xl border border-[#d6cdc2] bg-[#f4efea] px-6 py-10 text-center">
            <div className="mx-auto mb-3 flex h-10 w-10 items-center justify-center rounded-full bg-[#141413] text-[#f4efea]">
              <Lock className="h-4 w-4 text-[#ff4f31]" />
            </div>
            <h3 className="font-editorial text-[28px] leading-tight text-[#141413]">
              Khusus <em className="italic">Mode Pro</em>
            </h3>
            <p className="mx-auto mt-2 max-w-md text-[13.5px] leading-relaxed text-[#5f5952]">
              Laporan Mode Gratis hanya menampilkan persentase KPI dan grafik. Rekomendasi bisnis
              strategis (Gemini AI) serta poin risiko &amp; mitigasi tersedia pada Mode Pro.
            </p>
            {onUpgradePro && (
              <button
                type="button"
                onClick={onUpgradePro}
                className="btn-sweep mt-5 inline-flex items-center gap-2 rounded-full bg-[#141413] px-6 py-2.5 text-[13px] font-medium text-[#f4efea]"
              >
                <span>Gunakan Mode Pro</span>
                <ArrowUpRight className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        )}

        {tab === 'strategy' && isProReport && (
          <div className="space-y-5">
            <div className="text-[11.5px] text-[#6d665e]">Engine: {rec.engine}</div>

            {rec.profit_outlook && (
              <div className="rounded-xl border border-[#141413] bg-[#141413] p-4 text-[#f4efea]">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[11px] font-medium uppercase tracking-[0.08em] text-[#a79f95]">
                    Strategi Profit ke Depan
                  </span>
                  <span className="rounded-full bg-[#ff4f31] px-2.5 py-0.5 text-[11px] font-semibold text-[#f4efea]">
                    {rec.profit_outlook.stance}
                  </span>
                </div>
                <p className="mt-2 text-[13.5px] leading-relaxed text-[#f4efea]">
                  {rec.profit_outlook.summary}
                </p>
                {rec.profit_outlook.priority_levers?.length > 0 && (
                  <div className="mt-3 flex flex-wrap gap-1.5 border-t border-[#2c2926] pt-3">
                    {rec.profit_outlook.priority_levers.map((lv, i) => (
                      <span
                        key={i}
                        className="rounded-lg bg-[#242220] px-2.5 py-1 text-[11.5px] text-[#e6ddd3]"
                      >
                        • {lv}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            )}

            <div className="space-y-3">
              {(rec.strategic_recommendations || []).map((item, idx) => (
                <div
                  key={idx}
                  className="rounded-xl border border-[#e2d9cf] bg-[#f4efea] p-4"
                >
                  <div className="mb-1 flex flex-wrap items-center justify-between gap-2 text-[11.5px]">
                    <span className="font-medium text-[#ff4f31]">
                      Strategi 0{idx + 1} · {item.timeframe}
                    </span>
                    <span className="rounded-full bg-[#141413] px-2.5 py-0.5 text-[10.5px] font-medium text-[#f4efea]">
                      Impact: {item.impact}
                    </span>
                  </div>
                  <div className="text-[15px] font-semibold text-[#141413]">{item.title}</div>
                  {item.expected_profit_impact && (
                    <div className="mt-1 text-[12px] font-medium text-emerald-800">
                      Target profit: {item.expected_profit_impact}
                    </div>
                  )}
                  <p className="mt-1 text-[13px] leading-[1.65] text-[#4c4640]">{item.rationale}</p>
                  {item.action_items?.length > 0 && (
                    <ul className="mt-3 space-y-1.5 border-t border-[#e2d9cf] pt-2.5 text-[12.5px] text-[#141413]">
                      {item.action_items.map((act, aIdx) => (
                        <li key={aIdx} className="flex items-start gap-2">
                          <ArrowUpRight className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#ff4f31]" />
                          <span>{act}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              ))}
            </div>

            {rec.risk_assessment?.length > 0 && (
              <div>
                <div className="mb-2.5 text-[12px] font-semibold text-[#5f5952]">
                  Risiko &amp; mitigasi
                </div>
                <div className="divide-y divide-[#e2d9cf] rounded-xl border border-[#e2d9cf] bg-[#f4efea]">
                  {rec.risk_assessment.map((r, idx) => (
                    <div key={idx} className="p-3.5 text-[13px]">
                      <div className="flex items-center justify-between gap-2 font-medium">
                        <span>{r.risk}</span>
                        <span className="text-[11px] text-[#ff4f31]">{r.severity}</span>
                      </div>
                      <p className="mt-1 text-[12.5px] text-[#5f5952]">{r.mitigation}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {rec.closing_note && (
              <div className="rounded-xl bg-[#141413] p-4 text-[13.5px] leading-relaxed text-[#f4efea]">
                <span className="font-editorial mr-1.5 italic text-[#ff4f31]">Catatan:</span>
                {rec.closing_note}
              </div>
            )}
          </div>
        )}

        {tab === 'sources' && (
          <div className="space-y-5 text-[13px]">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="rounded-xl bg-[#f4efea] p-3.5">
                <div className="mb-1.5 text-[11.5px] font-semibold text-[#5f5952]">
                  Rencana query ({query_plan?.engine})
                </div>
                <ul className="space-y-1 text-[12.5px] text-[#141413]">
                  {(query_plan?.search_queries || []).map((q, i) => (
                    <li key={i}>• {q}</li>
                  ))}
                </ul>
              </div>
              <div className="rounded-xl bg-[#f4efea] p-3.5">
                <div className="mb-1.5 text-[11.5px] font-semibold text-[#5f5952]">
                  Sumber &amp; catatan model
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {(insights.source_breakdown || []).map((s) => (
                    <span
                      key={s.engine}
                      className="rounded-full border border-[#d6cdc2] bg-[#faf7f4] px-2.5 py-0.5 text-[11px]"
                    >
                      {s.engine}: <strong>{s.count}</strong>
                    </span>
                  ))}
                </div>
                <p className="mt-2 text-[11.5px] text-[#5f5952]">{forecast?.model_note}</p>
                {jobData.billing_breakdown && (
                  <div className="mt-2.5 border-t border-[#e2d9cf] pt-2 text-[11.5px] text-[#141413]">
                    <strong>Rincian biaya token:</strong> base {jobData.billing_breakdown.base_cost} +{' '}
                    scrape {jobData.billing_breakdown.scrape_cost} (
                    {jobData.billing_breakdown.cache_hit
                      ? 'cache hit'
                      : `${jobData.billing_breakdown.raw_scraped_count} item`}
                    ) + AI {jobData.billing_breakdown.ai_cost} (
                    {jobData.billing_breakdown.gemini_tokens_used.toLocaleString('id-ID')} tok Gemini) ={' '}
                    <span className="font-semibold text-[#ff4f31]">
                      {jobData.billing_breakdown.computed_total} token
                    </span>
                  </div>
                )}
              </div>
            </div>

            {insights.sample_articles?.length > 0 && (
              <div className="divide-y divide-[#e2d9cf] rounded-xl border border-[#e2d9cf] bg-[#f4efea]">
                {insights.sample_articles.map((art, i) => (
                  <div key={i} className="p-3.5">
                    <div className="text-[11px] text-[#6d665e]">
                      {art.source_name} · {art.date} · sentimen {Number(art.sentiment).toFixed(2)}
                    </div>
                    <div className="mt-0.5 text-[13px] font-medium text-[#141413]">{art.title}</div>
                    {art.url && (
                      <a
                        href={art.url}
                        target="_blank"
                        rel="noreferrer"
                        className="mt-1 inline-flex items-center gap-1 text-[11.5px] font-medium text-[#ff4f31] hover:underline"
                      >
                        Buka artikel <ExternalLink className="h-3 w-3" />
                      </a>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Lightbox */}
      <AnimatePresence>
        {lightboxChart && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-[#141413]/80 p-4 backdrop-blur-xs"
            onClick={() => setLightboxChart(null)}
          >
            <motion.div
              initial={{ scale: 0.96, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.97, opacity: 0 }}
              className="max-h-[92vh] w-full max-w-5xl overflow-auto rounded-2xl bg-[#f4efea] p-5"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="mb-3 flex items-start justify-between gap-4">
                <div>
                  <h4 className="text-[16px] font-semibold text-[#141413]">{lightboxChart.title}</h4>
                  <p className="text-[12px] text-[#5f5952]">{lightboxChart.subtitle}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setLightboxChart(null)}
                  className="rounded-full bg-[#141413] p-1.5 text-[#f4efea] hover:bg-[#ff4f31]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <img
                src={resolveAssetUrl(lightboxChart.url)}
                alt={lightboxChart.title}
                className="w-full rounded-xl border border-[#d6cdc2]"
              />
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  )
}
