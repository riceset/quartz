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

// Translated copy swaps with display:none, which can't be animated. Instead, the newly
// shown text "decodes": each character starts as a random glyph of the same kind and
// settles into place left to right. Only text content changes, so it costs Safari nothing.

// Punctuation, symbols and spaces never scramble, so lines keep their shape.
const isFixedChar = (c: string) => /[\s\p{P}\p{S}]/u.test(c)
const upper = Array.from("ABCDEFGHIJKLMNOPQRSTUVWXYZ")
const lower = Array.from("abcdefghijklmnopqrstuvwxyz")
const digits = Array.from("0123456789")

// A glyph the same width class as the real one: case for case, digit for digit, and CJK
// for CJK. CJK glyphs come only from the copy being revealed, whose font slices are already
// loaded; any other character would make the browser fetch another slice of Noto Serif TC.
const randomLike = (c: string, cjkPool: string[]) => {
  const pool = /[A-Z]/.test(c)
    ? upper
    : /[a-z]/.test(c)
      ? lower
      : /[0-9]/.test(c)
        ? digits
        : cjkPool.length
          ? cjkPool
          : lower
  return pool[Math.floor(Math.random() * pool.length)]
}

interface Scramble {
  text: string
  frame: number
  unlock: () => void
}

const scrambles = new Map<HTMLElement, Scramble>()

// Runs once the last scramble settles; releasePins ends a switch early (both set by
// switchLangAnimated).
let afterScrambles: (() => void) | null = null
let releasePins: (() => void) | null = null

// Put the real text back and let it size itself again.
const settle = (el: HTMLElement, { text, unlock }: Scramble) => {
  el.textContent = text
  unlock()
  scrambles.delete(el)
  if (!scrambles.size) afterScrambles?.()
}

// Random glyphs differ in width from the real ones. Left alone, a scrambling nav link can
// wrap the nav onto a second line, which resizes the splash's ASCII-art stage and makes
// the art jump. Freeze the text's footprint at its final size until it settles.
const lockSize = (el: HTMLElement) => {
  const rects = el.getClientRects()
  // One line (names, nav links, headings): hold its width and keep it on that line.
  // Clip what runs past that width: some headings (About's "I like building…") are sized
  // to fill a phone's width exactly, so a wider glyph would otherwise run off the screen.
  // Horizontal only, so descenders aren't cut, and clip rather than hidden, which would
  // move an inline-block's baseline and nudge the text up while it scrambles.
  if (rects.length === 1) {
    el.style.setProperty("display", "inline-block")
    el.style.setProperty("width", `${rects[0].width}px`)
    el.style.setProperty("white-space", "nowrap")
    el.style.setProperty("overflow-x", "clip")
    return () => {
      for (const prop of ["display", "width", "white-space", "overflow-x"]) {
        el.style.removeProperty(prop)
      }
    }
  }
  // Several lines (paragraphs) may rewrap, but switchLangAnimated already pins their
  // block's height until the scramble settles.
  return () => {}
}

// Jump every running scramble to its final text (a second click, or a page change), and
// let every pinned block size itself again.
const finishScrambles = () => {
  for (const [el, state] of scrambles) {
    cancelAnimationFrame(state.frame)
    settle(el, state)
  }
  releasePins?.()
}

const scramble = (el: HTMLElement, cjkPool: string[]) => {
  const text = el.textContent ?? ""
  const chars = Array.from(text)
  const n = chars.length
  if (!n) return
  // Longer copy takes a little longer, capped so a paragraph never drags.
  const total = Math.min(900, 300 + n * 6)
  const revealAt = chars.map((_, i) => 60 + (i / n) * (total - 140) + Math.random() * 80)

  const state: Scramble = { text, frame: 0, unlock: lockSize(el) }
  scrambles.set(el, state)

  // Glyphs change every 50ms rather than every frame: slower reads as decoding, not noise.
  let lastTick = -1
  const render = (t: number) => {
    const tick = Math.floor(t / 50)
    if (tick === lastTick) return false
    lastTick = tick
    let out = ""
    let done = true
    for (let i = 0; i < n; i++) {
      const c = chars[i]
      if (isFixedChar(c) || t >= revealAt[i]) {
        out += c
      } else {
        done = false
        out += randomLike(c, cjkPool)
      }
    }
    el.textContent = out
    return done
  }

  // Scramble synchronously, so the final text never flashes for a frame first.
  render(0)
  let start = 0
  const step = (now: number) => {
    start ||= now
    if (render(now - start)) {
      settle(el, state)
      return
    }
    state.frame = requestAnimationFrame(step)
  }
  state.frame = requestAnimationFrame(step)
}

// Each T renders both languages in the same parent, so the parent is the block whose
// height changes. Inline parents (links in running text) have no height to animate.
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

const heightEase = "height 0.5s cubic-bezier(0.22, 1, 0.36, 1)"

const switchLangAnimated = (lang: string) => {
  finishScrambles()
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    applyLang(lang)
    return
  }

  // Mandarin runs shorter than English, so blocks change height. Measure the blocks on
  // screen in the old language; the first one anchors the scroll position.
  const root = document.documentElement
  const before = new Map<HTMLElement, number>()
  for (const block of translatedBlocks()) {
    const rect = block.getBoundingClientRect()
    if (isOnScreen(rect)) before.set(block, rect.height)
  }
  // Text on one line in both languages (names, nav links) never changes height, and
  // lockSize holds its width; pinning it too would make the splash nav jitter.
  const spansLines = (block: HTMLElement) =>
    Math.max(
      ...[...block.querySelectorAll<HTMLElement>(":scope > [data-text-lang]")].map(
        (span) => span.getClientRects().length,
      ),
      0,
    )
  const wrappedBefore = new Set([...before.keys()].filter((block) => spansLines(block) > 1))
  const anchor = before.keys().next().value
  const anchorTop = anchor?.getBoundingClientRect().top ?? 0

  // Chrome's own scroll anchoring would fight the manual one below; Safari has none.
  root.style.setProperty("overflow-anchor", "none")
  applyLang(lang)

  // Pin each on-screen block at its old height (clipping text that's grown, so new lines
  // appear as the block opens instead of spilling over the next one).
  const pinned: [HTMLElement, number][] = []
  for (const [block, oldHeight] of before) {
    if (!wrappedBefore.has(block) && spansLines(block) <= 1) continue
    const newHeight = block.getBoundingClientRect().height
    block.style.setProperty("height", `${oldHeight}px`)
    block.style.setProperty("overflow", "clip")
    pinned.push([block, newHeight])
  }

  // Blocks above the screen changed height unseen; scroll by the same amount so the text
  // being read stays put.
  // "instant": the site sets scroll-behavior: smooth, which would turn this one-frame
  // correction into a visible auto-scroll.
  if (anchor) {
    window.scrollBy({ top: anchor.getBoundingClientRect().top - anchorTop, behavior: "instant" })
  }

  // Then glide each on-screen block to its new height, so the copy below slides instead of
  // jumping. Blocks stay pinned until their scramble settles, so rewrapping can't jitter.
  void root.offsetHeight
  for (const [block, newHeight] of pinned) {
    block.style.setProperty("transition", heightEase)
    block.style.setProperty("height", `${newHeight}px`)
  }

  let glided = false
  let released = false
  const release = () => {
    if (released) return
    released = true
    afterScrambles = null
    releasePins = null
    for (const [block] of pinned) {
      for (const prop of ["height", "overflow", "transition"]) block.style.removeProperty(prop)
    }
    root.style.removeProperty("overflow-anchor")
  }
  afterScrambles = () => glided && release()
  releasePins = release
  setTimeout(() => {
    glided = true
    if (!scrambles.size) release()
  }, 550)

  // Only copy on screen is worth scrambling; the rest just swaps, unseen.
  const spans = [...document.querySelectorAll<HTMLElement>(`[data-text-lang="${lang}"]`)].filter(
    (span) => isOnScreen(span.getBoundingClientRect()),
  )
  const cjkPool = [
    ...new Set(
      spans.flatMap((span) =>
        Array.from(span.textContent ?? "").filter((c) => /\p{Script=Han}/u.test(c)),
      ),
    ),
  ]
  for (const span of spans) scramble(span, cjkPool)
}

const whenIdle = (fn: () => void) =>
  "requestIdleCallback" in window
    ? requestIdleCallback(fn, { timeout: 3000 })
    : setTimeout(fn, 1500)

document.addEventListener("nav", () => {
  // Always derive the active language from the saved preference, not the previous page:
  // returning to Home/About restores the saved translation automatically.
  finishScrambles()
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
