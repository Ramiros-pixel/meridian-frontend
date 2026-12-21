import { useCallback, useEffect, useState } from 'react'
import { motion } from 'motion/react'
import { ArrowUpRight, Check, Copy, Loader2, RefreshCw, X } from 'lucide-react'
import {
  createPaymentCheckout,
  fetchPaymentHistory,
  fetchPaymentPackages,
  fetchTokenLedger,
  syncPaymentOrder,
} from '../lib/api'

const EASE = [0.22, 1, 0.36, 1]

function formatRupiah(amount) {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(amount)
}

function isOrderPaid(status) {
  const s = (status || '').toUpperCase()
  return s === 'PAID' || s === 'SETTLEMENT'
}

function isOrderPending(status) {
  return (status || '').toUpperCase() === 'PENDING'
}

export default function TopUpModal({ user, onClose, onUserUpdated }) {
  const [tab, setTab] = useState('packages')
  const [pkgMeta, setPkgMeta] = useState({ packages: [], saweria_url: null })
  const [ledger, setLedger] = useState([])
  const [payments, setPayments] = useState([])
  const [busyCode, setBusyCode] = useState('')
  const [syncingOrder, setSyncingOrder] = useState('')
  const [activeOrder, setActiveOrder] = useState(null)
  const [copiedId, setCopiedId] = useState('')
  const [feedback, setFeedback] = useState(null)

  const loadAll = useCallback(async () => {
    try {
      const [pMeta, led, pay] = await Promise.all([
        fetchPaymentPackages(),
        fetchTokenLedger(20),
        fetchPaymentHistory(),
      ])
      setPkgMeta(pMeta)
      setLedger(led.ledger || [])
      setPayments(pay.transactions || [])
    } catch (err) {
      setFeedback({ type: 'error', text: err.message })
    }
  }, [])

  useEffect(() => {
    let active = true
    Promise.all([fetchPaymentPackages(), fetchTokenLedger(20), fetchPaymentHistory()])
      .then(([pMeta, led, pay]) => {
        if (!active) return
        setPkgMeta(pMeta)
        setLedger(led.ledger || [])
        setPayments(pay.transactions || [])
      })
      .catch((err) => {
        if (active) setFeedback({ type: 'error', text: err.message })
      })
    return () => {
      active = false
    }
  }, [])

  const handleCopyCode = async (orderId) => {
    try {
      await navigator.clipboard.writeText(orderId)
      setCopiedId(orderId)
      setTimeout(() => setCopiedId((prev) => (prev === orderId ? '' : prev)), 2000)
    } catch {
      // ignore clipboard errors
    }
  }

  const handleSyncOrder = useCallback(
    async (orderId, { silent = false } = {}) => {
      if (!silent) {
        setSyncingOrder(orderId)
        setFeedback(null)
      }
      try {
        const res = await syncPaymentOrder(orderId)
        if (res.user) onUserUpdated(res.user)
        if (res.credited_now || isOrderPaid(res.transaction?.status)) {
          setActiveOrder(null)
          await loadAll()
          setFeedback({
            type: 'success',
            text: `Pembayaran ${orderId} terkonfirmasi via Saweria! Token otomatis masuk & Mode Pro terbuka.`,
          })
        } else if (!silent) {
          await loadAll()
          setFeedback({
            type: 'info',
            text: `Pesanan ${orderId} masih berstatus PENDING. Pastikan kode pesanan dicantumkan di kolom Pesan Saweria.`,
          })
        }
      } catch (err) {
        if (!silent) setFeedback({ type: 'error', text: err.message })
      } finally {
        if (!silent) setSyncingOrder('')
      }
    },
    [loadAll, onUserUpdated]
  )

  // Auto-poll active PENDING Saweria order every 4 seconds so UI updates automatically once webhook hits
  useEffect(() => {
    if (!activeOrder?.order_id) return
    const timer = setInterval(() => {
      handleSyncOrder(activeOrder.order_id, { silent: true })
    }, 4000)
    return () => clearInterval(timer)
  }, [activeOrder, handleSyncOrder])

  const handleBuy = async (packageCode) => {
    setBusyCode(packageCode)
    setFeedback(null)
    try {
      const order = await createPaymentCheckout(packageCode)
      setActiveOrder(order)
      await loadAll()
      const saweriaUrl = order.saweria_url || pkgMeta.saweria_url
      if (saweriaUrl) {
        window.open(saweriaUrl, '_blank', 'noopener,noreferrer')
      }
      setFeedback({
        type: 'info',
        text: `Order ${order.order_id} dibuat. Salin kode pesanan & tempel di kolom Pesan Saweria saat melakukan pembayaran.`,
      })
    } catch (err) {
      setFeedback({ type: 'error', text: err.message })
    } finally {
      setBusyCode('')
    }
  }

  const activeSaweriaUrl = activeOrder?.saweria_url || pkgMeta.saweria_url

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#141413]/75 p-4 backdrop-blur-md"
      onClick={onClose}
    >
      <motion.div
        initial={{ opacity: 0, y: 24 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: 16 }}
        transition={{ duration: 0.45, ease: EASE }}
        className="max-h-[90vh] w-full max-w-3xl overflow-auto rounded-[12px] bg-[#f4efea] p-6 sm:p-10"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 border-b border-[#d6cdc2] pb-6">
          <div>
            <div className="text-[12.5px] text-[#5f5952]">
              Saldo saat ini:{' '}
              <strong className="text-[#141413]">
                {user?.token_balance?.toLocaleString('id-ID')} token
              </strong>
              {user?.is_pro_locked && user?.role !== 'admin' ? (
                <span className="ml-2 text-[#ff4f31]">· Mode Pro terkunci</span>
              ) : null}
            </div>
            <h3 className="font-editorial mt-2 text-[38px] leading-none text-[#141413]">
              Top-up <em className="italic">token</em>
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 text-[#5f5952] transition-colors hover:text-[#141413]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {feedback && (
          <div
            className={`mt-5 border-l-2 px-4 py-3 text-[13px] ${
              feedback.type === 'success'
                ? 'border-emerald-700 bg-emerald-700/8 text-emerald-900'
                : feedback.type === 'error'
                  ? 'border-[#ff4f31] bg-[#ff4f31]/8 text-[#b32d16]'
                  : 'border-[#141413] bg-[#e9e1d8] text-[#141413]'
            }`}
          >
            {feedback.text}
          </div>
        )}

        {/* Active Saweria Payment Instruction Card */}
        {activeOrder && (
          <div className="mt-5 rounded-xl border border-[#141413] bg-[#141413] p-5 text-[#f4efea]">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="text-[11.5px] font-semibold uppercase tracking-wider text-[#ff4f31]">
                  Menunggu Pembayaran Saweria
                </div>
                <div className="mt-1 text-[14px] text-[#d6cdc2]">
                  Transfer minimal{' '}
                  <strong className="text-[#faf7f4]">{formatRupiah(activeOrder.price)}</strong> untuk{' '}
                  <strong className="text-[#faf7f4]">
                    +{activeOrder.token_amount?.toLocaleString('id-ID')} token
                  </strong>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setActiveOrder(null)}
                className="text-[12px] text-[#8a8279] hover:text-[#f4efea]"
              >
                Tutup
              </button>
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#2c2926] bg-[#1e1d1b] px-4 py-3">
              <div>
                <div className="text-[11px] text-[#a79f95]">Wajib tulis di kolom Pesan Saweria:</div>
                <div className="mt-0.5 font-mono text-[20px] font-semibold tracking-wide text-[#faf7f4]">
                  {activeOrder.order_id}
                </div>
              </div>
              <button
                type="button"
                onClick={() => handleCopyCode(activeOrder.order_id)}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#f4efea] px-4 py-2 text-[12.5px] font-medium text-[#141413] transition-colors hover:bg-[#ff4f31] hover:text-[#f4efea]"
              >
                {copiedId === activeOrder.order_id ? (
                  <>
                    <Check className="h-3.5 w-3.5" />
                    <span>Tersalin</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    <span>Salin kode</span>
                  </>
                )}
              </button>
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-3">
              {activeSaweriaUrl ? (
                <a
                  href={activeSaweriaUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 rounded-full bg-[#ff4f31] px-5 py-2.5 text-[13px] font-medium text-[#faf7f4] transition-opacity hover:opacity-90"
                >
                  <span>Buka Saweria &amp; Bayar</span>
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </a>
              ) : (
                <span className="text-[12px] text-[#a79f95]">
                  Atur <code>SAWERIA_URL</code> di <code>.env</code> backend untuk tombol buka Saweria otomatis.
                </span>
              )}
              <button
                type="button"
                disabled={syncingOrder === activeOrder.order_id}
                onClick={() => handleSyncOrder(activeOrder.order_id)}
                className="inline-flex items-center gap-1.5 rounded-full border border-[#5f5952] px-4 py-2.5 text-[12.5px] font-medium text-[#f4efea] hover:border-[#f4efea]"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${syncingOrder === activeOrder.order_id ? 'animate-spin' : ''}`}
                />
                <span>Cek status sekarang</span>
              </button>
            </div>
          </div>
        )}

        {/* Underline Tabs */}
        <div className="mt-6 flex items-center gap-8 border-b border-[#d6cdc2]">
          {[
            { id: 'packages', label: 'Pilih paket' },
            { id: 'history', label: `Riwayat (${payments.length})` },
          ].map((t) => {
            const active = tab === t.id
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`relative pb-3 text-[13.5px] font-medium transition-colors ${
                  active ? 'text-[#141413]' : 'text-[#8a8279] hover:text-[#141413]'
                }`}
              >
                {t.label}
                {active && (
                  <motion.span
                    layoutId="topup-tab-line"
                    transition={{ duration: 0.35, ease: EASE }}
                    className="absolute inset-x-0 -bottom-[1px] h-[2px] bg-[#141413]"
                  />
                )}
              </button>
            )
          })}
        </div>

        {tab === 'packages' ? (
          <div className="mt-6">
            <div className="divide-y divide-[#d6cdc2] border-b border-[#141413]">
              {pkgMeta.packages.map((pkg) => (
                <div
                  key={pkg.code}
                  className="flex flex-col justify-between gap-4 py-6 sm:flex-row sm:items-center"
                >
                  <div>
                    <div className="font-editorial text-[32px] leading-none capitalize text-[#141413]">
                      {pkg.code}
                    </div>
                    <div className="mt-1.5 text-[13px] text-[#5f5952]">
                      +{pkg.tokens.toLocaleString('id-ID')} token · {pkg.estimated_pro_reports}×
                      laporan Pro
                    </div>
                  </div>

                  <div className="flex items-center gap-6">
                    <div className="tabular-nums-strict text-[22px] font-medium text-[#141413]">
                      {formatRupiah(pkg.price_idr)}
                    </div>
                    <button
                      type="button"
                      disabled={Boolean(busyCode)}
                      onClick={() => handleBuy(pkg.code)}
                      className="btn-sweep inline-flex items-center gap-2 rounded-full bg-[#141413] px-5 py-2.5 text-[13px] font-medium text-[#f4efea] disabled:opacity-50"
                    >
                      {busyCode === pkg.code ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <>
                          <span>Bayar via Saweria</span>
                          <ArrowUpRight className="h-3.5 w-3.5" />
                        </>
                      )}
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <div className="mt-5 text-[12px] text-[#5f5952]">
              Pembayaran otomatis via <strong>Saweria Webhook</strong> (QRIS, GoPay, OVO, DANA, LinkAja).
              Token masuk otomatis setelah pembayaran terkonfirmasi · Auto-refund jika pipeline gagal.
            </div>
          </div>
        ) : (
          <div className="mt-6 space-y-8">
            <div>
              <div className="mb-3 text-[12.5px] font-medium text-[#5f5952]">Riwayat Pembayaran</div>
              {payments.length === 0 ? (
                <div className="border-y border-[#d6cdc2] py-6 text-[13px] text-[#5f5952]">
                  Belum ada transaksi pembayaran.
                </div>
              ) : (
                <div className="divide-y divide-[#d6cdc2] border-y border-[#d6cdc2]">
                  {payments.map((tx) => {
                    const paid = isOrderPaid(tx.status)
                    const pending = isOrderPending(tx.status)
                    const payUrl = tx.snap_redirect_url || pkgMeta.saweria_url
                    return (
                      <div key={tx.order_id} className="flex flex-wrap items-center justify-between gap-3 py-4 text-[13px]">
                        <div>
                          <div className="flex items-center gap-2 font-medium text-[#141413]">
                            <span>{tx.order_id}</span>
                            {pending && (
                              <button
                                type="button"
                                onClick={() => handleCopyCode(tx.order_id)}
                                className="inline-flex items-center gap-1 rounded border border-[#d6cdc2] px-2 py-0.5 text-[11px] text-[#5f5952] hover:border-[#141413] hover:text-[#141413]"
                              >
                                {copiedId === tx.order_id ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                                <span>{copiedId === tx.order_id ? 'Disalin' : 'Salin'}</span>
                              </button>
                            )}
                          </div>
                          <div className="text-[#5f5952]">
                            {tx.package_name} · {formatRupiah(tx.gross_amount)}
                          </div>
                        </div>
                        <div className="flex items-center gap-3">
                          <span
                            className={`text-[12px] font-medium uppercase ${
                              paid
                                ? 'text-emerald-800'
                                : pending
                                  ? 'text-amber-800'
                                  : 'text-[#b32d16]'
                            }`}
                          >
                            {tx.status}
                          </span>
                          {pending && (
                            <>
                              {payUrl && (
                                <a
                                  href={payUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 rounded-full bg-[#141413] px-3 py-1 text-[11.5px] font-medium text-[#f4efea] hover:bg-[#ff4f31]"
                                >
                                  Bayar Saweria
                                </a>
                              )}
                              <button
                                type="button"
                                disabled={syncingOrder === tx.order_id}
                                onClick={() => handleSyncOrder(tx.order_id)}
                                className="inline-flex items-center gap-1 rounded-full border border-[#141413] px-3 py-1 text-[11.5px] font-medium text-[#141413] hover:bg-[#141413] hover:text-[#f4efea]"
                              >
                                <RefreshCw className={`h-3 w-3 ${syncingOrder === tx.order_id ? 'animate-spin' : ''}`} />
                                Cek status
                              </button>
                            </>
                          )}
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}
            </div>

            <div>
              <div className="mb-3 text-[12.5px] font-medium text-[#5f5952]">Mutasi saldo token</div>
              <div className="divide-y divide-[#d6cdc2] border-y border-[#d6cdc2]">
                {ledger.map((entry) => (
                  <div key={entry.id} className="flex items-center justify-between gap-3 py-3 text-[13px]">
                    <div>
                      <div className="text-[#141413]">{entry.reason}</div>
                      <div className="text-[11.5px] text-[#8a8279]">
                        {entry.created_at ? new Date(entry.created_at).toLocaleString('id-ID') : '-'}
                        {entry.gemini_tokens_used > 0 ? ` · Gemini ${entry.gemini_tokens_used} tok` : ''}
                      </div>
                    </div>
                    <div className="tabular-nums-strict text-right">
                      <div className={entry.change_amount >= 0 ? 'font-medium text-emerald-800' : 'font-medium text-[#ff4f31]'}>
                        {entry.change_amount >= 0 ? `+${entry.change_amount}` : entry.change_amount}
                      </div>
                      <div className="text-[11px] text-[#8a8279]">Sisa {entry.balance_after}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </motion.div>
    </motion.div>
  )
}
