// @ts-ignore: this runs before DOM ready and should stay a plain script import
import darkmodeScript from "./scripts/darkmode.inline"
import styles from "./styles/darkmode.scss"
import { QuartzComponent, QuartzComponentConstructor, QuartzComponentProps } from "./types"
import { classNames } from "../util/lang"

// The button is named for what it does next, in the page's language. darkmode.inline.ts
// picks the label for the current theme on load, on toggle, and on language change.
const themeLabels = {
  light: {
    en: "Switch to dark mode",
    ja: "ダークモードに切り替える",
    zh: "切換至深色模式",
    pt: "Mudar para o modo escuro",
    es: "Cambiar a modo oscuro",
  },
  dark: {
    en: "Switch to light mode",
    ja: "ライトモードに切り替える",
    zh: "切換至淺色模式",
    pt: "Mudar para o modo claro",
    es: "Cambiar a modo claro",
  },
}

const Darkmode: QuartzComponent = ({ displayClass }: QuartzComponentProps) => {
  return (
    <button
      aria-label={themeLabels.light.en}
      title={themeLabels.light.en}
      data-theme-labels={JSON.stringify(themeLabels)}
      class={classNames(displayClass, "darkmode")}
      id="darkmode"
      type="button"
    >
      <svg
        class="dayIcon"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
        aria-hidden="true"
        focusable="false"
      >
        <circle cx="12" cy="12" r="4"></circle>
        <path d="M12 2v2"></path>
        <path d="M12 20v2"></path>
        <path d="m4.93 4.93 1.41 1.41"></path>
        <path d="m17.66 17.66 1.41 1.41"></path>
        <path d="M2 12h2"></path>
        <path d="M20 12h2"></path>
        <path d="m6.34 17.66-1.41 1.41"></path>
        <path d="m19.07 4.93-1.41 1.41"></path>
      </svg>
      <svg
        class="nightIcon"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
        aria-hidden="true"
        focusable="false"
      >
        <path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"></path>
      </svg>
    </button>
  )
}

Darkmode.beforeDOMLoaded = darkmodeScript
Darkmode.css = styles

export default (() => Darkmode) satisfies QuartzComponentConstructor
