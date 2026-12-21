import { ArrowUpRight } from 'lucide-react'
import { resolvePdfUrl } from '../lib/api'

export default function JobHistory({ jobs, activeJobId, onSelectJob }) {
  return (
    <section
      id="history"
      className="mx-auto max-w-[1440px] border-t border-[#d6cdc2] px-6 py-20 md:px-14 md:py-24"
    >
      <div className="mb-10 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <div className="text-[12.5px] text-[#5f5952]">Arsip sesi analisis</div>
          <h2 className="font-editorial mt-2 text-[40px] leading-none text-[#141413] sm:text-[48px]">
            Riwayat <em className="italic">laporan</em>
          </h2>
        </div>
        <div className="text-[13px] text-[#5f5952]">{jobs.length} laporan tersimpan</div>
      </div>

      {jobs.length === 0 ? (
        <div className="border-y border-[#d6cdc2] py-12 text-[14px] text-[#5f5952]">
          Belum ada riwayat analisis. Jalankan analisis pertama Anda di atas.
        </div>
      ) : (
        <div className="border-t border-[#141413]">
          {jobs.map((job) => {
            const isSelected = job.job_id === activeJobId
            return (
              <div
                key={job.job_id}
                className={`group flex flex-col justify-between gap-4 border-b border-[#d6cdc2] px-2 py-6 transition-colors duration-300 sm:flex-row sm:items-center md:px-4 ${
                  isSelected ? 'bg-[#e9e1d8]/70' : 'hover:bg-[#e9e1d8]/45'
                }`}
              >
                <button
                  type="button"
                  onClick={() => onSelectJob(job.job_id)}
                  data-cursor="Open"
                  className="flex-1 text-left"
                >
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] text-[#5f5952]">
                    <span className={job.access_mode === 'pro' ? 'font-medium text-[#ff4f31]' : ''}>
                      {job.access_mode === 'pro' ? 'Mode Pro' : 'Mode Gratis'}
                    </span>
                    <span>·</span>
                    <span className="capitalize">{job.prediction_method?.replace(/_/g, ' ')}</span>
                    <span>·</span>
                    <span>
                      {job.created_at
                        ? new Date(job.created_at).toLocaleString('id-ID', {
                            day: '2-digit',
                            month: 'short',
                            hour: '2-digit',
                            minute: '2-digit',
                          })
                        : '-'}
                    </span>
                  </div>
                  <div className="mt-1.5 text-[18px] font-medium tracking-[-0.015em] text-[#141413] transition-transform duration-300 group-hover:translate-x-1">
                    {job.headline || job.query}
                  </div>
                </button>

                <div className="flex items-center gap-5 text-[13px] font-medium">
                  {job.has_pdf && (
                    <a
                      href={resolvePdfUrl(`/api/reports/${job.job_id}/pdf`)}
                      download
                      className="editorial-link text-[#5f5952] hover:text-[#141413]"
                    >
                      Unduh PDF
                    </a>
                  )}
                  <button
                    type="button"
                    onClick={() => onSelectJob(job.job_id)}
                    className="inline-flex items-center gap-1 text-[#141413]"
                  >
                    <span>Buka</span>
                    <ArrowUpRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[#ff4f31]" />
                  </button>
                </div>
              </div>
            )
          })}
        </div>
      )}
    </section>
  )
}
