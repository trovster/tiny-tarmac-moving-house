import { Color, Group, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, PlaneGeometry, Quaternion, Scene, Vector3, WebGLRenderer } from 'three'
import { Haptics } from '../Haptics'
import { clockMesh, HouseModel, person, pianoMesh, sofaMesh, Truck } from '../models'
import { dispose, Scenery } from '../world/Scenery'
import { address, bayOf, DIRS, doorOf } from '../world/County'
import { Batch } from '../world/Shapes'
import { Light } from '../world/Light'
import { TrafficModel, vehicleMood } from '../world/Vehicles'
import { billed, UI, unlocked } from '../ui/UI'
import { Bot } from './Bot'
import { Overhead } from './Camera'
import { headlights, Puffs, SkidMarks } from './Effects'
import { PARTS } from './House'
import { Input } from './Input'
import { CLOCK, nameOf, pitchOf } from './Loads'
import { LOW } from '../world/World'
import { MOODS } from './Mood'
import { BAY, MARKS, RING, SHIFTS, Shift } from './Shift'
import type { Load, Move, ShiftEvent, ShiftId } from './Shift'
import { Sound } from './Sound'
import { loadBest, loadMuted, saveBest, saveMuted } from './Storage'
import { BAR, LENGTH, MIDDLE, WIDTH } from './Tow'

const STEP = 1 / 120, WHITE = 0xfff6e4, YELLOW = 0xffbe3d, INK = 0x24262c, DUST = 0xd8cdb8, RED = 0xdf3b30, GREEN = 0x3fc16a
/** Milliseconds on, off, on… for a phone that can be felt. */
const FEEL = { load: [30, 30], note: [25, 20], bump: [90, 40, 60, 40], crash: [300, 50, 140, 60, 90, 70, 50], happy: [40, 60, 40, 60, 120, 40], glum: [200, 100] }
/** The colours of the houses that move, by job: walls and roof. */
const PAINTS: [number, number][] = [[0xf0e4cc, 0x4f7f9c], [0xbfd9dc, 0xa8564a], [0xf0c9b8, 0x56657a]]

interface Customer { root: Group; age: number; happy: boolean }

/** A dashed ring on the road, with a dark edge so it shows on anything. */
function ring(radius: number, colour: number) {
  const g = new Batch(), n = Math.round(radius * 3) * 2, r = (a: number, d: number): [number, number] => [Math.cos(a) * d, Math.sin(a) * d]
  for (const [tint, grow, y] of [[INK, 0.1, 0], [colour, 0, 0.012]]) for (let i = 0; i < n; i += 2) {
    const e = grow / radius, a = i / n * Math.PI * 2 - e, b = (i + 1.3) / n * Math.PI * 2 + e
    g.poly(tint, [r(a, radius - 0.42 - grow), r(b, radius - 0.42 - grow), r(b, radius + grow), r(a, radius + grow)], { y })
  }
  return new Mesh(g.geometry(), new MeshBasicMaterial({ vertexColors: true }))
}

const UP = new Vector3(0, 1, 0), ONE = new Vector3(1, 1, 1), COLOUR = new Color(), NONE = new Set<never>()

/** A dashed rectangle `w` by `l` on the ground, with a chevron at the end the truck is to be at. */
function outline(w: number, l: number) {
  const b = new Batch()
  for (const [grow, y, colour] of [[0.16, 0, INK], [0, 0.012, 0xffffff]]) {
    for (const s of [-1, 1]) {
      for (let i = 0; i < 5; i++) b.quad(colour, 0.26 + grow, l / 5 * 0.62 + grow, s * w / 2, -l / 2 + (i + 0.5) * l / 5, y)
      for (let i = 0; i < 4; i++) b.quad(colour, w / 4 * 0.62 + grow, 0.26 + grow, -w / 2 + (i + 0.5) * w / 4, s * l / 2, y)
    }
    b.poly(colour, [[-1.2 - grow, l / 2 + 0.6 - grow], [1.2 + grow, l / 2 + 0.6 - grow], [0, l / 2 + 1.8 + grow]], { y })
  }
  return new Mesh(b.geometry(), new MeshBasicMaterial({ vertexColors: true }))
}

/** The arrow round the truck, the marker over where to go, the plot, and the lines that show how wide the house is. */
class Pointers {
  readonly root = new Group()
  private arrow = new Group()
  private marker = new Group()
  private rings = { door: ring(BAY, WHITE), hitch: ring(RING, WHITE) }
  private plot = outline(WIDTH, LENGTH)
  private tint = new MeshBasicMaterial({ color: WHITE, depthTest: false, transparent: true })
  private guides = new InstancedMesh(new PlaneGeometry(0.28, 1.7).rotateX(-Math.PI / 2), new MeshBasicMaterial({ transparent: true, depthWrite: false, depthTest: false }), 20)
  private m = new Matrix4()
  constructor() {
    const arrow = (grow: number): [number, number][] => [[0, 1.5 + grow * 1.5], [1.25 + grow * 1.3, -0.35 - grow * 0.4], [0.5 + grow, -0.35 - grow * 0.4], [0.5 + grow, -1.2 - grow], [-0.5 - grow, -1.2 - grow], [-0.5 - grow, -0.35 - grow * 0.4], [-1.25 - grow * 1.3, -0.35 - grow * 0.4]]
    const dark = new MeshBasicMaterial({ color: INK, depthTest: false, transparent: true })
    const outlined = new Mesh(new Batch().poly(INK, arrow(0.24)).geometry(), dark), face = new Mesh(new Batch().poly(WHITE, arrow(0)).geometry(), this.tint)
    outlined.renderOrder = 20; face.renderOrder = 21
    this.arrow.add(outlined, face)
    const cone = new Mesh(new Batch().cone(WHITE, 1, 1.5, { y: 1.5, rx: Math.PI }, 4).geometry(), this.tint), shell = new Mesh(new Batch().cone(INK, 1.32, 1.95, { y: 1.72, rx: Math.PI }, 4).geometry(), dark)
    shell.renderOrder = 18; cone.renderOrder = 19
    this.marker.add(shell, cone)
    this.guides.frustumCulled = false; this.guides.renderOrder = 5
    this.root.add(this.arrow, this.marker, this.rings.door, this.rings.hitch, this.plot, this.guides)
  }
  update(run: Shift, truck: Vector3, time: number, visible: boolean) {
    const t = run.goal, show = visible && !!t
    const away = t ? Math.hypot(t.x - truck.x, t.z - truck.z) : 0, colour = t?.kind === 'deliver' || t?.kind === 'plot' ? YELLOW : WHITE
    this.marker.visible = show && !run.busy && away > 7 && !(t!.kind === 'plot' && away < 30)
    this.arrow.visible = show && away > 18
    if (t) {
      const dx = (t.x - truck.x) / (away || 1), dz = (t.z - truck.z) / (away || 1)
      this.tint.color.set(colour)
      this.arrow.position.set(truck.x + dx * 7, 5.5, truck.z + dz * 7)
      this.arrow.rotation.y = Math.atan2(dx, dz); this.arrow.scale.setScalar(1.05 + Math.sin(time * 6) * 0.06)
      this.marker.position.set(t.x, (t.kind === 'fallen' ? 3 : 5) + Math.abs(Math.sin(time * 4)) * 0.9, t.z); this.marker.rotation.y = time * 2
    }
    for (const [kind, mesh] of Object.entries(this.rings)) {
      mesh.visible = show && (kind === 'hitch' ? t!.kind === 'hitch' : t!.kind !== 'hitch' && t!.kind !== 'plot')
      if (!mesh.visible) continue
      mesh.position.set(t!.x, 0.16, t!.z); mesh.rotation.y = -time * 0.4; mesh.scale.setScalar(1 + Math.sin(time * 5) * 0.03)
      mesh.material.color.set(colour === YELLOW ? 0xffc85a : 0xffffff)
    }
    // Where the house goes: green once it is lined up.
    const job = run.now
    this.plot.visible = visible && !run.done && job.kind === 'house'
    if (this.plot.visible) {
      const to = (job as Move).to, fit = run.fit
      this.plot.position.set(to.x, 0.19, to.z); this.plot.rotation.y = to.yaw
      this.plot.material.color.set(fit?.good ? GREEN : YELLOW)
    }
    // How wide the house is, down the road ahead: red where something is in its way.
    const lines = visible && run.towing ? run.guide() : []
    this.guides.count = lines.length
    lines.forEach((g, i) => {
      this.guides.setMatrixAt(i, this.m.compose(new Vector3(g.x, 0.22, g.z), new Quaternion().setFromAxisAngle(UP, g.yaw), ONE))
      this.guides.setColorAt(i, COLOUR.set(g.blocked ? RED : WHITE))
    })
    this.guides.instanceMatrix.needsUpdate = true
    if (this.guides.instanceColor) this.guides.instanceColor.needsUpdate = true
  }
}

type Mode = 'title' | 'playing' | 'paused' | 'chart' | 'results'

export class Game {
  readonly renderer: WebGLRenderer
  readonly input = new Input()
  readonly ui: UI
  run!: Shift
  mode: Mode = 'title'
  private scene = new Scene()
  private view = new Overhead()
  private light: Light
  private scenery?: Scenery
  private truck = new Truck()
  private beams = headlights()
  private pointers = new Pointers()
  private skids = new SkidMarks()
  private puffs = new Puffs()
  /** One for each house job of the shift, keyed by the job's place in it. */
  private homes = new Map<number, { model: HouseModel; drop: number }>()
  /** A load that isn't on the truck: in the road, or on its way up or down. */
  private loose = { sofa: sofaMesh(), piano: pianoMesh(), clock: clockMesh() }
  private movers = [person(2), person(5)]
  private customers: Customer[] = []
  private traffic: TrafficModel[] = []
  private haptics: Haptics
  private sound?: Sound
  private muted = loadMuted()
  private bot?: Bot
  private index = 0
  private accumulator = 0
  private last = 0
  private time = 0
  private ending = 0
  private glow = 0
  private ratio = Math.min(devicePixelRatio, 2)
  private slow = 0
  private controller = new AbortController()
  private canvas: HTMLCanvasElement

  constructor(canvas: HTMLCanvasElement, parent: HTMLElement) {
    this.canvas = canvas
    this.renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' })
    this.light = new Light(this.scene, this.renderer)
    this.scene.add(this.truck.root, this.pointers.root, this.beams, this.skids.mesh, this.puffs.mesh, ...Object.values(this.loose), ...this.movers)
    const { signal } = this.controller
    this.ui = new UI(parent, this.input, {
      start: i => this.start(i), resume: () => this.pause(), restart: () => this.start(this.index), menu: () => this.title(), pause: () => this.pause(), mute: () => this.mute(), preview: i => this.mood(SHIFTS[i].id),
      map: () => this.map(), move: () => { if (this.mode === 'playing') this.run.moveSign() },
    })
    this.ui.muted(this.muted)
    this.haptics = new Haptics(...this.ui.root.querySelectorAll<HTMLElement>('.pad, .stick'))
    this.ui.root.querySelectorAll<HTMLElement>('.big, .tools button').forEach(b => this.haptics.button(b))
    const sizer = new ResizeObserver(() => this.resize())
    sizer.observe(canvas); signal.addEventListener('abort', () => sizer.disconnect())
    addEventListener('blur', () => { if (this.mode === 'playing') this.pause() }, { signal })
    document.addEventListener('visibilitychange', () => { if (document.hidden && this.mode === 'playing') this.pause() }, { signal })
    // Tapping the road sounds the horn.
    canvas.addEventListener('pointerdown', e => { if (this.mode === 'playing') this.input.press('horn', 'tap' + e.pointerId) }, { signal })
    for (const type of ['pointerup', 'pointercancel', 'pointerleave'] as const) canvas.addEventListener(type, e => this.input.release('horn', 'tap' + e.pointerId), { signal })
    // Sound needs a tap or key press first, which ?shift= skips.
    const wake = () => { if (this.mode === 'playing') this.wake() }
    addEventListener('pointerdown', wake, { signal }); addEventListener('keydown', wake, { signal })
    this.title()
    this.resize()
    this.renderer.setAnimationLoop(() => this.frame())
  }
  private resize() {
    const w = this.canvas.clientWidth, h = this.canvas.clientHeight
    if (!w || !h) return
    this.renderer.setPixelRatio(this.ratio); this.renderer.setSize(w, h, false)
    this.view.resize(w, h); this.view.update(this.run.vehicle, this.run.vehicle.position, 0, this.aside, true)
    this.draw()
  }
  private get aside() { return this.mode === 'title' ? this.canvas.clientWidth > this.canvas.clientHeight ? 0.2 : 0.0001 : 0 }
  private wake() {
    try { this.sound ??= new Sound(this.muted); this.sound.setActive(true) } catch { /* sound is optional */ }
  }
  /** The truck's headlamps. They come on by themselves after dark, and L switches them. */
  private lights(on: boolean) { this.beams.visible = on; this.truck.lights(on) }
  private mood(id: ShiftId) {
    const { light, weather } = MOODS[id]
    this.light.set(light); this.scenery?.mood(light, weather); vehicleMood(light.glow); this.glow = light.glow
    document.body.dataset.mood = id
    this.lights(light.glow > 0.3)
    this.beams.material.opacity = id === 'christmas' ? 0.4 : 0.85 // snow is bright already
  }
  private load(run: Shift) {
    this.run = run
    if (this.scenery) { this.scenery.root.removeFromParent(); dispose(this.scenery.root) }
    this.scenery = new Scenery(run.world)
    for (const t of this.traffic) t.root.removeFromParent()
    this.traffic = []
    for (const h of this.homes.values()) { h.model.root.removeFromParent(); dispose(h.model.root) }
    this.homes.clear()
    let houses = 0
    run.def.jobs.forEach((job, i) => {
      if (job.kind !== 'house') return
      const model = new HouseModel(...PAINTS[(SHIFTS.indexOf(run.def) + houses++) % PAINTS.length])
      this.homes.set(i, { model, drop: 0 }); this.scene.add(model.root)
    })
    this.scene.add(this.scenery.root)
    for (const c of this.customers) c.root.removeFromParent(); this.customers = []
    this.skids.clear(); this.ui.fresh()
    this.accumulator = 0; this.ending = 0; this.last = performance.now()
    this.input.clear(); this.haptics.stop()
    this.mood(run.def.id)
  }
  title() { this.mode = 'title'; this.sound?.setActive(false); this.demo(); this.ui.title() }
  /** The bot drives the latest shift behind the title, over and over. It starts with the house behind, if there is one. */
  private demo() {
    const i = Math.max(0, SHIFTS.findLastIndex((_, i) => unlocked(i)))
    this.load(new Shift(SHIFTS[i])); this.bot = new Bot(this.run)
    for (let t = 0; t < 40 && !(this.run.carrying && this.run.vehicle.speed > 5); t += STEP) this.run.step(STEP, this.bot.input(STEP))
    this.run.events = []
    this.view.update(this.run.vehicle, this.run.vehicle.position, 0, this.aside, true)
  }
  start(i: number) {
    this.mode = 'playing'; this.index = i; this.bot = undefined
    this.wake(); this.sound?.play('tap')
    this.load(new Shift(SHIFTS[i])); this.ui.play(this.run)
    this.view.update(this.run.vehicle, this.run.vehicle.position, 0, 0, true)
    this.later(0.5)
  }
  pause() {
    if (this.mode === 'playing') { this.mode = 'paused'; this.ui.pause(this.index); this.sound?.setActive(false); this.haptics.stop() }
    else if (this.mode === 'paused' || this.mode === 'chart') this.resume()
    this.input.clear()
  }
  private resume() { this.mode = 'playing'; this.ui.play(this.run); this.sound?.setActive(true); this.last = performance.now() }
  /** The map of the county. The clocks stop while you look. */
  map() {
    if (this.mode === 'playing') { this.mode = 'chart'; this.ui.chart(this.run); this.sound?.setActive(false); this.haptics.stop() }
    else if (this.mode === 'chart') this.resume()
    this.input.clear()
  }
  private mute() { this.muted = !this.muted; saveMuted(this.muted); this.sound?.setMuted(this.muted); this.ui.muted(this.muted) }
  /** Says what the job is. */
  private brief() {
    const job = this.run.now
    this.ui.toast(job.kind === 'house' ? `${job.name![0].toUpperCase()}${job.name!.slice(1)} is moving. All of it. Find a way it fits` : job.kind === 'clock' ? `A grandfather clock at No. ${job.from}, for No. ${job.to}. Mind the tunnels` : `A ${job.kind} at No. ${job.from}, for No. ${job.to}`)
  }
  /** Gives the last thing that was said time to be read before the next job. */
  private later(seconds: number) { const s = this.run, job = s.job; setTimeout(() => { if (this.run === s && s.job === job && this.mode === 'playing' && !s.done) this.brief() }, seconds * 1000) }
  private finish() {
    const s = this.run, { def, time } = s, ok = !s.failed
    const stars = [ok, ok && time <= def.par, ok && s.unbroken]
    const saved = ok ? saveBest(def.id, time, stars) : { best: loadBest(def.id), record: false }
    this.mode = 'results'
    this.ui.results(this.index, s, stars, saved.best, saved.record, i => this.sound?.play('star', i))
    this.input.clear(); this.haptics.stop()
  }

  private react(e: ShiftEvent) {
    const s = this.run, quiet = this.mode === 'title', { x, z } = e.at, near = Math.max(0, 1 - Math.hypot(x - s.vehicle.position.x, z - s.vehicle.position.z) / 70)
    const say = (text: string, warn = false) => { if (!quiet) this.ui.toast(text, warn) }, sound = (...a: Parameters<Sound['play']>) => { if (!quiet) this.sound?.play(...a) }
    const feel = (p: number[]) => { if (!quiet) this.haptics.play(p) }, shake = (n: number) => { if (!quiet) this.view.shake(n) }
    switch (e.type) {
      case 'load': sound('load', 2); feel(FEEL.load); say({ sofa: 'Sofa aboard. Some of it, anyway', piano: 'Piano aboard. Gently: it has castors', clock: 'Clock aboard. It has to stand up' }[e.kind as Load]); break
      case 'hitch': sound('load', 6); feel(FEEL.load); this.puffs.burst(x, 1, z, [YELLOW, WHITE], 12, 0.24, 5); say('Hitched. Mind the lampposts'); break
      case 'deliver': {
        const n = (s.def.jobs[s.done ? s.job - 1 : s.job - 1] as { to: number }).to, a = address(n), to = doorOf(a), happy = e.power! > 0.7
        const root = new Group(), who = person(n)
        const [u, v] = DIRS[a.face]
        who.position.set(to.x - u * 0.3, 0, to.z - v * 0.3); who.rotation.y = Math.atan2(u, v)
        root.add(who); this.scene.add(root); this.customers.push({ root, age: 0, happy })
        this.puffs.burst(to.x, 2.4, to.z, happy ? [YELLOW, WHITE, RED] : [0x8d8a88], 18, 0.2, 6); sound(happy ? 'happy' : 'glum'); feel(happy ? FEEL.happy : FEEL.glum)
        say(e.power === 1 ? `“Not a mark on it!”` : happy ? '“Only a little bit broken.”' : '“Is that all of it?”')
        break
      }
      case 'setdown': this.puffs.burst(x, 0.5, z, [DUST, WHITE, 0x9a8a72], 40, 0.7, 9); sound('land'); sound('happy'); feel(FEEL.happy); shake(0.7); say('Home. Exactly where you parked it'); break
      case 'note': if (!quiet) { this.sound?.note(pitchOf(e.note!), e.power!); this.ui.note(e.note!, nameOf(e.note!)); this.haptics.play(FEEL.note) } break
      case 'damage': {
        const what = e.part ? PARTS[e.part] : MARKS[e.kind as Load]
        this.puffs.burst(x, e.part ? 4 : 1.8, z, e.part ? [0x4f7f9c, 0xb9734e, WHITE, 0x7a4b2c] : [0xa07acf, WHITE], 16, 0.3, 6)
        sound('knock'); feel(FEEL.crash); shake(0.7); say(`${what.why}: −£${what.cost}`, true); break
      }
      case 'fallen': sound('knock'); sound('land'); feel(FEEL.crash); shake(0.9); say(e.low ? `${LOW} m tunnel, ${CLOCK.tall} m clock. Go back for it` : `The ${e.kind}’s gone over the side! Go back for it`, true); break
      case 'strike': if (!quiet) { this.sound?.note(130.8, 2.4); this.ui.note(0, 'Bong'); this.haptics.play(FEEL.note) } break
      case 'pickup': sound('load', 5); feel(FEEL.load); say('Back on. Say nothing'); break
      case 'bill':
        this.puffs.burst(x, 1, z, e.bill === 'lamp' ? [0x8f949c, 0xffe3a6] : e.bill === 'gnome' ? [RED, 0x3f7fc1, WHITE] : e.bill === 'bin' ? [0x37a058, 0x3d4a44, WHITE] : e.bill === 'cactus' ? [0x3f8f4e, 0x74b98a] : [0xf07a22, WHITE], e.bill === 'cone' ? 6 : 16, 0.22, 6)
        sound(e.bill === 'lamp' ? 'felled' : 'knock'); feel(FEEL.bump); shake(e.bill === 'cone' ? 0.15 : 0.5)
        say(billed(e.bill!), true); break
      case 'fee': this.scenery!.clear(s.world.squeezes); sound('tap'); this.puffs.burst(x, 1, z, [YELLOW, INK], 14, 0.3, 5); say('Sign moved. The council thanks you for £30'); break
      case 'fold': sound('tap'); say('Folded flat. Nicely done'); break
      case 'job': this.later(3.5); break
      case 'bump': sound('bump', e.power, near); if (e.power! > 2) { feel(FEEL.bump); shake(e.power! * 0.09) } break
      case 'honk': sound('honk', 1, near); break
      case 'done': this.puffs.burst(x, 2, z, [YELLOW, WHITE, 0x4fb0c9, RED], 40, 0.28, 11); sound('done'); this.ending = 3.2; break
      case 'fail': say(s.failed, true); sound('fail'); this.ending = 2.8; break
    }
  }
  private frame() {
    const now = performance.now(), raw = (now - this.last) / 1000, dt = Math.min(0.1, raw)
    this.last = now
    if (this.input.consume('mute')) this.mute()
    if (this.input.consume('map')) this.map()
    if (this.input.consume('pause')) this.pause()
    if (this.mode === 'paused' || this.mode === 'chart' || document.hidden) return
    if (this.input.consume('lights') && this.mode === 'playing') { this.lights(!this.beams.visible); this.sound?.play('tap') }
    if (this.input.consume('move') && this.mode === 'playing') this.run.moveSign()
    if (this.input.consume('reset') && this.mode === 'playing') { this.run.recover(); this.view.update(this.run.vehicle, this.run.vehicle.position, 0, 0, true) }
    const s = this.run, v = s.vehicle
    this.time += dt; this.accumulator += dt
    while (this.accumulator >= STEP) {
      this.input.update(STEP, v.yaw)
      s.step(STEP, this.bot ? this.bot.input(STEP) : this.input)
      this.accumulator -= STEP
    }
    for (const e of s.events.splice(0)) this.react(e)

    const at = this.truck.root.position
    const goal = s.goal, moving = s.busy > 0 && (goal?.kind === 'fetch' || goal?.kind === 'deliver' || goal?.kind === 'fallen')
    const aboard = s.carrying && s.kind !== 'house' && !moving ? s.kind as Load : undefined
    this.truck.update(v, this.accumulator / STEP, dt, aboard, s.sofa.angle, s.piano, s.clock, this.time, s.towing)
    this.scenery!.over(at.x, at.z, dt)
    this.beams.position.set(at.x, 0, at.z); this.beams.rotation.y = v.yaw
    this.scenery!.update(dt, this.view.focus, this.view.reach)
    s.traffic.movers.forEach((m, i) => {
      if (!this.traffic[i]) this.scene.add((this.traffic[i] = new TrafficModel(m)).root)
      this.traffic[i].update(m, dt)
    })
    this.houses(dt)
    this.carry()
    this.skids.update(v)
    this.smoke(dt)
    this.puffs.update(dt)
    this.fliers(dt)
    this.view.update(v, at, dt, this.aside)
    this.pointers.update(s, at, this.time, this.mode === 'playing')
    if (this.mode === 'playing') {
      this.sound?.update(v, this.input.throttle, this.input.isHeld('horn'), Math.abs(s.sofa.angle) * 2)
      this.ui.update(s)
      if (s.done && (this.ending -= dt) <= 0) this.finish()
    } else this.sound?.update(v, 0, false, 0)
    if (this.mode === 'title' && s.done && (this.ending -= dt) <= 0) this.demo()
    this.draw()
    this.adapt(raw)
  }
  /** Each house: waiting on its trailer, behind the truck, or on its plot. */
  private houses(dt: number) {
    const s = this.run, festive = s.def.id === 'christmas'
    let placed = 0
    for (const [job, home] of this.homes) {
      const def = s.def.jobs[job] as Move, done = job < s.job ? s.placed[placed++] : undefined
      if (done) {
        // Down off the trailer, with a little bounce.
        home.drop = Math.min(1, home.drop + dt * 1.6)
        const lift = home.drop < 1 ? Math.max(0, 1 - (home.drop / 0.7) ** 2) * 1.25 + (home.drop > 0.7 ? Math.sin((home.drop - 0.7) / 0.3 * Math.PI) * 0.25 : 0) : 0
        home.model.update(done.pose, done.broken, false, festive, this.glow, lift)
        continue
      }
      const current = job === s.job, hitched = current && s.towing
      const h = def.from, pose = hitched ? { x: s.trailer.x, z: s.trailer.z, yaw: s.trailer.yaw } : { x: h.x - Math.sin(h.yaw) * (BAR - MIDDLE), z: h.z - Math.cos(h.yaw) * (BAR - MIDDLE), yaw: h.yaw }
      home.model.root.visible = job >= s.job
      home.model.update(pose, current ? s.broken : NONE, true, festive, this.glow)
    }
  }
  /** A load in the road, or two removers getting it up or down. */
  private carry() {
    const s = this.run, goal = s.goal, kind = s.kind, job = s.now
    for (const m of Object.values(this.loose)) m.visible = false
    for (const m of this.movers) m.visible = false
    if (kind === 'house' || job.kind === 'house' || s.done) return
    const mesh = this.loose[kind]
    const centre = (p: Vector3) => { if (kind === 'sofa') p.z += 3.4; return p }
    const from = (n: number) => { const d = doorOf(address(n)); return new Vector3(d.x, 0, d.z) }
    let at: Vector3 | undefined
    if (s.fallen) at = new Vector3(s.fallen.x, 0.1, s.fallen.z)
    if (s.busy && goal) {
      const bed = this.truck.bed(), other = goal.kind === 'fallen' ? at! : from(goal.kind === 'fetch' ? job.from : job.to)
      const t = s.busy, a = goal.kind === 'deliver' ? bed : other, b = goal.kind === 'deliver' ? other : bed
      at = a.clone().lerp(b, t); at.y += Math.sin(Math.PI * t) * 2.2
      this.movers.forEach((m, i) => { const side = i ? 1.7 : -1.7; m.visible = true; m.position.set(at!.x + side, Math.abs(Math.sin(this.time * 9 + i * 2)) * 0.2, at!.z + (i ? -1 : 1)); m.rotation.y = -side })
    } else if (!s.fallen && !s.carrying) at = from(job.from)
    if (!at) return
    mesh.visible = true
    mesh.position.copy(centre(at.clone()))
    // In the road it lies as it fell: a clock on its back.
    const down = !!s.fallen && !s.busy, flat = down && kind === 'clock'
    mesh.rotation.set(flat ? 1.35 : 0, down ? 0.8 : 0, down && !flat ? 0.25 : 0, 'YXZ')
    if (flat) mesh.position.y += 0.5
  }
  /** Customers on their doorsteps: hopping if it was good, shaking if it wasn't. */
  private fliers(dt: number) {
    this.customers = this.customers.filter(c => {
      c.age += dt
      const who = c.root.children[0]
      if (c.happy) who.position.y = Math.abs(Math.sin(c.age * 8)) * 0.7
      else who.rotation.z = Math.sin(c.age * 22) * 0.16
      if (c.age < 5) return true
      c.root.removeFromParent(); return false
    })
  }
  private smoke(dt: number) {
    const v = this.run.vehicle, f = v.forward, { x, z } = v.position
    v.wheels.forEach((w, i) => {
      const side = i % 2 ? 1 : -1, grass = w.surface.drag > 1
      if ((w.skid > 0.25 || grass && v.speed > 3) && w.grounded && Math.random() < dt * 20) this.puffs.add(w.point.x, 0.2, w.point.z, grass ? 0x7d6a42 : DUST, 0.25 + Math.random() * 0.3, 0.6, v.velocity.x * 0.18 + side * f.z * 0.6, 0.7, v.velocity.z * 0.18 - side * f.x * 0.6)
    })
    if (Math.random() < dt * (this.input.throttle && this.mode === 'playing' ? 9 : 2.5)) // exhaust, from the stack behind the cab
      this.puffs.add(x + f.x * 1.68 - f.z * 1.22, 3.3, z + f.z * 1.68 + f.x * 1.22, 0x8d8a88, 0.2 + Math.random() * 0.14, 0.7, 0, 1.4, 0)
  }
  private draw() { this.light.follow(this.view.focus, this.view.reach); this.renderer.render(this.scene, this.view.camera) }
  /** Lowers the resolution, a step at a time, if the device can't keep up. */
  private adapt(raw: number) {
    this.slow = raw > 0.2 ? this.slow : this.slow * 0.98 + raw * 0.02
    if (this.slow > 1 / 45 && this.ratio > 1) { this.ratio = Math.max(1, this.ratio - 0.25); this.slow = 1 / 60; this.renderer.setPixelRatio(this.ratio); this.draw() } // not resize(), which makes the camera jump
  }
  /** For development and artwork: puts the truck on an address's bit of road. */
  visit(n: number) { const p = bayOf(address(n)); this.run.vehicle.reset(p.x, p.z, Math.PI / 2); this.view.update(this.run.vehicle, this.run.vehicle.position, 0, this.aside, true) }
  dispose() { this.controller.abort(); this.renderer.setAnimationLoop(null); this.input.dispose(); this.sound?.dispose(); if (this.scenery) dispose(this.scenery.root); this.renderer.dispose(); this.ui.root.remove() }
}
