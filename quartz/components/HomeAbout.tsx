import { QuartzComponent, QuartzComponentConstructor } from "./types"
import { DocTitle, localizedAttrs, SiteLang, T } from "./localized"
import style from "./styles/homeAbout.scss"
// @ts-ignore
import tiltScript from "./scripts/tilt.inline"
import tiltStyle from "./styles/tilt.scss"
import { concatenateResources } from "../util/resources"

const aboutTitle: Record<SiteLang, string> = {
  en: "About",
  zh: "關於我",
}

const HomeAbout: QuartzComponent = () => (
  <section class="home-about" aria-labelledby="home-about-title">
    <h1 class="home-about-title">
      <T text={aboutTitle} />
    </h1>
    <DocTitle text={aboutTitle} />

    <div class="home-about-layout">
      <figure class="home-about-portrait" data-tilt>
        <span class="tilt-shadow" aria-hidden="true"></span>
        <div class="home-about-portrait-card tilt-card">
          <img
            src="/static/portrait-bookstore.webp"
            {...localizedAttrs({
              alt: {
                en: "Portrait of Thiago Komeno",
                zh: "米野雅各的肖像",
              },
            })}
            loading="eager"
            decoding="async"
            fetchPriority="high"
          />
          <span class="tilt-glare" aria-hidden="true"></span>
        </div>
      </figure>

      <div class="home-about-copy">
        <h2 id="home-about-title">
          <T
            text={{
              en: "I like building things that feel native.",
              zh: "打造產品原生體驗，是我喜歡做的事。",
            }}
          />
        </h2>
        <p>
          <T
            text={{
              en: "My projects often begin with something close to me: a family story, a language I’m learning, or a tool I kept wishing existed. From there, I build experiences that feel natural to both the platform and the person using them.",
              zh: "我的作品常常從身邊的事開始：家人的故事、正在學的語言，或是一個一直希望有人做出來的工具。從這些想法出發，我致力做出符合平台使用習慣、也讓人用起來自然順手的東西。",
            }}
          />
        </p>
        <p>
          <T
            text={{
              en: "I work mainly on iOS. Lately, I’ve been exploring on-device AI and the ways software can connect people across languages.",
              zh: "我主要做 iOS 開發。最近也在探索裝置端 AI，以及如何透過軟體，讓說不同語言的人更容易交流。",
            }}
          />
        </p>

        <div class="home-about-signature" aria-hidden="true">
          <span class="home-about-signature-stroke"></span>
          <span class="home-about-signature-name">Komeno</span>
        </div>
      </div>
    </div>
  </section>
)

HomeAbout.css = concatenateResources(style, tiltStyle)
HomeAbout.afterDOMLoaded = tiltScript

export default (() => HomeAbout) satisfies QuartzComponentConstructor
