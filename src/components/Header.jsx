import { motion } from 'motion/react'
import { Lock, LogOut } from 'lucide-react'

const EASE = [0.22, 1, 0.36, 1]

export default function Header({ user, activeSection, onNavigate, onOpenTopUp, onLogout }) {
  const isAdmin = user?.role === 'admin'
  const isLocked = Boolean(user?.is_pro_locked && !isAdmin)

  const navItems = [
    { id: 'analyze', label: 'Analisis' },
    { id: 'dashboard', label: 'Laporan' },
    { id: 'history', label: 'Riwayat' },
    ...(isAdmin ? [{ id: 'admin', label: 'Admin' }] : []),
  ]

  return (
    <header className="sticky top-0 z-40 border-b border-[#d6cdc2] bg-[#f4efea]/92 backdrop-blur-md">
      <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-4 px-6 py-4 md:px-14">
        <button
          type="button"
          onClick={() => onNavigate('analyze')}
          className="text-[20px] font-semibold tracking-[-0.04em] text-[#141413]"
        >
          meridian<span className="text-[#ff4f31]">.</span>
        </button>

        {/* Quiet navigation links with Motion layoutId underline */}
        <nav className="hidden items-center gap-9 md:flex">
          {navItems.map((item) => {
            const active = activeSection === item.id
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                className={`relative py-1 text-[13.5px] font-medium transition-colors ${
                  active ? 'text-[#141413]' : 'text-[#5f5952] hover:text-[#141413]'
                }`}
              >
                {item.label}
                {active && (
                  <motion.span
                    layoutId="workspace-nav-underline"
                    transition={{ duration: 0.4, ease: EASE }}
                    className="absolute inset-x-0 -bottom-[17px] h-[1.5px] bg-[#141413]"
                  />
                )}
              </button>
            )
          })}
        </nav>

        <div className="flex items-center gap-4">
          {isAdmin ? (
            <button
              type="button"
              onClick={() => onNavigate('admin')}
              className="rounded-full border border-[#141413] px-4 py-1.5 text-[12.5px] font-medium text-[#141413] transition-colors hover:bg-[#141413] hover:text-[#f4efea]"
            >
              Admin · ∞
            </button>
          ) : (
            <button
              type="button"
              onClick={onOpenTopUp}
              data-cursor="Top-Up"
              className={`inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-[12.5px] font-medium transition-colors ${
                isLocked
                  ? 'bg-[#ff4f31] text-[#f4efea] hover:bg-[#141413]'
                  : 'border border-[#141413] text-[#141413] hover:bg-[#141413] hover:text-[#f4efea]'
              }`}
            >
              {isLocked && <Lock className="h-3 w-3" />}
              <span className="tabular-nums-strict">
                {isLocked ? `Pro terkunci · ${user?.token_balance ?? 0}` : `${user?.token_balance ?? 0} token`}
              </span>
            </button>
          )}

          <div className="hidden text-right lg:block">
            <div className="text-[13px] font-medium leading-tight text-[#141413]">{user?.name}</div>
          </div>

          <button
            type="button"
            onClick={onLogout}
            className="p-2 text-[#5f5952] transition-colors hover:text-[#141413]"
            title="Keluar"
            aria-label="Keluar"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </div>
    </header>
  )
}
