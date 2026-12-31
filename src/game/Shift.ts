import { address, bayOf, DEPOT } from '../world/County'
import type { Squeeze } from '../world/County'
import { angle, apart } from '../world/Ground'
import { seeded } from '../world/Shapes'
import { Traffic } from '../world/Traffic'
import { centre, exits, FITS, headingOf, open, tileAt, walled, World } from '../world/World'
import type { Point, Thing, Tile } from '../world/World'
import { partAt, PARTS, SHED } from './House'
import type { Part } from './House'
import { Clock, CLOCK, noteFor, Piano, PIANO, Sofa, SOFA } from './Loads'
import { HITCH, LENGTH, MIDDLE, overlap, Trailer, WIDTH } from './Tow'
import type { Obstacle, Pose } from './Tow'
import { Vehicle } from './Vehicle'
import type { DriveInput } from './Vehicle'

/** What goes on the truck itself. */
export type Load = 'sofa' | 'piano' | 'clock'
export type Kind = Load | 'house'
/** A sofa, a piano or a clock goes from one house number to another. */
export interface Small { kind: Load; from: number; to: number }
/** A whole house goes from where it stands on its trailer to its plot. Both are the middle of the house; yaw is the way it faces. */
export interface Move { kind: 'house'; from: Pose; to: Pose; name: string; /** Tiles the bot drives through on the way in. */ via?: Tile[] }
export type JobDef = Small | Move
export type ShiftId = 'settee' | 'gulch' | 'woods' | 'tide' | 'christmas'
export interface ShiftDef { id: ShiftId; name: string; place: string; jobs: JobDef[]; traffic: number; seed: number; par: number }

const NORTH = Math.PI, EAST = Math.PI / 2, SOUTH = 0, WEST = -Math.PI / 2
/** The old plot in the woods, the camp out on the sand, and where the houses go. */
const WOODS: Pose = { x: 320, z: 60 - MIDDLE - HITCH, yaw: SOUTH }, CAMP: Pose = { x: 60, z: 140 + MIDDLE + HITCH, yaw: NORTH }
const CLEARING: Pose = { x: 390, z: 120, yaw: WEST }, SEAFRONT: Pose = { x: 122, z: 203, yaw: EAST }, HOLLY: Pose = { x: 120, z: 60, yaw: WEST }

/** par: the bot's time (s), with a little to spare, and checked by the tests. Beat it for the second star. */
export const SHIFTS: ShiftDef[] = [
  { id: 'settee', name: 'Settee Day', place: 'Town', traffic: 2, seed: 3, par: 115, jobs: [{ kind: 'sofa', from: 9, to: 22 }, { kind: 'sofa', from: 15, to: 3 }] },
  { id: 'gulch', name: 'Grand Upright', place: 'Desert', traffic: 4, seed: 5, par: 135, jobs: [{ kind: 'sofa', from: 13, to: 39 }, { kind: 'piano', from: 40, to: 42 }] },
  { id: 'woods', name: 'Flat Pack', place: 'Forest', traffic: 4, seed: 7, par: 155, jobs: [{ kind: 'piano', from: 44, to: 43 }, { kind: 'house', name: 'Fern Cottage', from: WOODS, to: CLEARING }] },
  { id: 'tide', name: 'Sea View', place: 'Harbour', traffic: 5, seed: 9, par: 205, jobs: [{ kind: 'clock', from: 41, to: 32 }, { kind: 'house', name: 'the beach house', from: CAMP, to: SEAFRONT, via: [[7, 20]] }] },
  { id: 'christmas', name: 'Snowed In', place: 'Everywhere', traffic: 6, seed: 11, par: 240, jobs: [{ kind: 'clock', from: 17, to: 34 }, { kind: 'piano', from: 29, to: 45 }, { kind: 'house', name: 'Gran’s house', from: WOODS, to: HOLLY }] },
]
export const BAY = 5 // metres from the middle of the road in front of a door
export const RING = 3.2 // metres from where the truck stands to hitch up
/** How near to its plot a house must be set down (m), and how nearly straight (rad). */
export const NEAR = 1.2, STRAIGHT = 8 * Math.PI / 180
export const FEE = 30
const BUMP = 0.6 // m/s: a touch gentler than this does the house no harm
export const BILLS = {
  cone: { cost: 5, why: 'A cone' }, gnome: { cost: 25, why: 'A gnome' }, bin: { cost: 40, why: 'A wheelie bin' }, bollard: { cost: 30, why: 'A bollard' },
  cactus: { cost: 60, why: 'A rare cactus' }, car: { cost: 180, why: 'Somebody’s car' }, lamp: { cost: 250, why: 'A lamppost' },
} as const
export type Bill = keyof typeof BILLS
/** What the loads cost when they are marked. */
export const MARKS = { sofa: { cost: 45, why: 'A torn cushion' }, piano: { cost: 80, why: 'A chipped piano' }, clock: { cost: 60, why: 'A cracked clock face' } } as const

export interface ShiftEvent {
  type: 'job' | 'load' | 'deliver' | 'hitch' | 'setdown' | 'note' | 'damage' | 'fallen' | 'strike' | 'pickup' | 'bill' | 'fee' | 'fold' | 'bump' | 'honk' | 'fail' | 'done'
  at: Point; power?: number; bill?: Bill; part?: Part; kind?: Kind; note?: number; /** Knocked off by a tunnel. */ low?: boolean
}
/** Where there is something to do. `yaw`: the way to be facing when there. */
export interface Goal extends Point { kind: 'fetch' | 'deliver' | 'fallen' | 'hitch' | 'plot'; yaw?: number }
/** How near the house is to where it goes. */
export interface Fit { off: number; skew: number; good: boolean }

const far = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z)

/** One shift: the whole game without any drawing. */
export class Shift {
  readonly def: ShiftDef
  readonly world: World
  readonly vehicle = new Vehicle()
  readonly trailer = new Trailer()
  readonly traffic: Traffic
  readonly sofa = new Sofa()
  readonly piano = new Piano()
  readonly clock = new Clock()
  events: ShiftEvent[] = []
  time = 0
  running = false
  done = false
  /** Why the shift ended early. */
  failed = ''
  /** Index of the job being done. */
  job = 0
  /** Something is aboard, or on the trailer behind. */
  carrying = false
  /** Stopped while something is loaded or set down: the truck can't be driven. 0 to 1 through it. */
  busy = 0
  /** A sofa, piano or clock lying in the road. */
  fallen?: Point
  /** How much of the load is left, 1 to 0. */
  condition = 1
  /** What has come off the house being moved. */
  broken = new Set<Part>()
  /** Houses already standing on their plots, with what they lost on the way. */
  placed: { pose: Pose; broken: Set<Part>; name: string }[] = []
  /** Times a load was marked or a part came off, and times one fell off altogether. */
  marks = 0
  lost = 0
  /** Marked loads, in pounds, and fees for moving signs. */
  repairs = 0
  fees = 0
  readonly hits: Record<Bill, number> = { cone: 0, gnome: 0, bin: 0, bollard: 0, cactus: 0, car: 0, lamp: 0 }
  private settle = 0
  private grace = 0
  private sore = 0
  private dent = 0
  private toppled = 0
  private pull = { x: 0, z: 0 }
  private last: Tile = [0, 0]
  private tailAt?: Point
  private rand: () => number

  constructor(def: ShiftDef) {
    this.def = def
    this.world = new World(def.id === 'christmas')
    const start = bayOf(DEPOT)
    this.vehicle.reset(start.x, start.z, EAST)
    this.traffic = new Traffic(def.traffic, this.vehicle.position.x, this.vehicle.position.z)
    this.rand = seeded(def.seed * 331 + 7); this.rand()
    this.begin()
  }
  get now(): JobDef { return this.def.jobs[Math.min(this.job, this.def.jobs.length - 1)] }
  get kind(): Kind { return this.now.kind }
  /** The house is behind the truck. */
  get towing() { return this.carrying && this.kind === 'house' }
  get owed() { return (Object.keys(BILLS) as Bill[]).reduce((sum, b) => sum + this.hits[b] * BILLS[b].cost, this.repairs + [...this.placed.map(p => p.broken), this.broken].flatMap(s => [...s]).reduce((sum, p) => sum + PARTS[p].cost, 0)) }
  /** Nothing lost, nothing broken: the third star. A moved sign is paid for, not broken. */
  get unbroken() { return !this.marks && !this.lost && (Object.values(this.hits) as number[]).every(n => !n) }
  /** Where the house is now, on its trailer: undefined when there is no house in this job, or it has been set down. */
  get house(): Pose | undefined {
    const job = this.now
    return this.done && !this.failed || job.kind !== 'house' ? undefined : this.carrying ? this.trailer.house : job.from
  }
  private near(p: Point, speed = 1.3, within = BAY) { return far(this.vehicle.position, p) < within && this.vehicle.speed < speed }
  /** Where to go next. Undefined only when the shift is over. */
  get goal(): Goal | undefined {
    if (this.done) return
    if (this.fallen) return { ...this.fallen, kind: 'fallen' }
    const job = this.now
    if (job.kind !== 'house') return { ...bayOf(address(this.carrying ? job.to : job.from)), kind: this.carrying ? 'deliver' : 'fetch' }
    const p = this.carrying ? job.to : job.from, d = MIDDLE + HITCH
    return { x: p.x + Math.sin(p.yaw) * d, z: p.z + Math.cos(p.yaw) * d, yaw: p.yaw, kind: this.carrying ? 'plot' : 'hitch' }
  }
  get fit(): Fit | undefined {
    const job = this.now
    if (job.kind !== 'house' || !this.carrying) return
    const h = this.trailer.house, off = far(h, job.to), skew = angle(h.yaw - job.to.yaw)
    return { off, skew, good: off <= NEAR && Math.abs(skew) <= STRAIGHT }
  }
  /** The works sign close enough to be paid to go away. */
  get sign(): Squeeze | undefined { return this.vehicle.speed < 1.5 && !this.done ? this.world.squeezes.find(q => q.kind === 'works' && far(this.vehicle.position, centre([q.col, q.row])) < 17) : undefined }
  moveSign() {
    const q = this.sign
    if (!q) return false
    this.world.remove(q); this.fees += FEE
    this.emit('fee', { at: centre([q.col, q.row]) })
    return true
  }
  /** The narrowest the road gets in the next few tiles ahead (m). */
  get ahead() {
    const v = this.vehicle, f = v.forward, ew = Math.abs(f.x) > Math.abs(f.z), step = Math.sign(ew ? f.x : f.z)
    let [c, r] = tileAt(v.position.x, v.position.z), gap = 11.2
    for (let i = 0; i < 4 && open(c, r); i++, ew ? c += step : r += step) gap = Math.min(gap, this.world.gapAt(c, r, ew))
    return gap
  }
  /** Whether there is a tunnel in the next few tiles ahead. */
  get lowAhead() {
    const v = this.vehicle, f = v.forward, ew = Math.abs(f.x) > Math.abs(f.z), step = Math.sign(ew ? f.x : f.z)
    let [c, r] = tileAt(v.position.x, v.position.z)
    for (let i = 0; i < 5 && open(c, r); i++, ew ? c += step : r += step) if (this.world.low([c, r])) return true
    return false
  }
  /** Stretches of the road ahead as wide as the house, for drawing: each side says whether something is in its way. */
  guide(length = 2.5, count = 8) {
    const v = this.vehicle, yaw = v.yaw, s = Math.sin(yaw), c = Math.cos(yaw), out: { x: number; z: number; yaw: number; side: number; blocked: boolean }[] = []
    const obstacles = this.world.obstaclesNear(v.position.x + s * 14, v.position.z + c * 14, 16)
    // The lines end where the first thing is in the way: what is beyond it is no help.
    for (let i = 0; i < count && !out.some(g => g.blocked); i++) for (const side of [-1, 1]) {
      const d = 6 + i * length, off = side * (WIDTH / 2 - 0.1)
      const p = { x: v.position.x + s * d + c * off, z: v.position.z + c * d - s * off, yaw }
      out.push({ ...p, side, blocked: obstacles.some(o => !!overlap(p, 0.2, length * 0.8, o)) })
    }
    return out
  }
  private emit(type: ShiftEvent['type'], more: Partial<ShiftEvent> = {}) { this.events.push({ type, at: { x: this.vehicle.position.x, z: this.vehicle.position.z }, ...more }) }

  private begin() {
    this.carrying = false; this.busy = 0; this.settle = 0; this.fallen = undefined; this.condition = 1; this.broken = new Set()
    this.sofa.angle = this.sofa.spin = 0; this.piano.rest(); this.clock.rest(); this.tailAt = undefined
  }
  private finish() {
    this.job++
    this.done = this.job === this.def.jobs.length
    if (!this.done) this.begin()
    this.emit(this.done ? 'done' : 'job')
  }
  private fail(why: string) { this.done = true; this.failed = why; this.busy = 0; this.emit('fail') }

  step(dt: number, input: DriveInput) {
    const v = this.vehicle, { world, traffic } = this
    if (this.busy || this.done) input = { steer: 0, throttle: 0, brake: 0, handbrake: 1 }
    else if (input.throttle || input.brake) this.running = true
    if (this.running && !this.done) this.time += dt
    // Houses that aren't behind the truck are as solid as any other.
    const standing: Pose[] = this.placed.map(p => p.pose)
    if (this.kind === 'house' && !this.carrying && !this.done) standing.push(this.house!)
    const parked: Obstacle[] = standing.map(p => ({ x: p.x, z: p.z, w: WIDTH, l: LENGTH, yaw: p.yaw, tag: 'house' }))
    world.movers = [...traffic.movers.map(m => m.wall), ...parked.flatMap(walled)]
    v.setLoad(!this.carrying ? 0 : this.kind === 'house' ? 1 : this.kind === 'sofa' ? 0.3 : 0.6)
    const before = { x: v.velocity.x, z: v.velocity.z }
    v.step(dt, input, world)
    let towed: ReturnType<Trailer['tow']> = []
    if (this.towing) {
      const h = this.trailer.house
      const obstacles = [...world.obstaclesNear(h.x, h.z), ...parked, ...traffic.movers.filter(m => far(m, h) < 12).map((m): Obstacle => ({ x: m.x, z: m.z, w: m.size.width, l: m.size.length, yaw: m.yaw, tag: 'traffic' }))]
      towed = this.trailer.tow(v, dt, obstacles)
    }
    // What the loads feel: the change in velocity, smoothed so that the springs' jitter is left out.
    const k = 1 - Math.exp(-10 * dt)
    this.pull.x += ((v.velocity.x - before.x) / dt - this.pull.x) * k; this.pull.z += ((v.velocity.z - before.z) / dt - this.pull.z) * k
    traffic.step(dt, v, this.towing ? this.trailer.house : undefined)
    for (const m of traffic.honks) this.emit('honk', { at: { x: m.x, z: m.z } })
    this.toppled = v.up.y < 0.4 ? this.toppled + dt : 0
    if (this.toppled > 1.5 || !Number.isFinite(v.position.x)) this.recover()
    this.grace -= dt; this.sore -= dt; this.dent -= dt
    if (this.done) return

    const { wall, bump, post } = v.events, felled = v.events.felled as Thing[]
    for (const p of felled) this.charge(p.kind, p)
    if (wall > 1) {
      this.emit('bump', { power: wall })
      if (wall > 2.5 && v.events.hit && world.cars.has(v.events.hit) && this.dent < 0) { this.dent = 2; this.charge('car', v.position) }
      for (const m of traffic.movers) if (far(m, v.position) < 8) m.leanSpeed += wall * 0.12
    } else if (post > 1 && !felled.length) this.emit('bump', { power: post })
    else if (bump > 0.8) this.emit('bump', { power: bump * 0.5 })
    if (this.towing) this.houseHits(towed)
    this.loads(dt, Math.max(wall, post, bump), felled.length > 0)
    if (this.done) return
    this.serve(dt)
  }

  private charge(bill: Bill, at: Point) { this.hits[bill]++; this.emit('bill', { bill, at: { x: at.x, z: at.z } }) }
  /** What the house did to the things it ran into, and they to it. */
  private houseHits(contacts: ReturnType<Trailer['tow']>) {
    const house = this.trailer.house
    for (const hit of contacts) {
      const tag = hit.obstacle.tag, post = this.world.things.find(t => !t.down && t.x === hit.obstacle.x && t.z === hit.obstacle.z)
      if (tag === 'bollard' && post && hit.speed <= 2) { this.fell(post); this.emit('fold', { at: post }); continue } // nudged: it folds flat
      if (hit.speed <= BUMP) continue
      if (post && (tag === 'bollard' || hit.speed > 1.5)) { this.fell(post); this.charge(post.kind, post) }
      if (tag === 'car' && this.dent < 0) { this.dent = 2; this.charge('car', hit.obstacle) }
      if (this.sore > 0) continue
      const part = partAt(hit.x, hit.z, tag === 'tree' || tag === 'lamp', this.broken)
      if (!part) continue
      this.sore = 1.2; this.marks++; this.broken.add(part)
      this.emit('damage', { part, kind: 'house', power: hit.speed, at: { x: house.x, z: house.z } })
      if (this.broken.size >= SHED) this.fail('That isn’t a house any more. It’s a shed.')
    }
    // Cones, gnomes and the like just go under it.
    for (const t of this.world.things) if (!t.down && t.soft && overlap(house, WIDTH, LENGTH, { x: t.x, z: t.z, r: t.r, tag: t.kind })) { this.fell(t); this.charge(t.kind, t) }
  }
  private fell(t: Thing) {
    const h = this.trailer.house, d = far(t, h) || 1
    t.down = true; t.dx = (t.x - h.x) / d; t.dz = (t.z - h.z) / d
  }

  private note(note: number, power: number) { this.emit('note', { note, power }) }
  private mark(kind: Load, power: number, cost: number) {
    this.sore = 1; this.marks++; this.repairs += MARKS[kind].cost
    this.condition = Math.max(0, this.condition - cost)
    this.emit('damage', { kind, power })
    if (!this.condition) this.fail({ sofa: 'The sofa is now mostly springs. They’ve cancelled.', piano: 'The piano is now a very expensive harp.', clock: 'The clock has stopped. So has the job.' }[kind])
  }
  /** The sofa swings, the piano rolls and the clock leans. `jolt`: how hard the truck itself was knocked. `soft`: by something that gave way. */
  private loads(dt: number, jolt: number, soft: boolean) {
    const v = this.vehicle, job = this.now
    if (!this.carrying || job.kind === 'house') return
    const f = v.forward, forward = this.pull.x * f.x + this.pull.z * f.z, left = this.pull.x * f.z - this.pull.z * f.x
    if (job.kind === 'clock') {
      const was = this.clock.lean, over = this.clock.step(dt, forward, left), low = this.world.under({ x: v.position.x - f.x, z: v.position.z - f.z })
      if (over || low) { this.fall(low); return }
      if (jolt > 2.5 && !soft && this.sore < 0) this.mark('clock', jolt, 0.2)
      if (this.done) return
      if (this.clock.lean > CLOCK.strikes && was <= CLOCK.strikes && this.grace < 0) { this.grace = 1.2; this.emit('strike', { power: this.clock.lean }) }
      return
    }
    if (job.kind === 'piano') {
      const knock = this.piano.step(dt, forward, left)
      if (knock) {
        this.note(noteFor(knock), knock.speed)
        if (knock.speed > PIANO.over && knock.side !== 'front') this.fall()
        else if (knock.speed > PIANO.chip && this.sore < 0) this.mark('piano', knock.speed, 0.25)
      }
      if (this.done || !this.carrying) return
      // Rough ground and hard knocks are notes of their own: each rut always plays the same one.
      const tile = tileAt(v.position.x, v.position.z)
      if (tile[0] !== this.last[0] || tile[1] !== this.last[1]) {
        this.last = tile
        if (v.speed > 2 && this.world.surfaceAt(v.position.x, v.position.z).drag > 1) this.note((tile[0] * 3 + tile[1] * 5) % 9, v.speed * 0.15)
      }
      if (jolt > 1.2 && this.grace < 0) { this.grace = 0.3; this.note(Math.round(jolt * 2) % 9, jolt); const d = Math.min(3, jolt) / (Math.hypot(forward, left) || 1); this.piano.du += left * d * 0.5; this.piano.dv += forward * d * 0.5 }
      return
    }
    if (this.sofa.step(dt, forward, left)) { this.fall(); return }
    // The end of the sofa, out behind the truck, and whatever it swings into.
    const tail = this.sofa.tail(v.position.x, v.position.z, v.yaw), was = this.tailAt ?? tail
    this.tailAt = tail
    const near = [...this.world.obstaclesNear(tail.x, tail.z, 4), ...this.traffic.movers.filter(m => far(m, tail) < 8).map((m): Obstacle => ({ x: m.x, z: m.z, w: m.size.width, l: m.size.length, yaw: m.yaw, tag: 'traffic' })), ...this.world.things.filter(t => !t.down && t.soft && far(t, tail) < 4).map((t): Obstacle => ({ x: t.x, z: t.z, r: t.r, tag: t.kind }))]
    for (const o of near) {
      const found = overlap(tail, SOFA.width, 3, o)
      if (!found) continue
      const speed = -(((tail.x - was.x) / dt) * found.nx + ((tail.z - was.z) / dt) * found.nz)
      // It bounces off: swung back the way it came.
      const side = found.nx * Math.cos(v.yaw) - found.nz * Math.sin(v.yaw)
      this.sofa.angle = Math.max(-SOFA.out, Math.min(SOFA.out, this.sofa.angle + side * Math.min(0.05, found.depth / 5)))
      if (this.sofa.spin * side < 0) this.sofa.spin *= -0.3
      const thing = this.world.things.find(t => !t.down && t.x === o.x && t.z === o.z)
      if (thing && (thing.soft || speed > 1.5)) { thing.down = true; thing.dx = -found.nx; thing.dz = -found.nz; this.charge(thing.kind, thing) }
      if (o.tag === 'car' && speed > 1.5 && this.dent < 0) { this.dent = 2; this.charge('car', o) }
      if (speed > 1.6 && this.sore < 0) this.mark('sofa', speed, 0.2)
      if (this.done) return
    }
  }
  /** Over the side it goes. `low`: a tunnel had it. */
  private fall(low = false) {
    const { x, z } = this.vehicle.position
    this.fallen = this.world.clearNear(x, z, 7, p => !this.world.low(tileAt(p.x, p.z)) && this.traffic.movers.every(m => apart(p.x, p.z, p.x, p.z, m.wall) > 4.2))
    this.carrying = false; this.lost++; this.marks++
    this.repairs += MARKS[this.kind as Load].cost
    this.condition = Math.max(0, this.condition - 0.25)
    this.sofa.angle = this.sofa.spin = 0; this.piano.rest(); this.clock.rest()
    this.emit('fallen', { kind: this.kind, low, at: { ...this.fallen } })
    if (!this.condition || this.lost >= 3) this.fail('It has been in the road more than on the truck. They’ve rung a proper firm.')
  }

  /** Whatever can be done where the truck has pulled up. */
  private serve(dt: number) {
    const v = this.vehicle, goal = this.goal!, job = this.now
    let ready = false, takes = 1.3
    if (goal.kind === 'plot') { ready = this.fit!.good && v.speed < 0.35; takes = 1.5 }
    else if (goal.kind === 'hitch') ready = this.near(goal, 1, RING)
    else ready = this.near(goal, goal.kind === 'fallen' ? 1 : 1.3)
    if (!ready) { this.busy = 0; this.settle = 0; return }
    this.settle += dt
    if (this.settle < 0.25) return // a moment's stillness, so that driving through is not stopping
    this.busy = Math.min(1, (this.settle - 0.25) / takes + 0.001)
    if (this.busy < 1) return
    this.busy = 0; this.settle = 0
    if (goal.kind === 'hitch') { // the lads turn the truck round, if need be
      this.carrying = true
      v.reset(goal.x, goal.z, goal.yaw!); this.trailer.line(v); this.pull = { x: 0, z: 0 }
      this.emit('hitch')
    } else if (goal.kind === 'plot') {
      const move = job as Move
      this.placed.push({ pose: this.trailer.house, broken: this.broken, name: move.name })
      this.broken = new Set(); this.carrying = false
      this.emit('setdown', { at: move.to })
      this.finish()
    } else if (goal.kind === 'fallen') { this.fallen = undefined; this.carrying = true; this.tailAt = undefined; this.emit('pickup', { kind: this.kind }) }
    else if (goal.kind === 'fetch') { this.carrying = true; this.tailAt = undefined; this.emit('load', { kind: this.kind }) }
    else { this.carrying = false; this.emit('deliver', { kind: this.kind, power: this.condition }); this.finish() }
  }
  /** Puts the truck back in the middle of the nearest clear spot, facing a way it can go. */
  recover(yaw = this.vehicle.yaw || 0) {
    const v = this.vehicle, x = Number.isFinite(v.position.x) ? v.position.x : bayOf(DEPOT).x, z = Number.isFinite(v.position.z) ? v.position.z : bayOf(DEPOT).z
    const turn = (a: number) => Math.abs(angle(a - yaw))
    const straight = (p: Point) => { const [c, r] = tileAt(p.x, p.z); return Math.max(...exits([c, r]).map(d => this.world.gapAt(c, r, d % 2 === 0))) > FITS && this.traffic.movers.every(m => apart(p.x, p.z, p.x, p.z, m.wall) > 4.2) }
    const p = this.world.clearNear(x, z, 0, straight), [c, r] = tileAt(p.x, p.z)
    const ways = exits([c, r]).filter(d => !this.towing || this.world.gapAt(c, r, d % 2 === 0) > FITS).map(headingOf)
    v.reset(p.x, p.z, ways.reduce((a, b) => turn(b) < turn(a) ? b : a, ways[0] ?? 0))
    if (this.towing) this.trailer.line(v)
    this.sofa.angle = this.sofa.spin = 0; this.piano.du = this.piano.dv = 0; this.clock.rest(); this.tailAt = undefined
    this.toppled = 0; this.pull = { x: 0, z: 0 }
  }
}
