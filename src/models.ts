import { Group, Mesh, MeshBasicMaterial } from 'three'
import type { Object3D } from 'three'
import { house, longcase, piano, sofa, trailer, UP } from './cargo'
import type { Pieces } from './cargo'
import { PARTS } from './game/House'
import type { Part } from './game/House'
import { SOFA } from './game/Loads'
import type { Load } from './game/Shift'
import { BAR, LENGTH, MIDDLE, WIDTH } from './game/Tow'
import { TUNING } from './game/Vehicle'
import type { Vehicle } from './game/Vehicle'
import { Batch, shade } from './world/Shapes'
import { CREAM, DARK, GLASS, lamps, paint, solid, STEEL, wheel } from './world/Vehicles'

const RED = 0xdf3b30
/** How far the bed and cab stand above the chassis (m), and the underside of the bed in the body's own frame. */
const RAISE = 0.4, UNDER = 0.85, WHEEL = 0.52
/** The floor of the bed, and the middle of where the piano rolls. */
const FLOOR = 1.1, PIANO_AT = -1.1

export function sofaMesh() {
  const root = new Group()
  root.add(solid(sofa(new Batch(), { z: -SOFA.length / 2 }, 0x8456b8, SOFA.length)))
  return root
}
export const pianoMesh = () => solid(piano(new Batch()))
export const clockMesh = () => solid(longcase(new Batch()))

export function person(n: number, child = false) {
  const b = new Batch(), gown = [0x8456b8, 0x3b82d6, 0xd8483c, 0x2f8f5b, 0xe98a7a][n % 5], skin = [0xf0c9a8, 0x8a5a3c, 0xd9a47c, 0x6b4430][n % 4], hair = [0x5a3a22, 0xd8d4cc, 0x26272d, 0xc98a3c][(n + 1) % 4]
  b.cylinder(gown, 0.46, 1.2, { y: 0.1 }, 9, 0.3).box(shade(gown, 1.3), 0.12, 1.1, 0.1, { y: 0.15, z: 0.38, rx: -0.12 }).cylinder(CREAM, 0.38, 0.1, { y: 0.72 }, 9).blob(skin, 0.33, { y: 1.62, z: 0.04 }, 2).blob(hair, 0.35, { y: 1.72, z: -0.1, sy: 0.85 }, 1).blob(DARK, 0.05, { x: -0.12, y: 1.68, z: 0.34 }).blob(DARK, 0.05, { x: 0.12, y: 1.68, z: 0.34 })
  for (const s of [-1, 1]) b.box(gown, 0.8, 0.22, 0.24, { x: s * 0.55, y: 1.15, rz: s * (child ? 0.9 : s * 0.35) }).box(0xe98a7a, 0.26, 0.12, 0.44, { x: s * 0.18, y: 0, z: 0.25 })
  if (!child) for (const s of [-1, 1]) b.cylinder(0x4fb0c9, 0.09, 0.3, { x: s * 0.22 - 0.15, y: 1.86, z: -0.06, rz: -Math.PI / 2 }, 7) // curlers
  const m = solid(b), size = child ? 0.95 : 1.3
  m.scale.setScalar(size); return m
}
export class Truck {
  readonly root = new Group()
  private body = new Group()
  private wheels: Object3D[] = []
  /** What is on the bed. The sofa turns about its front end. */
  private sofa = sofaMesh()
  private piano = pianoMesh()
  private clock = clockMesh()
  private beacons: Mesh
  private head: Mesh
  private tail: Mesh
  private spin = 0
  constructor() {
    const base = new Batch(), b = new Batch(), head = new Batch(), tail = new Batch(), lift = -0.92
    // Chassis: stays with the wheels while the body sways above it.
    base.box(DARK, 0.3, 0.16, 0.7, { y: 0.45, z: -3.8 }).box(DARK, 1.5, 0.3, 7, { y: 0.45 }).box(DARK, 2.7, 0.34, 0.3, { y: 0.4, z: 3.55 }).box(STEEL, 0.5, 0.45, 1.2, { x: 1.1, y: 0.35, z: 0.2 }).box(STEEL, 0.5, 0.45, 1.2, { x: -1.1, y: 0.35, z: 0.2 })
    // Bed: planks, side rails and a headboard.
    b.box(0x9b3029, 2.9, 0.22, 5.3, { y: 0.85, z: -1.1 })
    for (let i = 0; i < 9; i++) b.box(shade(0x9a7550, 0.9 + (i % 3) * 0.08), 0.29, 0.06, 5.1, { x: -1.24 + i * 0.31, y: 1.06, z: -1.1 })
    for (const s of [-1, 1]) {
      b.box(RED, 0.12, 0.5, 5.3, { x: s * 1.44, y: 1.05, z: -1.1 }).box(shade(RED, 0.72), 0.16, 0.08, 5.3, { x: s * 1.44, y: 1.55, z: -1.1 })
      for (let i = 0; i < 5; i++) b.box(shade(RED, 0.72), 0.17, 0.5, 0.14, { x: s * 1.45, y: 1.05, z: -3.6 + i * 1.25 })
    }
    b.box(RED, 2.9, 0.5, 0.12, { y: 1.05, z: -3.7 }).box(CREAM, 1.6, 0.26, 0.06, { y: 1.16, z: -3.78 })
    b.box(shade(RED, 0.8), 2.9, 1.5, 0.14, { y: 1.05, z: 1.5 })
    // Cab: a fat, round-shouldered box with a big windscreen.
    b.taper(RED, 2.94, 1.15, 2.1, 2.94, 2.1, { y: 0.7, z: 2.68 }).taper(GLASS, 2.84, 0.78, 2.1, 2.5, 1.0, { y: 1.85, z: 2.58 })
    b.taper(0x7fa3b0, 2.3, 0.64, 2.14, 2.06, 1.16, { y: 1.93, z: 2.62 }) // sky in the windscreen
    b.taper(RED, 2.58, 0.24, 1.24, 2.4, 1.02, { y: 2.6, z: 2.42 }).box(CREAM, 0.5, 0.03, 0.96, { y: 2.83, z: 2.42 }).box(CREAM, 2.96, 0.16, 2.12, { y: 1.5, z: 2.68 })
    for (const s of [-1, 1]) {
      b.box(RED, 0.12, 0.85, 0.12, { x: s * 1.32, y: 1.84, z: 3.52, rx: -0.6 }).box(RED, 0.12, 0.85, 0.12, { x: s * 1.3, y: 1.84, z: 1.75 })
      b.box(DARK, 0.4, 0.07, 0.07, { x: s * 1.62, y: 2.1, z: 3.3 }).box(DARK, 0.1, 0.5, 0.34, { x: s * 1.78, y: 1.8, z: 3.3 })
      head.box(0xffffff, 0.5, 0.3, 0.1, { x: s * 1.02, y: 0.98, z: 3.72 })
      tail.box(0xffffff, 0.42, 0.18, 0.08, { x: s * 1.15, y: 0.88, z: -3.78 })
    }
    b.box(DARK, 1.3, 0.42, 0.08, { y: 0.88, z: 3.73 }).cylinder(STEEL, 0.13, 2.1, { x: -1.22, y: 1.1, z: 1.68 }, 8).cylinder(DARK, 0.16, 0.2, { x: -1.22, y: 3.2, z: 1.68 }, 8)
    b.box(DARK, 1.5, 0.08, 0.34, { y: 2.84, z: 2.08 })
    b.box(DARK, 2, RAISE, 6.6, { y: UNDER - RAISE, z: -0.2 }) // the frame, never taller than the bed's floor
    const lights = new Batch()
    for (const s of [-1, 1]) lights.cylinder(0xff9d2e, 0.17, 0.2, { x: s * 0.55, y: 2.92, z: 2.08 }, 8)
    this.beacons = lights.mesh(new MeshBasicMaterial({ vertexColors: true }), false)
    this.head = head.mesh(lamps.head.clone(), false); this.tail = tail.mesh(lamps.tail.clone(), false)
    this.sofa.position.set(0, FLOOR, SOFA.pivot)
    this.piano.position.set(0, FLOOR, PIANO_AT); this.clock.position.set(0, FLOOR, PIANO_AT)
    this.body.add(solid(b), this.head, this.tail, this.beacons, this.sofa, this.piano, this.clock)
    const chassis = solid(base), g = wheel(WHEEL, 0.44, CREAM)
    this.wheels = [[-1, TUNING.rearAxle], [1, TUNING.rearAxle], [-1, TUNING.frontAxle], [1, TUNING.frontAxle]].map(([s, z]) => {
      const pivot = new Group(), m = new Mesh(g, paint)
      m.castShadow = true; pivot.add(m); pivot.position.set(s * TUNING.wheelX, 0, z); return pivot
    })
    chassis.position.y = lift; this.body.position.y = lift + RAISE
    this.root.add(chassis, this.body, ...this.wheels)
  }
  /** Where the load sits, in the world: for things getting on and off. */
  bed() {
    this.root.updateMatrixWorld()
    return this.body.localToWorld(this.root.position.clone().set(0, FLOOR, PIANO_AT))
  }
  /** Headlamps on or off. */
  lights(on: boolean) { (this.head.material as MeshBasicMaterial).color.set(on ? 0xfff2cf : 0x8f8b80) }
  /**
   * The highest a wheel's middle can be drawn: just under the bed as it leans. A hard sway would carry the wheels up through
   * the planks, so past this they sink into the road instead, which can't be seen from above. See "wheels" in tests/sim.test.mjs.
   */
  private ceiling(x: number) {
    const a = this.body.rotation.z, low = x - Math.sign(a) * 0.25 // the edge of the tyre that the bed comes down on
    return this.body.position.y + UNDER * Math.cos(a) + (low + UNDER * Math.sin(a)) * Math.tan(a) - WHEEL - 0.02
  }
  /** `load`: what is on the bed, if anything, and how it sits. */
  update(v: Vehicle, alpha: number, dt: number, load: Load | undefined, swing: number, roll: { u: number; v: number }, lean: { u: number; v: number }, time: number, towing: boolean) {
    const { position, rotation } = v.interpolated(alpha)
    this.root.position.copy(position); this.root.quaternion.copy(rotation)
    this.body.rotation.z = v.roll - v.lean
    this.sofa.visible = load === 'sofa'; this.sofa.rotation.y = -swing
    this.piano.visible = load === 'piano'; this.piano.position.set(roll.u, FLOOR, PIANO_AT + roll.v); this.piano.rotation.y = roll.u * 0.12
    this.clock.visible = load === 'clock'; this.clock.rotation.set(lean.v, 0, -lean.u)
    this.spin += v.signedSpeed * dt / WHEEL
    this.wheels.forEach((w, i) => {
      w.position.y = Math.min(v.wheels[i].mount.y - v.wheels[i].length + 0.09, this.ceiling(w.position.x))
      w.rotation.set(0, i > 1 ? -v.steerAngle : 0, 0); w.children[0].rotation.x = this.spin
    })
    ;(this.tail.material as MeshBasicMaterial).color.set(v.reversing ? 0xffffff : v.braking ? 0xff4a3a : 0x7a1d1a)
    ;(this.beacons.material as MeshBasicMaterial).color.setScalar(load || towing || v.reversing ? 0.55 + 0.6 * Math.max(0, Math.sin(time * 9)) : 0.6)
  }
}
/** The house, on its trailer or standing on its plot. Pieces come off it, and stay off. */
export class HouseModel {
  readonly root = new Group()
  private trailer = new Group()
  private home = new Group()
  private parts = new Map<Part, Mesh>()
  private glass: Mesh
  private bulbs: Mesh
  constructor(wall?: number, roof?: number) {
    const b = new Batch(), glass = new Batch(), pieces = Object.fromEntries(Object.keys(PARTS).map(k => [k, new Batch()])) as Pieces
    house(b, pieces, glass, wall, roof)
    for (const [k, batch] of Object.entries(pieces)) { const m = solid(batch); this.parts.set(k as Part, m); this.home.add(m) }
    this.glass = glass.mesh(new MeshBasicMaterial({ vertexColors: true }), false)
    // Fairy lights round the eaves and up the gables.
    const bulbs = new Batch(), colours = [0xff4a3a, 0xffd23a, 0x4ad06a, 0x4ab0ff], w = WIDTH / 2, l = LENGTH / 2
    for (let i = 0; i <= 10; i++) for (const s of [-1, 1]) bulbs.blob(colours[(i + s + 4) % 4], 0.16, { x: s * w, y: 2.85, z: -l + i * LENGTH / 10 }, 0)
    for (let i = 0; i <= 8; i++) for (const s of [-1, 1]) { const x = -w + i * WIDTH / 8; bulbs.blob(colours[(i + s + 4) % 4], 0.16, { x, y: 3.1 + 2.1 * (1 - Math.abs(x) / w), z: s * (l + 0.04) }, 0) }
    this.bulbs = bulbs.mesh(new MeshBasicMaterial({ vertexColors: true }), false)
    this.home.add(solid(b), this.glass, this.bulbs)
    this.trailer.add(solid(trailer(new Batch(), BAR, BAR - MIDDLE)))
    this.root.add(this.home, this.trailer)
  }
  /** `pose`: the trailer's wheels if it is on the trailer, else the middle of the house. */
  update(pose: { x: number; z: number; yaw: number }, broken: ReadonlySet<Part>, onTrailer: boolean, festive: boolean, glow: number, lift = 0) {
    this.root.position.set(pose.x, 0, pose.z); this.root.rotation.y = pose.yaw
    this.trailer.visible = onTrailer
    this.home.position.set(0, onTrailer ? UP : lift, onTrailer ? BAR - MIDDLE : 0)
    for (const [k, m] of this.parts) m.visible = !broken.has(k)
    ;(this.glass.material as MeshBasicMaterial).color.setScalar(festive || glow > 0.5 ? 1 : 0.72)
    this.bulbs.visible = festive
  }
}
