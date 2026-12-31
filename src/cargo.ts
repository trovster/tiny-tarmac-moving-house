import type { Batch, Place } from './world/Shapes'

const STEEL = 0x8f949c, DARK = 0x26272d, YELLOW = 0xffbe3d, WALL = 0xf0e4cc, SLATE = 0x4f7f9c, RIDGE = 0x3d6680, WHITE = 0xfaf5ea, GLASS = 0xffcf6b, WOOD = 0x7a4b2c
/** The house: how wide it is across the road, how long, how high its walls are, and how far up the trailer carries it (m). A lane is 3.5. */
export const HOUSE = { w: 6.2, l: 8.4, h: 2.9, up: 1.25 }

/** A low-loader's deck, `l` long, with four pairs of wheels and a bar to the truck. The hitch is towards +z. */
export function trailer(b: Batch, l = HOUSE.l + 1.4) {
  b.box(DARK, 2.6, 0.34, l, { y: 0.78 }).box(STEEL, 3.1, 0.14, l, { y: 1.1 }).box(DARK, 0.3, 0.24, 3, { y: 0.7, z: l / 2 + 1.3 })
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) b.cylinder(DARK, 0.5, 0.42, { x: s * 1.35 - 0.21, y: 0.5, z: -l / 2 + 1.1 + i * 1.15, rz: -Math.PI / 2 }, 12)
  for (const z of [-l / 2 - 0.08, l / 2 + 0.08]) for (let i = 0; i < 10; i++) b.box(i % 2 ? DARK : YELLOW, 0.62, 0.46, 0.12, { x: -2.79 + i * 0.62, y: 0.86, z })
  return b
}
/** Somebody's home, with its front door towards -x. Its lights are still on. */
export function house(b: Batch, y = HOUSE.up, wall = WALL, roof = SLATE) {
  const { w, l, h } = HOUSE, rise = 2.3, deep = w + 0.9, pitch = Math.atan2(rise, deep / 2), slope = Math.hypot(rise, deep / 2)
  b.box(0x9a8f80, w + 0.3, 0.3, l + 0.3, { y }).box(wall, w, h, l, { y: y + 0.3 })
  b.gable(roof, wall, l + 0.7, rise, deep, { y: y + h + 0.3, ry: Math.PI / 2 }).box(RIDGE, 0.36, 0.16, l + 0.8, { y: y + h + rise + 0.24 })
  for (const s of [-1, 1]) for (let i = 1; i < 6; i++) { const d = i / 6; b.box(RIDGE, 0.09, 0.05, l + 0.7, { x: s * d * deep / 2, y: y + h + 0.3 + rise * (1 - d), rz: -s * pitch }) } // courses of slates
  for (const s of [-1, 1]) b.box(WHITE, 0.14, 0.2, l + 0.8, { x: s * deep / 2, y: y + h + 0.2 }) // gutters
  b.box(0xb9734e, 1, 2.1, 1.1, { x: 1.2, y: y + h + rise - 0.9, z: -2.5 }).box(0x8f5638, 1.2, 0.18, 1.3, { x: 1.2, y: y + h + rise + 1.15, z: -2.5 })
  for (const z of [-2.78, -2.22]) b.cylinder(0xd08a5e, 0.17, 0.45, { x: 1.2, y: y + h + rise + 1.3, z }, 8)
  b.box(WHITE, 1.3, 0.1, 1.6, { x: -1.75, y: y + h + rise * 0.49 + 0.36, z: 2.2, rz: pitch }).box(GLASS, 1.05, 0.14, 1.3, { x: -1.75, y: y + h + rise * 0.49 + 0.36, z: 2.2, rz: pitch }) // a skylight
  const x = -w / 2 - 0.03
  b.box(WHITE, 0.14, 2.3, 1.4, { x, y: y + 0.3 }).box(0x2f8f5b, 0.2, 2.1, 1.1, { x, y: y + 0.35 }).blob(YELLOW, 0.08, { x: x - 0.14, y: y + 1.35, z: 0.36 }).box(0xb0553c, 0.7, 0.08, 1.2, { x: x - 0.4, y: y + 0.25 }).box(roof, 1, 0.12, 1.9, { x: x - 0.45, y: y + 2.72, rz: 0.25 })
  for (const z of [-2.6, 2.6]) {
    b.box(WHITE, 0.14, 1.5, 1.9, { x, y: y + 1.15, z }).box(GLASS, 0.18, 1.25, 1.65, { x, y: y + 1.28, z }).box(WHITE, 0.22, 1.25, 0.09, { x, y: y + 1.28, z }).box(WHITE, 0.22, 0.09, 1.65, { x, y: y + 1.86, z }).box(WOOD, 0.4, 0.28, 1.9, { x: x - 0.2, y: y + 0.88, z })
    for (let i = 0; i < 6; i++) b.blob([0xdf3b30, 0xffbe3d, 0xe667a3][i % 3], 0.17, { x: x - 0.22, y: y + 1.24, z: z - 0.75 + i * 0.3 })
  }
  for (const z of [-l / 2 + 0.9, l / 2 - 0.9]) for (const s of [-1, 1]) b.box(YELLOW, slope + 0.1, 0.08, 0.2, { x: s * deep / 4, y: y + h + 0.36 + rise / 2, z, rz: -s * pitch }).box(YELLOW, 0.08, h + 0.4, 0.2, { x: s * (deep / 2 - 0.2), y: y - 0.05, z }) // straps
  return b
}
/** Two seats, two arms and a cushion that never stays put. It faces -x, and is `l` long. */
export function sofa(b: Batch, { x = 0, y = 0, z = 0, ry = 0 }: Place = {}, colour = 0x8456b8, l = 2.6) {
  const was = b.offset; b.offset = undefined
  const c = Math.cos(ry), s = Math.sin(ry), put = (hue: number, w: number, h: number, d: number, u: number, up: number, v: number) => b.box(hue, w, h, d, { x: (was?.x ?? 0) + x + u * c + v * s, y: (was?.y ?? 0) + y + up, z: (was?.z ?? 0) + z - u * s + v * c, ry })
  put(colour, 1.15, 0.5, l, 0, 0.12, 0); put(colour, 0.36, 1.05, l, 0.5, 0.12, 0)
  for (const e of [-1, 1]) { put(colour, 1.2, 0.78, 0.32, 0, 0.12, e * l / 2); put(0xa07acf, 0.82, 0.16, l * 0.42, -0.08, 0.6, e * l * 0.225) }
  put(YELLOW, 0.24, 0.5, 0.56, 0.16, 0.76, -l * 0.26)
  b.offset = was
  return b
}
/** A grand piano, lid up, about 1.9 wide and 2.4 long, with its keys towards -z. */
export function piano(b: Batch, y = 0) {
  const body: [number, number][] = [[0.95, -1.1], [0.95, 0.1], [0.62, 0.62], [0.42, 1.15], [0, 1.32], [-0.5, 1.28], [-0.95, 0.95], [-0.95, -1.1]]
  for (const [x, z] of [[0.75, -0.85], [-0.75, -0.85], [0, 1]]) b.cylinder(0x18181c, 0.1, 0.7, { x, y, z }, 8).cylinder(YELLOW, 0.13, 0.12, { x, y, z }, 8)
  b.prism(0x1f1f25, body, 0.45, { y: y + 0.7 }, 1, 0x7a4a26).prism(0xd9a441, body.map(([u, v]): [number, number] => [u * 0.8, v * 0.78 + 0.12]), 0.02, { y: y + 1.15 })
  for (let i = 0; i < 9; i++) b.box(0x3b2a1c, 0.025, 0.03, 1.5 - i * 0.07, { x: -0.6 + i * 0.14, y: y + 1.16, z: 0.22 }) // strings
  b.box(0x18181c, 1.9, 0.2, 0.42, { y: y + 0.72, z: -1.28 }).box(WHITE, 1.66, 0.05, 0.32, { y: y + 0.92, z: -1.3 })
  for (let i = 0; i < 10; i++) if (i % 7 !== 2 && i % 7 !== 6) b.box(0x18181c, 0.09, 0.05, 0.19, { x: -0.72 + i * 0.165, y: y + 0.96, z: -1.23 })
  return b
}
