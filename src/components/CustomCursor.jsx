import { useEffect, useRef, useState } from 'react'
import gsap from 'gsap'

/**
 * Subtle desktop-only custom cursor powered by GSAP quickTo (inspired by weichie.com).
 * Automatically expands with a quiet label when hovering elements with data-cursor="...".
 */
export default function CustomCursor() {
  const dotRef = useRef(null)
  const [label, setLabel] = useState('')
  const [visible, setVisible] = useState(false)
  const [isPointerFine] = useState(() => {
    if (typeof window === 'undefined') return false
    return (
      window.matchMedia('(pointer: fine)').matches &&
      !window.matchMedia('(prefers-reduced-motion: reduce)').matches
    )
  })

  useEffect(() => {
    if (!isPointerFine || !dotRef.current) return

    const el = dotRef.current
    const moveX = gsap.quickTo(el, 'x', { duration: 0.35, ease: 'power3.out' })
    const moveY = gsap.quickTo(el, 'y', { duration: 0.35, ease: 'power3.out' })

    const onMove = (e) => {
      moveX(e.clientX)
      moveY(e.clientY)
      if (!visible) setVisible(true)
    }

    const onOver = (e) => {
      const target = e.target.closest?.('[data-cursor], a, button')
      if (!target) {
        setLabel('')
        return
      }
      const custom = target.getAttribute('data-cursor')
      setLabel(custom || '')
    }

    const onLeave = () => setVisible(false)

    window.addEventListener('mousemove', onMove, { passive: true })
    document.addEventListener('mouseover', onOver, { passive: true })
    document.addEventListener('mouseleave', onLeave)

    return () => {
      window.removeEventListener('mousemove', onMove)
      document.removeEventListener('mouseover', onOver)
      document.removeEventListener('mouseleave', onLeave)
    }
  }, [isPointerFine, visible])

  if (!isPointerFine) return null

  const expanded = Boolean(label)

  return (
    <div
      ref={dotRef}
      aria-hidden="true"
      className="pointer-events-none fixed left-0 top-0 z-[70] hidden -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full transition-[width,height,background-color,opacity] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] md:flex"
      style={{
        opacity: visible ? (expanded ? 1 : 0.7) : 0,
        width: expanded ? 84 : 10,
        height: expanded ? 84 : 10,
        backgroundColor: expanded ? '#ff4f31' : '#141413',
      }}
    >
      {expanded && (
        <span className="text-[11px] font-medium tracking-[0.02em] text-[#f4efea]">{label}</span>
      )}
    </div>
  )
}
