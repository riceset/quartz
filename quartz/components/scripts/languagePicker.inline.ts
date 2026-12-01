// Apply the saved preference before paint, but never replace it on English-only pages.
const siteLangs = ["en", "zh"]
const languageTags: Record<string, string> = {
  en: "en",
  zh: "zh-Hant",
}
const preferredLang = () => {
  const stored = localStorage.getItem("lang")
  return stored && siteLangs.includes(stored) ? stored : "en"
}

// The only translated pages are Home and About. Use the URL before <body> has parsed
// and the Quartz slug after SPA navigation (which doesn't reload the language script).
const isEnglishOnlyPage = () => {
  const slug = document.body?.dataset.slug
  if (slug) return !["index", "about"].includes(slug)
  const path = window.location.pathname.replace(/\/+$/, "") || "/"
  return !["/", "/index", "/index.html", "/about", "/about/index.html"].includes(path)
}

const applyLang = (preference: string) => {
  const englishOnly = isEnglishOnlyPage()
  const lang = englishOnly ? "en" : preference

  document.documentElement.setAttribute("data-lang", lang)
  // The toggle rolls on its own attribute, so switchLangAnimated can start the roll at the
  // tap while the copy is still fading out.
  document.documentElement.setAttribute("data-lang-toggle", lang)
  document.documentElement.setAttribute("data-english-only", String(englishOnly))
  document.documentElement.lang = languageTags[lang] ?? "en"

  for (const button of document.querySelectorAll<HTMLButtonElement>("[data-lang-labels]")) {
    const labels = JSON.parse(button.dataset.langLabels!)
    // Name the toggle for what it does next; on English-only pages, explain why it's off
    // in the reader's chosen language.
    const label = englishOnly
      ? (labels.englishOnly[preference] ?? labels.englishOnly.en)
      : (labels[lang] ?? labels.en)
    button.setAttribute("aria-disabled", String(englishOnly))
    button.setAttribute("aria-label", label)
    button.setAttribute("title", label)
  }

  // Attributes set with localizedAttrs (see components/localized.tsx).
  for (const el of document.querySelectorAll<HTMLElement>("[data-l10n]")) {
    const attrs: Record<string, Record<string, string>> = JSON.parse(el.dataset.l10n!)
    for (const [name, text] of Object.entries(attrs)) el.setAttribute(name, text[lang] ?? text.en)
  }

  // The tab title (see DocTitle in components/localized.tsx).
  const docTitle = document.querySelector<HTMLElement>("[data-doc-title]")
  if (docTitle) {
    const titles: Record<string, string> = JSON.parse(docTitle.dataset.docTitle!)
    document.title = titles[lang] ?? titles.en
  }

  // Labels that also depend on other state (e.g. the theme toggle) listen for this.
  document.dispatchEvent(new CustomEvent("langchange", { detail: {} }))
}

applyLang(preferredLang())

// Browsers fetch a webfont (and each unicode-range slice of the CJK fonts) only once
// visible text needs it, so switching language used to wait on downloads. Once idle,
// load exactly the faces and characters the hidden translations on this page use.
const warmTranslationFonts = () => {
  if (!document.fonts) return
  const textByFont = new Map<string, Set<string>>()
  for (const root of document.querySelectorAll<HTMLElement>("[data-text-lang]")) {
    if (root.getClientRects().length > 0) continue
    for (const el of [root, ...root.querySelectorAll<HTMLElement>("*")]) {
      let text = ""
      for (const node of el.childNodes) {
        if (node.nodeType === Node.TEXT_NODE) text += node.textContent
      }
      if (!text.trim()) continue
      const style = getComputedStyle(el)
      const font = `${style.fontStyle} ${style.fontWeight} 16px ${style.fontFamily}`
      const chars = textByFont.get(font) ?? new Set<string>()
      for (const char of text) chars.add(char)
      textByFont.set(font, chars)
    }
  }
  for (const [font, chars] of textByFont) {
    void document.fonts.load(font, [...chars].join("")).catch(() => {})
  }
}

// Translated copy swaps with display:none, which can't be animated directly. Instead the
// whole page fades out, the language swaps (and every block reflows) while it's invisible,
// and the page fades back in, redrawn in one piece (the rules are in languagePicker.scss,
// keyed on data-l10n-out and data-l10n-in; keep the timings in sync).
const fadeOutMs = 160
const fadeInMs = 320

// Only text fades. Images, the splash's ASCII art (canvas), icons (SVG) and the toggles
// stay put: the toggle must stay visible so its roll plays on the tap, and media flashing
// out and back in looks bad. Opacity on a container hides everything inside it, so fade
// the page's content and footer whole, but split any container that holds one of these
// and fade its other children. Pieces with no text (decorative lines, spacers) stay too.
// Text marked data-l10n-static (the splash's clock) reads the same in both languages, so
// it stays too, and glides to its new place if the translated text beside it changes width.
const keepVisible = ".lang-picker, .darkmode, img, picture, video, canvas, svg, [data-l10n-static]"

// How far each on-screen static text will move once `lang` is applied. Flip the page to
// the new language and straight back within this task, so nothing is ever painted: it
// measures the exact destination without waiting for the swap.
const measureStaticShifts = (lang: string) => {
  const root = document.documentElement
  const statics = [...document.querySelectorAll<HTMLElement>("[data-l10n-static]")].filter((el) =>
    isOnScreen(el.getBoundingClientRect()),
  )
  if (!statics.length) return []
  const before = statics.map((el) => el.getBoundingClientRect())
  const [shownLang, shownTag] = [root.getAttribute("data-lang"), root.lang]
  root.setAttribute("data-lang", lang)
  root.lang = languageTags[lang] ?? "en"
  const after = statics.map((el) => el.getBoundingClientRect())
  root.setAttribute("data-lang", shownLang ?? "en")
  root.lang = shownTag
  // Settle on the restored state before anything starts fading: transitions animate from
  // the last style the browser computed, and the flip briefly hid the visible copy, which
  // would make it vanish instead of fading out.
  void root.offsetHeight
  return statics.flatMap((el, i) => {
    const dx = after[i].left - before[i].left
    const dy = after[i].top - before[i].top
    return Math.abs(dx) < 0.5 && Math.abs(dy) < 0.5 ? [] : [{ el, dx, dy }]
  })
}

// One glide across the whole switch, starting on the tap, on transform (composited, so it
// stays smooth on iOS). The keyframes start in the old layout; onSwap re-expresses them in
// the new layout, which moved the element by exactly (dx, dy), so the motion never jumps.
const glideStatics = (shifts: ReturnType<typeof measureStaticShifts>, duration: number) => {
  const easing = "cubic-bezier(0.45, 0, 0.2, 1)"
  const glides = shifts.map(({ el, dx, dy }) => ({
    animation: el.animate(
      [{ transform: "translate(0, 0)" }, { transform: `translate(${dx}px, ${dy}px)` }],
      // Hold the end until finish() cancels it after the fade, rather than dropping the
      // transform the moment it ends, which could flash one stale frame in Safari.
      { duration, easing, fill: "forwards" },
    ),
    dx,
    dy,
  }))
  return {
    onSwap: () => {
      for (const { animation, dx, dy } of glides) {
        ;(animation.effect as KeyframeEffect).setKeyframes([
          { transform: `translate(${-dx}px, ${-dy}px)` },
          { transform: "translate(0, 0)" },
        ])
      }
    },
    cancel: () => glides.forEach(({ animation }) => animation.cancel()),
  }
}
const fadeTargets = (el: Element): Element[] => {
  if (el.matches(keepVisible) || !el.textContent?.trim()) return []
  if (!el.querySelector(keepVisible)) return [el]
  return [...el.children].flatMap(fadeTargets)
}
const pageTargets = () =>
  [...document.querySelectorAll("#quartz-body > .center, #quartz-body > footer")].flatMap(
    fadeTargets,
  )

// Each T renders both languages in the same parent, so the parent is the block whose
// height changes. Inline parents (links in running text) have no height of their own.
const translatedBlocks = () => [
  ...new Set(
    [...document.querySelectorAll<HTMLElement>("[data-text-lang]")]
      .map((span) => span.parentElement)
      .filter(
        (block): block is HTMLElement => !!block && getComputedStyle(block).display !== "inline",
      ),
  ),
]

const isOnScreen = (rect: DOMRect) =>
  rect.height > 0 && rect.bottom > 0 && rect.top < window.innerHeight

// Swap the language, keeping the text being read in place: Mandarin runs shorter than
// English, so blocks above the screen change height unseen; scroll by the same amount.
const swapKeepingPlace = (lang: string) => {
  const root = document.documentElement
  const anchor = translatedBlocks().find((block) => isOnScreen(block.getBoundingClientRect()))
  const anchorTop = anchor?.getBoundingClientRect().top ?? 0
  // Chrome's own scroll anchoring would fight the manual one below; Safari has none.
  root.style.setProperty("overflow-anchor", "none")
  applyLang(lang)
  // "instant": the site sets scroll-behavior: smooth, which would turn this one-frame
  // correction into a visible auto-scroll.
  if (anchor) {
    window.scrollBy({ top: anchor.getBoundingClientRect().top - anchorTop, behavior: "instant" })
  }
  root.style.removeProperty("overflow-anchor")
}

// Ends a switch still in progress (a second tap, or a page change). Returns whether the
// language had already swapped.
let cancelSwitch: (() => boolean) | null = null

const switchLangAnimated = (lang: string) => {
  const root = document.documentElement
  const swapped = cancelSwitch?.() ?? true
  // A second tap while the copy was still fading out: it never left this language, so
  // just bring it back.
  if (!swapped && root.getAttribute("data-lang") === lang) {
    root.setAttribute("data-lang-toggle", lang)
    return
  }
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    applyLang(lang)
    return
  }

  root.setAttribute("data-lang-toggle", lang)
  // Measure before anything fades (see measureStaticShifts), then start the fade-out.
  const glide = glideStatics(measureStaticShifts(lang), fadeOutMs + fadeInMs)
  const targets = pageTargets()
  for (const el of targets) el.setAttribute("data-l10n-out", "")
  let phase: "out" | "in" | "done" = "out"
  const finish = () => {
    phase = "done"
    cancelSwitch = null
    glide.cancel()
    for (const el of targets) {
      el.removeAttribute("data-l10n-out")
      el.removeAttribute("data-l10n-in")
    }
  }
  let timer = setTimeout(() => {
    swapKeepingPlace(lang)
    glide.onSwap()
    phase = "in"
    for (const el of targets) {
      el.removeAttribute("data-l10n-out")
      el.setAttribute("data-l10n-in", "")
    }
    timer = setTimeout(finish, fadeInMs)
  }, fadeOutMs)

  cancelSwitch = () => {
    clearTimeout(timer)
    const swappedAlready = phase !== "out"
    finish()
    return swappedAlready
  }
}

const whenIdle = (fn: () => void) =>
  "requestIdleCallback" in window
    ? requestIdleCallback(fn, { timeout: 3000 })
    : setTimeout(fn, 1500)

document.addEventListener("nav", () => {
  // Always derive the active language from the saved preference, not the previous page:
  // returning to Home/About restores the saved translation automatically.
  cancelSwitch?.()
  applyLang(preferredLang())
  whenIdle(warmTranslationFonts)

  for (const button of document.querySelectorAll<HTMLButtonElement>("[data-lang-labels]")) {
    const onClick = () => {
      if (isEnglishOnlyPage()) return
      const next = preferredLang() === "zh" ? "en" : "zh"
      localStorage.setItem("lang", next)
      switchLangAnimated(next)
    }
    button.addEventListener("click", onClick)
    window.addCleanup(() => button.removeEventListener("click", onClick))
  }
})
