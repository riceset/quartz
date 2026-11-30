// The archive door at the end of the Articles page.
//
// The door's own movement (ivy parting, door swinging) is plain CSS keyed off the link's
// data-open, :hover and :focus-visible (see archiveGate.scss). This script reveals the
// door from the cue above it, and on a tap swings the door open before going through it to
// the Archive page (the door is an ordinary link to it, so without scripts it still works).

const SCROLL_MS = 850
// Long enough to see the door swing wide (its transition is 0.8s) before the page changes.
const ENTER_MS = 650
// Folding: how long the drawing takes to fade out before the scene collapses.
const FADE_OUT_MS = 450

const EASE = "cubic-bezier(.45,0,.4,1)"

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

  let fading: Animation | undefined
  let glide: Animation[] = []
  const stopScroll = () => {
    glide.forEach((animation) => animation.cancel())
    glide = []
  }
  // Smooth out a jump the page has just made: content that has just moved up by `distance`
  // pixels (negative: down) is shifted back to where it was and slid into place as a Web
  // Animation, on the compositor, so it stays smooth while the main thread is busy.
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

  // Coming back (browser back/forward) from the Archive: show the door already in view,
  // closed, at the scroll position we left from. Any other arrival starts folded.
  const saved = load()
  if (!returning) save({ revealed: false })
  if (location.hash === "#archive" || (saved.revealed && returning)) reveal("restored")
  if (saved.revealed && returning && typeof saved.y === "number") {
    window.scrollTo({ top: saved.y, behavior: "instant" })
  }

  // The cue after the last article toggles the scene. Folded, a tap reveals it (the drawing
  // fades in) and glides to the very end of the page, where the door sits in the middle of
  // the screen (a plain jump with reduced motion); revealed, a tap folds it away.
  const onCue = (event: MouseEvent) => {
    // Handled here entirely: kept from the page router too, which would otherwise add
    // #archive to the address, and a reload would then reveal the scene again.
    event.preventDefault()
    event.stopPropagation()
    if (!cue) return
    // Both ways the page jumps at once and glideBy() turns the jump into a smooth slide: a
    // smooth scroll would stutter here, competing with the layout change and the fade-in.
    if (section.hasAttribute("data-revealed")) {
      if (fading) return // already on its way out
      // Folding shortens the page: keep the cue where it is on screen, and if the browser
      // has to pull the page up (at its end), slide that too.
      const collapse = () => {
        const before = cue.getBoundingClientRect().top
        fold()
        window.scrollTo({
          top: window.scrollY + (cue.getBoundingClientRect().top - before),
          behavior: "instant",
        })
        glideBy(before - cue.getBoundingClientRect().top)
      }
      const head = section.querySelector<HTMLElement>(".archive-head")
      if (reduceMotion.matches || !head) return collapse()
      // The drawing fades out first (the fade-in reversed), and only then is the scene
      // folded away. The chevron flips at once (data-folding, see archiveGate.scss).
      section.setAttribute("data-folding", "")
      cue.setAttribute("aria-expanded", "false")
      // The footer's copyright goes with it (folded, the page ends at the cue; see the
      // footer rule in archiveGate.scss), so it fades out alongside.
      const timing = { duration: FADE_OUT_MS, easing: "ease", fill: "forwards" } as const
      const footer = document.querySelector<HTMLElement>("#quartz-body > footer")
      const animation = head.animate(
        [
          { opacity: 1, translate: "0 0" },
          { opacity: 0, translate: "0 0.75rem" },
        ],
        timing,
      )
      const footerFade = footer?.animate([{ opacity: 1 }, { opacity: 0 }], timing)
      fading = animation
      animation.finished
        .then(() => {
          section.removeAttribute("data-folding")
          collapse()
          // Hidden now, so dropping the held end state shows nothing.
          animation.cancel()
          footerFade?.cancel()
          fading = undefined
        })
        .catch(() => {})
      return
    }
    reveal("now")
    const end = () => document.documentElement.scrollHeight - window.innerHeight
    const from = window.scrollY
    window.scrollTo({ top: end(), behavior: "instant" })
    // While the content slides, some browsers measure the page a few pixels short and pull
    // the scroll position up with it; once the slide is over, finish the last stretch.
    glideBy(window.scrollY - from, () => {
      if (end() - window.scrollY > 1) window.scrollTo({ top: end(), behavior: "smooth" })
    })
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
    fading?.cancel()
    document
      .querySelector("#quartz-body > footer")
      ?.getAnimations()
      .forEach((a) => a.cancel())
    window.clearTimeout(entering)
    door.removeEventListener("click", onDoor)
    cue?.removeEventListener("click", onCue)
  })
})
