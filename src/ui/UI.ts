import { address, streetOf, streetAt } from '../world/County'
import { drawChart } from '../world/Chart'
import type { Move } from '../world/Chart'
import { FITS, ROOMY, tileAt } from '../world/World'
import { icons } from '../game/icons'
import { PARTS, SHED } from '../game/House'
import type { Part } from '../game/House'
import type { Control, Input } from '../game/Input'
import { BILLS, FEE, SHIFTS } from '../game/Shift'
import type { Bill, Shift } from '../game/Shift'
import { loadBest, loadSteering, saveSteering } from '../game/Storage'
import type { Best, Steering } from '../game/Storage'
import { WIDTH } from '../game/Tow'
import { LOGO } from './logo'

export const clockTime = (s: number) => { const t = Math.floor(s * 10 + 1e-6); return `${Math.floor(t / 600)}:${String(Math.floor(t / 10) % 60).padStart(2, '0')}.${t % 10}` }
const pounds = (n: number) => `£${n.toLocaleString('en-GB')}`
export const billed = (b: Bill) => `${BILLS[b].why}: −${pounds(BILLS[b].cost)}`
/** ?unlock opens every shift. Never saved. */
export const unlocked = (i: number) => i === 0 || new URLSearchParams(globalThis.location?.search).has('unlock') || !!loadBest(SHIFTS[i - 1].id)
const BREAKS = ['Put the kettle on', 'Water break', 'Sheltering', 'Waiting for the tide', 'Mince pie']
export interface Actions { start(i: number): void; resume(): void; restart(): void; menu(): void; pause(): void; mute(): void; preview(i: number): void; map(): void; move(): void }

/** The county as a map wants it for this job: road widths and the house, if one is moving. */
function chart(canvas: HTMLCanvasElement, t: number, names: boolean, shift: Shift) {
  const v = shift.vehicle, job = shift.now, goal = shift.goal
  const move: Move | undefined = job.kind === 'house' && !shift.done ? { gap: (c, r) => shift.world.clearance(c, r), fits: FITS, roomy: ROOMY, plot: job.to, house: shift.carrying ? undefined : job.from } : undefined
  drawChart(canvas, t, names, { x: v.position.x, z: v.position.z, yaw: v.yaw }, move, job.kind === 'house' ? undefined : goal)
}
const starRow = (stars: boolean[]) => `<span class="stars" aria-label="${stars.filter(Boolean).length} of 3 stars">${stars.map(s => `<i class="${s ? 'on' : ''}">${icons.star}</i>`).join('')}</span>`
const pad = (control: Control, label: string, icon: string, text = '') => `<button class="pad ${control}" data-control="${control}" aria-label="${label}">${icon}${text && `<span>${text}</span>`}</button>`

export class UI {
  readonly root = document.createElement('div')
  private $ = <T extends HTMLElement>(s: string) => this.root.querySelector<T>(s)!
  private street = ''
  private toastTimer = 0
  private noteTimer = 0
  private drawn = 0
  private steering: Steering = loadSteering()

  private actions: Actions
  constructor(parent: HTMLElement, input: Input, actions: Actions) {
    this.actions = actions
    this.root.className = 'ui'
    this.root.innerHTML = `
      <section class="title" aria-label="Title screen">
        <div class="lockup">${LOGO}</div>
        <div class="levels"></div>
        <p class="keys"><span><kbd>← → ↑ ↓</kbd> or <kbd>WASD</kbd> Drive</span><span><kbd>N</kbd> Map</span><span><kbd>E</kbd> Move a sign</span><span><kbd>Space</kbd> Handbrake</span><span><kbd>H</kbd> Horn</span><span><kbd>R</kbd> Reset</span></p>
        <button class="link howto">How to play</button>
      </section>
      <section class="hud" aria-label="Shift">
        <div class="card time"><b>0:00.0</b><span class="bill"></span></div>
        <div class="order">
          <div class="card job"><span></span><b></b></div>
          <div class="card state"><span></span><i class="meter"><i></i></i></div>
          <div class="card gap" role="status"></div>
          <div class="card fit" role="status"></div>
          <button class="big move">Move the sign, ${pounds(FEE)} <kbd>E</kbd></button>
        </div>
        <ol class="tune" aria-label="Notes the piano has played"></ol>
        <button class="sign" aria-label="Open the map"></button>
        <button class="mini" aria-label="Open the map"><canvas width="264" height="156"></canvas></button>
        <div class="toast" role="status" aria-live="polite"></div>
      </section>
      <nav class="tools" aria-label="Game controls"><button class="map" aria-label="Map">${icons.map}</button><button class="mute"></button><button class="pause" aria-label="Pause">${icons.pause}</button></nav>
      <div class="touch-controls">
        <div class="steer">${pad('left', 'Steer left', icons.left)}${pad('right', 'Steer right', icons.right)}</div>
        <div class="stick" aria-label="Thumbstick: push the way you want to go"><i></i></div>
        <div class="pedals">${pad('handbrake', 'Handbrake', icons.handbrake)}${pad('brake', 'Brake and reverse', icons.down, 'Brake')}${pad('throttle', 'Drive', icons.up, 'Drive')}</div>
        ${pad('reset', 'Reset the truck', icons.reset)}
      </div>
      <section class="sheet paused" aria-label="Paused" hidden><div>
        <h2></h2>
        <button class="big resume">${icons.play} Carry on</button>
        <button class="big plain restart">${icons.reset} Restart shift</button>
        <fieldset class="steering"><legend>Steering</legend>${(['buttons', 'stick'] as const).map(s => `<label><input type="radio" name="steering" value="${s}"><span>${s === 'stick' ? 'Thumbstick' : 'Buttons'}</span></label>`).join('')}</fieldset>
        <button class="link howto">How to play</button>
        <button class="link menu">Clock off</button>
      </div></section>
      <section class="sheet chart" aria-label="Map of the county" hidden><div>
        <div class="scroll"><canvas></canvas></div>
        <p class="legend" hidden><span class="no">Won’t fit</span><span class="tight">Only just</span><span class="plot">The plot</span></p>
        <button class="big closemap">${icons.play} Back to the road</button>
      </div></section>
      <section class="sheet results" aria-label="Results" hidden><div>
        <h2></h2>
        <p class="why"></p>
        <ol class="won"></ol>
        <dl></dl>
        <button class="big next"></button>
        <button class="big plain restart">${icons.reset} Work it again</button>
        <button class="link menu">Clock off</button>
      </div></section>
      <section class="sheet how" aria-label="How to play" hidden><div>
        <h2>How to play</h2>
        <ul>
          <li><b>The sofa</b> hangs out of the back and swings wide. Take corners gently, or it takes a lamppost with it, then leaves.</li>
          <li><b>The piano</b> is on castors. Brake or turn hard and it rolls, and plays. Hit the side hard enough and it goes over.</li>
          <li><b>The house</b> is wider than the lane. Drive down the middle. Road paint and the map show how wide each squeeze is: under ${FITS.toFixed(1)} m and it will not fit, so find another way.</li>
          <li><b>Park it.</b> Set the house square inside the outline on its plot and stop. If it is skew, back up and try again.</li>
          <li><b>Three stars:</b> finish, beat the par time, and lose or break nothing.</li>
        </ul>
        <button class="big got">Got it</button>
      </div></section>`
    parent.append(this.root)
    this.root.querySelectorAll<HTMLElement>('[data-control]').forEach(el => input.bind(el, el.dataset.control as Control))
    input.bindStick(this.$('.stick'))
    const on = (s: string, f: () => void) => this.root.querySelectorAll(s).forEach(el => el.addEventListener('click', f))
    on('.resume', actions.resume); on('.map', actions.map); on('.closemap', actions.map); on('.sign', actions.map); on('.mini', actions.map); on('.hud .move', actions.move)
    on('.howto', () => { this.$('.how').hidden = false; this.$('.how .got').focus({ preventScroll: true }) }); on('.got', () => { this.$('.how').hidden = true }); on('.restart', actions.restart); on('.menu', actions.menu); on('.pause', actions.pause); on('.mute', actions.mute)
    this.root.querySelectorAll<HTMLInputElement>('[name=steering]').forEach(el => { el.checked = el.value === this.steering; el.addEventListener('change', () => { this.steering = el.value as Steering; saveSteering(this.steering); this.applySteering() }) })
    this.applySteering()
    const touch = () => document.body.classList.add('touch')
    if (matchMedia('(pointer: coarse)').matches || new URLSearchParams(location.search).get('touch') === '1') touch()
    addEventListener('touchstart', touch, { once: true, passive: true })
    this.root.addEventListener('contextmenu', e => e.preventDefault())
  }
  private applySteering() { document.body.classList.toggle('sticks', this.steering === 'stick') }

  private screen(name: 'title' | 'playing' | 'paused' | 'chart' | 'results') {
    document.body.dataset.screen = name
    this.$('.paused').hidden = name !== 'paused'; this.$('.results').hidden = name !== 'results'; this.$('.sheet.chart').hidden = name !== 'chart'; this.$('.how').hidden = true
    this.$('.title').inert = name !== 'title'
  }
  title() {
    this.screen('title')
    const list = this.$('.levels')
    list.innerHTML = SHIFTS.map((s, i) => {
      const best = loadBest(s.id), free = unlocked(i)
      return `<button class="level ${s.id}" ${free ? '' : 'disabled'}><b>${s.name}</b><small>${free ? `${s.place} · ${best ? `best ${clockTime(best.time)}` : `beat ${clockTime(s.par)}`}` : `Finish ${SHIFTS[i - 1].name} first`}</small>${free ? starRow(best?.stars ?? [false, false, false]) : `<span class="lock">${icons.lock}</span>`}</button>`
    }).join('')
    list.querySelectorAll('button').forEach((el, i) => {
      el.addEventListener('click', () => this.actions.start(i))
      if (!el.disabled) for (const type of ['pointerenter', 'focus']) el.addEventListener(type, () => this.actions.preview(i))
    })
  }
  play(shift: Shift) { this.street = ''; this.drawn = 0; this.$('.tune').innerHTML = ''; this.update(shift); this.screen('playing'); if (document.activeElement instanceof HTMLElement) document.activeElement.blur() }
  /** A new shift: nothing left over from the last. */
  fresh() { this.toast(''); this.$('.tune').innerHTML = '' }
  pause(index: number) { this.$('.paused h2').textContent = BREAKS[index]; this.screen('paused'); this.$('.resume').focus({ preventScroll: true }) }
  chart(shift: Shift) {
    this.screen('chart')
    const scroll = this.$('.chart .scroll'), canvas = scroll.querySelector('canvas')!, ratio = Math.min(2, devicePixelRatio)
    const t = Math.max(17, Math.floor(Math.min(scroll.clientWidth / 44, (innerHeight - (shift.kind === 'house' ? 190 : 160)) / 26))), v = shift.vehicle
    canvas.width = 44 * t * ratio; canvas.height = 26 * t * ratio; canvas.style.width = `${44 * t}px`
    chart(canvas, t * ratio, true, shift)
    this.$('.chart .legend').hidden = shift.kind !== 'house'
    scroll.scrollTo(v.position.x * t / 10 - scroll.clientWidth / 2, v.position.z * t / 10 - scroll.clientHeight / 2)
    this.$('.closemap').focus({ preventScroll: true })
  }
  results(index: number, shift: Shift, stars: boolean[], best: Best | null, record: boolean, onStar: (i: number) => void) {
    this.screen('results')
    const def = shift.def, failed = !!shift.failed, next = !failed && index + 1 < SHIFTS.length, el = this.$('.results')
    el.querySelector('h2')!.textContent = failed ? 'Shift over' : stars.every(Boolean) ? 'Not a scratch!' : 'All moved!'
    el.querySelector('.why')!.textContent = shift.failed
    el.querySelector('.won')!.innerHTML = ['Moved', `Under ${clockTime(def.par)}`, 'Nothing broken'].map((t, i) => `<li class="${stars[i] ? 'on' : ''}" style="--i:${i}"><i>${icons.star}</i>${t}</li>`).join('')
    const broken = [...shift.placed.map(p => p.broken), shift.broken].flatMap(s => [...s])
    el.querySelector('dl')!.innerHTML = [
      ['Time', `${clockTime(shift.time)}${record ? ' <mark>New best</mark>' : ''}`], ...(!best || record || best.time === shift.time ? [] : [['Best', clockTime(best.time)]]),
      ...shift.lost ? [['Went over the side', shift.lost]] : [],
      ...shift.repairs ? [['Repairs to the load', pounds(shift.repairs)]] : [],
      ...broken.length ? [['Off the house', `${broken.length} · ${pounds(broken.reduce((s, p) => s + PARTS[p].cost, 0))}`]] : [],
      ...(Object.keys(BILLS) as Bill[]).filter(b => shift.hits[b]).map(b => [BILLS[b].why, `${shift.hits[b]} hit${shift.hits[b] > 1 ? 's' : ''} · ${pounds(shift.hits[b] * BILLS[b].cost)}`]),
      ...shift.fees ? [['Signs moved', pounds(shift.fees)]] : [],
      ['The bill', pounds(shift.owed + shift.fees)],
    ].map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')
    const button = el.querySelector<HTMLButtonElement>('.next')!
    button.hidden = !next
    button.innerHTML = next ? `${icons.play} ${SHIFTS[index + 1].name}` : ''
    button.onclick = () => this.actions.start(index + 1)
    stars.forEach((s, i) => { if (s) setTimeout(() => { if (document.body.dataset.screen === 'results') onStar(i) }, 350 + i * 260) })
    el.querySelector<HTMLElement>(next ? '.next' : '.restart')!.focus({ preventScroll: true })
  }
  /** The piano says something. */
  note(note: number, name: string) {
    const list = this.$('.tune'), li = document.createElement('li')
    li.textContent = `♪ ${name}`; li.style.setProperty('--n', String(note))
    list.append(li)
    while (list.children.length > 8) list.firstChild!.remove()
    clearTimeout(this.noteTimer); this.noteTimer = window.setTimeout(() => { list.innerHTML = '' }, 5000)
  }
  muted(on: boolean) { const b = this.$('.mute'); b.innerHTML = on ? icons.muted : icons.sound; b.setAttribute('aria-label', on ? 'Unmute' : 'Mute') }
  toast(text: string, warn = false) {
    const el = this.$('.toast')
    clearTimeout(this.toastTimer)
    el.className = 'toast'; void el.offsetWidth
    el.textContent = text; if (!text) return
    el.classList.add('show'); el.classList.toggle('warn', warn)
    this.toastTimer = window.setTimeout(() => el.classList.remove('show'), 2600)
  }
  private text(selector: string, text: string) { const el = this.$(selector); if (el.textContent !== text) el.textContent = text }
  /** Called every frame; only touches the page when something has changed. */
  update(shift: Shift) {
    this.text('.time b', clockTime(shift.time))
    const owed = shift.owed + shift.fees
    this.text('.bill', owed ? `−${pounds(owed)}` : '')
    const job = shift.now, v = shift.vehicle
    let what = '', where = ''
    if (job.kind === 'house') {
      what = shift.carrying ? `Park ${job.name} on its plot` : `Hitch up ${job.name}`
      where = shift.carrying ? 'N shows what fits' : 'Stop in the ring'
    } else {
      const to = address(shift.carrying ? job.to : job.from)
      what = shift.fallen ? `Pick the ${job.kind} up` : `${shift.carrying ? 'Take' : 'Collect'} the ${job.kind} ${shift.carrying ? 'to' : 'from'} No. ${to.number}`
      where = shift.fallen ? 'Stop beside it' : streetOf(to)
    }
    this.text('.job b', what); this.text('.job span', shift.done ? '' : where)
    this.$('.card.job').hidden = shift.done
    // How much is left of what is being moved.
    const state = this.$('.card.state'), house = shift.towing, shown = shift.carrying || shift.fallen
    state.hidden = !shown
    if (shown) {
      const left = house ? 1 - shift.broken.size / SHED : shift.condition
      this.text('.state span', house ? shift.broken.size ? `House: ${[...shift.broken].at(-1)!.replace(/.*/, p => PARTS[p as Part].why.toLowerCase())} gone` : 'House: all there' : `${job.kind === 'sofa' ? 'Sofa' : 'Piano'} ${Math.round(left * 100)}%`)
      state.style.setProperty('--left', `${Math.round(left * 100)}%`); state.classList.toggle('low', left < 0.55)
    }
    // How narrow it gets, against how wide the house is.
    const gap = this.$('.card.gap'), fit = shift.fit, near = !!fit && fit.off < 30
    gap.hidden = !house || near
    if (!gap.hidden) {
      const ahead = shift.ahead
      this.text('.gap', `${ahead > 11 ? 'Wide open' : `Gap ahead ${ahead.toFixed(1)} m`} · house ${WIDTH.toFixed(1)} m`)
      gap.dataset.fit = ahead < FITS ? 'no' : ahead < ROOMY ? 'tight' : 'yes'
    }
    const fitting = this.$('.card.fit')
    fitting.hidden = !near
    if (near) {
      const degrees = Math.round(Math.abs(fit!.skew) * 180 / Math.PI)
      this.text('.fit', fit!.good ? 'Lined up. Hold it there' : `${fit!.off.toFixed(1)} m off · ${degrees}° skew`)
      fitting.classList.toggle('good', fit!.good)
    }
    this.$('.hud .move').hidden = !shift.sign
    const [c, r] = tileAt(v.position.x, v.position.z), street = streetAt(c, r)
    if (street !== this.street) { this.street = street; this.$('.sign').innerHTML = street && `<b>${street}</b>` }
    // The little map, a few times a second.
    const now = performance.now()
    if (now - this.drawn < 90) return
    this.drawn = now
    const mini = this.$<HTMLButtonElement>('.mini')
    chart(mini.querySelector('canvas')!, 6, false, shift)
  }
}
