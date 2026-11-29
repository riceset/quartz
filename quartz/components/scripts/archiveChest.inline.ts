// Opens and closes the archive chest on the Articles page.
//
// The slips are ordinary list items laid out by CSS. To make them look like they come out of
// the chest, each one is animated FROM the chest's mouth TO the place CSS already gave it
// (the FLIP technique: measure the final spot, then play the move toward it). Closing plays
// the same arc backwards before the list is hidden and the lid shuts.

const LID_DELAY = 220 // let the lid start swinging before the first slip leaves
const STAGGER = 55
const RISE = 70 // how high a slip arcs above the straight line on its way out
const SCROLL_MS = 850

// The scroll on open uses the same curve as the list collapsing on close.
const EASE = "cubic-bezier(.45,0,.4,1)"

// The chest remembers being open for the rest of the tab's session, so reading an archived
// article and coming back finds it still open. sessionStorage can throw (private mode,
// blocked storage), in which case the chest simply starts closed.
const STORAGE_KEY = "archive-chest"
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
  const button = document.querySelector<HTMLButtonElement>("[data-archive-chest]")
  const list = document.querySelector<HTMLOListElement>("[data-archive-list]")
  const chest = button?.querySelector<HTMLElement>("[data-chest]")
  if (!button || !list || !chest) return

  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)")
  const items = () => Array.from(list.children) as HTMLElement[]
  let running: Animation[] = []
  let thudTimer = 0

  const stopRunning = () => {
    running.forEach((animation) => animation.cancel())
    running = []
  }

  // Masonry (see .archive-list[data-masonry] in archiveChest.scss): each slip spans one 1px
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

  // The point just above the open chest that every slip leaves from and returns to.
  const mouth = () => {
    const box = chest.getBoundingClientRect()
    return { x: box.left + box.width / 2, y: box.top - 6 }
  }

  const path = (item: HTMLElement, index: number) => {
    const from = mouth()
    const box = item.getBoundingClientRect()
    const dx = from.x - (box.left + box.width / 2)
    const dy = from.y - (box.top + box.height / 2)
    const spin = index % 2 ? 14 : -14
    return {
      chest: `translate(${dx}px, ${dy}px) scale(0.12) rotate(${spin}deg)`,
      arc: `translate(${dx * 0.45}px, ${dy * 0.45 - RISE}px) scale(0.72) rotate(${-spin / 2}deg)`,
    }
  }

  // Bring the opened chest and its slips into view: scroll down until the Archive heading
  // reaches the top (minus its scroll-margin), but never scroll up.
  //
  // The page jumps to the final position at once, and the content column and footer are
  // shifted back down by the same distance so nothing visibly moves; that shift is then
  // animated away. It looks like a smooth scroll, but runs as a Web Animation on the
  // browser's compositor thread, so it stays smooth while the main thread is busy starting
  // the lid and slip animations (a frame-by-frame scrollTo stalled there and then jumped).
  // The sticky rail/toolbar sits outside these elements and stays put.
  const section = button.closest<HTMLElement>("[data-archive]")
  let glide: Animation[] = []
  const stopScroll = () => {
    glide.forEach((animation) => animation.cancel())
    glide = []
  }
  const revealArchive = () => {
    stopScroll()
    if (!section) return
    const margin = parseFloat(getComputedStyle(section).scrollMarginTop) || 0
    const from = window.scrollY
    const to = section.getBoundingClientRect().top + from - margin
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
    window.clearTimeout(thudTimer)
    chest.removeAttribute("data-thud")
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
      const { chest: start, arc } = path(item, i)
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
          delay: LID_DELAY + i * STAGGER,
          easing: "cubic-bezier(.22,.85,.3,1)",
          fill: "backwards",
        },
      )
    })
  }

  const shut = () => {
    button.setAttribute("aria-expanded", "false")
    list.hidden = true
    save({ open: false })
    if (reduceMotion.matches) return
    // Settle the chest once the lid lands.
    thudTimer = window.setTimeout(() => {
      chest.setAttribute("data-thud", "")
    }, 520)
  }

  const close = () => {
    stopRunning()
    stopScroll()
    if (reduceMotion.matches) return shut()

    const slips = items()
    running = slips.map((item, i) => {
      const { chest: end, arc } = path(item, i)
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
    if (button.getAttribute("aria-expanded") === "true") close()
    else open()
  }

  const onAnimationEnd = (event: AnimationEvent) => {
    if (event.target === chest) chest.removeAttribute("data-thud")
  }

  // A slight lean toward the mouse, so the chest feels like an object on the desk.
  const onPointerMove = (event: PointerEvent) => {
    if (event.pointerType !== "mouse" || reduceMotion.matches) return
    const stage = chest.parentElement!.getBoundingClientRect()
    const px = (event.clientX - stage.left) / stage.width - 0.5
    const py = (event.clientY - stage.top) / stage.height - 0.5
    chest.style.setProperty("--chest-ry", `${(-32 + px * 14).toFixed(2)}deg`)
    chest.style.setProperty("--chest-rx", `${(-22 - py * 8).toFixed(2)}deg`)
  }
  const onPointerLeave = () => {
    chest.style.removeProperty("--chest-ry")
    chest.style.removeProperty("--chest-rx")
  }

  // Restore a chest left open: show it already open, skipping the lid swing and the flight.
  const saved = load()
  if (saved.open) {
    chest.setAttribute("data-instant", "")
    button.setAttribute("aria-expanded", "true")
    list.hidden = false
    layout()
    if (returning && typeof saved.y === "number") {
      window.scrollTo({ top: saved.y, behavior: "instant" })
    }
    requestAnimationFrame(() => requestAnimationFrame(() => chest.removeAttribute("data-instant")))
  }

  // Leaving the page with the chest open: remember where we were for the way back.
  const onPrenav = () => {
    if (button.getAttribute("aria-expanded") === "true") save({ open: true, y: window.scrollY })
  }

  button.addEventListener("click", toggle)
  document.addEventListener("prenav", onPrenav)
  button.addEventListener("pointermove", onPointerMove)
  button.addEventListener("pointerleave", onPointerLeave)
  chest.addEventListener("animationend", onAnimationEnd)

  window.addCleanup(() => {
    resizes.disconnect()
    stopRunning()
    stopScroll()
    window.clearTimeout(thudTimer)
    button.removeEventListener("click", toggle)
    document.removeEventListener("prenav", onPrenav)
    button.removeEventListener("pointermove", onPointerMove)
    button.removeEventListener("pointerleave", onPointerLeave)
    chest.removeEventListener("animationend", onAnimationEnd)
  })
})
