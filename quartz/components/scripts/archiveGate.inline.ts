// Opens and closes the archive gate on the Articles page.
//
// The gate's own movement (doors swinging, bamboo stirring) is plain CSS keyed off the
// button's aria-expanded, :hover and :focus-visible (see archiveGate.scss). This script
// toggles that state and flies the paper slips through the doorway.
//
// The slips are ordinary list items laid out by CSS. To make them look like they come out of
// the gate, each one is animated FROM the doorway TO the place CSS already gave it (the FLIP
// technique: measure the final spot, then play the move toward it). Closing plays the same
// arc backwards before the list is hidden and the doors close.

const DOOR_DELAY = 260 // let the doors start to swing before the first slip leaves
const STAGGER = 55
const RISE = 70 // how high a slip arcs above the straight line on its way out
const SCROLL_MS = 850

// The scroll on open uses the same curve as the list collapsing on close.
const EASE = "cubic-bezier(.45,0,.4,1)"

// The gate remembers being open for the rest of the tab's session, so reading an archived
// article and coming back finds it still open. sessionStorage can throw (private mode,
// blocked storage), in which case the gate simply starts closed.
const STORAGE_KEY = "archive-gate"
type Saved = { open: boolean; y?: number }
const load = (): Saved => {
  try {
    return JSON.parse(sessionStorage.getItem(STORAGE_KEY) ?? "") as Saved
  } catch {
    return { open: false }
  }
}
const save = (state: Saved) => {
  try {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(state))
  } catch {}
}

// Back/forward arrive as popstate before Quartz swaps the page in; only then is the saved
// scroll position put back (a fresh visit from a link should start at the top as usual).
let cameBack = false
window.addEventListener("popstate", () => {
  cameBack = true
})

document.addEventListener("nav", () => {
  const returning = cameBack
  cameBack = false
  const button = document.querySelector<HTMLButtonElement>("[data-archive-gate]")
  const list = document.querySelector<HTMLOListElement>("[data-archive-list]")
  const doorway = button?.querySelector<SVGElement>("[data-gate-mouth]")
  if (!button || !list || !doorway) return

  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)")
  const items = () => Array.from(list.children) as HTMLElement[]
  const isOpen = () => button.getAttribute("aria-expanded") === "true"
  const section = button.closest<HTMLElement>("[data-archive]")
  // Reveal the archive scene (hidden until the cue is tapped; see archiveGate.scss). "now"
  // fades the drawing in; "restored" shows it straight away. Not remembered: a reload or a
  // fresh visit starts folded again.
  const cue = document.querySelector<HTMLAnchorElement>("[data-archive-cue]")
  const reveal = (how: "now" | "restored") => {
    if (!section || section.hasAttribute("data-revealed")) return
    section.setAttribute("data-revealed", how)
    cue?.setAttribute("aria-expanded", "true")
  }
  // Fold it away again (closing the gate first if it is open).
  const fold = () => {
    if (!section) return
    if (isOpen()) {
      stopRunning()
      stopScroll()
      shut()
    }
    section.removeAttribute("data-revealed")
    cue?.setAttribute("aria-expanded", "false")
  }
  let running: Animation[] = []

  const stopRunning = () => {
    running.forEach((animation) => animation.cancel())
    running = []
  }

  // Masonry (see .archive-list[data-masonry] in archiveGate.scss): each slip spans one 1px
  // grid row per pixel of its height plus the gap, so it packs under the shorter column. The
  // slips stay in date order in the DOM, so Tab and screen readers still read them in order.
  // Only measurable while the list is shown; open() and the restore below call it right after
  // un-hiding, before the slips' flight paths are measured.
  const layout = () => {
    if (list.hidden) return
    const gap = parseFloat(getComputedStyle(list).columnGap) || 0
    list.setAttribute("data-masonry", "")
    for (const item of items()) {
      const slip = item.firstElementChild as HTMLElement | null
      if (slip) item.style.gridRowEnd = `span ${Math.ceil(slip.offsetHeight + gap)}`
    }
  }
  // A slip changes height when the window resizes or the title font finishes loading.
  const resizes = new ResizeObserver(layout)
  for (const item of items()) {
    if (item.firstElementChild) resizes.observe(item.firstElementChild)
  }

  // The middle of the doorway, which every slip leaves from and returns to. The drawing
  // marks it with a tiny invisible circle.
  const mouth = () => {
    const box = doorway.getBoundingClientRect()
    return { x: box.left + box.width / 2, y: box.top + box.height / 2 }
  }

  const path = (item: HTMLElement, index: number) => {
    const from = mouth()
    const box = item.getBoundingClientRect()
    const dx = from.x - (box.left + box.width / 2)
    const dy = from.y - (box.top + box.height / 2)
    const spin = index % 2 ? 14 : -14
    return {
      gate: `translate(${dx}px, ${dy}px) scale(0.12) rotate(${spin}deg)`,
      arc: `translate(${dx * 0.45}px, ${dy * 0.45 - RISE}px) scale(0.72) rotate(${-spin / 2}deg)`,
    }
  }

  // Bring the opened gate and its slips into view: scroll down until the drawing reaches the
  // top (minus its scroll-margin), but never scroll up.
  //
  // The page jumps to the final position at once, and the content column and footer are
  // shifted back down by the same distance so nothing visibly moves; that shift is then
  // animated away. It looks like a smooth scroll, but runs as a Web Animation on the
  // browser's compositor thread, so it stays smooth while the main thread is busy starting
  // the slip animations (a frame-by-frame scrollTo stalled there and then jumped).
  // The sticky rail/toolbar sits outside these elements and stays put.
  // The drawing's box, not the whole section: the section is a tall, mostly empty scene,
  // and scrolling to its top would leave the gate and the slips below the fold.
  const target = button.parentElement
  let glide: Animation[] = []
  const stopScroll = () => {
    glide.forEach((animation) => animation.cancel())
    glide = []
  }
  // Smooth out a jump the page has just made: content that has just moved up by `distance`
  // pixels (negative: down) is shifted back to where it was and slid into place on the
  // compositor, as revealArchive() below does.
  // `then` runs once the slide has finished (not if it is cancelled).
  const glideBy = (distance: number, then?: () => void) => {
    stopScroll()
    if (reduceMotion.matches || Math.abs(distance) < 1) return then?.()
    const movers = document.querySelectorAll<HTMLElement>(
      "#quartz-body > .center, #quartz-body > footer",
    )
    glide = Array.from(movers, (element) =>
      element.animate([{ transform: `translateY(${distance}px)` }, { transform: "none" }], {
        duration: SCROLL_MS,
        easing: EASE,
      }),
    )
    Promise.all(glide.map((animation) => animation.finished))
      .then(() => then?.())
      .catch(() => {})
  }
  const revealArchive = () => {
    stopScroll()
    if (!target) return
    const margin = parseFloat(getComputedStyle(target).scrollMarginTop) || 0
    const from = window.scrollY
    const to = target.getBoundingClientRect().top + from - margin
    if (to <= from) return
    // "instant" overrides the page-wide `scroll-behavior: smooth`.
    window.scrollTo({ top: to, behavior: "instant" })
    const distance = window.scrollY - from // the browser may clamp at the page end
    if (reduceMotion.matches || distance <= 0) return
    const movers = document.querySelectorAll<HTMLElement>(
      "#quartz-body > .center, #quartz-body > footer",
    )
    glide = Array.from(movers, (element) =>
      element.animate([{ transform: `translateY(${distance}px)` }, { transform: "none" }], {
        duration: SCROLL_MS,
        easing: EASE,
      }),
    )
  }

  // On close, shrink the list's own box so the content below slides up instead of jumping.
  // The slips keep their full layout throughout (the list doesn't clip), so their flight
  // paths stay correct while the box changes size. Opening doesn't grow it the same way:
  // the page has to be full height at once for revealArchive() to scroll far enough.
  const collapse = (options: KeyframeAnimationOptions) =>
    list.animate(
      [
        { height: `${list.offsetHeight}px`, marginTop: getComputedStyle(list).marginTop },
        { height: "0px", marginTop: "0px" },
      ],
      options,
    )

  const open = () => {
    stopRunning()
    button.setAttribute("aria-expanded", "true")
    // Showing the list pushes everything below it down. If the browser's scroll anchor is the
    // footer (it is after a close leaves the page scrolled to the bottom), scroll anchoring
    // would jump the page down to keep the footer in place, before revealArchive() can glide.
    // Turn anchoring off for this layout change and back on next frame.
    const root = document.documentElement
    root.style.overflowAnchor = "none"
    list.hidden = false
    layout()
    save({ open: true })
    revealArchive()
    requestAnimationFrame(() => root.style.removeProperty("overflow-anchor"))
    if (reduceMotion.matches) return

    const slips = items()
    running = slips.map((item, i) => {
      const { gate: start, arc } = path(item, i)
      return item.animate(
        [
          { transform: start, opacity: 0 },
          { opacity: 0, offset: 0.12 },
          { opacity: 1, offset: 0.3 },
          { transform: arc, offset: 0.55 },
          { transform: "none", opacity: 1 },
        ],
        {
          duration: 720,
          delay: DOOR_DELAY + i * STAGGER,
          easing: "cubic-bezier(.22,.85,.3,1)",
          fill: "backwards",
        },
      )
    })
  }

  // Closing the doors is just the state change; CSS swings them shut.
  const shut = () => {
    button.setAttribute("aria-expanded", "false")
    list.hidden = true
    save({ open: false })
  }

  const close = () => {
    stopRunning()
    stopScroll()
    if (reduceMotion.matches) return shut()

    const slips = items()
    running = slips.map((item, i) => {
      const { gate: end, arc } = path(item, i)
      // The last slip out goes back in first.
      const order = slips.length - 1 - i
      return item.animate(
        [
          { transform: "none", opacity: 1 },
          { transform: arc, offset: 0.45 },
          { opacity: 1, offset: 0.85 },
          { transform: end, opacity: 0 },
        ],
        {
          duration: 460,
          delay: order * 28,
          easing: "cubic-bezier(.5,0,.6,1)",
          fill: "forwards",
        },
      )
    })
    running.push(
      collapse({
        duration: 460 + (slips.length - 1) * 28,
        delay: 80,
        easing: EASE,
        fill: "forwards",
      }),
    )
    const batch = running
    Promise.all(batch.map((animation) => animation.finished))
      .then(() => {
        if (running !== batch) return
        shut()
        stopRunning()
      })
      .catch(() => {
        // Cancelled by another click; that click has already taken over.
      })
  }

  const toggle = () => {
    if (isOpen()) close()
    else open()
  }

  // Coming back (browser back/forward) to a gate left open: show it already open, skipping
  // the swing and the flight. Any other arrival, a reload included, starts folded and closed.
  const saved = load()
  if (saved.open && !returning) save({ open: false })
  if (location.hash === "#archive" || (saved.open && returning)) reveal("restored")
  if (saved.open && returning) {
    button.setAttribute("data-instant", "")
    button.setAttribute("aria-expanded", "true")
    list.hidden = false
    layout()
    if (returning && typeof saved.y === "number") {
      window.scrollTo({ top: saved.y, behavior: "instant" })
    }
    requestAnimationFrame(() => requestAnimationFrame(() => button.removeAttribute("data-instant")))
  }

  // Leaving the page with the gate open: remember where we were for the way back.
  const onPrenav = () => {
    if (isOpen()) save({ open: true, y: window.scrollY })
  }

  // The cue after the last article toggles the archive. Folded, a tap reveals the scene (the
  // drawing fades in) and glides to the very end of the page, where the drawing sits in the
  // middle of the screen (a plain jump with reduced motion); revealed, a tap folds it away.
  const onCue = (event: MouseEvent) => {
    // Handled here entirely: kept from the page router too, which would otherwise add
    // #archive to the address, and a reload would then reveal the scene again.
    event.preventDefault()
    event.stopPropagation()
    // Both ways the page jumps at once and glideBy() turns the jump into a smooth slide: a
    // smooth scroll would stutter here, competing with the layout change and the fade-in.
    if (section?.hasAttribute("data-revealed")) {
      // Folding shortens the page: keep the cue where it is on screen, and if the browser
      // has to pull the page up (at its end), slide that too.
      const before = cue!.getBoundingClientRect().top
      fold()
      window.scrollTo({
        top: window.scrollY + (cue!.getBoundingClientRect().top - before),
        behavior: "instant",
      })
      glideBy(before - cue!.getBoundingClientRect().top)
      return
    }
    reveal("now")
    // Go all the way to the end of the page: the scene is sized so that there it fills the
    // screen above the footer, with the gate in the middle (archiveGate.scss).
    const end = () => document.documentElement.scrollHeight - window.innerHeight
    const from = window.scrollY
    window.scrollTo({ top: end(), behavior: "instant" })
    // While the content slides, some browsers measure the page a few pixels short and pull
    // the scroll position up with it; once the slide is over, finish the last stretch.
    glideBy(window.scrollY - from, () => {
      if (end() - window.scrollY > 1) window.scrollTo({ top: end(), behavior: "smooth" })
    })
  }

  button.addEventListener("click", toggle)
  cue?.addEventListener("click", onCue)
  document.addEventListener("prenav", onPrenav)

  window.addCleanup(() => {
    resizes.disconnect()
    stopRunning()
    stopScroll()
    button.removeEventListener("click", toggle)
    cue?.removeEventListener("click", onCue)
    document.removeEventListener("prenav", onPrenav)
  })
})
