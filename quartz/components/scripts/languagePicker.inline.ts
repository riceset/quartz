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

const whenIdle = (fn: () => void) =>
  "requestIdleCallback" in window
    ? requestIdleCallback(fn, { timeout: 3000 })
    : setTimeout(fn, 1500)

document.addEventListener("nav", () => {
  // Always derive the active language from the saved preference, not the previous page:
  // returning to Home/About restores the saved translation automatically.
  applyLang(preferredLang())
  whenIdle(warmTranslationFonts)

  for (const button of document.querySelectorAll<HTMLButtonElement>("[data-lang-labels]")) {
    const onClick = () => {
      if (isEnglishOnlyPage()) return
      const next = preferredLang() === "zh" ? "en" : "zh"
      localStorage.setItem("lang", next)
      applyLang(next)
    }
    button.addEventListener("click", onClick)
    window.addCleanup(() => button.removeEventListener("click", onClick))
  }
})
