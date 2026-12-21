import { useState } from 'react'
import { motion } from 'motion/react'
import { ArrowLeft, ArrowUpRight, Loader2 } from 'lucide-react'
import { loginAccount, registerAccount } from '../lib/api'

const EASE = [0.22, 1, 0.36, 1]

export default function AuthModal({ initialMode = 'login', onClose, onSuccess }) {
  const [mode, setMode] = useState(initialMode)
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setLoading(true)
    try {
      const res =
        mode === 'register'
          ? await registerAccount({ name: name.trim(), email: email.trim(), password })
          : await loginAccount({ email: email.trim(), password })
      onSuccess(res.token, res.user)
    } catch (err) {
      setError(err.message || 'Gagal melakukan autentikasi.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.35, ease: EASE }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#141413]/75 p-4 backdrop-blur-md"
      onClick={onClose}
    >
      <motion.div
        initial={{ opacity: 0, y: 28, scale: 0.985 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 18, scale: 0.985 }}
        transition={{ duration: 0.5, ease: EASE }}
        onClick={(e) => e.stopPropagation()}
        className="grid max-h-[94vh] w-full max-w-5xl grid-cols-1 overflow-auto rounded-[12px] bg-[#f4efea] lg:grid-cols-12"
      >
        {/* Left Obsidian Editorial Column */}
        <div className="hidden flex-col justify-between bg-[#141413] p-12 text-[#f4efea] lg:col-span-5 lg:flex">
          <div>
            <button
              type="button"
              onClick={onClose}
              className="editorial-link inline-flex items-center gap-2 text-[12.5px] text-[#a79f95] hover:text-[#f4efea]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Kembali ke beranda</span>
            </button>

            <div className="mt-14 text-[20px] font-semibold tracking-[-0.04em]">
              meridian<span className="text-[#ff4f31]">.</span>
            </div>

            <h2 className="font-editorial mt-6 text-[42px] leading-[1.06] tracking-[-0.015em]">
              Riset pasar yang <em className="italic text-[#ff4f31]">tenang</em> dan presisi.
            </h2>
            <p className="mt-5 text-[14px] leading-[1.7] text-[#a79f95]">
              Satu tempat untuk mengolah berita terbaru, tren pencarian, peramalan statistik, dan
              laporan rekomendasi bisnis Anda.
            </p>
          </div>

          <div className="space-y-2.5 border-t border-[#2c2926] pt-6 text-[12.5px] text-[#a79f95]">
            <div>Role default akun baru: user</div>
            <div>Bonus awal: 50 token (2× laporan Mode Pro)</div>
            <div>Mode Gratis tetap bisa digunakan tanpa batas</div>
          </div>
        </div>

        {/* Right Warm Paper Form Column */}
        <div className="flex flex-col justify-center p-8 sm:p-14 lg:col-span-7">
          <button
            type="button"
            onClick={onClose}
            className="mb-8 inline-flex w-fit items-center gap-1.5 text-[12.5px] text-[#5f5952] lg:hidden"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Kembali
          </button>

          {/* Underline Tab Switcher with Motion layoutId */}
          <div className="mb-10 flex items-center gap-8 border-b border-[#d6cdc2]">
            {[
              { id: 'login', label: 'Masuk' },
              { id: 'register', label: 'Daftar akun baru' },
            ].map((tab) => {
              const active = mode === tab.id
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setMode(tab.id)
                    setError('')
                  }}
                  className={`relative pb-3.5 text-[14px] font-medium transition-colors ${
                    active ? 'text-[#141413]' : 'text-[#8a8279] hover:text-[#141413]'
                  }`}
                >
                  {tab.label}
                  {active && (
                    <motion.span
                      layoutId="auth-tab-underline"
                      transition={{ duration: 0.4, ease: EASE }}
                      className="absolute inset-x-0 -bottom-[1px] h-[2px] bg-[#141413]"
                    />
                  )}
                </button>
              )
            })}
          </div>

          <h3 className="font-editorial text-[40px] leading-[1.06] text-[#141413]">
            {mode === 'login' ? (
              <>
                Selamat datang <em className="italic">kembali.</em>
              </>
            ) : (
              <>
                Buat akun <em className="italic">gratis</em> Anda.
              </>
            )}
          </h3>
          <p className="mt-2 text-[14px] text-[#5f5952]">
            {mode === 'login'
              ? 'Masuk untuk membuka workspace analisis dan riwayat laporan.'
              : 'Daftar dengan email untuk langsung menerima 50 token bonus.'}
          </p>

          <form onSubmit={handleSubmit} className="mt-9 space-y-6">
            {mode === 'register' && (
              <div>
                <label className="mb-2 block text-[12.5px] font-medium text-[#5f5952]">
                  Nama lengkap
                </label>
                <input
                  type="text"
                  required
                  minLength={2}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Budi Santoso"
                  className="w-full border-b border-[#c5bbb0] bg-transparent py-3 text-[15px] text-[#141413] placeholder:text-[#a2998e] focus:border-[#141413] focus:outline-none"
                />
              </div>
            )}

            <div>
              <label className="mb-2 block text-[12.5px] font-medium text-[#5f5952]">Email</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="nama@email.com"
                className="w-full border-b border-[#c5bbb0] bg-transparent py-3 text-[15px] text-[#141413] placeholder:text-[#a2998e] focus:border-[#141413] focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-2 block text-[12.5px] font-medium text-[#5f5952]">
                Password
              </label>
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={mode === 'register' ? 'Minimal 6 karakter' : '••••••••'}
                className="w-full border-b border-[#c5bbb0] bg-transparent py-3 text-[15px] text-[#141413] placeholder:text-[#a2998e] focus:border-[#141413] focus:outline-none"
              />
            </div>

            {error && (
              <div className="border-l-2 border-[#ff4f31] bg-[#ff4f31]/8 px-4 py-3 text-[13px] text-[#b32d16]">
                {error}
              </div>
            )}

            <div className="pt-2">
              <button
                type="submit"
                disabled={loading}
                className="btn-sweep inline-flex w-full items-center justify-center gap-2.5 rounded-full bg-[#141413] py-4 text-[14px] font-medium text-[#f4efea] disabled:opacity-50"
              >
                {loading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <>
                    <span>{mode === 'login' ? 'Masuk ke workspace' : 'Daftar & klaim 50 token'}</span>
                    <ArrowUpRight className="h-4 w-4" />
                  </>
                )}
              </button>
            </div>
          </form>
        </div>
      </motion.div>
    </motion.div>
  )
}
