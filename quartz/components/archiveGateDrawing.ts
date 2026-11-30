// The archive gate: an old door in a garden wall, overgrown with ivy, drawn in clean line art.
//
// A plastered wall with bricks showing where the plaster has fallen away, and a wooden
// plank door under a stone lintel. Ivy has grown across the door. Behind it, another world:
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

export const VIEWBOX = { x: 0, y: 14, w: 120, h: 78 }

// The sunken panel on the lintel that carries the section's title. The title itself is real
// text laid over the panel by the page (HomeArticles.tsx), so it stays a heading, translates,
// and renders crisply; this tells the page where the panel is.
export const SIGN = { x: 60, y: 32.25, w: 36, h: 8, angle: 0 }

// Where the slips leave from: the middle of the doorway.
export const MOUTH: P = [60, 63]

const GROUND = 88
const DOOR = { x0: 45.5, x1: 74.5, y0: 40, y1: 86 }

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

// A shape: filled (with the page colour unless `cls` says otherwise) and outlined.
const shape = (d: string, cls = "gate-fill") => `<path class="${cls} gate-line" d="${d}"/>`
// A line on its own.
const stroke = (d: string) => `<path class="gate-line" d="${d}"/>`
const group = (cls: string, parts: string[], extra = "") =>
  `<g class="${cls}"${extra}>${parts.join("")}</g>`

// ---------- The wall ----------

function wall(): string[] {
  const out: string[] = []
  // The wall's outline, its top corners broken away in steps.
  const outline: P[] = [
    [8, GROUND],
    [8, 31],
    [10.5, 31],
    [10.5, 25.5],
    [13, 25.5],
    [13, 20],
    [107, 20],
    [107, 23.5],
    [109.5, 23.5],
    [109.5, 28],
    [112, 28],
    [112, GROUND],
  ]
  out.push(shape(poly(outline)))
  // Patches where the plaster has fallen off, showing the brick courses behind.
  const patches: P[][] = [
    [
      [15, 44],
      [21, 40.5],
      [29, 42],
      [32, 47.5],
      [29.5, 54],
      [22, 55.5],
      [16.5, 51.5],
    ],
    [
      [88, 71],
      [94, 67.5],
      [103, 68.5],
      [106, 74.5],
      [100.5, 79.5],
      [91, 79],
    ],
    [
      [90, 29],
      [96.5, 27],
      [101.5, 30],
      [99, 35],
      [92, 35.5],
    ],
  ]
  for (const [i, patch] of patches.entries()) {
    out.push(`<clipPath id="gate-patch-${i}"><path d="${poly(patch)}"/></clipPath>`)
    const ys = patch.map(([, y]) => y)
    const xs = patch.map(([x]) => x)
    const [top, bottom] = [Math.min(...ys), Math.max(...ys)]
    const [left, right] = [Math.min(...xs), Math.max(...xs)]
    let bricks = ""
    // Courses 3.5 high; bricks 7 long, every other course offset by half a brick.
    let row = 0
    for (let y = top - (top % 3.5); y < bottom; y += 3.5, row++) {
      bricks += line([
        [left, y],
        [right, y],
      ])
      for (let x = left - (left % 7) + (row % 2 ? 3.5 : 0); x < right; x += 7) {
        bricks += line([
          [x, y],
          [x, y + 3.5],
        ])
      }
    }
    out.push(`<g clip-path="url(#gate-patch-${i})">${stroke(bricks)}</g>`)
    out.push(stroke(poly(patch)))
  }
  return out
}

// ---------- The doorway ----------

// The door's recess in the wall, the lintel stone above it and the step below.
function doorway(): string[] {
  const out: string[] = []
  // The recess the door sits in.
  out.push(shape(poly(rect(44, 38.5, 76, 86)), "gate-fill gate-recess"))
  // The step.
  out.push(shape(poly(rect(41, 86, 79, GROUND))))
  // The lintel, with its sunken panel for the title.
  out.push(shape(poly(rect(39, 26, 81, 38.5))))
  const { x, y, w, h } = SIGN
  const [l, r, t, b] = [x - w / 2, x + w / 2, y - h / 2, y + h / 2]
  out.push(stroke(poly(rect(l, t, r, b))))
  // The panel's bevel: short lines from its corners toward the stone's corners.
  out.push(
    stroke(
      [
        line([
          [l, t],
          [l - 1.2, t - 1.2],
        ]),
        line([
          [r, t],
          [r + 1.2, t - 1.2],
        ]),
        line([
          [r, b],
          [r + 1.2, b + 1.2],
        ]),
        line([
          [l, b],
          [l - 1.2, b + 1.2],
        ]),
      ].join(""),
    ),
  )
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
  out.push(pine(49, 72, 22, 5.5))
  out.push(pine(70, 71, 26, 6.2))
  out.push(pine(64.5, 70, 12, 3.2))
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
  const flakes: P[] = [
    [48.5, 45],
    [53, 49.5],
    [62.5, 44],
    [67, 49],
    [72, 43],
    [51, 62],
    [65.5, 58],
    [61, 64.5],
  ]
  for (const [x, y] of flakes) out.push(`<path class="gate-snow" d="${circle(x, y, 0.45)}"/>`)
  return out
}

// The door: vertical planks, two iron strap hinges on the left, a ring pull on the right.
function door(): string[] {
  const out: string[] = []
  const { x0, x1, y0, y1 } = DOOR
  out.push(shape(poly(rect(x0, y0, x1, y1))))
  // Everything on the face of the door is grouped, so it can fade out as the door turns
  // edge-on (squeezed thin, its lines would otherwise pile up into a dark bar).
  const face: string[] = []
  // Plank seams.
  let seams = ""
  for (let i = 1; i < 6; i++) {
    const x = x0 + ((x1 - x0) * i) / 6
    seams += line([
      [x, y0],
      [x, y1],
    ])
  }
  face.push(stroke(seams))
  // Strap hinges, each with a rounded end and three rivets.
  for (const y of [46, 78]) {
    const end = 62
    face.push(
      shape(
        `M${x0} ${y - 1.1}L${end} ${y - 1.1}A1.1 1.1 0 0 1 ${end} ${y + 1.1}L${x0} ${y + 1.1}Z`,
      ),
    )
    for (const x of [x0 + 3, x0 + 9, end - 1.5]) face.push(stroke(circle(x, y, 0.35)))
  }
  // Ring pull and keyhole.
  face.push(shape(circle(70, 61, 1.1)))
  face.push(stroke(circle(70, 63.9, 2.3)))
  face.push(
    stroke(
      circle(70, 68.6, 0.5) +
        line([
          [70, 69.1],
          [70, 70.6],
        ]),
    ),
  )
  out.push(group("gate-door-face", face))
  return out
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

// An ivy leaf in a unit box: three soft lobes and a pointed tip, its stalk at the origin,
// pointing up.
const LEAF =
  "M0 0C-0.18 -0.04 -0.56 -0.02 -0.62 -0.32C-0.66 -0.52 -0.46 -0.56 -0.38 -0.6" +
  "C-0.44 -0.8 -0.22 -0.94 0 -1.06C0.22 -0.94 0.44 -0.8 0.38 -0.6" +
  "C0.46 -0.56 0.66 -0.52 0.62 -0.32C0.56 -0.02 0.18 -0.04 0 0Z"
// A leaf at `p`, turned `angle` degrees clockwise from pointing up, `size` long.
const leaf = ([x, y]: P, angle: number, size: number) =>
  `<g transform="translate(${f(x)} ${f(y)}) rotate(${f(angle)}) scale(${f(size)})">` +
  shape(LEAF) +
  stroke("M0 0L0 -0.7") +
  `</g>`

// One ivy plant: vines with leaves set along them, alternating sides.
function ivy(vines: { curve: Curve; leaves: number; size: number }[]): string[] {
  const out: string[] = []
  for (const { curve } of vines) out.push(stroke(curveD(curve)))
  for (const [v, { curve, leaves, size }] of vines.entries()) {
    for (let i = 0; i < leaves; i++) {
      const t = (i + 0.7) / (leaves + 0.2)
      const p = at(curve, t)
      const q = at(curve, Math.min(1, t + 0.02))
      // Leaves point off the vine to either side, tilted toward its growing end.
      const heading = (Math.atan2(q[0] - p[0], -(q[1] - p[1])) * 180) / Math.PI
      const side = (i + v) % 2 ? 1 : -1
      const s = size * (0.8 + 0.4 * (((i * 7 + v * 3) % 5) / 4))
      out.push(leaf(p, heading + side * 62, s))
    }
  }
  return out
}

// ---------- The whole drawing ----------

export function drawGate(): string {
  const { x0, x1, y0, y1 } = DOOR
  const defs =
    `<defs>` +
    `<clipPath id="gate-doorway"><rect x="${x0}" y="${y0}" width="${x1 - x0}" height="${y1 - y0}"/></clipPath>` +
    `<linearGradient id="gate-dusk" x1="0" y1="0" x2="0" y2="1">` +
    `<stop offset="0" class="gate-dusk-top"/><stop offset="1" class="gate-dusk-bottom"/>` +
    `</linearGradient>` +
    `<radialGradient id="gate-lamplight">` +
    `<stop offset="0" class="gate-lamplight-centre"/><stop offset="1" class="gate-lamplight-edge"/>` +
    `</radialGradient>` +
    `</defs>`
  const ivyLeft = ivy([
    {
      curve: [
        [41, 88],
        [39, 76],
        [49, 72],
        [49.5, 60],
      ],
      leaves: 5,
      size: 5.4,
    },
    {
      curve: [
        [49.5, 60],
        [50, 50],
        [46, 46],
        [53, 41],
      ],
      leaves: 3,
      size: 4.8,
    },
    {
      curve: [
        [43, 76],
        [35, 72],
        [27, 69],
        [19, 61],
      ],
      leaves: 6,
      size: 5.2,
    },
  ])
  const ivyRight = ivy([
    {
      curve: [
        [79, 88],
        [81, 77],
        [71, 73],
        [71, 62],
      ],
      leaves: 5,
      size: 5.4,
    },
    {
      curve: [
        [77, 71],
        [86, 67],
        [94, 64],
        [101, 56],
      ],
      leaves: 6,
      size: 5,
    },
  ])
  const ivyTop = ivy([
    {
      curve: [
        [94, 20],
        [95, 28],
        [86, 33],
        [80, 41],
      ],
      leaves: 5,
      size: 4.6,
    },
    {
      curve: [
        [80, 41],
        [77, 47],
        [72, 48],
        [69, 52],
      ],
      leaves: 3,
      size: 4.2,
    },
  ])
  return (
    defs +
    group("gate-wall", wall()) +
    group("gate-doorway-group", doorway()) +
    group("gate-beyond", beyond(), ` clip-path="url(#gate-doorway)"`) +
    `<circle class="gate-mouth" data-gate-mouth cx="${MOUTH[0]}" cy="${MOUTH[1]}" r="0.5"/>` +
    group("gate-door", door()) +
    group("gate-ivy gate-ivy-left", ivyLeft) +
    group("gate-ivy gate-ivy-right", ivyRight) +
    group("gate-ivy gate-ivy-top", ivyTop)
  )
}
