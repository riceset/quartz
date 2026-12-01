// @ts-ignore: this runs before DOM ready and should stay a plain script import
import script from "./scripts/languagePicker.inline"
import styles from "./styles/languagePicker.scss"
import { QuartzComponent, QuartzComponentConstructor, QuartzComponentProps } from "./types"
import { classNames } from "../util/lang"

// The button is named for what it does next, in the reader's chosen language.
// languagePicker.inline.ts picks the label on load and whenever the language changes.
const toggleLabels = {
  en: "切換至中文 / Switch to Mandarin",
  zh: "Switch to English / 切換至英文",
  englishOnly: {
    en: "Only Home and About are translated",
    zh: "僅首頁與關於頁面提供中文",
  },
}

// With only two languages, the button toggles between them. Both codes share one grid
// cell, so the CSS can roll one out and the other in without a layout shift.
const LanguagePicker: QuartzComponent = ({ displayClass }: QuartzComponentProps) => (
  <button
    class={classNames(displayClass, "lang-picker")}
    type="button"
    aria-label={toggleLabels.en}
    title={toggleLabels.en}
    data-lang-labels={JSON.stringify(toggleLabels)}
  >
    <span class="lang-picker-codes" aria-hidden="true">
      <span class="lang-picker-code" data-code="en">
        EN
      </span>
      <span class="lang-picker-code" data-code="zh">
        ZH
      </span>
    </span>
  </button>
)

LanguagePicker.beforeDOMLoaded = script
LanguagePicker.css = styles

export default (() => LanguagePicker) satisfies QuartzComponentConstructor
