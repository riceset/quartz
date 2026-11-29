declare module "*.scss" {
  const content: string
  export = content
}

// dom custom event
interface CustomEventMap {
  prenav: CustomEvent<{}>
  nav: CustomEvent<{ url: FullSlug }>
  themechange: CustomEvent<{ theme: "light" | "dark" }>
  readermodechange: CustomEvent<{ mode: "on" | "off" }>
  splashpoke: CustomEvent<SplashPoke>
  trailmove: CustomEvent<TrailMove>
}

// A click on the home page ASCII art (homeSplash.inline.ts), relayed so the cursor trail
// (cursorTrail.inline.ts) can shove its glyphs with the same spring. Distances are in px.
interface SplashPoke {
  x: number
  y: number
  radius: number
  push: number
  hz: number
  decayMs: number
  lifeMs: number
}

// One segment of the cursor trail (cursorTrail.inline.ts), in client px, relayed so the
// ASCII art (homeSplash.inline.ts) can scramble its glyphs along it.
interface TrailMove {
  fromX: number
  fromY: number
  x: number
  y: number
}

type ContentIndex = Record<FullSlug, ContentDetails>
declare const fetchData: Promise<ContentIndex>
