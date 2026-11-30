// The archive gate: an old door in a garden wall, overgrown with ivy, drawn in clean line art.
//
// Bricks showing where the plaster has fallen away from the wall, and a wooden
// plank door, framed by ivy. Behind it, another world:
// a snowy wood with a lone lamppost, whose warm light is what shows through when the door
// moves.
//
// Every line is a plain SVG stroke of one even weight (set in archiveGate.scss with
// vector-effect: non-scaling-stroke, so lines keep the same width at any size and while the
// door swings), and shapes are filled with the page colour. Hovering parts the ivy, eases
// the door open a crack and brightens the light beyond; opening swings the door wide and the
// archived articles come out through it (see archiveGate.inline.ts). The parts that move are
// their own groups, animated with CSS transforms.

type P = [number, number] // a point in the SVG viewBox

// No wall outline is drawn: the page itself is the wall the door is set in.
export const VIEWBOX = { x: 0, y: 14, w: 120, h: 78 }

// Where the slips leave from: the middle of the doorway.
export const MOUTH: P = [60, 58]

const GROUND = 88
const DOOR = { x0: 43, x1: 77, y0: 29.5, y1: 86 }
// Where the door's round arch springs from its straight sides (half its width below the top).
const SPRING = DOOR.y0 + (DOOR.x1 - DOOR.x0) / 2

const f = (n: number) => (Math.round(n * 100) / 100).toString()
const pts = (ps: P[]) => ps.map(([x, y]) => `${f(x)} ${f(y)}`).join(" ")
const poly = (ps: P[]) => `M${pts(ps)}Z`
const line = (ps: P[]) => `M${pts(ps)}`
const rect = (x0: number, y0: number, x1: number, y1: number): P[] => [
  [x0, y0],
  [x1, y0],
  [x1, y1],
  [x0, y1],
]
const ellipse = (cx: number, cy: number, rx: number, ry: number) =>
  `M${f(cx - rx)} ${f(cy)}a${f(rx)} ${f(ry)} 0 1 0 ${f(2 * rx)} 0a${f(rx)} ${f(ry)} 0 1 0 ${f(-2 * rx)} 0Z`
const circle = (cx: number, cy: number, r: number) => ellipse(cx, cy, r, r)

// Three line weights: "bold" for the main silhouettes (the doorway), regular for structure,
// and "fine" for detail (wood grain, leaf veins and stalks, bricks). See archiveGate.scss.
type Weight = "bold" | "" | "fine"
const weight = (w: Weight) => (w ? ` gate-${w}` : "")
// A shape: filled (with the page colour unless `cls` says otherwise) and outlined.
const shape = (d: string, cls = "gate-fill", w: Weight = "") =>
  `<path class="${cls} gate-line${weight(w)}" d="${d}"/>`
// A line on its own.
const stroke = (d: string, w: Weight = "") => `<path class="gate-line${weight(w)}" d="${d}"/>`

// A repeatable "random" number in [0, 1) for each n, so small irregularities come out the
// same on every build.
const rnd = (n: number) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453
  return x - Math.floor(x)
}

// A doorway shape: straight sides from the ground up to `spring`, then a round arch.
const arch = (x0: number, x1: number, spring: number, bottom: number) => {
  const r = (x1 - x0) / 2
  return `M${f(x0)} ${f(bottom)}L${f(x0)} ${f(spring)}A${f(r)} ${f(r)} 0 0 1 ${f(x1)} ${f(spring)}L${f(x1)} ${f(bottom)}Z`
}
const group = (cls: string, parts: string[], extra = "") =>
  `<g class="${cls}"${extra}>${parts.join("")}</g>`

// ---------- The wall ----------

// Where the plaster has fallen away, bricks show through. There is no outline round a patch:
// each brick adds its share of the mortar lines (its top edge and its left joint), so the
// bricks join into courses, and they thin out and fade toward the patch's edges, as if the
// plaster still clings there. [centre x, centre y, half-width, half-height]
const PATCHES: [number, number, number, number][] = [
  [23.5, 54, 10, 7],
  [97, 73.5, 10, 6.5],
  [96, 31, 7.5, 5],
]

function wall(): string[] {
  const out: string[] = []
  const [W, H] = [7, 3.5] // brick length, course height
  for (const [p, [cx, cy, rx, ry]] of PATCHES.entries()) {
    let row = 0
    for (let y = cy - ry - H; y < cy + ry; y += H, row++) {
      for (let x = cx - rx - W + (row % 2 ? W / 2 : 0); x < cx + rx; x += W) {
        const [bx, by] = [x + W / 2, y + H / 2]
        // How far out from the patch's middle this brick is: 0 at the centre, 1 at its edge.
        const d = Math.hypot((bx - cx) / rx, (by - cy) / ry)
        const seed = p * 100 + row * 10 + Math.round(x)
        // Past the edge, nothing; near it, only some bricks, and those faint.
        if (d > 1.05 || (d > 0.65 && rnd(seed) < 0.45)) continue
        const opacity = Math.min(1, Math.max(0.2, 1.3 - d))
        const mortar = line([
          [x, y + H],
          [x, y],
          [x + W, y],
        ])
        out.push(`<path class="gate-line gate-fine" style="opacity:${f(opacity)}" d="${mortar}"/>`)
      }
    }
  }
  return out
}

// ---------- The doorway ----------

// The door's arched recess in the wall and the step below it.
function doorway(): string[] {
  const out: string[] = []
  const { x0, x1, y1 } = DOOR
  // The recess, a little larger than the door all round: the doorway's silhouette.
  out.push(shape(arch(x0 - 1.5, x1 + 1.5, SPRING, y1), "gate-fill gate-recess", "bold"))
  // The step.
  out.push(shape(poly(rect(38.5, 86, 81.5, GROUND))))
  return out
}

// What lies beyond the door: a snowy wood at dusk and a lamppost, its light the glow that
// shows through when the door moves.
function beyond(): string[] {
  const out: string[] = []
  const { x0, x1, y0, y1 } = DOOR
  out.push(`<rect class="gate-light" x="${x0}" y="${y0}" width="${x1 - x0}" height="${y1 - y0}"/>`)
  // A halo of lamplight around the lantern, which brightens on hover.
  out.push(`<circle class="gate-halo" cx="57" cy="57" r="9"/>`)
  // Pines on the far side.
  const pine = (cx: number, base: number, h: number, w: number) =>
    shape(
      poly([
        [cx, base - h],
        [cx + w * 0.45, base - h * 0.62],
        [cx + w * 0.25, base - h * 0.62],
        [cx + w * 0.7, base - h * 0.28],
        [cx + w * 0.4, base - h * 0.28],
        [cx + w, base],
        [cx - w, base],
        [cx - w * 0.4, base - h * 0.28],
        [cx - w * 0.7, base - h * 0.28],
        [cx - w * 0.25, base - h * 0.62],
        [cx - w * 0.45, base - h * 0.62],
      ]),
    )
  // Each pine stands on a short trunk that runs down into the snow, which (drawn next)
  // covers its foot, so the trees are planted rather than hovering. [x, canopy base, height,
  // half-width, trunk width]
  const pines: [number, number, number, number, number][] = [
    [49, 69.8, 22, 5.5, 1.4],
    [70, 69.3, 26, 6.2, 1.6],
  ]
  for (const [cx, base, h, w, trunk] of pines) {
    out.push(shape(poly(rect(cx - trunk / 2, base - 1, cx + trunk / 2, base + 4.5))))
    out.push(pine(cx, base, h, w))
  }
  // Snow on the ground: a soft rise in front of the trees.
  out.push(shape(`M${x0} 74C52 70.5 62 71 ${x1} 72.5L${x1} ${y1}L${x0} ${y1}Z`))
  // The lamppost: base, post, crossbar, and a lantern with a little cap.
  out.push(shape(poly(rect(55.9, 79.5, 58.1, 81))))
  out.push(shape(poly(rect(56.55, 61.5, 57.45, 79.5))))
  out.push(
    stroke(
      line([
        [55, 63],
        [59, 63],
      ]),
    ),
  )
  out.push(
    shape(
      poly([
        [55.2, 61.5],
        [58.8, 61.5],
        [59.6, 54.5],
        [54.4, 54.5],
      ]),
      "gate-lamp",
    ),
  )
  out.push(
    stroke(
      line([
        [57, 54.5],
        [57, 61.5],
      ]),
    ),
  )
  out.push(
    shape(
      poly([
        [53.8, 54.5],
        [60.2, 54.5],
        [57, 51.6],
      ]),
    ),
  )
  out.push(
    stroke(
      line([
        [57, 51.6],
        [57, 50.4],
      ]),
    ),
  )
  // Footprints leading off into the wood.
  out.push(stroke("M60.5 84l0.8-0.3M62.3 82.3l0.7-0.2M61.6 80.4l0.6-0.2M63 78.9l0.5-0.2"))
  // Falling snow.
  // Kept to the open sky above the treetops and the lamp (the taller pine's tip is at y 43).
  const flakes: P[] = [
    [46, 33],
    [52.5, 37.5],
    [58, 32],
    [63.5, 36],
    [68, 31.5],
    [74, 35],
    [61, 41.5],
    [50.5, 42.5],
    [45.5, 39.5],
  ]
  for (const [x, y] of flakes) out.push(`<path class="gate-snow" d="${circle(x, y, 0.45)}"/>`)
  return out
}

// The door: an arched door of uneven vertical planks with wood grain and a couple of knots,
// two iron strap hinges on the left (not quite the same length), and a ring pull on the right.
function door(): string[] {
  const out: string[] = []
  const { x0, x1, y0, y1 } = DOOR
  out.push(shape(arch(x0, x1, SPRING, y1)))
  // Everything on the face of the door is grouped, so it can fade out as the door turns
  // edge-on (squeezed thin, its lines would otherwise pile up into a dark bar), and clipped
  // to the arch.
  const face: string[] = []
  // Planks of slightly different widths; the seams between them waver a little.
  const widths = [5.4, 6.2, 5.1, 6.4, 5, 5.9]
  const edges = widths.reduce<number[]>((acc, w) => [...acc, acc[acc.length - 1] + w], [x0])
  let seams = ""
  for (let i = 1; i < widths.length; i++) {
    const x = edges[i]
    const [a, b] = [(rnd(i) - 0.5) * 0.6, (rnd(i + 10) - 0.5) * 0.6]
    seams += `M${f(x)} ${f(y0)}C${f(x + a)} ${f(y0 + 20)} ${f(x + b)} ${f(y1 - 20)} ${f(x)} ${f(y1)}`
  }
  face.push(stroke(seams))
  // An arched top rail just inside the edge.
  const r = (x1 - x0) / 2 - 1.7
  face.push(
    stroke(`M${f(x0 + 1.7)} ${f(SPRING)}A${f(r)} ${f(r)} 0 0 1 ${f(x1 - 1.7)} ${f(SPRING)}`),
  )
  // Grain: a few long, gently wandering lines on each plank, and two knots.
  let grain = ""
  for (let i = 0; i < widths.length; i++) {
    const mid = (edges[i] + edges[i + 1]) / 2
    for (let k = 0; k < 2; k++) {
      const seed = i * 7 + k
      const gx = mid + (rnd(seed) - 0.5) * (widths[i] - 2.2)
      const top = SPRING - 6 + rnd(seed + 1) * 24
      const len = 12 + rnd(seed + 2) * 16
      const sway = (rnd(seed + 3) - 0.5) * 1.2
      grain += `M${f(gx)} ${f(top)}C${f(gx + sway)} ${f(top + len / 3)} ${f(gx - sway)} ${f(top + (2 * len) / 3)} ${f(gx + sway / 2)} ${f(top + len)}`
    }
  }
  for (const [kx, ky] of [
    [edges[1] + 2.8, 70],
    [edges[4] + 2.4, 50],
  ] as P[]) {
    grain += ellipse(kx, ky, 0.55, 1.2)
    grain += `M${f(kx - 1.3)} ${f(ky - 4)}C${f(kx - 1.6)} ${f(ky - 1)} ${f(kx - 1.6)} ${f(ky + 1)} ${f(kx - 1.3)} ${f(ky + 4)}`
  }
  face.push(stroke(grain, "fine"))
  // Strap hinges, each with a rounded end and three evenly spaced rivets (the same distance
  // in from each end); the lower one is a touch longer, as hand-forged hinges would be.
  for (const [y, end] of [
    [52, 61],
    [77.5, 62.8],
  ]) {
    face.push(
      shape(
        `M${f(x0)} ${f(y - 1.1)}L${f(end)} ${f(y - 1.1)}A1.1 1.1 0 0 1 ${f(end)} ${f(y + 1.1)}L${f(x0)} ${f(y + 1.1)}Z`,
      ),
    )
    const [first, last] = [x0 + 2, end + 1.1 - 2]
    for (const x of [first, (first + last) / 2, last]) {
      face.push(stroke(circle(x, y, 0.35), "fine"))
    }
  }
  // Ring pull and keyhole, one above the other in the middle of the last plank.
  const hx = (edges[edges.length - 2] + x1) / 2
  face.push(shape(circle(hx, 60, 1.1)))
  face.push(stroke(circle(hx, 62.9, 2.3)))
  face.push(
    stroke(
      circle(hx, 67.6, 0.5) +
        line([
          [hx, 68.1],
          [hx, 69.6],
        ]),
      "fine",
    ),
  )
  out.push(group("gate-door-face", face, ` clip-path="url(#gate-door-shape)"`))
  return out
}

// ---------- The scribble ----------

// "archive", chalked on the wall in joined-up handwriting and underlined. The word is one pen
// stroke (lifting only for the r's arm, the i's dot and the underline), drawn upright with its
// x-height between y 4.4 and the baseline at 9.8; it is slanted and set askew when placed.
const WORD =
  "M6 4.8C4.4 3.6 1.6 4.4 1.4 7.2C1.2 9.8 4 10.4 5.6 8.2L6.1 4.4L6.2 9C6.3 10.2 7.6 10 8.4 8.8" + // a
  "C8.9 7 9 5.6 9.2 4.4L9.25 9.8" + // r: upstroke and stem
  "M9.3 6.6C9.9 4.8 11.6 4.2 13.2 4.4" + // r: arm, running on into the c
  "C14.6 4.4 15.6 5 15.2 5.6C14.6 4.4 13 5.6 13.2 7.8C13.4 10 16.2 10.4 18 8.8" + // c
  "C19 6 20 1 21.2 -1.4C21.8 -2.4 22.8 -1.8 22.4 0C22 2.6 21 6 20.6 9.8" + // h: loop and stem
  "C21 7 22.2 5 23.4 4.8C24.6 4.6 24.6 6 24.4 7.4C24.2 8.6 24.2 9.8 25.2 9.8C25.8 9.8 26.2 9.2 26.6 8.4" + // h: hump
  "C27 7 27.4 5.6 27.8 4.4C27.6 6.4 27.4 8.4 27.6 9.4C27.8 10.2 28.8 10 29.4 9" + // i
  "C29.8 7.6 30 5.6 30.4 4.6C30.8 6.4 31.2 8.4 31.8 9.8C32.4 8 33 6 33.8 4.6C34 4.2 34.8 4.6 34.8 5C34.6 6 34.6 6.8 35.2 7" + // v
  "C35.6 7.2 37.6 6.2 37.4 4.8C37.2 3.6 35.2 4 35 6.4C34.8 9 36.4 10.2 38.2 9.6C39 9.4 39.6 8.8 40 8.2" + // e
  "M27.25 2.6a0.3 0.3 0 1 0 0.6 0a0.3 0.3 0 1 0 -0.6 0" + // the i's dot
  "M2 12.4C13 11.2 28 11.4 41 12.2" // underline

function scribble(): string[] {
  // Up to the left of the door, slanted like handwriting and a little askew.
  const word =
    `<g transform="translate(4 31) rotate(-4) scale(0.85) skewX(-12)">` +
    `<path class="gate-line gate-chalk" d="${WORD}"/>` +
    `</g>`
  return [word]
}

// ---------- Ivy ----------

// A cubic Bezier, and a point along it.
type Curve = [P, P, P, P]
const at = ([a, b, c, d]: Curve, t: number): P => {
  const u = 1 - t
  return [
    u * u * u * a[0] + 3 * u * u * t * b[0] + 3 * u * t * t * c[0] + t * t * t * d[0],
    u * u * u * a[1] + 3 * u * u * t * b[1] + 3 * u * t * t * c[1] + t * t * t * d[1],
  ]
}
const curveD = ([a, b, c, d]: Curve) => `M${pts([a])}C${pts([b, c, d])}`

// An ivy leaf in a unit box, its stalk at the origin and its tip pointing up: five pointed
// lobes (a long tip, two side lobes, two smaller ones at the base) with shallow notches.
const LEAF =
  "M0 -0.06C-0.18 0 -0.4 0 -0.56 -0.14C-0.46 -0.3 -0.36 -0.36 -0.34 -0.44" +
  "C-0.44 -0.5 -0.52 -0.56 -0.5 -0.64C-0.3 -0.68 -0.14 -0.82 0 -1.06" +
  "C0.14 -0.82 0.3 -0.68 0.5 -0.64C0.52 -0.56 0.44 -0.5 0.34 -0.44" +
  "C0.36 -0.36 0.46 -0.3 0.56 -0.14C0.4 0 0.18 0 0 -0.06Z"
// Its veins: the midrib, one to each side lobe and one to each base lobe.
const VEINS =
  "M0 -0.06L0 -0.86M0 -0.3L-0.4 -0.58M0 -0.3L0.4 -0.58M0 -0.14L-0.44 -0.16M0 -0.14L0.44 -0.16"
// A leaf at `p`, turned `angle` degrees clockwise from pointing up, `size` long.
const leaf = ([x, y]: P, angle: number, size: number) =>
  `<g transform="translate(${f(x)} ${f(y)}) rotate(${f(angle)}) scale(${f(size)})">` +
  shape(LEAF) +
  stroke(VEINS, "fine") +
  `</g>`

// One ivy plant: vines (a main stem and its branches), each carrying a few leaves on short
// stalks, alternating sides with gaps between them.
function ivy(vines: { curve: Curve; leaves: number; size: number }[]): string[] {
  const stems: string[] = []
  const leaves: string[] = []
  for (const [v, { curve, leaves: count, size }] of vines.entries()) {
    stems.push(stroke(curveD(curve)))
    for (let i = 0; i < count; i++) {
      const seed = v * 31 + i * 7
      const t = Math.min(0.98, (i + 0.6) / (count + 0.3) + (rnd(seed) - 0.5) * 0.08)
      const p = at(curve, t)
      const q = at(curve, Math.min(1, t + 0.02))
      // The vine's heading, in degrees clockwise from up; the stalk leaves it to one side.
      const heading = (Math.atan2(q[0] - p[0], -(q[1] - p[1])) * 180) / Math.PI
      const side = (i + v) % 2 ? 1 : -1
      const stalkAngle = heading + side * (55 + rnd(seed + 1) * 25)
      const s = size * (0.6 + 0.55 * rnd(seed + 2))
      const a = (stalkAngle * Math.PI) / 180
      const stalk = s * 0.42
      const end: P = [p[0] + Math.sin(a) * stalk, p[1] - Math.cos(a) * stalk]
      // A slightly curved stalk, then the leaf at its end, pointing on along it.
      const bend: P = [
        (p[0] + end[0]) / 2 + Math.cos(a) * 0.4 * side,
        (p[1] + end[1]) / 2 + Math.sin(a) * 0.4 * side,
      ]
      stems.push(stroke(`M${pts([p])}Q${pts([bend, end])}`, "fine"))
      leaves.push(leaf(end, stalkAngle + (rnd(seed + 3) - 0.5) * 20, s))
    }
  }
  return [...stems, ...leaves]
}

// ---------- The whole drawing ----------

export function drawGate(): string {
  const { x0, x1, y1 } = DOOR
  const defs =
    `<defs>` +
    `<clipPath id="gate-doorway"><path d="${arch(x0, x1, SPRING, y1)}"/></clipPath>` +
    `<clipPath id="gate-door-shape"><path d="${arch(x0, x1, SPRING, y1)}"/></clipPath>` +
    `<linearGradient id="gate-dusk" x1="0" y1="0" x2="0" y2="1">` +
    `<stop offset="0" class="gate-dusk-top"/><stop offset="1" class="gate-dusk-bottom"/>` +
    `</linearGradient>` +
    `<radialGradient id="gate-lamplight">` +
    `<stop offset="0" class="gate-lamplight-centre"/><stop offset="1" class="gate-lamplight-edge"/>` +
    `</radialGradient>` +
    `</defs>`
  // Two ivy plants frame the door: each roots beside the step and climbs the wall just
  // outside the doorway, with only a few leaves reaching over the door's edges, so when they
  // swing back the doorway is clear. Each branches: a side shoot across the wall and a short
  // twig toward the door.
  const ivyLeft = ivy([
    {
      curve: [
        [37, 88],
        [35, 74],
        [40, 62],
        [38.5, 45],
      ],
      leaves: 6,
      size: 6,
    },
    {
      curve: [
        [36, 77],
        [30, 75.5],
        [24, 74.5],
        [17, 69],
      ],
      leaves: 4,
      size: 5.4,
    },
    {
      curve: [
        [38.5, 60],
        [41, 57],
        [42.5, 55.5],
        [44, 52],
      ],
      leaves: 2,
      size: 4.6,
    },
  ])
  const ivyRight = ivy([
    {
      curve: [
        [83, 88],
        [85, 74],
        [80, 62],
        [81.5, 45],
      ],
      leaves: 6,
      size: 6,
    },
    {
      curve: [
        [83, 64],
        [89, 60.5],
        [95, 58.5],
        [101, 52],
      ],
      leaves: 4,
      size: 5.4,
    },
    {
      curve: [
        [82, 76],
        [79.5, 73],
        [78, 72],
        [76.5, 69],
      ],
      leaves: 2,
      size: 4.6,
    },
  ])
  // A vine hanging down the wall to the right of the door, ending by the top of its arch.
  const ivyTop = ivy([
    {
      curve: [
        [94, 20],
        [95, 28],
        [87, 33],
        [83, 40],
      ],
      leaves: 5,
      size: 5,
    },
    {
      curve: [
        [90, 30.5],
        [93, 33],
        [96, 37],
        [97, 42],
      ],
      leaves: 2,
      size: 4.4,
    },
  ])
  return (
    defs +
    group("gate-wall", wall()) +
    group("gate-scribble", scribble()) +
    group("gate-doorway-group", doorway()) +
    group("gate-beyond", beyond(), ` clip-path="url(#gate-doorway)"`) +
    `<circle class="gate-mouth" data-gate-mouth cx="${MOUTH[0]}" cy="${MOUTH[1]}" r="0.5"/>` +
    group("gate-door", door()) +
    group("gate-ivy gate-ivy-left", ivyLeft) +
    group("gate-ivy gate-ivy-right", ivyRight) +
    group("gate-ivy gate-ivy-top", ivyTop)
  )
}
