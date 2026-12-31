import { angle, clamp } from '../world/Ground'
import type { Vehicle } from './Vehicle'

/**
 * The low-loader with the house on it, behind the truck. Geometry only, from Harbour Run's boat trailer: the wheels keep their
 * distance from the hitch and never slip sideways, so the house cuts its corners. The house is a rectangle, and what it
 * can't go through is a list of rectangles and circles.
 */
/** The house as it is hit: across the eaves and end to end (m). A lane is 3.5. */
export const WIDTH = 6, LENGTH = 6.4
/** The hitch is this far behind the middle of the truck; behind the hitch, the trailer's wheels and the middle of the house (m). */
export const HITCH = 4.1, BAR = 5, MIDDLE = 4.5
const FOLD = 1.25 // the furthest the trailer can fold round towards the side of the truck (rad)

export interface Point { x: number; z: number }
/** A solid rectangle or circle. `yaw` is atan2(x, z) of its length. `tag` says what it is, for the bill. */
export type Obstacle = { x: number; z: number; tag: string } & ({ w: number; l: number; yaw: number; r?: undefined } | { r: number })
export interface Pose extends Point { yaw: number }
export interface Contact { obstacle: Obstacle; speed: number; /** Where on the house it landed: x to its left, z towards the truck (m). */ x: number; z: number }

const corners = (p: Pose, w: number, l: number): [number, number][] => {
  const s = Math.sin(p.yaw), c = Math.cos(p.yaw)
  return ([[1, 1], [-1, 1], [-1, -1], [1, -1]] as const).map(([a, b]) => [p.x + c * a * w / 2 + s * b * l / 2, p.z - s * a * w / 2 + c * b * l / 2])
}
/** How far, and which way, a `w` by `l` rectangle at `p` has to move to be clear of an obstacle. Undefined if it already is. */
export function overlap(p: Pose, w: number, l: number, o: Obstacle): { nx: number; nz: number; depth: number; at: Point } | undefined {
  if (o.r !== undefined) {
    const s = Math.sin(p.yaw), c = Math.cos(p.yaw), dx = o.x - p.x, dz = o.z - p.z, u = dx * c - dz * s, v = dx * s + dz * c
    let cu = clamp(u, -w / 2, w / 2), cv = clamp(v, -l / 2, l / 2), nu = cu - u, nv = cv - v, d = Math.hypot(nu, nv), depth: number
    if (d >= o.r) return
    if (d > 1e-5) { nu /= d; nv /= d; depth = o.r - d } else if (w / 2 - Math.abs(u) < l / 2 - Math.abs(v)) { nu = -(Math.sign(u) || 1); nv = 0; cu = -nu * w / 2; depth = o.r + w / 2 - Math.abs(u) } else { nu = 0; nv = -(Math.sign(v) || 1); cv = -nv * l / 2; depth = o.r + l / 2 - Math.abs(v) }
    return { nx: nu * c + nv * s, nz: -nu * s + nv * c, depth, at: { x: p.x + cu * c + cv * s, z: p.z - cu * s + cv * c } }
  }
  const a = corners(p, w, l), b = corners(o, o.w, o.l)
  let least = Infinity, nx = 0, nz = 0
  for (const yaw of [p.yaw, o.yaw]) for (const [x, z] of [[Math.sin(yaw), Math.cos(yaw)], [Math.cos(yaw), -Math.sin(yaw)]]) {
    let a0 = Infinity, a1 = -Infinity, b0 = Infinity, b1 = -Infinity
    for (const [u, v] of a) { const d = u * x + v * z; a0 = Math.min(a0, d); a1 = Math.max(a1, d) }
    for (const [u, v] of b) { const d = u * x + v * z; b0 = Math.min(b0, d); b1 = Math.max(b1, d) }
    const on = b1 - a0, back = a1 - b0
    if (on <= 0 || back <= 0) return
    if (Math.min(on, back) < least) { least = Math.min(on, back); const s = on < back ? 1 : -1; nx = x * s; nz = z * s }
  }
  // Where they touch: the corners of one that are inside the other.
  const inside = (q: [number, number], r: Pose, rw: number, rl: number) => { const s = Math.sin(r.yaw), c = Math.cos(r.yaw), dx = q[0] - r.x, dz = q[1] - r.z; return Math.abs(dx * c - dz * s) <= rw / 2 + 0.01 && Math.abs(dx * s + dz * c) <= rl / 2 + 0.01 }
  const touching = [...a.filter(q => inside(q, o, o.w, o.l)), ...b.filter(q => inside(q, p, w, l))]
  const at = touching.length ? { x: touching.reduce((s, q) => s + q[0], 0) / touching.length, z: touching.reduce((s, q) => s + q[1], 0) / touching.length } : { x: p.x - nx * w / 2, z: p.z - nz * w / 2 }
  return { nx, nz, depth: least, at }
}

export const hitchOf = (v: Vehicle): Point => ({ x: v.position.x - Math.sin(v.yaw) * HITCH, z: v.position.z - Math.cos(v.yaw) * HITCH })

export class Trailer {
  /** The wheels, and the way the trailer points. */
  x = 0
  z = 0
  yaw = 0
  line(v: Vehicle) { const h = hitchOf(v); this.yaw = v.yaw; this.x = h.x - Math.sin(v.yaw) * BAR; this.z = h.z - Math.cos(v.yaw) * BAR }
  /** The middle of the house, and the way it points. */
  get house(): Pose { return { x: this.x + Math.sin(this.yaw) * (BAR - MIDDLE), z: this.z + Math.cos(this.yaw) * (BAR - MIDDLE), yaw: this.yaw } }
  private follow(v: Vehicle, dt: number) {
    const h = hitchOf(v)
    let yaw = Math.atan2(h.x - this.x, h.z - this.z)
    // Going backwards a trailer wants to fold up. The lads walk it straight instead, so that reversing is only reversing.
    if (v.signedSpeed < -0.2) yaw += angle(v.yaw - yaw) * (1 - Math.exp(1.6 * -dt))
    const fold = angle(yaw - v.yaw)
    if (Math.abs(fold) > FOLD) yaw = v.yaw + Math.sign(fold) * FOLD
    this.yaw = yaw; this.x = h.x - Math.sin(yaw) * BAR; this.z = h.z - Math.cos(yaw) * BAR
  }
  /**
   * One step behind the truck. Anything the house has run into pushes it back out, and the truck with it: returns what it hit,
   * and how fast (m/s).
   */
  tow(v: Vehicle, dt: number, obstacles: Obstacle[]): Contact[] {
    const before = this.house, hits: Contact[] = []
    this.follow(v, dt)
    const now = this.house
    for (let pass = 0; pass < 4; pass++) {
      let clear = true
      for (const o of obstacles) {
        const house = this.house, found = overlap(house, WIDTH, LENGTH, o)
        if (!found) continue
        clear = false
        const { nx, nz, depth, at } = found, s = Math.sin(house.yaw), c = Math.cos(house.yaw), dx = at.x - house.x, dz = at.z - house.z
        if (pass === 0) {
          const spin = angle(now.yaw - before.yaw) / dt, speed = -(((now.x - before.x) / dt + spin * dz) * nx + ((now.z - before.z) / dt - spin * dx) * nz)
          hits.push({ obstacle: o, speed: Math.max(0, speed), x: dx * c - dz * s, z: dx * s + dz * c })
        }
        // Swing the house clear if the bar allows it; the truck gives way for the rest.
        this.x += nx * depth; this.z += nz * depth
        const h = hitchOf(v), l = Math.hypot(h.x - this.x, h.z - this.z) || 1, give = l - BAR
        v.position.x -= (h.x - this.x) / l * give; v.position.z -= (h.z - this.z) / l * give
        this.yaw = Math.atan2(h.x - this.x, h.z - this.z)
        this.x = hitchOf(v).x - Math.sin(this.yaw) * BAR; this.z = hitchOf(v).z - Math.cos(this.yaw) * BAR
        const into = v.velocity.x * nx + v.velocity.z * nz
        if (into < 0) { v.velocity.x -= nx * into; v.velocity.z -= nz * into; v.velocity.x *= 0.99; v.velocity.z *= 0.99 }
      }
      if (clear) break
    }
    return hits
  }
}
