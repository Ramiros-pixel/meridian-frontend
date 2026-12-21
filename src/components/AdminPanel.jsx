import { useCallback, useEffect, useState } from 'react'
import { RefreshCw } from 'lucide-react'
import {
  adminAdjustUserTokens,
  adminUpdateUserRole,
  adminUpdateUserStatus,
  fetchAdminPayments,
  fetchAdminStats,
  fetchAdminUsers,
} from '../lib/api'

function formatRupiah(amount) {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(amount || 0)
}

export default function AdminPanel({ currentUser, onUserUpdated }) {
  const [stats, setStats] = useState(null)
  const [users, setUsers] = useState([])
  const [payments, setPayments] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [busyId, setBusyId] = useState(null)

  const loadAdminData = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const [s, u, p] = await Promise.all([
        fetchAdminStats(),
        fetchAdminUsers(),
        fetchAdminPayments(),
      ])
      setStats(s)
      setUsers(u.users || [])
      setPayments(p.transactions || [])
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    let active = true
    Promise.all([fetchAdminStats(), fetchAdminUsers(), fetchAdminPayments()])
      .then(([s, u, p]) => {
        if (!active) return
        setStats(s)
        setUsers(u.users || [])
        setPayments(p.transactions || [])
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

  const handleTokenDelta = async (userId, delta) => {
    setBusyId(userId)
    try {
      const res = await adminAdjustUserTokens(userId, {
        change_amount: delta,
        reason: delta > 0 ? 'Penambahan manual oleh Admin' : 'Pengurangan manual oleh Admin',
      })
      if (userId === currentUser?.id && res.user) onUserUpdated(res.user)
      await loadAdminData()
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
      await loadAdminData()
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
      await loadAdminData()
    } catch (err) {
      setError(err.message)
    } finally {
      setBusyId(null)
    }
  }

  return (
    <section
      id="admin"
      className="mx-auto max-w-[1440px] border-t border-[#141413] px-6 py-20 md:px-14 md:py-24"
    >
      <div className="mb-10 flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="text-[12.5px] text-[#ff4f31]">Panel Admin</div>
          <h2 className="font-editorial mt-2 text-[40px] leading-none text-[#141413] sm:text-[48px]">
            Pengguna, token &amp; <em className="italic">transaksi</em>
          </h2>
        </div>
        <button
          type="button"
          onClick={loadAdminData}
          className="inline-flex items-center gap-2 rounded-full border border-[#141413] px-4 py-2 text-[12.5px] font-medium text-[#141413] hover:bg-[#141413] hover:text-[#f4efea]"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          Muat ulang
        </button>
      </div>

      {error && (
        <div className="mb-6 border-l-2 border-[#ff4f31] bg-[#ff4f31]/8 px-4 py-3 text-[13px] text-[#b32d16]">
          {error}
        </div>
      )}

      {stats && (
        <div className="mb-14 grid grid-cols-2 gap-8 border-y border-[#d6cdc2] py-8 lg:grid-cols-5">
          {[
            { label: 'Total user', value: stats.total_users },
            { label: 'Pro terkunci', value: stats.locked_pro_users, accent: stats.locked_pro_users > 0 },
            { label: 'Total laporan', value: `${stats.total_jobs} (${stats.pro_jobs} Pro)` },
            { label: 'Token Gemini aktual', value: stats.total_gemini_tokens_used.toLocaleString('id-ID') },
            { label: 'Pendapatan Midtrans', value: formatRupiah(stats.total_revenue_idr) },
          ].map((item) => (
            <div key={item.label}>
              <div className="text-[12px] text-[#5f5952]">{item.label}</div>
              <div
                className={`font-editorial tabular-nums-strict mt-2 text-[36px] leading-none ${
                  item.accent ? 'text-[#ff4f31]' : 'text-[#141413]'
                }`}
              >
                {item.value}
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="mb-14 overflow-x-auto">
        <div className="mb-3 text-[13px] font-medium text-[#5f5952]">Daftar akun ({users.length})</div>
        <table className="w-full min-w-[760px] border-t border-[#141413] text-left text-[13.5px]">
          <thead className="border-b border-[#d6cdc2] text-[12px] text-[#5f5952]">
            <tr>
              <th className="py-3.5 pr-4 font-medium">Pengguna</th>
              <th className="px-4 py-3.5 font-medium">Role</th>
              <th className="px-4 py-3.5 font-medium">Saldo token</th>
              <th className="px-4 py-3.5 font-medium">Status Pro</th>
              <th className="px-4 py-3.5 font-medium">Laporan</th>
              <th className="py-3.5 pl-4 text-right font-medium">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#d6cdc2]">
            {users.map((u) => (
              <tr key={u.id} className={!u.is_active ? 'opacity-50' : ''}>
                <td className="py-4 pr-4">
                  <div className="font-medium text-[#141413]">{u.name}</div>
                  <div className="text-[12px] text-[#5f5952]">{u.email}</div>
                </td>
                <td className="px-4 py-4">
                  <button
                    type="button"
                    disabled={busyId === u.id || u.id === currentUser?.id}
                    onClick={() => handleToggleRole(u)}
                    className="editorial-link capitalize text-[#141413] disabled:opacity-50"
                  >
                    {u.role}
                  </button>
                </td>
                <td className="tabular-nums-strict px-4 py-4 font-medium text-[#141413]">
                  {u.role === 'admin' ? '∞' : u.token_balance.toLocaleString('id-ID')}
                </td>
                <td className="px-4 py-4">
                  <span className={u.is_pro_locked ? 'text-[#ff4f31]' : 'text-emerald-800'}>
                    {u.is_pro_locked ? 'Terkunci' : 'Aktif'}
                  </span>
                </td>
                <td className="tabular-nums-strict px-4 py-4 text-[#5f5952]">{u.job_count}</td>
                <td className="py-4 pl-4 text-right">
                  <div className="inline-flex items-center gap-3 text-[12px] font-medium">
                    {u.role !== 'admin' && (
                      <>
                        <button
                          type="button"
                          disabled={busyId === u.id}
                          onClick={() => handleTokenDelta(u.id, 100)}
                          className="rounded-full bg-[#141413] px-3 py-1 text-[#f4efea] hover:bg-[#ff4f31]"
                        >
                          +100
                        </button>
                        <button
                          type="button"
                          disabled={busyId === u.id}
                          onClick={() => handleTokenDelta(u.id, -25)}
                          className="rounded-full border border-[#c5bbb0] px-3 py-1 text-[#141413] hover:border-[#141413]"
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
                        className="editorial-link text-[#5f5952] hover:text-[#141413]"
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

      <div>
        <div className="mb-3 text-[13px] font-medium text-[#5f5952]">
          Transaksi Midtrans terbaru ({payments.length})
        </div>
        {payments.length === 0 ? (
          <div className="border-y border-[#d6cdc2] py-6 text-[13px] text-[#5f5952]">
            Belum ada transaksi.
          </div>
        ) : (
          <div className="divide-y divide-[#d6cdc2] border-y border-[#d6cdc2]">
            {payments.slice(0, 10).map((tx) => (
              <div key={tx.order_id} className="flex flex-wrap items-center justify-between gap-3 py-4 text-[13px]">
                <div>
                  <span className="font-medium text-[#141413]">{tx.order_id}</span>
                  <span className="mx-2 text-[#8a8279]">·</span>
                  <span className="text-[#5f5952]">{tx.user_email}</span>
                  <span className="mx-2 text-[#8a8279]">·</span>
                  <span className="text-[#141413]">{tx.package_name}</span>
                </div>
                <div className="tabular-nums-strict flex items-center gap-4">
                  <span className="font-medium">{formatRupiah(tx.gross_amount)}</span>
                  <span className={tx.status === 'settlement' ? 'text-emerald-800' : 'text-amber-800'}>
                    {tx.status}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  )
}
