import { useCallback, useEffect, useRef, useState } from 'react'
import { AnimatePresence, MotionConfig } from 'motion/react'
import AdminWorkspace from './components/AdminWorkspace'
import AuthModal from './components/AuthModal'
import CustomCursor from './components/CustomCursor'
import LandingPage from './components/LandingPage'
import TopUpModal from './components/TopUpModal'
import UserChatWorkspace from './components/UserChatWorkspace'
import { useSmoothScroll } from './hooks/useSmoothScroll'
import {
  createPipelineSocket,
  fetchCurrentUser,
  fetchJobDetail,
  fetchJobHistory,
  getStoredToken,
  setStoredToken,
  submitAnalysis,
  syncPaymentOrder,
} from './lib/api'

export default function App() {
  const [user, setUser] = useState(null)
  const [authChecking, setAuthChecking] = useState(() => Boolean(getStoredToken()))
  const [authModalMode, setAuthModalMode] = useState(null)
  const [showTopUp, setShowTopUp] = useState(false)
  const [adminView, setAdminView] = useState('admin') // 'admin' | 'chat'

  const [isSubmitting, setIsSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState('')
  const [pendingPrompt, setPendingPrompt] = useState(null)
  const [progressState, setProgressState] = useState(null)
  const [activeJobData, setActiveJobData] = useState(null)
  const [history, setHistory] = useState([])

  const socketRef = useRef(null)
  const pollRef = useRef(null)

  // Only enable Lenis smooth window scrolling on the public editorial Landing Page
  useSmoothScroll(!user && !authChecking)

  const cleanupTrackers = useCallback(() => {
    if (pollRef.current) {
      clearInterval(pollRef.current)
      pollRef.current = null
    }
    if (socketRef.current) {
      socketRef.current.disconnect()
      socketRef.current = null
    }
  }, [])

  useEffect(() => cleanupTrackers, [cleanupTrackers])

  const handleLogout = useCallback(() => {
    cleanupTrackers()
    setStoredToken('')
    setUser(null)
    setActiveJobData(null)
    setPendingPrompt(null)
    setProgressState(null)
    setHistory([])
    setIsSubmitting(false)
    setSubmitError('')
    setShowTopUp(false)
    setAdminView('admin')
    window.scrollTo({ top: 0 })
  }, [cleanupTrackers])

  const refreshHistory = useCallback(async () => {
    if (!getStoredToken()) return
    try {
      const data = await fetchJobHistory(20)
      setHistory(data.jobs || [])
    } catch (err) {
      if (err.status === 401) handleLogout()
    }
  }, [handleLogout])

  const refreshUser = useCallback(async () => {
    if (!getStoredToken()) return null
    try {
      const res = await fetchCurrentUser()
      setUser(res.user)
      return res.user
    } catch (err) {
      if (err.status === 401) handleLogout()
      return null
    }
  }, [handleLogout])

  useEffect(() => {
    if (!getStoredToken()) return
    let active = true
    fetchCurrentUser()
      .then(async (res) => {
        if (!active) return
        setUser(res.user)
        setAdminView(res.user?.role === 'admin' ? 'admin' : 'chat')

        const params = new URLSearchParams(window.location.search)
        const pendingOrder = params.get('payment_order_id')
        if (pendingOrder) {
          try {
            const synced = await syncPaymentOrder(pendingOrder)
            if (active && synced.user) setUser(synced.user)
          } catch {
            // ignore stale order sync error
          }
          window.history.replaceState({}, '', window.location.pathname)
        }
        const jobsRes = await fetchJobHistory(20).catch(() => ({ jobs: [] }))
        if (active) setHistory(jobsRes.jobs || [])
      })
      .catch(() => {
        setStoredToken('')
        if (active) setUser(null)
      })
      .finally(() => {
        if (active) setAuthChecking(false)
      })

    return () => {
      active = false
    }
  }, [])

  const handleAuthSuccess = (token, loggedInUser) => {
    setStoredToken(token)
    setUser(loggedInUser)
    setAdminView(loggedInUser?.role === 'admin' ? 'admin' : 'chat')
    setAuthModalMode(null)
    window.scrollTo({ top: 0 })
    refreshHistory()
  }

  const loadCompletedJob = useCallback(
    async (jobId) => {
      try {
        const detail = await fetchJobDetail(jobId)
        setActiveJobData(detail)
        setPendingPrompt(null)
        setIsSubmitting(false)
        setProgressState(null)
        refreshHistory()
        refreshUser()
      } catch (err) {
        setSubmitError(err.message)
        setIsSubmitting(false)
      }
    },
    [refreshHistory, refreshUser]
  )

  const handleAnalyzeSubmit = async (payload) => {
    cleanupTrackers()
    setSubmitError('')
    setIsSubmitting(true)
    setActiveJobData(null)
    setPendingPrompt(payload)

    try {
      const res = await submitAnalysis(payload)
      const jobId = res.job_id

      if (typeof res.token_balance === 'number') {
        setUser((prev) =>
          prev
            ? { ...prev, token_balance: res.token_balance, is_pro_locked: res.is_pro_locked }
            : prev
        )
      }

      setProgressState({
        job_id: jobId,
        status: 'queued',
        stage: 'queued',
        progress: 5,
        message: 'Permintaan diterima. Menghubungkan ke pipeline real-time…',
        cache_hit: false,
      })

      const socket = createPipelineSocket()
      socketRef.current = socket

      socket.on('connect', () => socket.emit('join_job', { job_id: jobId }))
      socket.on('job_progress', (evt) => {
        if (evt.job_id === jobId) setProgressState(evt)
      })
      socket.on('job_completed', (evt) => {
        if (evt.job_id !== jobId) return
        cleanupTrackers()
        loadCompletedJob(jobId)
      })
      socket.on('job_failed', (evt) => {
        if (evt.job_id !== jobId) return
        cleanupTrackers()
        setProgressState({
          job_id: jobId,
          status: 'failed',
          stage: 'failed',
          progress: 0,
          message: evt.error || 'Terjadi kesalahan saat memproses pipeline.',
        })
        setIsSubmitting(false)
        setSubmitError(evt.error || 'Analisis gagal dijalankan.')
        refreshUser()
      })

      pollRef.current = setInterval(async () => {
        try {
          const snapshot = await fetchJobDetail(jobId)
          if (snapshot.status === 'completed') {
            cleanupTrackers()
            loadCompletedJob(jobId)
          } else if (snapshot.status === 'failed') {
            cleanupTrackers()
            setIsSubmitting(false)
            setSubmitError(snapshot.error_message || 'Pipeline gagal.')
            setProgressState({
              job_id: jobId,
              status: 'failed',
              stage: 'failed',
              progress: snapshot.progress || 0,
              message: snapshot.error_message || 'Pipeline gagal.',
            })
            refreshUser()
          } else {
            setProgressState((prev) => ({
              job_id: jobId,
              status: snapshot.status,
              stage: snapshot.stage,
              progress: Math.max(prev?.progress || 0, snapshot.progress || 0),
              message: snapshot.status_message || prev?.message,
              cache_hit: snapshot.cache_hit,
            }))
          }
        } catch {
          // retry on next tick
        }
      }, 2000)
    } catch (err) {
      setIsSubmitting(false)
      setPendingPrompt(null)
      setProgressState(null)
      if (err.status === 401) {
        handleLogout()
        setAuthModalMode('login')
        return
      }
      if (err.status === 402 || err.code === 'PRO_LOCKED_INSUFFICIENT_TOKENS') {
        setSubmitError(err.message)
        refreshUser()
        setShowTopUp(true)
        return
      }
      setSubmitError(err.message || 'Gagal menghubungi backend Flask.')
    }
  }

  const handleSelectHistoryJob = async (jobId) => {
    cleanupTrackers()
    setSubmitError('')
    setIsSubmitting(false)
    setPendingPrompt(null)
    setProgressState(null)
    try {
      const detail = await fetchJobDetail(jobId)
      setActiveJobData(detail)
    } catch (err) {
      setSubmitError(err.message)
    }
  }

  const handleNewChat = () => {
    cleanupTrackers()
    setActiveJobData(null)
    setPendingPrompt(null)
    setProgressState(null)
    setIsSubmitting(false)
    setSubmitError('')
  }

  return (
    <MotionConfig reducedMotion="user">
      <div className="paper-grain" aria-hidden="true" />

      {authChecking ? (
        <div className="flex min-h-screen items-center justify-center bg-[#f4efea] text-[#141413]">
          <div className="font-editorial text-[26px] italic text-[#5f5952]">
            Memuat meridian…
          </div>
        </div>
      ) : !user ? (
        <>
          <CustomCursor />
          <LandingPage onOpenAuth={(mode) => setAuthModalMode(mode)} />
          <AnimatePresence>
            {authModalMode && (
              <AuthModal
                initialMode={authModalMode}
                onClose={() => setAuthModalMode(null)}
                onSuccess={handleAuthSuccess}
              />
            )}
          </AnimatePresence>
        </>
      ) : user.role === 'admin' && adminView === 'admin' ? (
        <AdminWorkspace
          currentUser={user}
          onUserUpdated={(updated) => setUser(updated)}
          onSwitchToChat={() => {
            refreshHistory()
            setAdminView('chat')
          }}
          onLogout={handleLogout}
        />
      ) : (
        <>
          <UserChatWorkspace
            user={user}
            history={history}
            activeJobData={activeJobData}
            pendingPrompt={pendingPrompt}
            progressState={progressState}
            isSubmitting={isSubmitting}
            submitError={submitError}
            onSubmitAnalysis={handleAnalyzeSubmit}
            onSelectJob={handleSelectHistoryJob}
            onNewChat={handleNewChat}
            onOpenTopUp={() => setShowTopUp(true)}
            onSwitchToAdmin={user.role === 'admin' ? () => setAdminView('admin') : null}
            onLogout={handleLogout}
          />
          <AnimatePresence>
            {showTopUp && (
              <TopUpModal
                user={user}
                onClose={() => setShowTopUp(false)}
                onUserUpdated={(updated) => setUser(updated)}
              />
            )}
          </AnimatePresence>
        </>
      )}
    </MotionConfig>
  )
}
