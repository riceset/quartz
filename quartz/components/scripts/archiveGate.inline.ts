// The archive door at the end of the Articles page.
//
// The door's own movement (ivy parting, door swinging) is plain CSS keyed off the link's
// data-open, :hover and :focus-visible (see archiveGate.scss). This script reveals the
// door from the cue above it, and on a tap swings the door open before going through it to
// the Archive page (the door is an ordinary link to it, so without scripts it still works).

// Long enough to see the door swing wide (its transition is 0.8s) before the page changes.
const ENTER_MS = 650

// Going through the door is remembered for the rest of the tab's session, so coming back
// from the Archive finds the door still in view, where it was. sessionStorage can throw
// (private mode, blocked storage), in which case the page simply starts folded.
const STORAGE_KEY = "archive-gate"
type Saved = { revealed: boolean; y?: number }
const load = (): Saved => {
  try {
    return JSON.parse(sessionStorage.getItem(STORAGE_KEY) ?? "") as Saved
  } catch {
    return { revealed: false }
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
  const door = document.querySelector<HTMLAnchorElement>("[data-archive-gate]")
  const section = door?.closest<HTMLElement>("[data-archive]")
  const cue = document.querySelector<HTMLAnchorElement>("[data-archive-cue]")
  if (!door || !section) return

  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)")

  // Reveal the archive scene (hidden until the cue is tapped; see archiveGate.scss). "now"
  // fades the drawing in; "restored" shows it straight away.
  const reveal = (how: "now" | "restored") => {
    if (section.hasAttribute("data-revealed")) return
    section.setAttribute("data-revealed", how)
    cue?.setAttribute("aria-expanded", "true")
  }
  const fold = () => {
    section.removeAttribute("data-revealed")
    cue?.setAttribute("aria-expanded", "false")
  }

  // All scrolling is the browser's own (one smooth scroll, or a jump with reduced motion), so
  // on phones it follows the toolbar and the page's real height. (Faking it by sliding the
  // content with a transform after a jump stuttered and left ghost frames on iOS Safari.)
  const scrollMode = (): ScrollBehavior => (reduceMotion.matches ? "instant" : "smooth")
  // Resolves once the page has stopped scrolling (a few frames in a row with no movement),
  // or after a second at most, whichever comes first.
  let waiting = 0
  const scrollSettled = () =>
    new Promise<void>((resolve) => {
      const id = ++waiting
      let last = window.scrollY
      let still = 0
      const started = performance.now()
      const tick = () => {
        if (id !== waiting) return
        still = window.scrollY === last ? still + 1 : 0
        last = window.scrollY
        if (still >= 3 || performance.now() - started > 1000) resolve()
        else requestAnimationFrame(tick)
      }
      requestAnimationFrame(tick)
    })
  const stopScroll = () => {
    waiting++
  }

  // Coming back (browser back/forward) from the Archive: show the door already in view,
  // closed, at the scroll position we left from. Any other arrival starts folded.
  const saved = load()
  if (!returning) save({ revealed: false })
  if (location.hash === "#archive" || (saved.revealed && returning)) reveal("restored")
  if (saved.revealed && returning && typeof saved.y === "number") {
    window.scrollTo({ top: saved.y, behavior: "instant" })
  }

  // The cue after the last article toggles the scene. Folded, a tap reveals it (the drawing
  // fades in) and scrolls to the very end of the page, where the door sits in the middle of
  // the screen; revealed, a tap folds it away.
  const onCue = (event: MouseEvent) => {
    // Handled here entirely: kept from the page router too, which would otherwise add
    // #archive to the address, and a reload would then reveal the scene again.
    event.preventDefault()
    event.stopPropagation()
    stopScroll()
    if (section.hasAttribute("data-revealed")) {
      // Folding shortens the page. Near its end the browser would have to jump up to the new
      // end, so first scroll smoothly to where that end will be, then fold: nothing moves.
      // Where the folded page will end is measured by folding and unfolding within the same
      // frame, before anything is painted. The page's height is held meanwhile (the body
      // still shrinks, and that is what is measured): if the page itself got shorter, even
      // for that instant, the browser would pull the scroll position up with it. Scroll
      // anchoring is off for the same instant too, or the browser would scroll to keep the
      // folded-away door "in place" (it is put back next frame).
      const root = document.documentElement
      root.style.overflowAnchor = "none"
      requestAnimationFrame(() => root.style.removeProperty("overflow-anchor"))
      root.style.minHeight = `${root.scrollHeight}px`
      fold()
      const foldedEnd = Math.round(
        document.body.getBoundingClientRect().height - window.innerHeight,
      )
      reveal("restored")
      root.style.removeProperty("min-height")
      if (window.scrollY <= foldedEnd) return fold()
      window.scrollTo({ top: foldedEnd, behavior: scrollMode() })
      const settled = scrollSettled()
      const id = waiting
      settled.then(() => {
        // Not if another tap has taken over meanwhile.
        if (id === waiting) fold()
      })
      return
    }
    reveal("now")
    // Past the end on purpose: the browser stops at the page's real end, whatever its
    // toolbar is doing, so this is a single scroll that never falls short.
    window.scrollTo({ top: document.documentElement.scrollHeight, behavior: scrollMode() })
  }

  // Tapping the door swings it open, then goes through to the Archive. Modifier clicks
  // (new tab, new window) are left to the browser.
  let entering: number | undefined
  const onDoor = (event: MouseEvent) => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || event.button !== 0)
      return
    save({ revealed: true, y: window.scrollY })
    if (reduceMotion.matches) return // the router follows the link straight away
    event.preventDefault()
    event.stopPropagation()
    if (entering !== undefined) return
    door.setAttribute("data-open", "")
    const url = new URL(door.href)
    entering = window.setTimeout(() => window.spaNavigate(url), ENTER_MS)
  }

  door.addEventListener("click", onDoor)
  cue?.addEventListener("click", onCue)

  window.addCleanup(() => {
    stopScroll()
    window.clearTimeout(entering)
    door.removeEventListener("click", onDoor)
    cue?.removeEventListener("click", onCue)
  })
})
