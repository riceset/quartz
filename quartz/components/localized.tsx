// Site languages offered by the language picker. Article bodies stay in English; only the
// site's own copy (splash, About, Articles) is translated.
export const siteLangs = ["en", "ja", "zh", "pt", "es"] as const
export type SiteLang = (typeof siteLangs)[number]

// BCP 47 tags, so each translation picks up the right CJK glyphs and fonts.
export const langTags: Record<SiteLang, string> = {
  en: "en",
  ja: "ja",
  zh: "zh-Hant",
  pt: "pt-BR",
  es: "es",
}

export type Localized = string | Record<SiteLang, string>

// Attributes (alt, aria-label, title) can't be switched by CSS, so render the English value
// and let the picker's script swap in the chosen language from data-l10n.
export const localizedAttrs = (attrs: Record<string, Record<SiteLang, string>>) => ({
  ...Object.fromEntries(Object.entries(attrs).map(([name, text]) => [name, text.en])),
  "data-l10n": JSON.stringify(attrs),
})

// Render every translation; custom.scss shows only the one matching the picker's choice
// (`data-lang` on <html>), so switching needs no rebuild or reload.
export const T = ({ text }: { text: Localized }) =>
  typeof text === "string" ? (
    <>{text}</>
  ) : (
    <>
      {siteLangs.map((lang) => (
        <span data-text-lang={lang} lang={langTags[lang]}>
          {text[lang]}
        </span>
      ))}
    </>
  )

// The browser tab title. <title> lives in <head>, so leave a hidden marker the picker's
// script reads to swap document.title along with the copy.
export const DocTitle = ({ text }: { text: Record<SiteLang, string> }) => (
  <span hidden data-doc-title={JSON.stringify(text)}></span>
)
