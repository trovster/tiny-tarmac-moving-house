import { DIRS, TILE } from '../world/County'
import { angle, apart, clamp } from '../world/Ground'
import { centre, dirOf, exits, FITS, LANE, lane, ROOMY, route, tileAt } from '../world/World'
import type { Point, Tile } from '../world/World'
import type { Goal, Shift } from './Shift'
import type { DriveInput } from './Vehicle'

/** How far the bot swings out round a corner with a house behind, and how far ahead it looks (m). Found by trying. */
const SWING = 1, LOOK = 3.4
/** Drives a shift smoothly, and never touches the horn or pays a fee. It proves every shift can be finished, sets the par times and drives behind the title screen. */
export class Bot {
  private line: Point[] = []
  private corners: Point[] = []
  private narrow: Point[] = []
  private goal = ''
  private i = 0
  private slow = 0
  private back = 0
  private steer = 0
  private shift: Shift
  constructor(shift: Shift) { this.shift = shift }

  /** The tiles to drive through to get there: a house only by the roads it fits down, and a clock never through a tunnel. */
  private way(goal: Goal) {
    const s = this.shift, { vehicle: v, world } = s, towing = s.towing
    const tall = s.carrying && s.kind === 'clock', fits = (t: Tile, d: number) => tall ? !world.low(t) : !towing || world.gapAt(t[0], t[1], d % 2 === 0) >= FITS
    let from = tileAt(v.position.x, v.position.z), facing = dirOf(v.yaw)
    // From the next tile if it is too late to turn in this one.
    const step = [[1, 0], [0, 1], [-1, 0], [0, -1]][facing]
    for (let d = 5 - v.speed * 0.9; d < 0 && exits(from).includes(facing); d += TILE) from = [from[0] + step[0], from[1] + step[1]]
    const job = s.now, stops = [...goal.kind === 'plot' && job.kind === 'house' ? job.via ?? [] : [], tileAt(goal.x, goal.z)]
    const states: [Tile, number][] = []
    for (const to of stops) {
      const [at, dir] = states.at(-1) ?? [from, facing]
      const leg = route(at, to, dir, fits) ?? route(at, to, exits(at)[0] ?? 0, fits) ?? route(at, to, dir) ?? []
      states.push(...states.length ? leg.slice(1) : leg)
    }
    return states
  }
  private drive(goal: Goal) {
    const s = this.shift, states = this.way(goal), off = s.towing ? 0 : LANE
    this.line = lane(states, off); this.i = 0
    this.narrow = []
    // Swing wide: a house to miss the inside corner with, or the truck on its way round a left turn.
    states.forEach(([, into], i) => {
      const out = states[i + 1]?.[1]
      if (out === undefined || out === into || !s.towing && out !== (into + 3) % 4) return
      for (let k = -2; k < 8; k++) { const p = this.line[i * 6 + k], w = (s.towing ? SWING : 1.2) * Math.sin(Math.PI * (k + 2.5) / 10); if (p) { p.x += (DIRS[into][0] - DIRS[out][0]) * w; p.z += (DIRS[into][1] - DIRS[out][1]) * w } }
    })
    // Through the middle of whatever room there is.
    states.forEach(([tile, into], i) => {
      const ew = into % 2 === 0, { gap, middle } = s.world.way(tile[0], tile[1], ew)
      if (gap > 9 || states[i + 1] && states[i + 1][1] !== into) return
      const c = centre(tile)
      if (gap < ROOMY) this.narrow.push(c)
      for (const p of this.line) {
        const along = Math.abs(ew ? p.x - c.x : p.z - c.z), across = ew ? p.z - c.z : p.x - c.x
        if (along > 11 || Math.abs(across) > 5) continue
        const k = clamp((11 - along) / 5, 0, 1), to = across + (middle - across) * k
        if (ew) p.z = c.z + to; else p.x = c.x + to
      }
    })
    // Straight in at the end: a line to a little past where the truck stops, to aim at.
    if (goal.yaw !== undefined) {
      const u = Math.sin(goal.yaw), w = Math.cos(goal.yaw), end = goal.kind === 'plot' ? 24 : 0
      const behind = (p: Point) => (goal.x - p.x) * u + (goal.z - p.z) * w
      if (goal.kind === 'plot') {
        while (this.line.length && behind(this.line.at(-1)!) < end) this.line.pop()
        for (let d = end; d >= -10; d -= 1.5) this.line.push({ x: goal.x - u * d, z: goal.z - w * d })
      }
    } else {
      // Stop on its own side of the road, clear of whatever is coming.
      const [u, w] = DIRS[states.at(-1)?.[1] ?? 0], side = goal.kind === 'hitch' ? 0 : 1.5
      this.line = [...this.line.filter(p => Math.hypot(p.x - goal.x, p.z - goal.z) > 6), { x: goal.x + w * side, z: goal.z - u * side }]
    }
    this.corners = states.flatMap(([t, into], i) => (i < states.length - 1 ? states[i + 1][1] !== into : !exits(t).includes(into)) ? [centre(t)] : []) // or a wall
  }

  input(dt: number): DriveInput {
    const s = this.shift, { vehicle: v, world } = s, p = v.position, target = s.goal
    if (!target) return { steer: 0, throttle: 0, brake: 0, handbrake: 1 }
    const goal = `${target.kind}${target.x},${target.z}`
    const from = (q: Point) => Math.hypot(q.x - p.x, q.z - p.z)
    if (goal !== this.goal || !this.line.length || from(this.line[this.i]) > 9) { this.goal = goal; this.drive(target) }
    while (this.i < this.line.length - 1 && from(this.line[this.i + 1]) <= from(this.line[this.i])) this.i++
    let k = this.i
    const look = s.towing ? LOOK : 4.4 + v.speed * 0.3
    while (k < this.line.length - 1 && from(this.line[k]) < look) k++
    const aim = this.line[k] ?? target, yaw = v.yaw, error = from(aim) < 1.5 ? 0 : angle(Math.atan2(aim.x - p.x, aim.z - p.z) - yaw) // positive to the left
    const towing = s.towing, loaded = s.carrying
    let want = towing ? 7 : loaded ? 9 : 11.5
    const bend = towing ? 3.2 : loaded ? 3.8 : 4.5
    for (const c of this.corners) {
      const ahead = (c.x - p.x) * Math.sin(yaw) + (c.z - p.z) * Math.cos(yaw)
      if (ahead > -3 && from(c) < 40) want = Math.min(want, Math.sqrt(bend ** 2 + 3.2 * Math.max(0, from(c) - 7)))
    }
    for (const c of this.narrow) if (from(c) < 22) want = Math.min(want, towing ? 4.2 : 6)
    if (Math.abs(error) > 0.45) want = Math.min(want, bend)
    if (target.kind === 'plot') {
      // What is left to go, along the way it faces: creep the last of it, and stop dead on the mark.
      const u = Math.sin(target.yaw!), w = Math.cos(target.yaw!), left = (target.x - p.x) * u + (target.z - p.z) * w, side = Math.abs((target.x - p.x) * w - (target.z - p.z) * u)
      if (side < 8 && left < 30) want = Math.min(want, left < 0.35 || s.fit!.good && left < 0.8 || s.busy ? 0 : Math.max(0.7, Math.sqrt(2.4 * (left - 0.3))))
    } else if (from(target) < 26) want = Math.min(want, from(target) < (target.kind === 'hitch' ? 2 : 2.4) || s.busy ? 0 : Math.sqrt(3.2 * Math.max(0.35, from(target) - 1.8)))
    // Ease off past anything close ahead, in case it is about to pull across.
    let blocked = false
    for (const m of s.traffic.movers) {
      const dx = m.x - p.x, dz = m.z - p.z, on = dx * Math.sin(yaw) + dz * Math.cos(yaw), side = Math.abs(dx * Math.cos(yaw) - dz * Math.sin(yaw))
      if (on > 0 && on < 26 && side < 6.5) { want = Math.min(want, towing ? m.v > 0.3 || on > 14 ? 2.5 + Math.max(0, on - 16) * 0.4 : on < 11 ? 0 : 1.5 : 5.5 + Math.max(0, on - 14) * 0.5); blocked ||= on < 11 }
    }
    for (let j = this.i, d = 0; j < this.line.length - 1 && d < 8 + v.speed * 2; j++) {
      const q = this.line[j]; d = from(q)
      if (d > 3 && world.movers.some(w => apart(q.x, q.z, q.x, q.z, w) < 1.7)) { want = Math.min(want, Math.sqrt(4 * Math.max(0, d - 7))); blocked = d < 9; break }
    }
    // Stuck against something: back up for a moment with the wheels turned the other way.
    this.slow = v.speed < 0.4 && s.running && !s.busy && want > (blocked ? -1 : 0.5) ? this.slow + dt : 0
    if (this.slow > (blocked ? 6 : 1.5)) { this.back = 2; this.slow = 0 }
    // Too close to turn in to it, or stopped on the mark with the house skew: back up and have another go.
    if (target.kind !== 'plot' && Math.abs(error) > 1.1 && from(target) < 7 && from(target) > 2.4 && this.back <= 0) this.back = 1.2
    if (target.kind === 'plot' && !s.busy && v.speed < 0.2 && !want && !s.fit!.good && this.back <= 0 && s.running) this.back = 6
    const wheel = clamp(-error * 2.2, -1, 1)
    this.steer += clamp(wheel - this.steer, -5 * dt, 5 * dt)
    if ((this.back -= dt) > 0) return { steer: target.kind === 'plot' ? 0 : Math.sign(error), throttle: 0, brake: 0.5, handbrake: 0 }
    const speed = v.signedSpeed, still = !want && speed < 0.4
    // A gentle foot: the piano likes it that way.
    const most = loaded && !towing ? 0.22 : 0.5
    return { steer: this.steer, throttle: speed < want ? clamp((want - speed) * 0.4, 0.14, most) : 0, brake: !want && !still ? loaded ? 0.24 : 0.45 : speed > want + 0.4 ? clamp((speed - want) * (blocked ? 0.3 : 0.14), 0.07, blocked && !loaded ? 0.8 : 0.24) : 0, handbrake: still ? 1 : 0 }
  }
}
