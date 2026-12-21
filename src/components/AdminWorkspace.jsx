import { useCallback, useEffect, useMemo, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import {
  ArrowDownToLine,
  ArrowRight,
  CreditCard,
  Database,
  FileText,
  LayoutDashboard,
  Lock,
  LogOut,
  Menu,
  MessageSquare,
  RefreshCw,
  Search,
  Unlock,
  Users,
  X,
} from 'lucide-react'
import {
  adminAdjustUserTokens,
  adminUpdateUserRole,
  adminUpdateUserStatus,
  fetchAdminJobScraped,
  fetchAdminPayments,
  fetchAdminStats,
  fetchAdminUsers,
  fetchJobDetail,
  fetchJobHistory,
  resolvePdfUrl,
  syncPaymentOrder,
} from '../lib/api'
import BentoDashboard from './BentoDashboard'
import ScrapedDataModal from './ScrapedDataModal'

const EASE = [0.22, 1, 0.36, 1]

function formatRupiah(amount) {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(amount || 0)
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

const NAV_ITEMS = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'users', label: 'Pengguna & Token', icon: Users },
  { id: 'payments', label: 'Transaksi Midtrans', icon: CreditCard },
  { id: 'reports', label: 'Semua Laporan', icon: FileText },
]

export default function AdminWorkspace({ currentUser, onUserUpdated, onSwitchToChat, onLogout }) {
  const [page, setPage] = useState('overview')
  const [mobileOpen, setMobileOpen] = useState(false)
  const [stats, setStats] = useState(null)
  const [users, setUsers] = useState([])
  const [payments, setPayments] = useState([])
  const [jobs, setJobs] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [busyId, setBusyId] = useState(null)

  // Filters
  const [userSearch, setUserSearch] = useState('')
  const [userFilter, setUserFilter] = useState('all') // all | active | locked | admin
  const [payFilter, setPayFilter] = useState('all') // all | settlement | pending | failed
  const [jobFilter, setJobFilter] = useState('all') // all | pro | free

  // Custom token edit inline
  const [editingUserId, setEditingUserId] = useState(null)
  const [customBalance, setCustomBalance] = useState('')

  // Report preview modal & scraped data inspector
  const [previewJob, setPreviewJob] = useState(null)
  const [scrapedModalData, setScrapedModalData] = useState(null)
  const [jobOwnerFilter, setJobOwnerFilter] = useState(null) // { id, name } | null

  const loadAll = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const [s, u, p, j] = await Promise.all([
        fetchAdminStats(),
        fetchAdminUsers(),
        fetchAdminPayments(),
        fetchJobHistory(30),
      ])
      setStats(s)
      setUsers(u.users || [])
      setPayments(p.transactions || [])
      setJobs(j.jobs || [])
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    let active = true
    Promise.all([fetchAdminStats(), fetchAdminUsers(), fetchAdminPayments(), fetchJobHistory(30)])
      .then(([s, u, p, j]) => {
        if (!active) return
        setStats(s)
        setUsers(u.users || [])
        setPayments(p.transactions || [])
        setJobs(j.jobs || [])
      })
      .catch((err) => {
        if (active) setError(err.message)
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [])

  const regularUsers = useMemo(() => users.filter((u) => u.role === 'user'), [users])
  const unlockedRegularCount = useMemo(
    () => regularUsers.filter((u) => !u.is_pro_locked).length,
    [regularUsers]
  )
  const lockedRegularCount = useMemo(
    () => regularUsers.filter((u) => u.is_pro_locked).length,
    [regularUsers]
  )
  const settledPaymentsCount = useMemo(
    () => payments.filter((t) => t.status === 'settlement').length,
    [payments]
  )
  const pendingPaymentsCount = useMemo(
    () => payments.filter((t) => t.status === 'pending').length,
    [payments]
  )

  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase()
    return users.filter((u) => {
      if (q && !u.name.toLowerCase().includes(q) && !u.email.toLowerCase().includes(q)) return false
      if (userFilter === 'admin') return u.role === 'admin'
      if (userFilter === 'locked') return u.role === 'user' && u.is_pro_locked
      if (userFilter === 'active') return u.is_active && !u.is_pro_locked
      return true
    })
  }, [users, userSearch, userFilter])

  const filteredPayments = useMemo(() => {
    return payments.filter((t) => {
      if (payFilter === 'all') return true
      if (payFilter === 'failed') return !['settlement', 'pending'].includes(t.status)
      return t.status === payFilter
    })
  }, [payments, payFilter])

  const filteredJobs = useMemo(() => {
    return jobs.filter((j) => {
      if (jobFilter !== 'all' && j.access_mode !== jobFilter) return false
      if (jobOwnerFilter && j.user_id !== jobOwnerFilter.id) return false
      return true
    })
  }, [jobs, jobFilter, jobOwnerFilter])

  const handleTokenDelta = async (userId, delta) => {
    setBusyId(userId)
    try {
      const res = await adminAdjustUserTokens(userId, {
        change_amount: delta,
        reason: delta > 0 ? 'Penambahan manual oleh Admin' : 'Pengurangan manual oleh Admin',
      })
      if (userId === currentUser?.id && res.user) onUserUpdated(res.user)
      await loadAll()
    } catch (err) {
      setError(err.message)
    } finally {
      setBusyId(null)
    }
  }

  const handleSetBalance = async (userId) => {
    const val = Number(customBalance)
    if (Number.isNaN(val) || val < 0) return
    setBusyId(userId)
    try {
      await adminAdjustUserTokens(userId, {
        set_balance: Math.floor(val),
        reason: 'Penyesuaian saldo manual oleh Admin',
      })
      setEditingUserId(null)
      setCustomBalance('')
      await loadAll()
    } catch (err) {
      setError(err.message)
    } finally {
      setBusyId(null)
    }
  }

  const handleToggleRole = async (u) => {
    setBusyId(u.id)
    try {
      await adminUpdateUserRole(u.id, u.role === 'admin' ? 'user' : 'admin')
      await loadAll()
    } catch (err) {
      setError(err.message)
    } finally {
      setBusyId(null)
    }
  }

  const handleToggleStatus = async (u) => {
    setBusyId(u.id)
    try {
      await adminUpdateUserStatus(u.id, !u.is_active)
      await loadAll()
    } catch (err) {
      setError(err.message)
    } finally {
      setBusyId(null)
    }
  }

  const handleSyncPayment = async (orderId) => {
    setBusyId(orderId)
    try {
      await syncPaymentOrder(orderId)
      await loadAll()
    } catch (err) {
      setError(err.message)
    } finally {
      setBusyId(null)
    }
  }

  const handleOpenReport = async (jobId) => {
    try {
      const detail = await fetchJobDetail(jobId)
      setPreviewJob(detail)
    } catch (err) {
      setError(err.message)
    }
  }

  const handleOpenScraped = async (jobId) => {
    setBusyId(`scrape-${jobId}`)
    try {
      const data = await fetchAdminJobScraped(jobId)
      setScrapedModalData(data)
    } catch (err) {
      setError(err.message)
    } finally {
      setBusyId(null)
    }
  }

  const sidebarContent = (
    <div className="flex h-full flex-col bg-[#141413] text-[#f4efea]">
      <div className="flex items-center justify-between px-5 py-5">
        <div>
          <div className="text-[20px] font-semibold tracking-[-0.04em]">
            meridian<span className="text-[#ff4f31]">.</span>
          </div>
          <div className="text-[11px] text-[#8a8279]">Admin Console</div>
        </div>
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          className="rounded-lg p-1.5 text-[#8a8279] hover:text-[#f4efea] md:hidden"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <nav className="flex-1 space-y-1 px-3 py-2">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon
          const active = page === item.id
          const badge =
            item.id === 'users' && lockedRegularCount > 0
              ? lockedRegularCount
              : item.id === 'payments' && pendingPaymentsCount > 0
                ? pendingPaymentsCount
                : null
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setPage(item.id)
                setMobileOpen(false)
              }}
              className={`relative flex w-full items-center justify-between rounded-xl px-3.5 py-2.5 text-[13.5px] font-medium transition-colors ${
                active ? 'text-[#f4efea]' : 'text-[#9c9388] hover:bg-white/5 hover:text-[#f4efea]'
              }`}
            >
              {active && (
                <motion.span
                  layoutId="admin-nav-active"
                  transition={{ duration: 0.3, ease: EASE }}
                  className="absolute inset-0 rounded-xl bg-[#242220]"
                />
              )}
              <span className="relative z-10 flex items-center gap-3">
                <Icon className={`h-4 w-4 ${active ? 'text-[#ff4f31]' : ''}`} />
                {item.label}
              </span>
              {badge !== null && (
                <span className="relative z-10 rounded-full bg-[#ff4f31] px-2 py-0.5 text-[10.5px] font-semibold text-[#f4efea]">
                  {badge}
                </span>
              )}
            </button>
          )
        })}

        <div className="my-4 border-t border-[#2c2926]" />

        <button
          type="button"
          onClick={() => {
            setMobileOpen(false)
            onSwitchToChat()
          }}
          className="flex w-full items-center gap-3 rounded-xl border border-[#2c2926] px-3.5 py-2.5 text-[13px] font-medium text-[#d6cdc2] transition-colors hover:border-[#ff4f31] hover:text-[#f4efea]"
        >
          <MessageSquare className="h-4 w-4 text-[#ff4f31]" />
          <span>Uji Chatbot (∞)</span>
        </button>
      </nav>

      <div className="border-t border-[#2c2926] p-3">
        <div className="flex items-center justify-between gap-2 rounded-xl px-2 py-1.5">
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#ff4f31] text-[11px] font-semibold text-[#f4efea]">
              {getInitials(currentUser?.name)}
            </div>
            <div className="min-w-0">
              <div className="truncate text-[13px] font-medium leading-tight">
                {currentUser?.name}
              </div>
              <div className="truncate text-[11px] text-[#8a8279]">{currentUser?.email}</div>
            </div>
          </div>
          <button
            type="button"
            onClick={onLogout}
            className="rounded-lg p-1.5 text-[#8a8279] hover:bg-white/10 hover:text-[#f4efea]"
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
      {/* Desktop Obsidian Sidebar */}
      <aside className="hidden h-full w-[264px] shrink-0 md:block">{sidebarContent}</aside>

      {/* Mobile Drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex bg-[#141413]/60 backdrop-blur-xs md:hidden"
            onClick={() => setMobileOpen(false)}
          >
            <motion.aside
              initial={{ x: -270 }}
              animate={{ x: 0 }}
              exit={{ x: -270 }}
              transition={{ duration: 0.3, ease: EASE }}
              className="h-full w-[264px]"
              onClick={(e) => e.stopPropagation()}
            >
              {sidebarContent}
            </motion.aside>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-16 shrink-0 items-center justify-between border-b border-[#d6cdc2] bg-[#faf7f4] px-5 md:px-8">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="rounded-lg p-1.5 text-[#5f5952] hover:bg-[#ebe4dc] md:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div>
              <h1 className="text-[16px] font-semibold tracking-[-0.015em] text-[#141413]">
                {NAV_ITEMS.find((n) => n.id === page)?.label}
              </h1>
              <p className="text-[11.5px] text-[#6d665e]">
                {page === 'overview' && 'Ringkasan sistem, alur pengguna, dan pendapatan Midtrans'}
                {page === 'users' && 'Kelola role, saldo token, dan status kunci Mode Pro'}
                {page === 'payments' && 'Pantau dan sinkronkan transaksi Midtrans Snap'}
                {page === 'reports' && 'Inspeksi seluruh laporan riset yang dibuat pengguna'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={loadAll}
            className="inline-flex items-center gap-2 rounded-full border border-[#d6cdc2] bg-[#f4efea] px-4 py-1.5 text-[12.5px] font-medium text-[#141413] hover:border-[#141413]"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span className="hidden sm:inline">Muat ulang</span>
          </button>
        </header>

        <main className="flex-1 overflow-y-auto p-5 md:p-8">
          <div className="mx-auto max-w-[1160px]">
            {error && (
              <div className="mb-6 rounded-xl border border-[#ff4f31]/30 bg-[#ff4f31]/8 px-4 py-3 text-[13px] text-[#b32d16]">
                {error}
              </div>
            )}

            {/* OVERVIEW PAGE */}
            {page === 'overview' && (
              <div className="space-y-6">
                {/* KPI Cards */}
                <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
                  {[
                    {
                      label: 'Total Pengguna',
                      value: stats?.total_users ?? users.length,
                      sub: `${regularUsers.length} user · ${users.length - regularUsers.length} admin`,
                    },
                    {
                      label: 'Total Laporan',
                      value: stats?.total_jobs ?? jobs.length,
                      sub: `${stats?.pro_jobs ?? 0} Mode Pro`,
                    },
                    {
                      label: 'Token Gemini Aktual',
                      value: (stats?.total_gemini_tokens_used ?? 0).toLocaleString('id-ID'),
                      sub: 'Akumulasi usage_metadata',
                    },
                    {
                      label: 'Pendapatan Midtrans',
                      value: formatRupiah(stats?.total_revenue_idr ?? 0),
                      sub: `${settledPaymentsCount} transaksi lunas`,
                      accent: true,
                    },
                  ].map((card) => (
                    <div
                      key={card.label}
                      className="rounded-2xl border border-[#d6cdc2] bg-[#faf7f4] p-5"
                    >
                      <div className="text-[12px] font-medium text-[#5f5952]">{card.label}</div>
                      <div
                        className={`font-editorial tabular-nums-strict mt-2 text-[38px] leading-none ${
                          card.accent ? 'text-[#ff4f31]' : 'text-[#141413]'
                        }`}
                      >
                        {card.value}
                      </div>
                      <div className="mt-2 text-[11.5px] text-[#7a7268]">{card.sub}</div>
                    </div>
                  ))}
                </div>

                {/* Clear Visual User & Payment Flow Funnel */}
                <div className="rounded-2xl border border-[#d6cdc2] bg-[#faf7f4] p-6">
                  <div className="mb-1 text-[14px] font-semibold text-[#141413]">
                    Alur Pengguna &amp; Monetisasi Token
                  </div>
                  <p className="mb-6 text-[12.5px] text-[#5f5952]">
                    Pantau perjalanan akun standar dari pendaftaran (bonus 50 token) hingga top-up
                    Midtrans saat kuota Pro habis.
                  </p>

                  <div className="grid grid-cols-1 items-center gap-3 md:grid-cols-7">
                    {[
                      {
                        step: '1. Daftar',
                        count: regularUsers.length,
                        desc: 'Default role: user (+50 token)',
                        action: () => {
                          setUserFilter('all')
                          setPage('users')
                        },
                      },
                      {
                        step: '2. Pro Aktif',
                        count: unlockedRegularCount,
                        desc: 'Saldo ≥ 15 token (min. Pro)',
                        action: () => {
                          setUserFilter('active')
                          setPage('users')
                        },
                      },
                      {
                        step: '3. Pro Terkunci',
                        count: lockedRegularCount,
                        desc: 'Butuh top-up Midtrans',
                        warn: lockedRegularCount > 0,
                        action: () => {
                          setUserFilter('locked')
                          setPage('users')
                        },
                      },
                      {
                        step: '4. Top-Up Lunas',
                        count: settledPaymentsCount,
                        desc: `${pendingPaymentsCount} menunggu bayar`,
                        action: () => {
                          setPayFilter('settlement')
                          setPage('payments')
                        },
                      },
                    ].map((node, idx, arr) => (
                      <div key={node.step} className="contents">
                        <button
                          type="button"
                          onClick={node.action}
                          className={`rounded-xl border p-4 text-left transition-colors ${
                            node.warn
                              ? 'border-[#ff4f31]/40 bg-[#ff4f31]/8 hover:border-[#ff4f31]'
                              : 'border-[#d6cdc2] bg-[#f4efea] hover:border-[#141413]'
                          }`}
                        >
                          <div className="text-[11.5px] font-medium text-[#5f5952]">{node.step}</div>
                          <div
                            className={`font-editorial tabular-nums-strict mt-1 text-[34px] leading-none ${
                              node.warn ? 'text-[#ff4f31]' : 'text-[#141413]'
                            }`}
                          >
                            {node.count}
                          </div>
                          <div className="mt-1 text-[11px] text-[#6d665e]">{node.desc}</div>
                        </button>
                        {idx < arr.length - 1 && (
                          <div className="hidden justify-center text-[#9c9388] md:flex">
                            <ArrowRight className="h-4 w-4" />
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>

                {/* Quick 2-Col Snapshot */}
                <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                  <div className="rounded-2xl border border-[#d6cdc2] bg-[#faf7f4] p-5">
                    <div className="mb-4 flex items-center justify-between">
                      <span className="text-[14px] font-semibold">Transaksi Terbaru</span>
                      <button
                        type="button"
                        onClick={() => setPage('payments')}
                        className="text-[12px] font-medium text-[#ff4f31] hover:underline"
                      >
                        Lihat semua →
                      </button>
                    </div>
                    {payments.length === 0 ? (
                      <div className="py-6 text-center text-[13px] text-[#7a7268]">
                        Belum ada transaksi Midtrans.
                      </div>
                    ) : (
                      <div className="divide-y divide-[#ebe4dc]">
                        {payments.slice(0, 5).map((tx) => (
                          <div key={tx.order_id} className="flex items-center justify-between gap-3 py-3 text-[13px]">
                            <div className="min-w-0">
                              <div className="truncate font-medium">{tx.user_email}</div>
                              <div className="text-[11.5px] text-[#7a7268]">
                                {tx.package_name} · {tx.order_id}
                              </div>
                            </div>
                            <div className="shrink-0 text-right">
                              <div className="tabular-nums-strict font-medium">
                                {formatRupiah(tx.gross_amount)}
                              </div>
                              <span
                                className={`text-[11px] font-medium ${
                                  tx.status === 'settlement' ? 'text-emerald-700' : 'text-amber-700'
                                }`}
                              >
                                {tx.status}
                              </span>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="rounded-2xl border border-[#d6cdc2] bg-[#faf7f4] p-5">
                    <div className="mb-4 flex items-center justify-between">
                      <span className="text-[14px] font-semibold">Laporan Terbaru</span>
                      <button
                        type="button"
                        onClick={() => setPage('reports')}
                        className="text-[12px] font-medium text-[#ff4f31] hover:underline"
                      >
                        Lihat semua →
                      </button>
                    </div>
                    {jobs.length === 0 ? (
                      <div className="py-6 text-center text-[13px] text-[#7a7268]">
                        Belum ada laporan.
                      </div>
                    ) : (
                      <div className="divide-y divide-[#ebe4dc]">
                        {jobs.slice(0, 5).map((j) => (
                          <button
                            key={j.job_id}
                            type="button"
                            onClick={() => handleOpenReport(j.job_id)}
                            className="flex w-full items-center justify-between gap-3 py-3 text-left text-[13px] hover:opacity-75"
                          >
                            <div className="min-w-0">
                              <div className="truncate font-medium">{j.headline || j.query}</div>
                              <div className="text-[11.5px] text-[#7a7268]">
                                {j.access_mode === 'pro' ? 'Mode Pro' : 'Mode Gratis'} ·{' '}
                                {j.prediction_method}
                              </div>
                            </div>
                            <span className="shrink-0 text-[11.5px] text-[#5f5952]">Buka →</span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* USERS & TOKENS PAGE */}
            {page === 'users' && (
              <div className="rounded-2xl border border-[#d6cdc2] bg-[#faf7f4]">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#e2d9cf] p-4">
                  <div className="relative min-w-[220px] flex-1 max-w-sm">
                    <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8a8279]" />
                    <input
                      type="text"
                      value={userSearch}
                      onChange={(e) => setUserSearch(e.target.value)}
                      placeholder="Cari nama atau email…"
                      className="w-full rounded-full border border-[#d6cdc2] bg-[#f4efea] py-2 pl-9 pr-4 text-[13px] text-[#141413] placeholder:text-[#8a8279] focus:border-[#141413] focus:outline-none"
                    />
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {[
                      { id: 'all', label: 'Semua' },
                      { id: 'active', label: 'Pro Aktif' },
                      { id: 'locked', label: `Terkunci (${lockedRegularCount})` },
                      { id: 'admin', label: 'Admin' },
                    ].map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => setUserFilter(f.id)}
                        className={`rounded-full px-3.5 py-1.5 text-[12px] font-medium transition-colors ${
                          userFilter === f.id
                            ? 'bg-[#141413] text-[#f4efea]'
                            : 'bg-[#f4efea] text-[#5f5952] hover:text-[#141413]'
                        }`}
                      >
                        {f.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full min-w-[780px] text-left text-[13px]">
                    <thead className="border-b border-[#e2d9cf] bg-[#f4efea]/60 text-[11.5px] font-medium text-[#5f5952]">
                      <tr>
                        <th className="px-5 py-3">Pengguna</th>
                        <th className="px-4 py-3">Role</th>
                        <th className="px-4 py-3">Saldo Token</th>
                        <th className="px-4 py-3">Status Pro</th>
                        <th className="px-4 py-3">Laporan</th>
                        <th className="px-5 py-3 text-right">Kelola Token &amp; Akun</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#ebe4dc]">
                      {filteredUsers.map((u) => (
                        <tr key={u.id} className={!u.is_active ? 'opacity-50' : ''}>
                          <td className="px-5 py-3.5">
                            <div className="flex items-center gap-3">
                              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#141413] text-[11px] font-semibold text-[#f4efea]">
                                {getInitials(u.name)}
                              </div>
                              <div>
                                <div className="font-medium text-[#141413]">{u.name}</div>
                                <div className="text-[11.5px] text-[#6d665e]">{u.email}</div>
                              </div>
                            </div>
                          </td>
                          <td className="px-4 py-3.5">
                            <button
                              type="button"
                              disabled={busyId === u.id || u.id === currentUser?.id}
                              onClick={() => handleToggleRole(u)}
                              className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium capitalize ${
                                u.role === 'admin'
                                  ? 'bg-[#141413] text-[#f4efea]'
                                  : 'border border-[#d6cdc2] bg-[#f4efea] text-[#141413] hover:border-[#141413]'
                              }`}
                              title="Klik untuk ubah role"
                            >
                              {u.role}
                            </button>
                          </td>
                          <td className="px-4 py-3.5">
                            {u.role === 'admin' ? (
                              <span className="font-medium text-[#141413]">∞ Unlimited</span>
                            ) : editingUserId === u.id ? (
                              <div className="flex items-center gap-1.5">
                                <input
                                  type="number"
                                  min={0}
                                  value={customBalance}
                                  onChange={(e) => setCustomBalance(e.target.value)}
                                  className="w-20 rounded-lg border border-[#141413] bg-white px-2 py-1 text-[12px]"
                                />
                                <button
                                  type="button"
                                  onClick={() => handleSetBalance(u.id)}
                                  className="rounded-lg bg-[#141413] px-2 py-1 text-[11px] text-white"
                                >
                                  Simpan
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setEditingUserId(null)}
                                  className="text-[11px] text-[#6d665e]"
                                >
                                  Batal
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingUserId(u.id)
                                  setCustomBalance(String(u.token_balance))
                                }}
                                className="tabular-nums-strict font-semibold text-[#141413] underline-offset-2 hover:underline"
                                title="Klik untuk atur saldo langsung"
                              >
                                {u.token_balance.toLocaleString('id-ID')} token
                              </button>
                            )}
                          </td>
                          <td className="px-4 py-3.5">
                            {u.is_pro_locked ? (
                              <span className="inline-flex items-center gap-1 rounded-full bg-[#ff4f31]/12 px-2.5 py-0.5 text-[11px] font-medium text-[#ff4f31]">
                                <Lock className="h-3 w-3" /> Terkunci
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-700/10 px-2.5 py-0.5 text-[11px] font-medium text-emerald-800">
                                <Unlock className="h-3 w-3" /> Aktif
                              </span>
                            )}
                          </td>
                          <td className="tabular-nums-strict px-4 py-3.5 text-[#5f5952]">
                            {u.job_count > 0 ? (
                              <button
                                type="button"
                                onClick={() => {
                                  setJobOwnerFilter({ id: u.id, name: u.name })
                                  setJobFilter('all')
                                  setPage('reports')
                                }}
                                className="font-medium text-[#141413] underline-offset-2 hover:text-[#ff4f31] hover:underline"
                                title="Lihat riwayat laporan & data scraping user ini"
                              >
                                {u.job_count} laporan →
                              </button>
                            ) : (
                              '0'
                            )}
                          </td>
                          <td className="px-5 py-3.5 text-right">
                            <div className="inline-flex items-center gap-1.5 text-[11.5px] font-medium">
                              {u.role !== 'admin' && (
                                <>
                                  <button
                                    type="button"
                                    disabled={busyId === u.id}
                                    onClick={() => handleTokenDelta(u.id, 100)}
                                    className="rounded-full bg-[#141413] px-2.5 py-1 text-[#f4efea] hover:bg-[#ff4f31]"
                                  >
                                    +100
                                  </button>
                                  <button
                                    type="button"
                                    disabled={busyId === u.id}
                                    onClick={() => handleTokenDelta(u.id, -25)}
                                    className="rounded-full border border-[#d6cdc2] bg-[#f4efea] px-2.5 py-1 text-[#141413] hover:border-[#141413]"
                                  >
                                    -25
                                  </button>
                                </>
                              )}
                              {u.id !== currentUser?.id && (
                                <button
                                  type="button"
                                  disabled={busyId === u.id}
                                  onClick={() => handleToggleStatus(u)}
                                  className="rounded-full border border-[#d6cdc2] px-2.5 py-1 text-[#5f5952] hover:border-[#141413] hover:text-[#141413]"
                                >
                                  {u.is_active ? 'Nonaktifkan' : 'Aktifkan'}
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* PAYMENTS PAGE */}
            {page === 'payments' && (
              <div className="rounded-2xl border border-[#d6cdc2] bg-[#faf7f4]">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#e2d9cf] p-4">
                  <div className="flex flex-wrap gap-1.5">
                    {[
                      { id: 'all', label: `Semua (${payments.length})` },
                      { id: 'settlement', label: `Lunas (${settledPaymentsCount})` },
                      { id: 'pending', label: `Pending (${pendingPaymentsCount})` },
                      { id: 'failed', label: 'Gagal' },
                    ].map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => setPayFilter(f.id)}
                        className={`rounded-full px-3.5 py-1.5 text-[12px] font-medium ${
                          payFilter === f.id
                            ? 'bg-[#141413] text-[#f4efea]'
                            : 'bg-[#f4efea] text-[#5f5952] hover:text-[#141413]'
                        }`}
                      >
                        {f.label}
                      </button>
                    ))}
                  </div>
                  <div className="text-[13px] font-semibold text-[#141413]">
                    Total Lunas: {formatRupiah(stats?.total_revenue_idr ?? 0)}
                  </div>
                </div>

                {filteredPayments.length === 0 ? (
                  <div className="p-10 text-center text-[13px] text-[#7a7268]">
                    Tidak ada transaksi pada filter ini.
                  </div>
                ) : (
                  <div className="divide-y divide-[#ebe4dc]">
                    {filteredPayments.map((tx) => (
                      <div
                        key={tx.order_id}
                        className="flex flex-wrap items-center justify-between gap-4 px-5 py-4 text-[13px]"
                      >
                        <div>
                          <div className="font-semibold text-[#141413]">{tx.order_id}</div>
                          <div className="text-[12px] text-[#5f5952]">
                            {tx.user_email} · {tx.package_name} (+{tx.tokens_amount} token)
                            {tx.payment_type ? ` · ${tx.payment_type}` : ''}
                          </div>
                        </div>
                        <div className="flex items-center gap-3">
                          <div className="tabular-nums-strict font-semibold">
                            {formatRupiah(tx.gross_amount)}
                          </div>
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                              tx.status === 'settlement'
                                ? 'bg-emerald-700/10 text-emerald-800'
                                : tx.status === 'pending'
                                  ? 'bg-amber-700/12 text-amber-800'
                                  : 'bg-[#ff4f31]/12 text-[#b32d16]'
                            }`}
                          >
                            {tx.status}
                          </span>
                          {tx.status === 'pending' && (
                            <button
                              type="button"
                              disabled={busyId === tx.order_id}
                              onClick={() => handleSyncPayment(tx.order_id)}
                              className="inline-flex items-center gap-1 rounded-full border border-[#141413] px-3 py-1 text-[11px] font-medium hover:bg-[#141413] hover:text-[#f4efea]"
                            >
                              <RefreshCw
                                className={`h-3 w-3 ${busyId === tx.order_id ? 'animate-spin' : ''}`}
                              />
                              Cek status
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* REPORTS PAGE */}
            {page === 'reports' && (
              <div className="rounded-2xl border border-[#d6cdc2] bg-[#faf7f4]">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#e2d9cf] p-4">
                  <div className="flex flex-wrap gap-1.5">
                    {[
                      { id: 'all', label: `Semua (${filteredJobs.length})` },
                      { id: 'pro', label: 'Mode Pro' },
                      { id: 'free', label: 'Mode Gratis' },
                    ].map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => setJobFilter(f.id)}
                        className={`rounded-full px-3.5 py-1.5 text-[12px] font-medium ${
                          jobFilter === f.id
                            ? 'bg-[#141413] text-[#f4efea]'
                            : 'bg-[#f4efea] text-[#5f5952] hover:text-[#141413]'
                        }`}
                      >
                        {f.label}
                      </button>
                    ))}
                  </div>
                  {jobOwnerFilter && (
                    <button
                      type="button"
                      onClick={() => setJobOwnerFilter(null)}
                      className="inline-flex items-center gap-1.5 rounded-full bg-[#ff4f31]/12 px-3 py-1 text-[11.5px] font-medium text-[#ff4f31] hover:bg-[#ff4f31]/20"
                    >
                      <span>User: {jobOwnerFilter.name}</span>
                      <X className="h-3 w-3" />
                    </button>
                  )}
                </div>

                {filteredJobs.length === 0 ? (
                  <div className="p-10 text-center text-[13px] text-[#7a7268]">
                    Belum ada laporan pada filter ini.
                  </div>
                ) : (
                  <div className="divide-y divide-[#ebe4dc]">
                    {filteredJobs.map((j) => (
                      <div
                        key={j.job_id}
                        className="flex flex-wrap items-center justify-between gap-4 px-5 py-4 text-[13px]"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="truncate font-semibold text-[#141413]">
                            {j.headline || j.query}
                          </div>
                          <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[12px] text-[#5f5952]">
                            <span className="font-medium text-[#141413]">
                              {j.owner_name || 'User'} ({j.owner_email || '-'})
                            </span>
                            <span>·</span>
                            <span className={j.access_mode === 'pro' ? 'text-[#ff4f31]' : ''}>
                              {j.access_mode === 'pro' ? 'Mode Pro' : 'Mode Gratis'}
                            </span>
                            <span>·</span>
                            <span>{j.prediction_method}</span>
                            <span>·</span>
                            <span>
                              {j.raw_count ?? 0} raw / {j.clean_count ?? 0} clean
                            </span>
                            {j.gemini_tokens_used > 0 && (
                              <>
                                <span>·</span>
                                <span>{j.gemini_tokens_used} tok Gemini</span>
                              </>
                            )}
                          </div>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            disabled={busyId === `scrape-${j.job_id}`}
                            onClick={() => handleOpenScraped(j.job_id)}
                            className="inline-flex items-center gap-1 rounded-full border border-[#141413] bg-[#f4efea] px-3 py-1.5 text-[11.5px] font-medium text-[#141413] hover:bg-[#141413] hover:text-[#f4efea]"
                          >
                            <Database className="h-3.5 w-3.5" />
                            Data Scraping
                          </button>
                          {j.has_pdf && (
                            <a
                              href={resolvePdfUrl(`/api/reports/${j.job_id}/pdf`)}
                              download
                              className="inline-flex items-center gap-1 rounded-full border border-[#d6cdc2] px-3 py-1.5 text-[11.5px] font-medium hover:border-[#141413]"
                            >
                              <ArrowDownToLine className="h-3.5 w-3.5" />
                              PDF
                            </a>
                          )}
                          <button
                            type="button"
                            onClick={() => handleOpenReport(j.job_id)}
                            className="rounded-full bg-[#141413] px-3.5 py-1.5 text-[11.5px] font-medium text-[#f4efea] hover:bg-[#ff4f31]"
                          >
                            Inspeksi
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </main>
      </div>

      {/* Scraped Data Inspector Modal */}
      <AnimatePresence>
        {scrapedModalData && (
          <ScrapedDataModal
            data={scrapedModalData}
            onClose={() => setScrapedModalData(null)}
          />
        )}
      </AnimatePresence>

      {/* Report Preview Modal */}
      <AnimatePresence>
        {previewJob && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-[#141413]/70 p-4 backdrop-blur-xs"
            onClick={() => setPreviewJob(null)}
          >
            <motion.div
              initial={{ y: 20, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 12, opacity: 0 }}
              transition={{ duration: 0.3, ease: EASE }}
              className="max-h-[90vh] w-full max-w-4xl overflow-y-auto rounded-2xl bg-[#f4efea] p-5"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="mb-3 flex items-center justify-between">
                <span className="text-[12.5px] font-medium text-[#5f5952]">
                  Inspeksi Laporan · {previewJob.job_id}
                </span>
                <button
                  type="button"
                  onClick={() => setPreviewJob(null)}
                  className="rounded-full bg-[#141413] p-1.5 text-[#f4efea] hover:bg-[#ff4f31]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <BentoDashboard jobData={previewJob} embedded />
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
