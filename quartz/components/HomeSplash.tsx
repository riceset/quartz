import DarkmodeConstructor from "./Darkmode"
import LanguagePickerConstructor from "./LanguagePicker"
import { DocTitle, Localized, localizedAttrs, SiteLang, T } from "./localized"
import { doodlePaths, doodleViewBox } from "./doodle"
import { socialLinks } from "./socialIcons"
import { QuartzComponent, QuartzComponentConstructor, QuartzComponentProps } from "./types"
import { concatenateResources } from "../util/resources"
import { resolveRelative, FullSlug } from "../util/path"
import style from "./styles/homeSplash.scss"
// @ts-ignore
import script from "./scripts/homeSplash.inline"

const SplashDarkmode = DarkmodeConstructor()
const SplashLanguagePicker = LanguagePickerConstructor()

const name: Record<SiteLang, string> = {
  en: "Thiago Komeno",
  zh: "米野雅各",
}

const HomeSplash: QuartzComponent = (props: QuartzComponentProps) => {
  const section = (slug: string) => resolveRelative(props.fileData.slug!, slug as FullSlug)
  const navLinks: { href: string; label: Localized }[] = [
    {
      href: section("about"),
      label: { en: "About", zh: "關於我" },
    },
    {
      href: section("articles"),
      label: { en: "Articles", zh: "文章" },
    },
    {
      href: "mailto:komeno@riceset.com",
      label: { en: "Contact", zh: "聯絡" },
    },
  ]

  return (
    <section class="splash" data-splash>
      <div class="splash-top">
        {/* Tokyo local time. The time reads the same in both languages, so it doesn't fade
            on a language switch; data-l10n-static makes it slide to its new place instead. */}
        <p class="splash-note">
          <T text={{ en: "Tokyo", zh: "東京" }} />
          <span data-l10n-static>
            <span aria-hidden="true">{" · "}</span>
            <span data-splash-clock>JST</span>
          </span>
        </p>
        <div class="splash-controls">
          <SplashLanguagePicker {...props} />
          <SplashDarkmode {...props} />
        </div>
      </div>

      <div class="splash-stage">
        {/* The canvas draws the doodle as animated ASCII; the SVG is the no-JS fallback
            and the source the script reads the path data from. */}
        <canvas class="splash-canvas" aria-hidden="true" data-splash-canvas />
        <svg
          class="splash-doodle"
          viewBox={doodleViewBox}
          fill="currentColor"
          aria-hidden="true"
          focusable="false"
          data-splash-doodle
        >
          {doodlePaths.map((d) => (
            <path d={d} />
          ))}
        </svg>
      </div>

      <div class="splash-bottom">
        <div class="splash-signature">
          <h1 class="splash-name">
            <T text={name} />
            <DocTitle text={name} />
          </h1>
          <nav
            class="splash-nav"
            {...localizedAttrs({
              "aria-label": {
                en: "Sections",
                zh: "頁面",
              },
            })}
          >
            {navLinks.map(({ href, label }) => (
              <a class="splash-nav-link" href={href}>
                <T text={label} />
              </a>
            ))}
          </nav>
        </div>

        <div class="splash-socials">
          {socialLinks.map(({ href, label, Icon }) => {
            const isExternal = href.startsWith("https://")
            return (
              <a
                href={href}
                class="splash-social"
                target={isExternal ? "_blank" : undefined}
                rel={isExternal ? "noopener noreferrer" : undefined}
                aria-label={label}
                title={label}
              >
                <Icon />
              </a>
            )
          })}
        </div>
      </div>
    </section>
  )
}

HomeSplash.beforeDOMLoaded = concatenateResources(
  SplashDarkmode.beforeDOMLoaded,
  SplashLanguagePicker.beforeDOMLoaded,
)
HomeSplash.afterDOMLoaded = script
HomeSplash.css = concatenateResources(style, SplashDarkmode.css, SplashLanguagePicker.css)
export default (() => HomeSplash) satisfies QuartzComponentConstructor
