// A cursor trail after the one on thebrowser.company: the screen is an invisible grid,
// every cell the mouse passes over lights up, and lit cells fade out after a moment.
// Theirs paints solid blue squares; here each cell is a glyph from the splash art's ramp,
// in the theme's blue, which thins from `$` down to `·` as it fades, the same way the
// edges of the ASCII figure do.
//
// Mouse only: touch screens have no hover, so the trail is never set up on them.

const TRAIL_CELL = 18 // grid cell size, in CSS px
const TRAIL_FADE_MS = 650 // how long a lit cell takes to disappear
const TRAIL_RAMP = "$@%*+=xo~·" // heaviest (just lit) to lightest (almost gone)
const TRAIL_MAX_DPR = 2

document.addEventListener("nav", () => {
  const canvas = document.querySelector<HTMLCanvasElement>("[data-cursor-trail]")
  if (!canvas) return

  // "hover: hover" and "pointer: fine" together mean a real mouse or trackpad. Phones and
  // tablets report "none"/"coarse", so they skip everything below.
  const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)")
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)")
  if (!finePointer.matches) return

  const ctx = canvas.getContext("2d")
  if (!ctx) return

  // Lit cells, keyed by "col,row", holding the time they were last touched. Touching a
  // cell again restarts its fade instead of stacking a second glyph.
  const lit = new Map<string, number>()
  let color = ""
  let font = ""
  let frame = 0
  let last: { x: number; y: number } | null = null

  const readColors = () => {
    const style = getComputedStyle(document.documentElement)
    color = style.getPropertyValue("--secondary").trim() || "#284b63"
    const mono = style.getPropertyValue("--codeFont").trim() || "monospace"
    font = `500 ${Math.round(TRAIL_CELL * 0.8)}px ${mono}`
  }

  const resize = () => {
    const dpr = Math.min(window.devicePixelRatio || 1, TRAIL_MAX_DPR)
    canvas.width = Math.round(canvas.clientWidth * dpr)
    canvas.height = Math.round(canvas.clientHeight * dpr)
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  }

  const draw = () => {
    const now = performance.now()
    ctx.clearRect(0, 0, canvas.clientWidth, canvas.clientHeight)
    ctx.fillStyle = color
    ctx.font = font
    ctx.textAlign = "center"
    ctx.textBaseline = "middle"
    for (const [key, born] of lit) {
      const t = (now - born) / TRAIL_FADE_MS
      if (t >= 1) {
        lit.delete(key)
        continue
      }
      const [col, row] = key.split(",").map(Number)
      ctx.globalAlpha = 1 - t * t // stays bold for a beat, then drops off
      ctx.fillText(
        TRAIL_RAMP[Math.floor(t * TRAIL_RAMP.length)],
        (col + 0.5) * TRAIL_CELL,
        (row + 0.5) * TRAIL_CELL,
      )
    }
    ctx.globalAlpha = 1
    // Only keep animating while something is still on screen.
    frame = lit.size > 0 ? requestAnimationFrame(draw) : 0
  }

  const light = (x: number, y: number, now: number) => {
    lit.set(`${Math.floor(x / TRAIL_CELL)},${Math.floor(y / TRAIL_CELL)}`, now)
  }

  const onPointerMove = (event: PointerEvent) => {
    // A touchscreen laptop still sends touch pointers; only the mouse draws.
    if (event.pointerType !== "mouse" || reduceMotion.matches) return
    const now = performance.now()
    const x = event.clientX
    const y = event.clientY
    // Mouse events arrive ~60–120 times a second, so a quick flick can jump several cells
    // between two events. Fill the cells along the way so the trail stays unbroken.
    if (last) {
      const steps = Math.ceil(Math.hypot(x - last.x, y - last.y) / (TRAIL_CELL / 2))
      for (let i = 1; i < steps; i++) {
        light(last.x + ((x - last.x) * i) / steps, last.y + ((y - last.y) * i) / steps, now)
      }
    }
    light(x, y, now)
    last = { x, y }
    if (!frame) frame = requestAnimationFrame(draw)
  }

  // Leaving the window breaks the stroke, so re-entering elsewhere doesn't draw a long
  // line across the screen.
  const onPointerLeave = () => {
    last = null
  }

  readColors()
  resize()
  const resizeObserver = new ResizeObserver(resize)
  resizeObserver.observe(canvas)
  document.addEventListener("themechange", readColors)
  document.addEventListener("pointermove", onPointerMove)
  document.documentElement.addEventListener("pointerleave", onPointerLeave)

  window.addCleanup(() => {
    cancelAnimationFrame(frame)
    resizeObserver.disconnect()
    document.removeEventListener("themechange", readColors)
    document.removeEventListener("pointermove", onPointerMove)
    document.documentElement.removeEventListener("pointerleave", onPointerLeave)
  })
})
