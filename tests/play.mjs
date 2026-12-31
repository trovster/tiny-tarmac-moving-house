// Lets the bot play whole shifts and prints how it got on: node tests/play.mjs [shift number]. V=1 lists what happened.
import { modules } from './harness.mjs'
const { server, result: [{ Shift, SHIFTS }, { Bot }] } = await modules(['game/Shift', 'game/Bot'])
const DT = 1 / 120, only = process.argv[2]
for (const def of only ? [SHIFTS[only - 1]] : SHIFTS) {
  const shift = new Shift(def), bot = new Bot(shift), n = {}
  let log = 0
  for (let t = 0; t < 600 && !shift.done; t += DT) {
    shift.step(DT, bot.input(DT))
    for (const e of shift.events.splice(0)) {
      n[e.type] = (n[e.type] ?? 0) + 1
      if (process.env.V && !['honk', 'note', 'bump'].includes(e.type)) console.log(shift.time.toFixed(1), e.type, e.bill ?? e.part ?? e.kind ?? '', e.power?.toFixed(1) ?? '', `${e.at.x.toFixed(0)},${e.at.z.toFixed(0)}`)
    }
    if (process.env.P && (log += DT) > +process.env.P) { log = 0; const v = shift.vehicle, h = shift.house; console.log(shift.time.toFixed(0), v.position.x.toFixed(1), v.position.z.toFixed(1), v.speed.toFixed(1), shift.goal?.kind, h ? `house ${h.x.toFixed(1)},${h.z.toFixed(1)}` : '', shift.fit ? `${shift.fit.off.toFixed(1)}m ${(shift.fit.skew * 57.3).toFixed(0)}°` : '') }
  }
  const { x, z } = shift.vehicle.position
  console.log(def.name.padEnd(19), shift.done && !shift.failed ? 'done ' : shift.failed || `STUCK at ${x.toFixed(0)},${z.toFixed(0)} job ${shift.job} ${JSON.stringify(shift.goal)}`, `${shift.time.toFixed(1)}s of ${def.par}`, `marks ${shift.marks}`, `lost ${shift.lost}`, `owed £${shift.owed}`, `notes ${n.note ?? 0}`, `bumps ${n.bump ?? 0}`)
}
await server.close()
