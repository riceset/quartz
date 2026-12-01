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

// Latin letters and digits swap for glyphs close to their own width (within 10%, measured
// in the text's own font), so scrambled text keeps the real text's look. scramble() then
// evens out what's left with letter-spacing, so each scrambling line is exactly as long as
// its final text: it never starts short and grows, and never runs off the screen.
type GlyphPools = Map<string, string[]>
const poolsByFont = new Map<string, GlyphPools>()
let measureContext: CanvasRenderingContext2D | null = null

const fontOf = (el: HTMLElement) => {
  const style = getComputedStyle(el)
  return `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`
}

// Width of a string in a font, without letter-spacing (null if canvas is unavailable).
const measure = (text: string, font: string) => {
  measureContext ??= document.createElement("canvas").getContext("2d")
  if (!measureContext) return null
  measureContext.font = font
  return measureContext.measureText(text).width
}

const glyphPools = (font: string): GlyphPools => {
  const cached = poolsByFont.get(font)
  if (cached) return cached
  const pools: GlyphPools = new Map()
  for (const set of [upper, lower, digits]) {
    const width = new Map(set.map((c) => [c, measure(c, font) ?? 0]))
    for (const c of set) {
      const w = width.get(c)!
      const others = set
        .filter((other) => other !== c)
        .sort((a, b) => Math.abs(width.get(a)! - w) - Math.abs(width.get(b)! - w))
      // An "m" turns into a "w", not an "l"; letters with no close match take the nearest few.
      const close = others.filter((other) => Math.abs(width.get(other)! - w) <= w * 0.1)
      pools.set(c, close.length >= 2 ? close : others.slice(0, 3))
    }
  }
  poolsByFont.set(font, pools)
  return pools
}

// CJK glyphs are all full-width, so any will do; they come only from the copy being
// revealed, whose font slices are already loaded (any other character would make the
// browser fetch another slice of Noto Serif TC). Anything else (accented letters, say)
// keeps its own glyph.
const randomLike = (c: string, cjkPool: string[], pools: GlyphPools) => {
  const pool = /\p{Script=Han}/u.test(c) ? cjkPool : (pools.get(c) ?? [])
  return pool.length ? pool[Math.floor(Math.random() * pool.length)] : c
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
  // Scrambled text is evened out to the final text's length (see scramble), so it fills
  // exactly that width and the rest of the line can't shift.
  if (rects.length === 1) {
    el.style.setProperty("display", "inline-block")
    el.style.setProperty("width", `${rects[0].width}px`)
    el.style.setProperty("white-space", "nowrap")
    return () => {
      for (const prop of ["display", "width", "white-space"]) el.style.removeProperty(prop)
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
  const font = fontOf(el)
  const pools = glyphPools(font)
  const text = el.textContent ?? ""
  const chars = Array.from(text)
  const n = chars.length
  if (!n) return
  const finalWidth = measure(text, font)
  const spacing = parseFloat(getComputedStyle(el).letterSpacing) || 0
  // Longer copy takes a little longer, capped so a paragraph never drags.
  const total = Math.min(900, 300 + n * 6)
  const revealAt = chars.map((_, i) => 60 + (i / n) * (total - 140) + Math.random() * 80)

  const unlockSize = lockSize(el)
  const unlock = () => {
    unlockSize()
    el.style.removeProperty("letter-spacing")
  }
  const state: Scramble = { text, frame: 0, unlock }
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
        out += randomLike(c, cjkPool, pools)
      }
    }
    el.textContent = out
    // Spread the leftover width difference across the letters, so the scrambled text is
    // exactly as long as the final text (a fraction of a pixel per letter).
    const width = finalWidth === null ? null : measure(out, font)
    if (finalWidth !== null && width !== null) {
      el.style.setProperty("letter-spacing", `${spacing + (finalWidth - width) / n}px`)
    }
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

const switchLangAnimated = (lang: string) => {
  finishScrambles()
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    applyLang(lang)
    return
  }

  // Mandarin runs shorter than English, so blocks change height. Note the blocks on screen
  // in the old language; the first one anchors the scroll position.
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

  // Each on-screen block takes its final height straight away, so the scramble plays at
  // the text's real size, and stays pinned there until its scramble settles so rewrapping
  // can't jitter.
  const pinned: HTMLElement[] = []
  for (const block of before.keys()) {
    if (!wrappedBefore.has(block) && spansLines(block) <= 1) continue
    block.style.setProperty("height", `${block.getBoundingClientRect().height}px`)
    pinned.push(block)
  }

  // Blocks above the screen changed height unseen; scroll by the same amount so the text
  // being read stays put.
  // "instant": the site sets scroll-behavior: smooth, which would turn this one-frame
  // correction into a visible auto-scroll.
  if (anchor) {
    window.scrollBy({ top: anchor.getBoundingClientRect().top - anchorTop, behavior: "instant" })
  }

  let released = false
  const release = () => {
    if (released) return
    released = true
    afterScrambles = null
    releasePins = null
    for (const block of pinned) block.style.removeProperty("height")
    root.style.removeProperty("overflow-anchor")
  }
  afterScrambles = release
  releasePins = release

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
  if (!scrambles.size) release()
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
