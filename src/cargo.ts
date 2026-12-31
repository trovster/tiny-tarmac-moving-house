import { LENGTH, WIDTH } from './game/Tow'
import type { Part } from './game/House'
import { shade } from './world/Shapes'
import type { Batch, Place } from './world/Shapes'

const STEEL = 0x8f949c, DARK = 0x26272d, YELLOW = 0xffbe3d, WALL = 0xf0e4cc, SLATE = 0x4f7f9c, RIDGE = 0x3d6680, WHITE = 0xfaf5ea, GLASS = 0xffcf6b, WOOD = 0x7a4b2c
/** How far up the trailer carries a house (m). Its size across and end to end is game/Tow.ts's. */
export const UP = 1.25

/**
 * A low-loader, with its wheels about z = 0 and its bar out to the hitch at z = `bar`. The deck runs `l` long about `mid`,
 * and the chevron boards are as wide as the load.
 */
export function trailer(b: Batch, bar: number, mid: number, l = LENGTH + 0.4) {
  const front = mid + l / 2
  b.box(DARK, 2.6, 0.34, l, { y: 0.78, z: mid }).box(STEEL, 3.4, 0.14, l, { y: 1.1, z: mid }).box(DARK, 0.3, 0.24, bar - front + 0.2, { y: 0.7, z: (bar + front) / 2 })
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) b.cylinder(DARK, 0.5, 0.42, { x: s * 1.55 - 0.21, y: 0.5, z: -1.15 + i * 1.15, rz: -Math.PI / 2 }, 12)
  for (const z of [mid - l / 2 - 0.08, front + 0.08]) for (let i = 0; i < 10; i++) b.box(i % 2 ? DARK : YELLOW, WIDTH / 10, 0.4, 0.12, { x: -WIDTH / 2 + (i + 0.5) * WIDTH / 10, y: 0.86, z })
  for (const s of [-1, 1]) for (const z of [-2, 0, 2]) b.box(DARK, 1.4, 0.16, 0.24, { x: s * 2.2, y: 0.96, z: mid + z }) // outriggers
  return b
}
/** Where the pieces that can come off go: each into its own batch, so that it can. */
export type Pieces = Record<Part, Batch>
/**
 * Somebody's home, about its middle, with its front door towards -x and its floor at y = 0. `b` is what stays on whatever
 * happens. Its lights are on.
 */
export function house(b: Batch, parts: Pieces, glass: Batch, wall = WALL, roof = SLATE) {
  const w = WIDTH - 0.6, l = LENGTH - 0.4, h = 2.7, rise = 2.1, deep = WIDTH, pitch = Math.atan2(rise, deep / 2), eave = h + 0.3
  b.box(0x9a8f80, w + 0.3, 0.3, l + 0.3).box(wall, w, h, l, { y: 0.3 })
  b.gable(roof, wall, l + 0.4, rise, deep, { y: eave, ry: Math.PI / 2 }).box(RIDGE, 0.36, 0.16, l + 0.5, { y: eave + rise - 0.06 })
  for (const s of [-1, 1]) for (let i = 1; i < 6; i++) { const d = i / 6; b.box(RIDGE, 0.09, 0.05, l + 0.4, { x: s * d * deep / 2, y: eave + rise * (1 - d), rz: -s * pitch }) } // courses of slates
  parts.gutterL.box(WHITE, 0.22, 0.24, l + 0.5, { x: deep / 2 - 0.05, y: eave - 0.1 })
  parts.gutterR.box(WHITE, 0.22, 0.24, l + 0.5, { x: -deep / 2 + 0.05, y: eave - 0.1 })
  // Patches of slate, proud of the rest: where they were, the felt shows.
  for (const [part, s, z] of [['tilesL', 1, 1.2], ['tilesR', -1, -1.6]] as const) {
    b.box(0x6d5f52, 1.6, 0.04, 2, { x: s * 1.6, y: eave + rise * (1 - 1.6 / (deep / 2)) + 0.03, z, rz: -s * pitch })
    for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) { const d = 0.95 + j * 0.55; parts[part].box(shade(roof, 0.9 + ((i + j) % 3) * 0.14), 0.5, 0.08, 0.46, { x: s * d, y: eave + rise * (1 - d / (deep / 2)) + 0.08, z: z - 0.75 + i * 0.5, rz: -s * pitch }) }
  }
  const c = parts.chimney
  c.box(0xb9734e, 1, 2, 1.1, { x: 1.1, y: eave + rise - 1, z: -1.9 }).box(0x8f5638, 1.2, 0.18, 1.3, { x: 1.1, y: eave + rise + 0.95, z: -1.9 })
  for (const z of [-2.18, -1.62]) c.cylinder(0xd08a5e, 0.17, 0.45, { x: 1.1, y: eave + rise + 1.1, z }, 8)
  b.box(0x4a3a30, 0.8, 0.1, 0.9, { x: 1.1, y: eave + rise - 0.55, z: -1.9 }) // the hole it leaves
  const tilt = { x: -1.5, y: eave + rise * (1 - 1.5 / (deep / 2)) + 0.06, z: 1.5, rz: pitch }
  parts.skylight.box(WHITE, 1.3, 0.14, 1.5, tilt); parts.skylight.box(0x8fc4d6, 1.05, 0.2, 1.25, tilt)
  b.box(0x2f2a26, 1.05, 0.04, 1.25, { ...tilt, y: tilt.y - 0.02 })
  const x = -w / 2 - 0.03
  b.box(0x2f2a26, 0.06, 2.1, 1.1, { x: x + 0.02, y: 0.3 })
  parts.door.box(WHITE, 0.14, 2.3, 1.35, { x, y: 0.3 }).box(0x2f8f5b, 0.2, 2.1, 1.1, { x, y: 0.35 }).blob(YELLOW, 0.08, { x: x - 0.14, y: 1.35, z: 0.36 })
  b.box(0xb0553c, 0.6, 0.08, 1.2, { x: x - 0.3, y: 0.25 })
  parts.porch.box(roof, 0.9, 0.12, 1.9, { x: x - 0.4, y: 2.6, rz: 0.25 })
  for (const [part, z] of [['boxF', 1.95], ['boxB', -1.95]] as const) {
    b.box(WHITE, 0.14, 1.4, 1.7, { x, y: 1.1, z }); glass.box(GLASS, 0.18, 1.18, 1.46, { x, y: 1.21, z }); b.box(WHITE, 0.22, 1.18, 0.08, { x, y: 1.21, z }).box(WHITE, 0.22, 0.08, 1.46, { x, y: 1.76, z })
    parts[part].box(WOOD, 0.45, 0.3, 1.7, { x: x - 0.22, y: 0.8, z })
    for (let i = 0; i < 6; i++) parts[part].blob([0xdf3b30, 0xffbe3d, 0xe667a3][i % 3], 0.17, { x: x - 0.25, y: 1.18, z: z - 0.68 + i * 0.27 })
    // Round the back.
    b.box(WHITE, 0.1, 1.4, 1.7, { x: -x, y: 1.1, z }); glass.box(GLASS, 0.14, 1.18, 1.46, { x: -x, y: 1.21, z })
  }
  for (const s of [-1, 1]) { b.box(WHITE, 1.7, 1.3, 0.1, { y: 1.15, z: s * (l / 2 + 0.02) }); glass.box(GLASS, 1.45, 1.05, 0.14, { y: 1.27, z: s * (l / 2 + 0.02) }) }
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
/** A grandfather clock, standing on its own feet: 4 tall, its dial tipped back so that it can be read from above, facing -z. */
export function longcase(b: Batch, y = 0) {
  const oak = 0x7a4526, dark = shade(oak, 0.7), lit = shade(oak, 1.25), tip = 0.86
  b.box(dark, 1.5, 0.3, 1.2, { y }).box(oak, 1.36, 0.9, 1.06, { y: y + 0.3 }).box(dark, 1.5, 0.12, 1.2, { y: y + 1.2 })
  b.box(oak, 1, 1.5, 0.84, { y: y + 1.3 }).box(0x2a1a12, 0.56, 1.1, 0.06, { y: y + 1.5, z: -0.43 }).box(YELLOW, 0.06, 0.7, 0.04, { y: y + 1.75, z: -0.47 }).blob(YELLOW, 0.16, { y: y + 1.72, z: -0.48, sz: 0.4 })
  b.box(dark, 1.6, 0.14, 1.3, { y: y + 2.8 }).box(oak, 1.5, 0.5, 1.2, { y: y + 2.94 })
  // The hood: a slab leaning back, with the dial on it.
  b.box(oak, 1.7, 1.55, 0.3, { y: y + 3.2, z: -0.5, rx: tip }).box(lit, 1.8, 0.16, 0.42, { y: y + 4.2, z: 0.68, rx: tip })
  const at = (up: number, out: number) => ({ y: y + 3.2 + Math.cos(tip) * up + Math.sin(tip) * out, z: -0.5 + Math.sin(tip) * up - Math.cos(tip) * out, rx: tip - Math.PI / 2 })
  b.cylinder(YELLOW, 0.78, 0.05, at(0.78, 0.14), 24).cylinder(WHITE, 0.66, 0.05, at(0.78, 0.17), 24)
  for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6, p = at(0.78 + Math.cos(a) * 0.54, 0.23); b.box(0x1d1e23, i % 3 ? 0.06 : 0.11, 0.02, i % 3 ? 0.1 : 0.15, { ...p, x: Math.sin(a) * 0.54 }) }
  for (const [a, l, w] of [[-0.9, 0.34, 0.1], [0.55, 0.5, 0.07]]) for (let k = 0; k < 5; k++) { const d = l * (k + 0.5) / 5, p = at(0.78 + Math.cos(a) * d, 0.24); b.box(0x1d1e23, w, 0.03, l / 4, { ...p, x: Math.sin(a) * d }) }
  for (const s of [-1, 1]) b.blob(YELLOW, 0.13, { x: s * 0.7, y: y + 4.35, z: 0.72 })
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
