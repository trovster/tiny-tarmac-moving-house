/**
 * The three things that ride on the truck itself. Each is told how the truck is accelerating, forwards and to its left (m/s²),
 * and feels the opposite. Truck frame: u to the driver's left, v forwards.
 */
import { clamp } from '../world/Ground'

/** The sofa pivots just behind the headboard and hangs out over the tail. `angle`: how far its end is swung, to the left. */
export const SOFA = { pivot: 0.3, length: 6.8, width: 1.25, out: 0.62 }
export class Sofa {
  angle = 0
  spin = 0
  /** Returns true if it has swung so far that it is off the truck. */
  step(dt: number, _forward: number, left: number) {
    this.spin += (-left * 0.55 - this.angle * 6 - this.spin * 2.4) * dt
    this.angle += this.spin * dt
    return Math.abs(this.angle) > SOFA.out
  }
  /** Where its far half is, as a rectangle on the road. */
  tail(x: number, z: number, yaw: number) {
    const s = Math.sin(yaw), c = Math.cos(yaw), a = Math.sin(this.angle), b = Math.cos(this.angle)
    const du = a * c - b * s, dv = -a * s - b * c, d = SOFA.length - 1.5, px = x + s * SOFA.pivot, pz = z + c * SOFA.pivot
    return { x: px + du * d, z: pz + dv * d, yaw: Math.atan2(du, dv) }
  }
}

/** How far the piano can roll each way from the middle of the bed (m), the knock that chips it, and the one that sends it over (m/s). */
export const PIANO = { u: 0.55, v: 1.35, grip: 1.7, chip: 2.6, over: 3.9 }
export interface Knock { speed: number; side: 'left' | 'right' | 'front' | 'back'; /** 0 to 1 along the rail it hit. */ along: number }
export class Piano {
  u = 0
  v = 0
  du = 0
  dv = 0
  /** One step: returns what it ran into, if anything. */
  step(dt: number, forward: number, left: number): Knock | undefined {
    let ax = -left, ay = -forward
    const speed = Math.hypot(this.du, this.dv), push = Math.hypot(ax, ay)
    if (speed < 0.02 && push < PIANO.grip) { this.du = this.dv = 0; return }
    // The castors drag against whichever way it is going, or about to go.
    const [bx, by] = speed > 0.02 ? [this.du / speed, this.dv / speed] : [ax / push, ay / push]
    ax -= bx * PIANO.grip + this.du * 0.5; ay -= by * PIANO.grip + this.dv * 0.5
    this.du += ax * dt; this.dv += ay * dt
    this.u += this.du * dt; this.v += this.dv * dt
    let knock: Knock | undefined
    const bounce = (side: Knock['side'], hit: number, along: number) => { if (hit > 0.25 && (!knock || hit > knock.speed)) knock = { speed: hit, side, along: clamp(along, 0, 1) } }
    if (Math.abs(this.u) > PIANO.u) { bounce(this.u > 0 ? 'left' : 'right', Math.abs(this.du), (this.v / PIANO.v + 1) / 2); this.u = Math.sign(this.u) * PIANO.u; this.du *= -0.45 }
    if (Math.abs(this.v) > PIANO.v) { bounce(this.v > 0 ? 'front' : 'back', Math.abs(this.dv), (this.u / PIANO.u + 1) / 2); this.v = Math.sign(this.v) * PIANO.v; this.dv *= -0.45 }
    return knock
  }
  rest() { this.u = this.v = this.du = this.dv = 0 }
}

/** The grandfather clock stands up, because it won't go in any other way. `tall`: its top from the road (m). `out`: how far it leans before it goes (rad). */
export const CLOCK = { tall: 5.2, out: 0.42, strikes: 0.2 }
export class Clock {
  /** How far it leans, to the left and forwards. */
  u = 0
  v = 0
  du = 0
  dv = 0
  get lean() { return Math.hypot(this.u, this.v) }
  /** Returns true if it has gone over. */
  step(dt: number, forward: number, left: number) {
    this.du += (-left * 0.32 - this.u * 5 - this.du * 1.6) * dt; this.dv += (-forward * 0.32 - this.v * 5 - this.dv * 1.6) * dt
    this.u += this.du * dt; this.v += this.dv * dt
    return this.lean > CLOCK.out
  }
  rest() { this.u = this.v = this.du = this.dv = 0 }
}

/** C major pentatonic, two and a bit octaves: whatever the drive, it is a tune. */
export const SCALE = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24, 26]
export const NAMES = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B']
export const pitchOf = (note: number) => 261.63 * 2 ** (SCALE[note] / 12)
export const nameOf = (note: number) => NAMES[SCALE[note] % 12]
/** Which note a knock plays: where along the rail picks the note, and a hard one goes up. */
export const noteFor = (k: Knock) => clamp(Math.round(k.along * 4) + { back: 0, left: 2, right: 4, front: 6 }[k.side] + (k.speed > 2 ? 2 : 0), 0, SCALE.length - 1)
