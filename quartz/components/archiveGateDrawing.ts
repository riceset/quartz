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
  // Patches where the plaster has fallen off, showing the brick courses behind.
  const patches: P[][] = [
    [
      [15, 50],
      [21, 46.5],
      [29, 48],
      [32, 53.5],
      [29.5, 60],
      [22, 61.5],
      [16.5, 57.5],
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
  const brickwork = (i: number, patch: P[]) => {
    const part: string[] = []

    part.push(`<clipPath id="gate-patch-${i}"><path d="${poly(patch)}"/></clipPath>`)
    const ys = patch.map(([, y]) => y)
    const xs = patch.map(([x]) => x)
    const [top, bottom] = [Math.min(...ys), Math.max(...ys)]
    const [left, right] = [Math.min(...xs), Math.max(...xs)]
    let bricks = ""
    // Courses 3.5 high; bricks 7 long, every other course offset by half a brick.
    let row = 0
    // Snap the grid to the wall (a positive modulo, so patches left of 0 line up too).
    const snap = (v: number, step: number) => v - (((v % step) + step) % step)
    for (let y = snap(top, 3.5); y < bottom; y += 3.5, row++) {
      bricks += line([
        [left, y],
        [right, y],
      ])
      for (let x = snap(left, 7) - (row % 2 ? 3.5 : 0); x < right; x += 7) {
        bricks += line([
          [x, y],
          [x, y + 3.5],
        ])
      }
    }
    part.push(`<g clip-path="url(#gate-patch-${i})">${stroke(bricks)}</g>`)
    part.push(stroke(poly(patch)))
    return part.join("")
  }
  for (const [i, patch] of patches.entries()) out.push(brickwork(i, patch))
  return out
}

// ---------- The doorway ----------

// The door's recess in the wall and the step below it.
function doorway(): string[] {
  const out: string[] = []
  // The recess the door sits in.
  out.push(shape(poly(rect(41.5, 28, 78.5, 86)), "gate-fill gate-recess"))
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
  for (const y of [37.5, 78]) {
    const end = 62.5
    face.push(
      shape(
        `M${x0} ${y - 1.1}L${end} ${y - 1.1}A1.1 1.1 0 0 1 ${end} ${y + 1.1}L${x0} ${y + 1.1}Z`,
      ),
    )
    // Three rivets, evenly spaced, the same distance in from each end of the strap (its
    // rounded end reaches 1.1 past `end`).
    const [first, last] = [x0 + 2, end + 1.1 - 2]
    for (const x of [first, (first + last) / 2, last]) face.push(stroke(circle(x, y, 0.35)))
  }
  // Ring pull and keyhole, one above the other in the middle of the last plank (clear of
  // the seam beside it).
  const hx = x0 + ((x1 - x0) * 5.5) / 6
  face.push(shape(circle(hx, 57, 1.1)))
  face.push(stroke(circle(hx, 59.9, 2.3)))
  face.push(
    stroke(
      circle(hx, 64.6, 0.5) +
        line([
          [hx, 65.1],
          [hx, 66.6],
        ]),
    ),
  )
  out.push(group("gate-door-face", face))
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
  // Two ivy plants frame the door: each roots beside the step and climbs the wall just
  // outside the doorway, with only a few leaves reaching over the door's edges, so when they
  // swing back the doorway is clear. A side branch each runs off across the wall.
  const ivyLeft = ivy([
    {
      curve: [
        [37, 88],
        [35, 74],
        [40, 62],
        [38, 46],
      ],
      leaves: 7,
      size: 6.2,
    },
    {
      curve: [
        [36, 77],
        [30, 75.5],
        [24, 74.5],
        [17, 69],
      ],
      leaves: 5,
      size: 5.6,
    },
  ])
  const ivyRight = ivy([
    {
      curve: [
        [83, 88],
        [85, 74],
        [80, 62],
        [82, 46],
      ],
      leaves: 7,
      size: 6.2,
    },
    {
      curve: [
        [83, 64],
        [89, 60.5],
        [95, 58.5],
        [101, 52],
      ],
      leaves: 5,
      size: 5.6,
    },
  ])
  // A vine hanging down the wall to the right of the door, ending by its
  // top corner.
  const ivyTop = ivy([
    {
      curve: [
        [94, 20],
        [95, 28],
        [86, 33],
        [81, 41],
      ],
      leaves: 6,
      size: 5.2,
    },
    {
      curve: [
        [81, 41],
        [79.5, 44],
        [79, 47],
        [79.5, 50],
      ],
      leaves: 2,
      size: 4.8,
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
