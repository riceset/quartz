import { QuartzComponent, QuartzComponentConstructor, QuartzComponentProps } from "./types"
import { Localized, SiteLang, T } from "./localized"
import style from "./styles/homeProfile.scss"

// ── Data ───────────────────────────────────────────────────────────────────

// Every section is a list of the same kind of entry: a date in the margin, a title,
// the organization line, and an optional description with follow-up links.
// Text is either one string for every language (names, event titles) or a translation each.
interface Entry {
  date?: Localized
  title: Localized
  org: Localized
  // BCP 47 tags for a title or org not written in English, so CJK picks up its webfont.
  titleLang?: string
  orgLang?: string
  detail?: Localized
  place?: Localized
  description?: Localized
  articleUrl?: string
  // Replaces the linked article's title, for titles too long to show.
  articleLabel?: Localized
  // External follow-ups listed under the description, e.g. a recording or press.
  links?: { label: Localized; url: string }[]
}

interface Language {
  name: Localized
  level: Localized
}

// Year-only dates use the same range separators as month dates.
const years = (...ys: number[]): Localized => {
  const plain = ys.join(" – ")
  const chinese = ys.map((y) => `${y} 年`).join("至 ")
  return { en: plain, zh: chinese }
}

const ongoingSince = (start: Record<SiteLang, string>): Localized => ({
  en: `${start.en} – Present`,
  zh: `${start.zh}至今`,
})

const tokyo: Localized = { en: "Tokyo", zh: "東京" }
const seoul: Localized = { en: "Seoul", zh: "首爾" }
const internship: Localized = {
  en: "Internship",
  zh: "實習",
}
const studentOrganization: Localized = {
  en: "Student Organization",
  zh: "學生社團",
}
const appDevEngineer: Localized = {
  en: "Application Development Engineer",
  zh: "應用程式開發工程師",
}

const experience: Entry[] = [
  {
    date: ongoingSince({
      en: "May 2026",
      zh: "2026 年 5 月",
    }),
    title: {
      en: "Full-Stack Software Engineer",
      zh: "全端軟體工程師",
    },
    org: "BaseMe",
    detail: {
      en: "Part-time",
      zh: "兼職",
    },
    place: tokyo,
    description: {
      en: "Built features for BaseMe’s AI career chat, such as using your notes as context and stopping a reply, and redesigned how company recommendations appear. Students can now see how many times their profile has been viewed.",
      zh: "為 BaseMe 的 AI 職涯聊天新增兩項功能：回答時參考學生的筆記，以及讓學生能中途停止生成回答。也依新版設計調整推薦企業區塊，並讓學生能查看自己個人檔案的瀏覽次數。",
    },
  },
  {
    date: {
      en: "Aug – Sep 2026",
      zh: "2026 年 8 月至 9 月",
    },
    title: appDevEngineer,
    org: {
      en: "LY Corporation",
      zh: "LY Corporation",
    },
    detail: internship,
    place: { en: "Fukuoka", zh: "福岡" },
    articleUrl: "/LINE-Internship",
    description: {
      en: "Updated LINE’s sticker and emoji settings screens in UIKit for the Liquid Glass redesign and fixed layout issues that appeared in iOS 26, refining the details with designers in English and Japanese. Also prototyped migrating the coin history screen footer from UIKit to SwiftUI.",
      zh: "配合 Liquid Glass 的設計，以 UIKit 更新 LINE 的貼圖與表情貼設定畫面，並修正 iOS 26 的版面問題。與設計師以日文和英文討論畫面細節，依討論結果調整 UI。另外，也製作了將代幣紀錄畫面的底部區塊由 UIKit 改用 SwiftUI 的原型。",
    },
  },
  {
    date: {
      en: "Aug – Sep 2026",
      zh: "2026 年 8 月至 9 月",
    },
    title: appDevEngineer,
    org: "Sansan",
    detail: internship,
    place: tokyo,
    articleUrl: "/Sansan-Internship",
    description: {
      en: "Built a proof of concept for on-device business card search in Japanese with Apple’s Foundation Models and MeCab, matching natural-language queries to names and companies. At Eight, also revised when its TipKit tips for Eight Premium appear and removed an unneeded toolbar from the Premium screen to give its web page more room, writing the specs for both.",
      zh: "使用 Apple 的 Foundation Models 和 MeCab，開發了在裝置端執行的概念驗證，讓使用者能用日文句子搜尋名片。在 Eight，調整了以 TipKit 呈現的 Eight Premium 方案提示規則，也移除 Premium 介紹畫面中不必要的工具列，讓網頁有更多顯示空間。負責兩項修改的實作與規格書。",
    },
  },
  {
    date: {
      en: "Jan – Mar 2026",
      zh: "2026 年 1 月至 3 月",
    },
    title: appDevEngineer,
    org: "MIXI",
    detail: internship,
    place: tokyo,
    articleUrl: "/MIXI-Internship",
    description: {
      en: "For FamilyAlbum, I restricted an AI feature that identifies family members in photos and suggests photos for albums to countries where it could legally be offered. I cached country lookup results to avoid repeated API calls and used Swift Testing to cover allowed, blocked, and unknown-country cases. I also replaced PanModal with native iOS sheets after it ran into issues on iOS 26.",
      zh: "在「家家相簿」（FamilyAlbum），為 AI 照片推薦功能加入國別使用限制。這項功能會辨識照片中的家人，推薦適合放進相簿的照片；加入限制後，只會在法規允許的國家提供。將國家判定結果存入快取，以減少重複呼叫 API，並用 Swift Testing 測試可使用、不可使用及無法判定國家的情況。PanModal 在 iOS 26 出現問題後，也將相關畫面改用 iOS 原生的 sheet。",
    },
  },
]

const readWriteUp: Localized = {
  en: "Read the write-up",
  zh: "閱讀文章",
}

const awards: Entry[] = [
  {
    date: years(2026),
    title: {
      en: "Swift Student Challenge Winner",
      zh: "Swift Student Challenge 得獎者",
    },
    org: "Apple",
    description: {
      en: "Selected for an app that impressed and inspired Apple with its creativity, technical skill, and thoughtful design.",
      zh: "從 0 到 1 自己構想並開發的 app，獲 Apple 選為 Swift Student Challenge 得獎者。從技術實作到設計細節都用心琢磨，打造完整流暢的使用者體驗。",
    },
    articleUrl: "/Swift-Student-Challenge-2026",
    articleLabel: "Swift Student Challenge",
  },
  {
    date: years(2023),
    title: {
      en: "MEXT Undergraduate Scholarship",
      zh: "MEXT 大學部獎學金",
    },
    org: {
      en: "Ministry of Education of Japan",
      zh: "日本文部科學省",
    },
    description: {
      en: "Awarded through embassy recommendation, covering full tuition, living expenses, and travel for undergraduate studies in Japan.",
      zh: "2023 年透過日本大使館推薦，獲得 MEXT 大學部獎學金，並赴日留學。",
    },
    links: [
      {
        label: {
          en: "Covered by Brasil Nippou",
          zh: "Brasil Nippou 報導",
        },
        url: "https://brasilnippou.com/ja/articles/230329-24colonia",
      },
    ],
  },
]

const community: Entry[] = [
  {
    date: ongoingSince({
      en: "Nov 2026",
      zh: "2026 年 11 月",
    }),
    title: {
      en: "Core Team Member",
      zh: "核心團隊成員",
    },
    org: "Japan's Venture Academy",
    detail: studentOrganization,
    place: tokyo,
    description: {
      en: "Member of the Lab department at Japan's Venture Academy, a student-led startup community supported by Shibuya Startup Support, focused on experimenting with new ideas and building entrepreneurial initiatives.",
      zh: "在 Shibuya Startup Support 支持、由學生主導的新創社群 Japan's Venture Academy 中，參與 Lab 部門。嘗試新的點子，推動創業相關的計畫。",
    },
  },
  {
    date: ongoingSince({
      en: "Oct 2026",
      zh: "2026 年 10 月",
    }),
    title: {
      en: "Frontend Team Member",
      zh: "前端團隊成員",
    },
    org: "GDGoC Waseda University",
    detail: studentOrganization,
    place: tokyo,
    description: {
      en: "Member of the frontend team at Waseda University's Google-supported student developer community.",
      zh: "在 Google 支持的早稻田大學學生開發者社群中，擔任前端團隊成員。",
    },
  },
  {
    date: ongoingSince({
      en: "Oct 2026",
      zh: "2026 年 10 月",
    }),
    title: {
      en: "Case Department Member",
      zh: "案例部門成員",
    },
    org: "OVAL JAPAN",
    detail: studentOrganization,
    place: tokyo,
    description: {
      en: "At OVAL JAPAN, which organizes business contests for students, I’m on the team that develops contest topics and materials for participants.",
      zh: "OVAL JAPAN 舉辦面向學生的商業企劃競賽。我在案例部門，參與規劃競賽題目和準備參賽資料。",
    },
  },
  {
    date: {
      en: "Aug 2025 – Feb 2026",
      zh: "2025 年 8 月至 2026 年 2 月",
    },
    title: {
      en: "Google Student Ambassador",
      zh: "谷歌學生大使",
    },
    org: "Google Japan",
    detail: {
      en: "Ambassador Program",
      zh: "大使計畫",
    },
    place: tokyo,
    description: {
      en: "Part of the program’s first cohort, sharing everyday AI use cases with more than 1,000 followers. Helped fellow university students learn to use AI safely and effectively.",
      zh: "作為 Google 學生大使計畫的首屆成員，向超過 1,000 名追蹤者分享日常生活中如何使用 AI，也協助大學生更安全、有效地使用 AI。",
    },
    links: [
      {
        label: {
          en: "Article by Google Gemini",
          zh: "Google Gemini 的介紹文章",
        },
        url: "https://note.com/google_gemini/n/nae4c7e7952f7",
      },
      {
        label: {
          en: "TV news coverage on YouTube",
          zh: "觀看電視新聞報導（YouTube）",
        },
        url: "https://www.youtube.com/watch?v=1IyzO2LOErc",
      },
    ],
  },
]

const hackathons: Entry[] = [
  {
    date: { en: "Jun 2026", zh: "2026 年 6 月" },
    title: "Build with OpenAI Hackathon",
    org: "OpenAI",
    detail: {
      en: "Finalist",
      zh: "入圍決賽",
    },
    place: tokyo,
  },
  {
    date: { en: "Jun 2026", zh: "2026 年 6 月" },
    title: "SDGs to Startups Hackathon",
    org: "Tokyo AI",
    detail: { en: "1st Place", zh: "第一名" },
    place: tokyo,
    links: [
      {
        label: {
          en: "Group photo on Instagram",
          zh: "Instagram 上的大合照",
        },
        url: "https://www.instagram.com/p/DZ_XJXogen8/",
      },
    ],
  },
  {
    date: { en: "Apr 2026", zh: "2026 年 4 月" },
    title: "try! Swift Tokyo Hackathon",
    org: { en: "Mercari", zh: "Mercari" },
    detail: { en: "Winner", zh: "得獎" },
    place: tokyo,
    links: [
      {
        label: {
          en: "Group photo on X",
          zh: "X 上的大合照",
        },
        url: "https://x.com/HR_mixi/status/2042940019481223188",
      },
    ],
  },
  {
    date: { en: "Sep 2024", zh: "2024 年 9 月" },
    title: "24-Hour Hackathon by 42 Asia",
    org: "SUTD & 42 Asia",
    detail: { en: "2nd Place", zh: "第二名" },
    place: seoul,
    links: [
      {
        label: {
          en: "Covered by the 42 Network blog",
          zh: "42 Network 部落格報導",
        },
        url: "https://www.42network.org/blog/42-in-asia-bridging-innovation-and-collaboration-across-borders/",
      },
    ],
  },
]

const talks: Entry[] = [
  {
    date: { en: "Jul 2026", zh: "2026 年 7 月" },
    title: {
      en: "How to Win the Swift Student Challenge",
      zh: "如何贏得 Swift Student Challenge",
    },
    titleLang: "en",
    org: "iPlayground Taiwan",
    place: { en: "Taipei", zh: "臺北" },
    description: {
      en: "A talk on turning a personal story into a winning Swift Playground, covering how to find an idea only you could build, grow SwiftUI skills under real project constraints, and use attention to detail to raise a submission from good to winning.",
      zh: "我分享了如何從自己的經歷找到靈感，做出在 Swift Student Challenge 得獎的 Swift Playground，也談了用 SwiftUI 開發時的嘗試，以及反覆調整作品細節的過程。",
    },
    links: [
      {
        label: {
          en: "Watch the talk on YouTube",
          zh: "在 YouTube 看演講",
        },
        url: "https://www.youtube.com/watch?v=t9sC0nL-uTA",
      },
      {
        label: {
          en: "Covered by the LY Corporation Tech Blog",
          zh: "LY Corporation 技術部落格報導",
        },
        url: "https://techblog.lycorp.co.jp/zh-hant/TWC-2026-iPlayground-Apple-Developer-Conference",
      },
    ],
  },
  {
    date: { en: "Apr 2026", zh: "2026 年 4 月" },
    title: {
      en: "My MEXT Scholarship Experience",
      zh: "我的 MEXT 留學經驗",
    },
    org: {
      en: "Ministry of Foreign Affairs of Japan",
      zh: "日本外務省",
    },
    place: tokyo,
    description: {
      en: "Spoke at a Consulate-General of Japan in São Paulo webinar, sharing my MEXT scholarship experience with prospective students.",
      zh: "在日本駐聖保羅總領事館舉辦的線上講座中，向有意申請 MEXT 獎學金的學生分享留學經驗。",
    },
    links: [
      {
        label: {
          en: "Watch the webinar on YouTube",
          zh: "在 YouTube 看講座",
        },
        url: "https://www.youtube.com/watch?v=3_t0S7yOug0",
      },
    ],
  },
  {
    date: { en: "Jan 2024", zh: "2024 年 1 月" },
    title: "The 42 Live Radio Show",
    org: "Innovation Academy",
    orgLang: "en",
    place: seoul,
    description: {
      en: "Joined a cross-campus podcast between Innovation Academy and 42 Tokyo, exchanging perspectives on the 42 Network with Korean students.",
      zh: "參與 Innovation Academy 與 42 Tokyo 合作的 podcast 節目，和韓國學生交流對 42 Network 的看法。",
    },
  },
  {
    date: { en: "Apr 2023", zh: "2023 年 4 月" },
    title: {
      en: "Vim in Practice",
      zh: "Vim 實戰",
    },
    org: "Fora da Norma Podcast",
    place: { en: "São Paulo", zh: "聖保羅" },
    description: {
      en: "Produced and presented a Brazilian Portuguese introduction to Vim for Fora da Norma, 42 São Paulo’s podcast.",
      zh: "為 42 São Paulo 的 podcast 節目《Fora da Norma》製作 Vim 入門影片，並以葡萄牙語講解。",
    },
    links: [
      {
        label: {
          en: "Watch the tutorial on YouTube",
          zh: "在 YouTube 看教學影片",
        },
        url: "https://www.youtube.com/watch?v=10BSs7UGBtY",
      },
    ],
  },
]

const education: Entry[] = [
  {
    date: years(2024, 2028),
    title: {
      en: "Tokyo University of Foreign Studies",
      zh: "東京外國語大學",
    },
    org: {
      en: "B.A. Language and Area Studies",
      zh: "語言與區域研究（學士）",
    },
    place: tokyo,
  },
  {
    date: years(2022, 2025),
    title: "École 42",
    org: {
      en: "Computer Software Engineering",
      zh: "軟體工程",
    },
    place: tokyo,
  },
]

const languages: Language[] = [
  {
    name: {
      en: "Portuguese",
      zh: "葡萄牙文",
    },
    level: { en: "Native", zh: "母語" },
  },
  { name: { en: "Japanese", zh: "日文" }, level: "C2" },
  { name: { en: "English", zh: "英文" }, level: "C2" },
  {
    name: { en: "Spanish", zh: "西班牙文" },
    level: "C1",
  },
  {
    name: { en: "Mandarin", zh: "中文" },
    level: "B1",
  },
  { name: { en: "French", zh: "法文" }, level: "A1" },
]

// Request only the glyphs these entries use: a full CJK family is several megabytes.
// Only untranslated strings carry titleLang/orgLang, so .en is the original text.
const allEntries = [...experience, ...awards, ...community, ...hackathons, ...talks, ...education]
const original = (text: Localized) => (typeof text === "string" ? text : text.en)
const cjkFontHref = (family: string, lang: "zh-Hant" | "ko") => {
  const text = allEntries
    .flatMap((entry) => [
      entry.titleLang === lang ? original(entry.title) : "",
      entry.orgLang === lang ? original(entry.org) : "",
    ])
    .join("")
  return `https://fonts.googleapis.com/css2?family=${family}&text=${encodeURIComponent(text)}&display=swap`
}

// ── Component ──────────────────────────────────────────────────────────────

const Section = ({ id, title, children }: { id: string; title: Localized; children: any }) => (
  <section class="about-section" aria-labelledby={id}>
    <h2 class="about-section-title" id={id}>
      <T text={title} />
    </h2>
    {children}
  </section>
)

const HomeProfile: QuartzComponent = ({ allFiles }: QuartzComponentProps) => {
  // Label each write-up link with the linked article's own title.
  const articleTitle = (url: string): Localized =>
    allFiles.find((file) => `/${file.slug}` === url)?.frontmatter?.title ?? readWriteUp

  const EntryList = ({ entries }: { entries: Entry[] }) => (
    <ol class="about-entries">
      {entries.map((entry) => (
        <li class="about-entry">
          <p class="about-entry-when">
            {entry.date && (
              <span>
                <T text={entry.date} />
              </span>
            )}
            {entry.place && (
              <span>
                <T text={entry.place} />
              </span>
            )}
          </p>
          <div class="about-entry-body">
            <h3 class="about-entry-title" lang={entry.titleLang}>
              <T text={entry.title} />
            </h3>
            <p class="about-entry-org" lang={entry.orgLang}>
              <T text={entry.org} />
              {entry.detail && (
                <>
                  <span class="about-entry-sep" aria-hidden="true">
                    ·
                  </span>
                  <span class="about-entry-detail">
                    <T text={entry.detail} />
                  </span>
                </>
              )}
            </p>
            {entry.description && (
              <p class="about-entry-desc">
                <T text={entry.description} />
              </p>
            )}
            {entry.articleUrl && (
              <a class="about-entry-link" href={entry.articleUrl}>
                <span class="about-entry-link-label">
                  <T text={{ en: "Write-up", zh: "文章" }} />
                </span>
                <T text={entry.articleLabel ?? articleTitle(entry.articleUrl)} />
                <span class="about-arrow" aria-hidden="true">
                  {"⁠ →"}
                </span>
              </a>
            )}
            {entry.links?.map((link) => (
              <a class="about-entry-link" href={link.url} target="_blank" rel="noopener noreferrer">
                <T text={link.label} />
                <span class="about-arrow" aria-hidden="true">
                  {"⁠ ↗"}
                </span>
              </a>
            ))}
          </div>
        </li>
      ))}
    </ol>
  )

  return (
    // data-nosnippet: keep these body sections out of Google search snippets so the
    // snippet falls back to the meta description instead of stitching fragments.
    <div class="home-profile" data-nosnippet>
      <link rel="stylesheet" href={cjkFontHref("Noto+Serif+TC", "zh-Hant")} />
      <link rel="stylesheet" href={cjkFontHref("Noto+Sans+KR", "ko")} />
      <Section id="experience" title={{ en: "Experience", zh: "經歷" }}>
        <EntryList entries={experience} />
      </Section>
      <Section
        id="awards"
        title={{
          en: "Awards & Scholarships",
          zh: "獎項",
        }}
      >
        <EntryList entries={awards} />
      </Section>
      <Section
        id="community"
        title={{
          en: "Community",
          zh: "社群",
        }}
      >
        <EntryList entries={community} />
      </Section>
      <Section
        id="hackathons"
        title={{
          en: "Hackathons",
          zh: "黑客松",
        }}
      >
        <EntryList entries={hackathons} />
      </Section>
      <Section id="talks" title={{ en: "Talks", zh: "演講" }}>
        <EntryList entries={talks} />
      </Section>
      <Section id="education" title={{ en: "Education", zh: "學歷" }}>
        <EntryList entries={education} />
      </Section>
      <Section id="languages" title={{ en: "Languages", zh: "語言能力" }}>
        <ul class="about-languages">
          {languages.map((lang) => (
            <li>
              <span class="about-language-name">
                <T text={lang.name} />
              </span>
              <span class="about-language-level">
                <T text={lang.level} />
              </span>
            </li>
          ))}
        </ul>
      </Section>
    </div>
  )
}

HomeProfile.css = style
export default (() => HomeProfile) satisfies QuartzComponentConstructor
