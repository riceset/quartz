import { QuartzComponent, QuartzComponentConstructor } from "./types"
import { DocTitle, localizedAttrs, SiteLang, T } from "./localized"
import style from "./styles/homeAbout.scss"

const aboutTitle: Record<SiteLang, string> = {
  en: "About",
  ja: "自己紹介",
  zh: "關於我",
  pt: "Sobre",
  es: "Sobre mí",
}

const HomeAbout: QuartzComponent = () => (
  <section class="home-about" aria-labelledby="home-about-title">
    <h1 class="home-about-title">
      <T text={aboutTitle} />
    </h1>
    <DocTitle text={aboutTitle} />

    <div class="home-about-layout">
      <figure class="home-about-portrait">
        <img
          src="/static/portrait-bookstore.webp"
          {...localizedAttrs({
            alt: {
              en: "Portrait of Thiago Komeno",
              ja: "米野ティアゴの写真",
              zh: "米野雅各的肖像",
              pt: "Retrato de Thiago Komeno",
              es: "Retrato de Thiago Komeno",
            },
          })}
          loading="eager"
          decoding="async"
          fetchPriority="high"
        />
      </figure>

      <div class="home-about-copy">
        <h2 id="home-about-title">
          <T
            text={{
              en: "I like building things that feel native.",
              ja: "ネイティブな体験をつくるのが好き。",
              zh: "打造產品原生體驗，是我喜歡做的事。",
              pt: "Gosto de criar experiências nativas.",
              es: "Me gusta crear experiencias nativas.",
            }}
          />
        </h2>
        <p>
          <T
            text={{
              en: "My projects often begin with something close to me: a family story, a language I’m learning, or a tool I kept wishing existed. From there, I build experiences that feel natural to both the platform and the person using them.",
              ja: "家族の歴史や学んでいる言語、日常で欲しいと思ったツールなど、身近な経験が開発のきっかけになることが多いです。そうした経験をもとに、プラットフォームの特性を活かし、使う人にとって自然で直感的な体験をつくっています。",
              zh: "我的作品常常從身邊的事開始：家人的故事、正在學的語言，或是一個一直希望有人做出來的工具。從這些想法出發，我致力做出符合平台使用習慣、也讓人用起來自然順手的東西。",
              pt: "Meus projetos costumam nascer de coisas do meu dia a dia: uma história da minha família, um idioma que estou aprendendo ou alguma ferramenta que eu queria que existisse. A partir dessas ideias, busco criar experiências que aproveitem as características de cada plataforma e sejam naturais e intuitivas para quem as usa.",
              es: "Mis proyectos suelen partir de algo cercano: una historia de mi familia, un idioma que estoy aprendiendo o una herramienta que me habría gustado tener. A partir de ahí, busco crear experiencias que encajen con la plataforma y resulten intuitivas.",
            }}
          />
        </p>
        <p>
          <T
            text={{
              en: "I work mainly on iOS. Lately, I’ve been exploring on-device AI and the ways software can connect people across languages.",
              ja: "主にiOSアプリを開発しています。最近はオンデバイスAIや、言語の壁を越えて人と人をつなぐソフトウェアの可能性を探っています。",
              zh: "我主要做 iOS 開發。最近也在探索裝置端 AI，以及如何透過軟體，讓說不同語言的人更容易交流。",
              pt: "Desenvolvo principalmente para iOS. Ultimamente, tenho explorado IA que roda no próprio aparelho e como o software pode aproximar pessoas que falam idiomas diferentes.",
              es: "Desarrollo sobre todo para iOS. Últimamente estoy explorando la IA que se ejecuta en el propio dispositivo y cómo el software puede acercar a personas que hablan distintos idiomas.",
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

HomeAbout.css = style

export default (() => HomeAbout) satisfies QuartzComponentConstructor
