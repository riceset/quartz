// Redraws the doodle as a field of monospace characters, after the ASCII ghost on
// ghostty.org: a dense `$` body with an `@` rim and soft `·~ox` edges, the whole
// figure floating and turning slowly, re-rasterized frame by frame like a filmed
// animation.
//
// Clicking the art spins it up. Ghostty's own ghost has a hidden switch that jumps its
// playback from 30 to 240fps; here a click does the same (8× speed, easing back), and
// pokes the glyphs around the click: they shove outward and spring back like jelly.

const EDGE_RAMP = " ·~ox=+*%"
const SKIN_RAMP = "  ··~~o"
const SCRAMBLE = "01<>/\\{}[]=+*#%$&"
const FRAME_MS = 1000 / 30
// While a tap's spin or jelly wobble is playing, the motion is too fast for 30fps: the
// 8× turn jumps ~4 poses per frame and the wobble gets ~10 samples per bounce. Draw at
// up to 60fps until it settles, then drop back to 30fps.
const ACTIVE_FRAME_MS = 1000 / 60
const ACTIVE_SPIN = 0.05 // below this the boost adds <0.4× speed, so 30fps is fine again
const LOOP_MS = 6000 // one turn of the figure and two bobs
const LOOP_FRAMES = 90 // distinct poses rasterized (and cached) per loop
const INTRO_MS = 2600
const SCRAMBLE_MS = 800 // how long each cell flickers before settling
const DOUBLE_TAP_MS = 350 // taps closer than this count as a double-tap, which Safari zooms on
const SPIN_BOOST = 7 // extra speed at the peak of a click: 1 + 7 = 8×, Ghostty's 30 → 240fps
const SPIN_DECAY_MS = 450 // time constant of the ease back to normal speed
const POKE_RADIUS = 9 // reach of a poke, in rows (a Gaussian falloff, not a hard edge)
const POKE_PUSH = 2.2 // peak shove at the centre of a poke, in rows
const POKE_HZ = 3 // wobble frequency of the spring-back
const POKE_DECAY_MS = 260 // time constant of the wobble dying out
const POKE_LIFE_MS = 1400 // drop a poke once its wobble is invisible
const MAX_POKES = 4
// Where the cursor trail (cursorTrail.inline.ts) crosses the figure, the art draws that part
// of the trail itself: glyphs within MORPH_RADIUS of the stroke scramble in the accent
// colour, then settle back on their own glyph over MORPH_MS (the trail's fade time).
const MORPH_MS = 650
const MORPH_RADIUS = 10 // px, about half the trail's 18px cells, so the stroke keeps its width
const WARM_BUDGET_MS = 6 // main-thread time per background pose-warming slot
// Phones report a devicePixelRatio of 3, which makes the canvas 9× the pixels of its CSS
// size. The glyphs are 5–8px halftone dots, so 2× is already sharp and cuts the fill
// work by more than half on those screens.
const MAX_DPR = 2

interface Poke {
  x: number // origin, in cells
  y: number
  born: number // performance.now() of the click
}

interface Pose {
  ink: Uint8Array // 0–255 coverage by the doodle's strokes
  inside: Uint8Array // 1 when enclosed by the face outline
}

const pick = (ramp: string, value: number) =>
  ramp[Math.max(0, Math.min(ramp.length - 1, Math.floor(value * ramp.length)))]

document.addEventListener("nav", () => {
  const splash = document.querySelector<HTMLElement>("[data-splash]")
  const canvas = splash?.querySelector<HTMLCanvasElement>("[data-splash-canvas]")
  const doodle = splash?.querySelector<SVGSVGElement>("[data-splash-doodle]")
  const ctx = canvas?.getContext("2d")
  if (!splash || !canvas || !doodle || !ctx) return

  // Keep the name and navigation hidden until their webfonts settle. Using
  // visibility (not display) still triggers font loading and preserves layout.
  // Reveal the fallback if font loading fails, or if Font Loading API is missing.
  const revealTypography = () => splash.classList.add("splash-typography-ready")
  if (document.fonts) {
    void document.fonts.ready.then(revealTypography, revealTypography)
  } else {
    revealTypography()
  }

  const [vbX, vbY, vbW, vbH] = doodle.getAttribute("viewBox")!.split(" ").map(Number)
  const paths = Array.from(doodle.querySelectorAll("path"), (p) => new Path2D(p.getAttribute("d")!))
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)")

  let width = 0
  let height = 0
  let cols = 0
  let rows = 0
  let cellW = 0
  let cellH = 0
  let fontSize = 0
  let poses = new Map<number, Pose>()
  let seeds = new Float32Array(0)
  let reveal = new Float32Array(0) // ms after start when each cell settles on its glyph
  let raster: HTMLCanvasElement | null = null
  let rctx: CanvasRenderingContext2D | null = null
  let colors = { ink: "", accent: "", field: "" }
  let warmTimer = 0
  let pokes: Poke[] = []
  // 1 for each cell that got a glyph in the last drawn frame. Clicks only count on these,
  // so the gaps between characters and the empty canvas around the figure stay inert.
  let drawn = new Uint8Array(0)
  // 1 for each cell inside the figure's outline in the last drawn frame, blank skin cells
  // included. The cursor trail asks this (window.splashInkAt) to know where to hand off.
  let figure = new Uint8Array(0)
  // When the cursor trail last passed over each cell (performance.now() ms).
  let morphBorn = new Float64Array(0)
  let lastMorph = -Infinity
  let originX = 0 // canvas position on the page, to map client px onto the grid
  let originY = 0
  // True while the intro is still decoding the figure (the accent-coloured scramble), so
  // taps can wait until it has settled. Recomputed from each drawn frame.
  let decoding = true
  // Each frame's glyphs, bucketed by colour (ink, field, accent) so each colour is set once
  // per frame instead of flipping fillStyle hundreds of times while a poke tints glyphs.
  // Slot b * cells + k holds the k-th glyph of bucket b.
  let bucketX = new Float32Array(0)
  let bucketY = new Float32Array(0)
  let bucketA = new Float32Array(0)
  let bucketG: string[] = []
  const bucketN = new Int32Array(3)
  // The pose is an accumulated phase (0–1 around the loop) rather than a function of the
  // clock, so the speed can change mid-turn without the figure jumping to another pose.
  let phase = 0
  let spin = 0 // 0 = normal speed, 1 = full click boost; decays toward 0
  let lastDraw = 0
  let start = performance.now()
  let lastFrame = 0
  let frame = 0

  const readColors = () => {
    const style = getComputedStyle(document.documentElement)
    colors = {
      ink: style.getPropertyValue("--dark").trim(),
      accent: style.getPropertyValue("--secondary").trim(),
      field: style.getPropertyValue("--gray").trim(),
    }
  }

  const layout = () => {
    const rect = canvas.getBoundingClientRect()
    if (rect.width === 0 || rect.height === 0) return
    const dpr = Math.min(MAX_DPR, window.devicePixelRatio || 1)
    canvas.width = Math.round(rect.width * dpr)
    canvas.height = Math.round(rect.height * dpr)
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    width = rect.width
    height = rect.height
    originX = rect.left
    originY = rect.top

    // Small glyphs so the doodle reads as a halftone print rather than chunky text.
    fontSize = Math.max(5, Math.min(8, Math.min(width, height) / 95))
    cellW = fontSize * 0.62
    cellH = fontSize * 1.1
    cols = Math.floor(width / cellW)
    rows = Math.floor(height / cellH)

    raster = document.createElement("canvas")
    raster.width = cols * 4
    raster.height = rows * 4
    rctx = raster.getContext("2d", { willReadFrequently: true })
    poses = new Map()

    // The glyphs decode into place from the center outward, with some jitter.
    const cx = cols / 2
    const cy = rows / 2
    const maxDist = Math.hypot(cx, cy)
    seeds = new Float32Array(cols * rows)
    reveal = new Float32Array(cols * rows)
    drawn = new Uint8Array(cols * rows)
    figure = new Uint8Array(cols * rows)
    morphBorn = new Float64Array(cols * rows).fill(-Infinity)
    bucketX = new Float32Array(cols * rows * 3)
    bucketY = new Float32Array(cols * rows * 3)
    bucketA = new Float32Array(cols * rows * 3)
    bucketG = new Array<string>(cols * rows * 3).fill("")
    for (let i = 0; i < seeds.length; i++) {
      seeds[i] = Math.random()
      const dist = Math.hypot(((i % cols) - cx) * 0.55, Math.floor(i / cols) - cy) / maxDist
      reveal[i] = (dist * 0.7 + seeds[i] * 0.3) * INTRO_MS
    }
  }

  // Rasterizes the doodle in one pose of the loop: bobbing, swaying, and narrowing as
  // it turns away, the way the ghost does across its frames.
  const rasterize = (phase: number): Pose => {
    const S = 4
    const turn = phase * Math.PI * 2
    const n = cols * rows
    const r = rctx!
    r.setTransform(1, 0, 0, 1, 0, 0)
    r.clearRect(0, 0, raster!.width, raster!.height)
    const scale = Math.min(width / vbW, height / vbH) * 0.86
    r.setTransform(S / cellW, 0, 0, S / cellH, 0, 0)
    r.translate(width / 2, height / 2 + Math.sin(turn * 2) * height * 0.018)
    r.rotate(Math.sin(turn) * 0.05)
    r.scale(scale * (0.9 + 0.1 * Math.cos(turn)), scale)
    r.translate(-vbX - vbW / 2, -vbY - vbH / 2)
    paths.forEach((path) => r.fill(path))
    const alpha = r.getImageData(0, 0, raster!.width, raster!.height).data

    const ink = new Uint8Array(n)
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        let sum = 0
        for (let sy = 0; sy < S; sy++) {
          for (let sx = 0; sx < S; sx++) {
            sum += alpha[((y * S + sy) * raster!.width + x * S + sx) * 4 + 3]
          }
        }
        ink[y * cols + x] = sum / (S * S)
      }
    }

    // Flood-fill the empty cells reachable from the border; whatever is left is inside the face.
    const outside = new Uint8Array(n)
    const queue: number[] = []
    const visit = (i: number) => {
      if (!outside[i] && ink[i] < 20) {
        outside[i] = 1
        queue.push(i)
      }
    }
    for (let x = 0; x < cols; x++) {
      visit(x)
      visit((rows - 1) * cols + x)
    }
    for (let y = 0; y < rows; y++) {
      visit(y * cols)
      visit(y * cols + cols - 1)
    }
    while (queue.length) {
      const i = queue.pop()!
      const x = i % cols
      if (x > 0) visit(i - 1)
      if (x < cols - 1) visit(i + 1)
      if (i >= cols) visit(i - cols)
      if (i < (rows - 1) * cols) visit(i + cols)
    }
    const inside = new Uint8Array(n)
    for (let i = 0; i < n; i++) inside[i] = !outside[i] && ink[i] < 20 ? 1 : 0

    return { ink, inside }
  }

  const poseAt = (index: number) => {
    let pose = poses.get(index)
    if (!pose) {
      pose = rasterize(index / LOOP_FRAMES)
      poses.set(index, pose)
    }
    return pose
  }

  // Rasterizing a pose (fill + getImageData readback + flood fill) is the most expensive
  // step. Left lazy, a click's 8× spin needs a fresh pose almost every frame until the loop
  // has been seen once, which is what made early taps stutter on phones. Instead, fill the
  // cache in the background so the spin only ever reads it.
  // Each slot rasterizes as many poses as fit in WARM_BUDGET_MS rather than just one: at one
  // pose per slot, iOS Safari (no requestIdleCallback, so a timeout stand-in) needed several
  // seconds to fill the loop, taps landed on uncached poses, and the spin froze on a stale
  // pose and then jumped ahead. Chunked, the whole loop is ready before the intro finishes.
  const hasIdle = typeof window.requestIdleCallback === "function"
  const idle = (fn: () => void) =>
    hasIdle ? window.requestIdleCallback(fn, { timeout: 200 }) : window.setTimeout(fn, 4)
  const cancelIdle = (id: number) =>
    hasIdle ? window.cancelIdleCallback(id) : window.clearTimeout(id)
  const warmPoses = () => {
    cancelIdle(warmTimer)
    if (reduceMotion.matches || cols === 0) return
    const step = () => {
      const began = performance.now()
      // Warm forward from the current pose: that's the direction a tap's spin travels.
      const from = Math.floor(phase * LOOP_FRAMES) % LOOP_FRAMES
      for (let k = 0; k < LOOP_FRAMES; k++) {
        const index = (from + k) % LOOP_FRAMES
        if (poses.has(index)) continue
        poseAt(index)
        if (performance.now() - began > WARM_BUDGET_MS) break
      }
      if (poses.size < LOOP_FRAMES) warmTimer = idle(step)
    }
    warmTimer = idle(step)
  }

  const draw = (now: number) => {
    if (!rctx || cols === 0) return
    const still = reduceMotion.matches
    const elapsed = still ? Infinity : now - start
    const t = still ? 0 : now / 1000

    // Clamp the step so a frame after a long pause (hidden tab) doesn't lurch the figure.
    const dt = lastDraw ? Math.min(100, now - lastDraw) : 0
    lastDraw = now
    spin *= Math.exp(-dt / SPIN_DECAY_MS)
    if (spin < 0.001) spin = 0
    phase = (phase + (dt / LOOP_MS) * (1 + SPIN_BOOST * spin)) % 1
    let index = still ? 0 : Math.floor(phase * LOOP_FRAMES) % LOOP_FRAMES
    // While spun up, never stall a frame rasterizing: if the background warm-up hasn't
    // reached this pose yet, reuse the nearest earlier one. At 8× speed the swap is invisible.
    if (spin > 0 && !poses.has(index)) {
      for (let back = 1; back < LOOP_FRAMES; back++) {
        const candidate = (index - back + LOOP_FRAMES) % LOOP_FRAMES
        if (poses.has(candidate)) {
          index = candidate
          break
        }
      }
    }
    const { ink, inside } = poseAt(index)

    // Each live poke as a spring: `wave` swings outward, overshoots inward and settles;
    // `heat` is the plain fade, used to flash the shoved glyphs in the accent colour.
    pokes = pokes.filter((p) => now - p.born < POKE_LIFE_MS)
    const springs = pokes.map((p) => {
      const age = now - p.born
      const fade = Math.exp(-age / POKE_DECAY_MS)
      return {
        x: p.x * cellW,
        y: p.y * cellH,
        wave: Math.sin((age / 1000) * POKE_HZ * Math.PI * 2) * fade,
        heat: fade,
      }
    })
    const radius = POKE_RADIUS * cellH
    const push = POKE_PUSH * cellH
    // A soft light that swings across the face as the figure turns.
    const light = Math.sin((index / LOOP_FRAMES) * Math.PI * 2)

    // Beyond 3 radii the Gaussian falloff is under 0.0002, so those cells skip the maths.
    const reach = radius * 3

    const cells = cols * rows
    bucketN.fill(0)
    drawn.fill(0)
    figure.fill(0)
    let unsettled = false
    const morphing = now - lastMorph < MORPH_MS

    for (let i = 0; i < ink.length; i++) {
      const cover = ink[i] / 255
      const isInside = inside[i] === 1
      if (cover < 0.04 && !isInside) continue
      figure[i] = 1
      const x = i % cols
      const y = Math.floor(i / cols)

      // Shove this glyph away from any nearby poke, in pixels.
      let offX = 0
      let offY = 0
      let heat = 0
      for (const s of springs) {
        const dx = x * cellW - s.x
        const dy = y * cellH - s.y
        if (dx > reach || dx < -reach || dy > reach || dy < -reach) continue
        const d = Math.hypot(dx, dy)
        if (d < 0.5) continue // the clicked glyph itself has no direction to move in
        const falloff = Math.exp(-((d / radius) ** 2))
        const amount = push * falloff * s.wave
        offX += (dx / d) * amount
        offY += (dy / d) * amount
        heat = Math.max(heat, falloff * s.heat)
      }

      let glyph: string
      let color: number // bucket: 0 ink, 1 field, 2 accent
      let opacity: number

      if (cover >= 0.04) {
        if (cover >= 0.6) {
          // Solid body: `$` inside the strokes, `@` where they meet the paper.
          const rim =
            (x > 0 && ink[i - 1] < 90) ||
            (x < cols - 1 && ink[i + 1] < 90) ||
            (y > 0 && ink[i - cols] < 90) ||
            (y < rows - 1 && ink[i + cols] < 90)
          glyph = rim ? "@" : "$"
        } else {
          glyph = pick(EDGE_RAMP, cover / 0.6)
        }
        color = 0
        opacity = 0.55 + cover * 0.3
      } else {
        const shade =
          0.5 +
          0.3 * light * ((x - cols / 2) / (cols / 4)) +
          0.2 * Math.sin(x * 0.21 + y * 0.37 + t * 0.9)
        glyph = pick(SKIN_RAMP, Math.min(1, shade * 0.85))
        color = 1
        opacity = 0.3
      }

      if (heat > 0.45) {
        color = 2
        opacity = Math.max(opacity, 0.7)
      }

      // The cursor trail passing over: a flicker of scramble glyphs in the accent colour,
      // like the intro decode, then the cell settles back on its own glyph as the blue fades.
      if (morphing) {
        const age = (now - morphBorn[i]) / MORPH_MS
        if (age < 1) {
          if (age < 0.45) {
            glyph = SCRAMBLE[Math.floor((seeds[i] * 97 + now / 60) % SCRAMBLE.length)]
          }
          if (age < 0.8) {
            color = 2
            opacity = Math.max(opacity, 0.7 * (1 - age * age))
          }
        }
      }

      if (elapsed < reveal[i]) {
        unsettled = true
        if (elapsed < reveal[i] - SCRAMBLE_MS) continue
        glyph = SCRAMBLE[Math.floor((seeds[i] * 97 + now / 60) % SCRAMBLE.length)]
        color = 2
        opacity = 0.6
      }

      if (glyph === " ") continue
      drawn[i] = 1
      const slot = color * cells + bucketN[color]++
      bucketX[slot] = x * cellW + offX
      bucketY[slot] = y * cellH + offY
      // Quantize opacity (to 5% steps) so neighbouring glyphs usually share one alpha.
      bucketA[slot] = Math.round(opacity * 20) / 20
      bucketG[slot] = glyph
    }
    decoding = unsettled

    ctx.clearRect(0, 0, width, height)
    ctx.font = `${fontSize}px "JetBrains Mono", ui-monospace, monospace`
    ctx.textBaseline = "top"
    // Canvas state changes aren't free: one fillStyle per bucket, and globalAlpha only when
    // it differs from the previous glyph's.
    let alpha = -1
    const palette = [colors.ink, colors.field, colors.accent]
    for (let b = 0; b < 3; b++) {
      if (bucketN[b] === 0) continue
      ctx.fillStyle = palette[b]
      const end = b * cells + bucketN[b]
      for (let slot = b * cells; slot < end; slot++) {
        const a = bucketA[slot]
        if (a !== alpha) ctx.globalAlpha = alpha = a
        ctx.fillText(bucketG[slot], bucketX[slot], bucketY[slot])
      }
    }
    ctx.globalAlpha = 1
  }

  const loop = (now: number) => {
    frame = requestAnimationFrame(loop)
    // rAF timestamps jitter by a fraction of a millisecond, so a strict `< FRAME_MS` check
    // drops frames that arrive at 33.2ms: 60Hz screens stutter between 30 and 20fps, and
    // 30Hz ones (iOS Low Power Mode) fall toward 15fps. Allow a fifth of a frame of slack.
    // The cursor trail redraws at the display rate, so match it while it crosses the art.
    const active = pokes.length > 0 || spin > ACTIVE_SPIN || now - lastMorph < MORPH_MS
    const budget = active ? ACTIVE_FRAME_MS : FRAME_MS
    if (now - lastFrame < budget * 0.8) return
    lastFrame = now
    draw(now)
  }

  const run = () => {
    cancelAnimationFrame(frame)
    if (reduceMotion.matches || document.hidden) {
      draw(performance.now())
    } else {
      frame = requestAnimationFrame(loop)
    }
  }

  const onResize = () => {
    layout()
    warmPoses()
    run()
  }
  const onTheme = () => {
    readColors()
    run()
  }
  // The grid cell under the pointer, and whether a glyph is drawn there.
  const hit = (event: MouseEvent) => {
    const rect = canvas.getBoundingClientRect()
    const x = (event.clientX - rect.left) / cellW
    const y = (event.clientY - rect.top) / cellH
    const col = Math.floor(x)
    const row = Math.floor(y)
    const onGlyph =
      col >= 0 && col < cols && row >= 0 && row < rows && drawn[row * cols + col] === 1
    return { x, y, onGlyph }
  }

  // Marks every cell within MORPH_RADIUS of a trail segment, stepping along it so a fast
  // flick still leaves an unbroken stroke. Only cells, not whole frames, so it's cheap.
  const onTrailMove = (event: CustomEvent<TrailMove>) => {
    if (cols === 0 || decoding) return
    const { fromX, fromY, x, y } = event.detail
    const now = performance.now()
    const steps = Math.max(1, Math.ceil(Math.hypot(x - fromX, y - fromY) / (MORPH_RADIUS / 2)))
    const rx = Math.ceil(MORPH_RADIUS / cellW)
    const ry = Math.ceil(MORPH_RADIUS / cellH)
    for (let s = 1; s <= steps; s++) {
      const px = fromX + ((x - fromX) * s) / steps - originX
      const py = fromY + ((y - fromY) * s) / steps - originY
      const col = Math.floor(px / cellW)
      const row = Math.floor(py / cellH)
      for (let r = Math.max(0, row - ry); r <= Math.min(rows - 1, row + ry); r++) {
        for (let c = Math.max(0, col - rx); c <= Math.min(cols - 1, col + rx); c++) {
          const dx = (c + 0.5) * cellW - px
          const dy = (r + 0.5) * cellH - py
          if (dx * dx + dy * dy <= MORPH_RADIUS * MORPH_RADIUS) morphBorn[r * cols + c] = now
        }
      }
    }
    lastMorph = now
  }

  // Whether the figure covers a point on the page, for the cursor trail's hand-off.
  // During the intro the art ignores the trail, so the trail draws over it as usual.
  const inkAt = (x: number, y: number) => {
    if (decoding) return false
    const col = Math.floor((x - originX) / cellW)
    const row = Math.floor((y - originY) / cellH)
    return col >= 0 && col < cols && row >= 0 && row < rows && figure[row * cols + col] === 1
  }

  // Reacts on pointerdown, not click: on phones `click` only fires once the finger lifts,
  // so the art answered a beat after the touch.
  const onPointerDown = (event: PointerEvent) => {
    if (!event.isPrimary || event.button !== 0) return
    // The spin and poke are pure motion, so they stay off for reduced-motion users, and
    // they wait for the intro to finish decoding the figure.
    if (reduceMotion.matches || cols === 0 || decoding) return
    const { x, y, onGlyph } = hit(event)
    if (!onGlyph) return
    pokes = [...pokes, { x, y, born: performance.now() }].slice(-MAX_POKES)
    spin = 1
    // Tell the cursor trail (cursorTrail.inline.ts) so its glyphs get the same jelly shove,
    // in page pixels since the two canvases don't share a grid.
    const detail: SplashPoke = {
      x: event.clientX,
      y: event.clientY,
      radius: POKE_RADIUS * cellH,
      push: POKE_PUSH * cellH,
      hz: POKE_HZ,
      decayMs: POKE_DECAY_MS,
      lifeMs: POKE_LIFE_MS,
    }
    document.dispatchEvent(new CustomEvent("splashpoke", { detail }))
  }
  const onPointerMove = (event: PointerEvent) => {
    // Only the cursor changes on hover; the art itself reacts to presses alone.
    const clickable = !reduceMotion.matches && cols > 0 && !decoding && hit(event).onGlyph
    canvas.style.cursor = clickable ? "pointer" : ""
  }

  // `touch-action: manipulation` (homeSplash.scss) is not honoured by every iOS Safari, so
  // also cancel the second tap of a quick double-tap; that is the gesture Safari zooms on.
  // Only that tap's default action is dropped: pointerdown (the art's poke) still fires, and
  // pinch-zoom ends with several touches, so it is left alone.
  let lastTapEnd = 0
  const onTouchEnd = (event: TouchEvent) => {
    if (event.touches.length > 0 || event.changedTouches.length !== 1) return
    const now = event.timeStamp
    if (now - lastTapEnd < DOUBLE_TAP_MS) event.preventDefault()
    lastTapEnd = now
  }
  splash.addEventListener("touchend", onTouchEnd, { passive: false })

  const resizeObserver = new ResizeObserver(onResize)
  resizeObserver.observe(canvas)
  document.addEventListener("themechange", onTheme)
  document.addEventListener("visibilitychange", run)
  reduceMotion.addEventListener("change", run)
  canvas.addEventListener("pointerdown", onPointerDown)
  canvas.addEventListener("pointermove", onPointerMove)
  document.addEventListener("trailmove", onTrailMove)
  window.splashInkAt = inkAt

  const clock = splash.querySelector<HTMLElement>("[data-splash-clock]")
  const tokyoTime = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Tokyo",
    hour: "2-digit",
    minute: "2-digit",
  })
  const tick = () => {
    if (clock) clock.textContent = `${tokyoTime.format(new Date())} JST`
  }
  tick()
  const clockTimer = window.setInterval(tick, 15_000)

  readColors()
  layout()
  start = performance.now()
  splash.classList.add("splash-ready")

  if (document.fonts) {
    void document.fonts.ready.then(run, run)
  }
  run()
  warmPoses()

  window.addCleanup(() => {
    cancelAnimationFrame(frame)
    cancelIdle(warmTimer)
    window.clearInterval(clockTimer)
    resizeObserver.disconnect()
    document.removeEventListener("themechange", onTheme)
    document.removeEventListener("visibilitychange", run)
    reduceMotion.removeEventListener("change", run)
    canvas.removeEventListener("pointerdown", onPointerDown)
    canvas.removeEventListener("pointermove", onPointerMove)
    document.removeEventListener("trailmove", onTrailMove)
    if (window.splashInkAt === inkAt) delete window.splashInkAt
    splash.removeEventListener("touchend", onTouchEnd)
  })
})
