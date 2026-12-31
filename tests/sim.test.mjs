import assert from 'node:assert/strict'
import { after, test } from 'node:test'
import { modules } from './harness.mjs'

const { server, result: [C, W, S, { Bot }, L, Tow, H, Store, { Traffic }] } = await modules(['world/County', 'world/World', 'game/Shift', 'game/Bot', 'game/Loads', 'game/Tow', 'game/House', 'game/Storage', 'world/Traffic'])
after(() => server.close())
const DT = 1 / 120, idle = { steer: 0, throttle: 0, brake: 0, handbrake: 0 }
const sofa = { kind: 'sofa', from: 9, to: 22 }, piano = { kind: 'piano', from: 9, to: 22 }
const HOUSE = S.SHIFTS[2].jobs.at(-1)
/** A shift of these jobs and nothing else, with nobody about. */
const shift = (...jobs) => new S.Shift({ id: 'settee', name: '', place: '', jobs, traffic: 0, seed: 1, par: 99 })
const wait = (s, seconds, input = idle) => { for (let t = 0; t < seconds; t += DT) s.step(DT, input) }
/** Stops the truck where the job wants it, and lets the lifting happen. */
const arrive = s => { const g = s.goal; s.vehicle.reset(g.x, g.z, g.yaw ?? Math.PI / 2); if (s.towing) s.trailer.line(s.vehicle); wait(s, 2.5) }
const events = s => s.events.splice(0).map(e => e.type)

test('map: every address and the depot can be driven to, and every number is its own', () => {
  assert(C.MAP.every(r => r.length === C.COLS) && C.MAP.length === C.ROWS)
  const start = W.tileAt(C.bayOf(C.DEPOT).x, C.bayOf(C.DEPOT).z)
  assert.equal(new Set(C.ADDRESSES.map(a => a.number)).size, C.ADDRESSES.length)
  for (const a of [...C.ADDRESSES, C.DEPOT]) {
    const to = W.tileAt(C.bayOf(a).x, C.bayOf(a).z)
    assert(W.open(...to), `${a.number} isn't on a road`)
    assert(C.streetOf(a), `${a.number} has no street`)
    if (a !== C.DEPOT) assert(W.route(start, to, 1), `no way to ${a.number}`)
  }
})
test('map: the shifts between them use town, desert, forest and harbour, and Christmas is last, with snow', () => {
  const spots = S.SHIFTS.flatMap(s => s.jobs.flatMap(j => j.kind === 'house' ? [j.from, j.to].map(p => W.tileAt(p.x, p.z)) : [j.from, j.to].map(n => [C.address(n).col, C.address(n).row])))
  assert.deepEqual([...new Set(spots.map(([c, r]) => C.regionAt(c, r)))].sort(), ['desert', 'forest', 'harbour', 'town'])
  assert.equal(S.SHIFTS.at(-1).id, 'christmas')
})
test('jobs: introduced one at a time, then together', () => {
  const kinds = S.SHIFTS.map(s => new Set(s.jobs.map(j => j.kind)))
  assert.deepEqual([...kinds[0]], ['sofa']); assert(kinds[1].has('piano')); assert(kinds[2].has('house')); assert(kinds[3].has('clock'))
  assert.equal(kinds.at(-1).size, 3)
})

test('sofa: loaded by stopping at one door and delivered by stopping at the other', () => {
  const s = shift(sofa)
  arrive(s); assert(s.carrying); assert(events(s).includes('load'))
  arrive(s); assert(s.done && !s.failed && s.unbroken); assert(events(s).includes('deliver'))
})
test('sofa: it swings in a hard turn, hangs out behind, and too hard puts it in the road', () => {
  const gentle = new L.Sofa(), hard = new L.Sofa()
  for (let t = 0; t < 2; t += DT) gentle.step(DT, 0, 1.5)
  assert(Math.abs(gentle.angle) > 0.05 && Math.abs(gentle.angle) < L.SOFA.out)
  let off = false
  for (let t = 0; t < 2; t += DT) off ||= hard.step(DT, 0, 12)
  assert(off)
  assert(new L.Sofa().tail(0, 0, 0).z < -4, 'its end should be well behind the truck')
})
test('piano: castors hold for gentle driving; harder, it rolls into a rail and plays a note', () => {
  const p = new L.Piano()
  for (let t = 0; t < 3; t += DT) assert.equal(p.step(DT, L.PIANO.grip - 0.2, 0), undefined)
  assert.equal(p.v, 0)
  let knock
  for (let t = 0; t < 3 && !knock; t += DT) knock = p.step(DT, -7, 0)
  assert(knock && knock.side === 'front' && knock.speed > 0.25)
  const note = L.noteFor(knock)
  assert(L.pitchOf(note) >= 261 && L.pitchOf(note) < 1200)
  assert(L.noteFor({ speed: 3, side: 'left', along: 0.5 }) > L.noteFor({ speed: 1, side: 'left', along: 0.5 }), 'harder goes up')
  assert.notEqual(L.noteFor({ speed: 1, side: 'left', along: 0 }), L.noteFor({ speed: 1, side: 'left', along: 1 }), 'where it hits picks the note')
})
test('piano: over the side in the road, it can be picked up again, and costs', () => {
  const s = shift(piano)
  arrive(s); s.events.length = 0
  s.piano.du = 6; s.piano.u = L.PIANO.u
  wait(s, 0.1)
  assert(s.fallen && !s.carrying && s.lost === 1 && s.owed > 0 && !s.unbroken)
  assert(events(s).includes('fallen'))
  arrive(s); assert(s.carrying && !s.fallen)
})

test('clock: it leans in a bend and stands up again; too hard and it goes over', () => {
  const gentle = new L.Clock(), hard = new L.Clock()
  for (let t = 0; t < 2; t += DT) assert(!gentle.step(DT, 0, 2.5))
  assert(gentle.lean > 0.05 && gentle.u < 0, 'it leans out of the bend')
  for (let t = 0; t < 6; t += DT) gentle.step(DT, 0, 0)
  assert(gentle.lean < 0.02)
  let over = false
  for (let t = 0; t < 2; t += DT) over ||= hard.step(DT, -9, 0)
  assert(over)
})
test('clock: a tunnel knocks it off, though the truck and everything else goes through', () => {
  const w = new W.World(), low = w.squeezes.filter(q => q.kind === 'tunnel')
  assert(low.length >= 3 && L.CLOCK.tall > W.LOW)
  for (const q of low) for (const kind of ['clock', 'sofa', 'piano']) {
    const s = shift({ kind, from: 9, to: 22 }), c = W.centre([q.col, q.row]), ew = W.eastWest(q)
    arrive(s); s.vehicle.reset(c.x - (ew ? 9 : 0), c.z - (ew ? 0 : 9), ew ? Math.PI / 2 : 0); s.events.length = 0
    for (let t = 0; t < 8 && !s.fallen && (ew ? s.vehicle.position.x - c.x : s.vehicle.position.z - c.z) < 8; t += DT) s.step(DT, { ...idle, throttle: s.vehicle.speed < 3 ? 0.3 : 0 })
    assert.equal(!!s.fallen, kind === 'clock', `${kind} at ${q.col},${q.row}`)
    if (kind === 'clock') { assert(s.events.some(e => e.type === 'fallen' && e.low)); assert(!w.low(W.tileAt(s.fallen.x, s.fallen.z)), 'it can be picked up') }
  }
})
test('clock: for every clock job the shortest way is through a tunnel, and there is another', () => {
  const w = new W.World()
  for (const s of S.SHIFTS) for (const j of s.jobs.filter(j => j.kind === 'clock')) {
    const [a, b] = [j.from, j.to].map(n => { const p = C.bayOf(C.address(n)); return W.tileAt(p.x, p.z) })
    const best = fits => Math.min(...[0, 1, 2, 3].map(d => W.route(a, b, d, fits)?.length ?? Infinity))
    assert(best(t => !w.low(t)) > best(), `${s.name}: nothing to avoid`); assert(best(t => !w.low(t)) < Infinity)
  }
})

test('house: wider than the lane, it hitches, follows, and is delivered only when square on its plot', () => {
  assert(Tow.WIDTH > W.LANE * 2 + 2)
  const s = shift(HOUSE)
  arrive(s); assert(s.towing); assert(events(s).includes('hitch'))
  const g = s.goal
  // Skew across the plot: no good.
  s.vehicle.reset(g.x, g.z, g.yaw + 0.4); s.trailer.line(s.vehicle); wait(s, 3)
  assert(s.towing && !s.done && !s.fit.good)
  arrive(s); assert(s.done && !s.failed && s.placed.length === 1 && s.unbroken)
  assert(events(s).includes('setdown'))
})
test('house: what it hits comes off it, and goes on the bill; too much and it is a shed', () => {
  const s = shift(HOUSE)
  arrive(s)
  const part = H.partAt(3, 0, false, s.broken)
  assert(H.PARTS[part])
  s.broken.add(part)
  assert.equal(s.owed, H.PARTS[part].cost)
  assert(Object.keys(H.PARTS).length >= H.SHED)
})
test('width: every squeeze is narrow where it says, and some will not take a house at all', () => {
  const w = new W.World()
  const gaps = w.squeezes.map(q => w.clearance(q.col, q.row))
  assert(gaps.every(g => g < W.ROOMY), String(gaps))
  assert(gaps.some(g => g < W.FITS) && gaps.some(g => g >= W.FITS))
})
test('width: for every house job there is a way through that fits', () => {
  const w = new W.World()
  for (const s of S.SHIFTS) for (const j of s.jobs.filter(j => j.kind === 'house')) {
    const fits = ([c, r]) => w.clearance(c, r) >= W.FITS
    assert(W.route(W.tileAt(j.from.x, j.from.z), W.tileAt(j.to.x, j.to.z), undefined, fits), `${s.name}: no way`)
  }
})
test('works signs can be paid to go', () => {
  const s = shift(HOUSE), q = s.world.squeezes.find(q => q.kind === 'works'), before = s.world.clearance(q.col, q.row)
  const p = W.centre([q.col, q.row])
  s.vehicle.reset(p.x - 14, p.z, Math.PI / 2)
  assert(s.moveSign())
  assert.equal(s.fees, S.FEE); assert(s.world.clearance(q.col, q.row) > before); assert(s.unbroken)
})

for (const def of S.SHIFTS) test(`bot: ${def.name} can be finished inside par, losing nothing and marking no load`, () => {
  const s = new S.Shift(def), bot = new Bot(s)
  for (let t = 0; t < def.par && !s.done; t += DT) { s.step(DT, bot.input(DT)); s.events.length = 0 }
  assert(s.done && !s.failed, s.failed || `still on job ${s.job} after ${def.par}s`)
  assert.equal(s.marks, 0); assert.equal(s.lost, 0)
})

test('storage: the best time and every star earned are kept, under this game’s own keys', () => {
  const kept = new Map()
  globalThis.localStorage = { getItem: k => kept.get(k) ?? null, setItem: (k, v) => kept.set(k, v) }
  Store.saveBest('settee', 100, [true, true, false])
  const { best, record } = Store.saveBest('settee', 90, [true, false, true])
  assert(record); assert.equal(best.time, 90); assert.deepEqual(best.stars, [true, true, true])
  assert([...kept.keys()].every(k => k.startsWith('tt-moving-house:')))
  delete globalThis.localStorage
})

test('traffic: a car met nose to nose backs off, however long the truck stands there', () => {
  const traffic = new Traffic(1, 240, 120), [car] = traffic.movers
  const facing = car.path.at(car.s + 12), truck = { position: { x: facing.x, z: facing.z }, yaw: car.yaw + Math.PI, speed: 0 }
  const gap = () => Math.hypot(car.x - facing.x, car.z - facing.z)
  let nearest = Infinity, after = 0
  for (let t = 0; t < 14 * 120; t++) { traffic.step(1 / 120, truck); if (gap() < nearest) { nearest = gap(); after = 0 } after = Math.max(after, gap()) }
  assert(nearest < 10, 'it came up to the truck'); assert(after > nearest + 8, 'and went back')
})
