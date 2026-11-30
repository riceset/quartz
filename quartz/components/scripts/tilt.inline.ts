// Tilts a photo toward the pointer, like a card held in the hand (the About portrait and
// the featured article on the Articles page). Markup: a [data-tilt] root holding a
// .tilt-card (what moves) and a .tilt-shadow; styles live in styles/tilt.scss. It
// leans in 3D, lifts slightly, a soft highlight follows the pointer across the glass,
// and the shadow underneath slides opposite the tilt. Motion runs on springs (after the
// HoloCard component on reactbits.dev) so it eases in and settles instead of snapping.
//
// Touch screens have no hover, so there the card follows a finger while it's pressed
// and lets go on release; a vertical swipe still scrolls the page (touch-action: pan-y).

const PERSPECTIVE = 1100 // px
const TILT_MAX = 12 // deg at the card's edge
const HOVER_SCALE = 1.04
const SHADOW_SHIFT = 0.7 // px of shadow travel per degree of tilt

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))

// One semi-implicit Euler step of a damped spring pulling `value` toward `target`.
const spring = (
  value: number,
  velocity: number,
  target: number,
  stiffness: number,
  damping: number,
  dt: number,
): [number, number] => {
  const next = velocity + ((target - value) * stiffness - velocity * damping) * dt
  return [value + next * dt, next]
}

function setupTilt(root: HTMLElement) {
  const card = root.querySelector<HTMLElement>(".tilt-card")
  const shadow = root.querySelector<HTMLElement>(".tilt-shadow")
  if (!card || !shadow) return

  const pointer = { x: 0.5, y: 0.5, inside: false }
  const s = {
    tiltX: 0,
    tiltVX: 0,
    tiltY: 0,
    tiltVY: 0,
    lift: 1,
    liftV: 0,
    gx: 0.5,
    gxV: 0,
    gy: 0.5,
    gyV: 0,
  }
  let raf = 0
  let last = 0
  let calm = 0

  const tick = (now: number) => {
    raf = 0
    const dt = Math.min(1 / 30, Math.max(1 / 240, (now - last) / 1000))
    last = now

    const targetX = pointer.inside ? (0.5 - pointer.y) * 2 * TILT_MAX : 0
    const targetY = pointer.inside ? (pointer.x - 0.5) * 2 * TILT_MAX : 0
    const targetLift = pointer.inside ? HOVER_SCALE : 1

    // Sub-step at 240Hz so the springs stay stable on slow frames.
    const steps = Math.ceil(dt / (1 / 240))
    const h = dt / steps
    for (let i = 0; i < steps; i++) {
      ;[s.tiltX, s.tiltVX] = spring(s.tiltX, s.tiltVX, targetX, 150, 16, h)
      ;[s.tiltY, s.tiltVY] = spring(s.tiltY, s.tiltVY, targetY, 150, 16, h)
      ;[s.lift, s.liftV] = spring(s.lift, s.liftV, targetLift, 320, 30, h)
      ;[s.gx, s.gxV] = spring(s.gx, s.gxV, pointer.x, 220, 30, h)
      ;[s.gy, s.gyV] = spring(s.gy, s.gyV, pointer.y, 220, 30, h)
    }

    // 0 at rest, 1 fully lifted: fades the glare and shadow in and out with the hover.
    const raised = clamp((s.lift - 1) / (HOVER_SCALE - 1), 0, 1)
    card.style.transform = `perspective(${PERSPECTIVE}px) scale(${s.lift}) rotateX(${s.tiltX}deg) rotateY(${s.tiltY}deg)`
    card.style.setProperty("--glare-x", `${s.gx * 100}%`)
    card.style.setProperty("--glare-y", `${s.gy * 100}%`)
    card.style.setProperty("--raised", `${raised}`)
    shadow.style.transform = `translate(${-s.tiltY * SHADOW_SHIFT}px, ${s.tiltX * SHADOW_SHIFT}px) scale(${0.9 + (s.lift - 1) * 1.5})`
    shadow.style.opacity = `${raised}`

    const motion =
      Math.abs(s.tiltVX) +
      Math.abs(s.tiltVY) +
      Math.abs(s.liftV) * 40 +
      Math.abs(s.tiltX - targetX) +
      Math.abs(s.tiltY - targetY) +
      Math.abs(s.lift - targetLift) * 40
    calm = motion > 0.02 ? 0 : calm + dt
    // Sleep once the card has settled and nobody is touching it.
    if (!pointer.inside && calm > 0.3) {
      card.style.transform = ""
      return
    }
    raf = requestAnimationFrame(tick)
  }

  const wake = () => {
    if (raf) return
    calm = 0
    last = performance.now()
    raf = requestAnimationFrame(tick)
  }

  const track = (e: PointerEvent) => {
    // A finger only steers while it's pressed; otherwise a stray move would stick.
    if (e.pointerType === "touch" && e.type === "pointermove" && !e.buttons) return
    const rect = root.getBoundingClientRect()
    pointer.x = clamp((e.clientX - rect.left) / rect.width, 0, 1)
    pointer.y = clamp((e.clientY - rect.top) / rect.height, 0, 1)
    pointer.inside = true
    wake()
  }

  const leave = (e: PointerEvent) => {
    // A mouse button release keeps hovering; only a lifted finger lets go.
    if (e.type === "pointerup" && e.pointerType !== "touch") return
    pointer.inside = false
    wake()
  }

  root.addEventListener("pointerenter", track)
  root.addEventListener("pointermove", track)
  root.addEventListener("pointerdown", track)
  root.addEventListener("pointerleave", leave)
  root.addEventListener("pointerup", leave)
  root.addEventListener("pointercancel", leave)

  window.addCleanup(() => {
    cancelAnimationFrame(raf)
    root.removeEventListener("pointerenter", track)
    root.removeEventListener("pointermove", track)
    root.removeEventListener("pointerdown", track)
    root.removeEventListener("pointerleave", leave)
    root.removeEventListener("pointerup", leave)
    root.removeEventListener("pointercancel", leave)
  })
}

document.addEventListener("nav", () => {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return
  document.querySelectorAll<HTMLElement>("[data-tilt]").forEach(setupTilt)
})
