import rehypeKatex from "rehype-katex"
import remarkMath from "remark-math"
import remarkParse from "remark-parse"
import remarkRehype from "remark-rehype"
import { unified } from "unified"
import { htmlToJsx } from "../util/jsx"
import { FilePath, FullSlug, resolveRelative } from "../util/path"
import { unescapeHTML } from "../util/escape"
import { getDate } from "./Date"
import { byDateAndAlphabetical } from "./PageList"
import { DocTitle, Localized, SiteLang, langTags, localizedAttrs, siteLangs, T } from "./localized"
import { QuartzComponent, QuartzComponentConstructor, QuartzComponentProps } from "./types"
import { QuartzPluginData } from "../plugins/vfile"
import { concatenateResources } from "../util/resources"
import style from "./styles/homeArticles.scss"
import archiveStyle from "./styles/archiveGate.scss"
import tiltStyle from "./styles/tilt.scss"
import { VIEWBOX, WORD, WORD_SLANT, WORD_VIEWBOX, drawGate } from "./archiveGateDrawing"
// @ts-ignore
import script from "./scripts/homeArticles.inline"
// @ts-ignore
import archiveScript from "./scripts/archiveGate.inline"
// @ts-ignore
import tiltScript from "./scripts/tilt.inline"

const featuredArticleSlug = "Swift-Student-Challenge-2026"
// Everything written before this article is kept behind the archive gate, on its own page.
const archiveCutoffSlug = "Swift-Student-Challenge-2025"
const archiveSlug = "archive"
const articlesTitle: Record<SiteLang, string> = {
  en: "Articles",
  ja: "記事",
  zh: "文章",
  pt: "Artigos",
}
const archiveTitle: Record<SiteLang, string> = {
  en: "Archive",
  ja: "アーカイブ",
  zh: "封存",
  pt: "Arquivo",
}
// The index's own labels are translated; titles and summaries stay in English, like the
// articles themselves, and a note says so.
const dateFormats = (options: Intl.DateTimeFormatOptions) =>
  Object.fromEntries(
    siteLangs.map((lang) => [
      lang,
      new Intl.DateTimeFormat(lang === "en" ? "en-US" : langTags[lang], options),
    ]),
  ) as Record<SiteLang, Intl.DateTimeFormat>
const localizedDate =
  (formats: Record<SiteLang, Intl.DateTimeFormat>) =>
  (date: Date): Localized =>
    Object.fromEntries(siteLangs.map((lang) => [lang, formats[lang].format(date)])) as Record<
      SiteLang,
      string
    >
const archiveDate = localizedDate(dateFormats({ month: "short", day: "numeric" }))

const tagLabels: Record<string, Localized> = {
  algorithms: {
    en: "algorithms",
    ja: "アルゴリズム",
    zh: "演算法",
    pt: "algoritmos",
  },
  "bit-manipulation": {
    en: "bit-manipulation",
    ja: "ビット演算",
    zh: "位元運算",
    pt: "manipulação de bits",
  },
  internship: { en: "internship", ja: "インターン", zh: "實習", pt: "estágio" },
}
const Tag = ({ tag }: { tag: string }) => <T text={tagLabels[tag] ?? tag} />

const undated: Localized = {
  en: "Undated",
  ja: "日付なし",
  zh: "未標日期",
  pt: "Sem data",
}
// Section pages reached from the home splash; they host components, not writing.
const sectionSlugs = new Set(["index", "about", "articles", archiveSlug])
const summaryProcessor = unified()
  .use(remarkParse)
  .use(remarkMath)
  .use(remarkRehype)
  .use(rehypeKatex, { output: "html" })

const AppleLogo = () => (
  <svg
    class="article-featured-meta-logo"
    viewBox="0 0 814 1000"
    fill="currentColor"
    aria-hidden="true"
    focusable="false"
  >
    <path d="M788.1 340.9c-5.6 4.3-104.3 59.3-104.3 183.2 0 143.4 126 194.1 129.8 195.3-.6 3.1-20 68.4-65.6 135.1-40.6 58.7-82.9 117.2-147.4 117.2-64.5 0-81.1-37.5-155.4-37.5-72.3 0-98.1 38.7-157.2 38.7-59.1 0-100.6-54.3-147.8-121-54.5-77.1-98.8-196.5-98.8-309.8 0-181.7 118.2-278 234.5-278 61.7 0 113.1 40.6 151.8 40.6 36.9 0 94.4-43.1 164.6-43.1 26.6 0 122.3 2.5 195.8 79.3zM564.1 182.3c29.4-35 50-83.7 50-132.3 0-6.9-.6-13.7-1.9-19.4-47.5 1.9-104.3 31.9-138.4 71.9-26.9 30.6-52 79.3-52 128.5 0 7.5 1.2 15 1.9 17.5 3.1.6 8.1 1.2 13.1 1.2 42.5 0 96.3-28.1 127.3-67.5z" />
  </svg>
)

const cleanExcerpt = (description: string | undefined, title: string) => {
  const raw = unescapeHTML(description?.trim() ?? "")
  const withoutRepeatedTitle = raw.toLocaleLowerCase().startsWith(title.toLocaleLowerCase())
    ? raw.slice(title.length)
    : raw

  return withoutRepeatedTitle.replace(/^[\s.:–—-]+/, "").trim()
}

// The listing always uses the English summary (or a cleaned excerpt as a fallback).
const getSummary = (page: QuartzPluginData, title: string): string => {
  const summary = page.frontmatter?.summary
  return typeof summary === "string" ? summary : cleanExcerpt(page.description, title)
}

// A small, deterministic force layout of the article graph (articles linked directly and
// through their tags, like the full graph view), drawn at build time beside the title.
const GRAPH_W = 220
const GRAPH_H = 64
const GRAPH_PAD = 5

const graphPreview = (pages: QuartzComponentProps["allFiles"]) => {
  const tags = [...new Set(pages.flatMap((page) => page.frontmatter?.tags ?? []))]
  const index = new Map<string, number>(pages.map((page, i) => [page.slug as string, i]))
  tags.forEach((tag, i) => index.set(`tag:${tag}`, pages.length + i))
  const keys = new Set<string>()
  const edges: (readonly [number, number])[] = []
  const connect = (a: number, b: number | undefined) => {
    if (b === undefined || a === b) return
    const key = a < b ? `${a}-${b}` : `${b}-${a}`
    if (keys.has(key)) return
    keys.add(key)
    edges.push([a, b])
  }
  pages.forEach((page, i) => {
    page.links?.forEach((link) => connect(i, index.get(link as string)))
    page.frontmatter?.tags?.forEach((tag) => connect(i, index.get(`tag:${tag}`)))
  })
  const count = pages.length + tags.length
  const isTag = Array.from({ length: count }, (_, i) => i >= pages.length)
  const nodes = Array.from({ length: count }, (_, i) => {
    const angle = i * 2.39996
    const radius = 6 * Math.sqrt(i + 1)
    return {
      x: GRAPH_W / 2 + radius * 2.5 * Math.cos(angle),
      y: GRAPH_H / 2 + radius * Math.sin(angle),
    }
  })

  for (let step = 0; step < 400; step++) {
    const force = nodes.map(() => ({ x: 0, y: 0 }))
    for (let i = 0; i < count; i++) {
      for (let j = i + 1; j < count; j++) {
        const dx = nodes[i].x - nodes[j].x
        const dy = nodes[i].y - nodes[j].y
        const push = 2.5 / Math.max(dx * dx + dy * dy, 4)
        force[i].x += dx * push
        force[i].y += dy * push
        force[j].x -= dx * push
        force[j].y -= dy * push
      }
    }
    for (const [a, b] of edges) {
      const dx = nodes[b].x - nodes[a].x
      const dy = nodes[b].y - nodes[a].y
      const pull = (Math.hypot(dx, dy) - 12) * 0.004
      force[a].x += dx * pull
      force[a].y += dy * pull
      force[b].x -= dx * pull
      force[b].y -= dy * pull
    }
    nodes.forEach((node, i) => {
      node.x += force[i].x + (GRAPH_W / 2 - node.x) * 0.02
      node.y += force[i].y + (GRAPH_H / 2 - node.y) * 0.05
      node.x = Math.min(GRAPH_W - GRAPH_PAD, Math.max(GRAPH_PAD, node.x))
      node.y = Math.min(GRAPH_H - GRAPH_PAD, Math.max(GRAPH_PAD, node.y))
    })
  }

  return { nodes, edges, isTag }
}

const renderSummary = (summary: string) => {
  const tree = summaryProcessor.runSync(summaryProcessor.parse(summary))
  return htmlToJsx("article-summary.md" as FilePath, tree)
}

// Summaries can contain math and code, so render the original Markdown.
const Excerpt = ({ summary }: { summary: string }) => (
  <div class="article-excerpt">{renderSummary(summary)}</div>
)

// A line drawing of an old door in a garden wall, overgrown with ivy (see
// archiveGateDrawing.ts). Hovering it parts the ivy and eases the door open a crack; tapping
// it swings the door wide and goes through to the Archive page (see archiveGate.inline.ts).
const GateDrawing = () => (
  <svg
    class="gate-art"
    viewBox={`${VIEWBOX.x} ${VIEWBOX.y} ${VIEWBOX.w} ${VIEWBOX.h}`}
    aria-hidden="true"
    focusable="false"
    dangerouslySetInnerHTML={{ __html: drawGate() }}
  />
)

const ArchiveGate = ({ href }: { href: string }) => (
  <section class="article-archive" id="archive" data-archive>
    {/* Just after the last article: a handwritten "archive" with a chevron that reveals and
        folds the door below it (archiveGate.inline.ts); the drawing starts hidden. Without
        scripts, the #archive link reveals it via :target. */}
    <a class="archive-cue" href="#archive" aria-expanded="false" data-archive-cue>
      {/* "archive", handwritten (a drawing, so screen readers get the text beside it). */}
      <svg class="archive-cue-word" viewBox={WORD_VIEWBOX} aria-hidden="true" focusable="false">
        <g transform={WORD_SLANT}>
          <path class="gate-line" d={WORD} />
        </g>
      </svg>
      <span class="archive-cue-label">
        <T text={archiveTitle} />
      </span>
      <svg class="archive-cue-chevron" viewBox="0 0 16 10" aria-hidden="true" focusable="false">
        <path d="M2 2l6 6 6-6" />
      </svg>
    </a>
    <div class="archive-head">
      {/* The door is a link to the Archive page; the script swings it open first. */}
      <a
        class="archive-gate"
        href={href}
        data-archive-gate
        {...localizedAttrs({
          "aria-label": {
            en: "Open the archive",
            ja: "アーカイブを開く",
            zh: "打開封存",
            pt: "Abrir o arquivo",
          },
        })}
      >
        <GateDrawing />
      </a>
    </div>
  </section>
)

// Articles grouped under a heading per year, newest first. Used by both the Articles page and
// the Archive page.
const ArticlesByYear = ({
  articles,
  props,
}: {
  articles: QuartzPluginData[]
  props: QuartzComponentProps
}) => {
  const { cfg, fileData } = props
  const byYear = new Map<string, QuartzPluginData[]>()
  for (const page of articles) {
    const year = getDate(cfg, page)?.getFullYear().toString() ?? ""
    const group = byYear.get(year)
    if (group) group.push(page)
    else byYear.set(year, [page])
  }
  return (
    <>
      {Array.from(byYear, ([year, pages]) => (
        <section class="article-year" key={year}>
          <h2 class="article-year-heading">{year ? year : <T text={undated} />}</h2>
          <ol class="article-index">
            {pages.map((page) => {
              const title = page.frontmatter?.title ?? "Untitled"
              const date = page.dates ? getDate(cfg, page) : null
              const tag = page.frontmatter?.tags?.[0]
              const summary = getSummary(page, title)
              const href = resolveRelative(fileData.slug!, page.slug!)
              return (
                <li class="article-index-item">
                  <article class="article-entry">
                    <p class="article-entry-meta">
                      {date && (
                        <time datetime={date.toISOString()}>
                          <T text={archiveDate(date)} />
                        </time>
                      )}
                      {tag && (
                        <span class="article-entry-tag">
                          <Tag tag={tag} />
                        </span>
                      )}
                    </p>
                    <div class="article-entry-body">
                      <h3 class="article-entry-title">
                        <a href={href}>{title}</a>
                      </h3>
                      {summary && <Excerpt summary={summary} />}
                    </div>
                  </article>
                </li>
              )
            })}
          </ol>
        </section>
      ))}
    </>
  )
}

const articlesNote: Localized = {
  en: "",
  ja: "記事は英語で書かれています",
  zh: "文章以英文撰寫",
  pt: "Artigos em inglês",
}

export default (() => {
  const HomeArticles: QuartzComponent = (props: QuartzComponentProps) => {
    const { allFiles, fileData, cfg } = props
    const allArticles = allFiles
      .filter((page) => !sectionSlugs.has(page.slug!) && !page.slug?.startsWith("notes/"))
      .sort(byDateAndAlphabetical(cfg))
    const featuredArticle = allArticles.find((page) => page.slug === featuredArticleSlug)
    const otherArticles = featuredArticle
      ? allArticles.filter((page) => page.slug !== featuredArticle.slug)
      : allArticles
    const cutoffPage = allArticles.find((page) => page.slug === archiveCutoffSlug)
    const cutoffDate = cutoffPage ? getDate(cfg, cutoffPage) : undefined
    const isArchived = (page: QuartzPluginData) => {
      const date = getDate(cfg, page)
      return !!cutoffDate && !!date && date < cutoffDate
    }
    const archivedArticles = otherArticles.filter(isArchived)
    const currentArticles = otherArticles.filter((page) => !isArchived(page))

    // The Archive page: just the archived articles, grouped by year like the main list.
    if (fileData.slug === archiveSlug) {
      if (archivedArticles.length === 0) return null
      return (
        <section class="home-articles home-archive" data-nosnippet="true">
          <header class="home-articles-header">
            <h1 class="home-articles-title">
              <T text={archiveTitle} />
            </h1>
            <DocTitle text={archiveTitle} />
          </header>
          <p class="home-articles-note">
            <T text={articlesNote} />
          </p>
          <ArticlesByYear articles={archivedArticles} props={props} />
        </section>
      )
    }

    const featuredTitle = featuredArticle?.frontmatter?.title ?? "Untitled"
    const featuredSummary = featuredArticle ? getSummary(featuredArticle, featuredTitle) : ""

    if (allArticles.length === 0) return null
    const graph = graphPreview(allArticles)

    return (
      <section class="home-articles" data-nosnippet="true">
        <header class="home-articles-header">
          <h1 class="home-articles-title">
            <T text={articlesTitle} />
          </h1>
          <DocTitle text={articlesTitle} />
          <button type="button" class="article-graph global-graph-icon">
            <svg
              class="article-graph-preview"
              data-article-graph
              viewBox={`0 0 ${GRAPH_W} ${GRAPH_H}`}
              aria-hidden="true"
              focusable="false"
            >
              {graph.edges.map(([a, b]) => (
                <line
                  data-a={a}
                  data-b={b}
                  x1={graph.nodes[a].x}
                  y1={graph.nodes[a].y}
                  x2={graph.nodes[b].x}
                  y2={graph.nodes[b].y}
                />
              ))}
              {graph.nodes.map((node, i) => (
                <circle
                  class={graph.isTag[i] ? "article-graph-tag" : undefined}
                  data-node={i}
                  cx={node.x}
                  cy={node.y}
                  r={graph.isTag[i] ? 2.6 : 2}
                />
              ))}
            </svg>
          </button>
        </header>
        <p class="home-articles-note">
          <T text={articlesNote} />
        </p>

        {featuredArticle && (
          <article class="article-featured">
            {featuredArticle.firstImage && (
              <figure class="article-featured-image" aria-hidden="true" data-tilt>
                <span class="tilt-shadow"></span>
                <div class="article-featured-image-card tilt-card">
                  <img src={featuredArticle.firstImage} alt="" loading="eager" decoding="async" />
                  <span class="tilt-glare"></span>
                </div>
              </figure>
            )}
            <div class="article-featured-copy">
              <p class="article-featured-meta">
                <span>
                  <T
                    text={{
                      en: "Featured",
                      ja: "注目",
                      zh: "精選",
                      pt: "Destaque",
                    }}
                  />
                </span>
                <span aria-hidden="true" class="article-featured-divider">
                  ·
                </span>
                <span class="article-featured-brand">
                  <AppleLogo />
                  Apple
                </span>
              </p>
              <h2 class="article-featured-title">
                <a href={resolveRelative(fileData.slug!, featuredArticle.slug!)}>{featuredTitle}</a>
              </h2>
              {featuredSummary && <Excerpt summary={featuredSummary} />}
            </div>
          </article>
        )}
        <ArticlesByYear articles={currentArticles} props={props} />
        {archivedArticles.length > 0 && (
          <ArchiveGate href={resolveRelative(fileData.slug!, archiveSlug as FullSlug)} />
        )}
      </section>
    )
  }

  HomeArticles.css = concatenateResources(style, archiveStyle, tiltStyle)
  HomeArticles.afterDOMLoaded = concatenateResources(script, archiveScript, tiltScript)
  return HomeArticles
}) satisfies QuartzComponentConstructor
