import { ADDRESSES, at, COLS, numbersOn, DEPOT, regionAt, ROWS, STREETS, TILE } from './County'
import { open } from './World'

const GROUND = { town: '#d9cfbc', desert: '#e8c98a', forest: '#9dbd86', harbour: '#cfc6b4' }
export interface Spot { x: number; z: number; yaw: number }

/** The county on a canvas, `t` pixels to a tile. With names: every street and every house number, and none of them picked out. */
/** What a house job adds: how wide each road is, and where the house is and is going. */
export interface Move { gap(col: number, row: number): number; fits: number; roomy: number; house?: Spot; plot?: Spot }
export function drawChart(canvas: HTMLCanvasElement, t: number, names: boolean, truck?: Spot, move?: Move, goal?: { x: number; z: number }) {
  const c = canvas.getContext('2d')!, k = t / TILE
  for (let row = 0; row < ROWS; row++) for (let col = 0; col < COLS; col++) {
    const key = at(col, row)
    c.fillStyle = open(col, row) ? '#fffaf0' : key === '~' ? '#7fb6c9' : GROUND[regionAt(col, row)]
    c.fillRect(col * t, row * t, t + 0.5, t + 0.5)
    if (!move || !open(col, row)) continue
    const gap = move.gap(col, row)
    if (gap >= move.roomy) continue
    const no = gap < move.fits
    c.fillStyle = no ? '#d8362c' : '#ffb13d'
    c.fillRect(col * t, row * t, t + 0.5, t + 0.5)
    // Not by colour alone: a cross where it won't go.
    if (no) { c.strokeStyle = '#fff'; c.lineWidth = Math.max(1.5, t * 0.14); c.beginPath(); for (const [a, b] of [[0.25, 0.75], [0.75, 0.25]]) { c.moveTo((col + a) * t, (row + 0.25) * t); c.lineTo((col + b) * t, (row + 0.75) * t) } c.stroke() }
  }
  const dot = (col: number, row: number, r: number, colour: string) => { c.fillStyle = colour; c.beginPath(); c.arc((col + 0.5) * t, (row + 0.5) * t, r, 0, Math.PI * 2); c.fill() }
  c.textAlign = 'center'; c.textBaseline = 'middle'
  if (names) {
    c.font = `900 ${t * 0.66}px Barlow, sans-serif`
    for (const a of ADDRESSES) {
      c.fillStyle = '#fff'; c.fillRect(a.col * t + t * 0.04, a.row * t + t * 0.1, t * 0.92, t * 0.8)
      c.fillStyle = '#1d1e23'; c.fillText(String(a.number), (a.col + 0.5) * t, (a.row + 0.54) * t)
    }
    c.font = `italic 900 ${t * 0.7}px Barlow, sans-serif`
    for (const s of STREETS) {
      const along = s.row !== undefined, mid = (s.from + s.to) / 2
      c.save()
      c.translate(((along ? mid : s.col!) + 0.5) * t, ((along ? s.row! : mid) + 0.5) * t); if (!along) c.rotate(-Math.PI / 2)
      const text = numbersOn(s.name) ? `${s.name}, ${numbersOn(s.name)}` : s.name
      const wide = c.measureText(text).width + 8
      c.fillStyle = '#fffaf0'; c.fillRect(-wide / 2, -t * 0.42, wide, t * 0.84)
      c.fillStyle = '#7a4a2a'; c.fillText(text, 0, t * 0.04)
      c.restore()
    }
  }
  dot(DEPOT.col, DEPOT.row, t * (names ? 0.55 : 1.1), '#df3b30')
  if (names) { c.fillStyle = '#fff'; c.font = `900 ${t * 0.6}px Barlow, sans-serif`; c.fillText('D', (DEPOT.col + 0.5) * t, (DEPOT.row + 0.54) * t) }
  const flag = (x: number, z: number, colour: string) => {
    const u = x * k + t / 2, v = z * k + t / 2, r = Math.max(6, t * 0.6)
    c.fillStyle = colour; c.strokeStyle = '#1d1e23'; c.lineWidth = 2
    c.beginPath(); c.arc(u, v, r, 0, Math.PI * 2); c.fill(); c.stroke()
  }
  if (goal) flag(goal.x, goal.z, '#ffbe3d')
  const block = (p: Spot, colour: string) => { c.save(); c.translate(p.x * k + t / 2, p.z * k + t / 2); c.rotate(-p.yaw); const s = Math.max(10, t); c.fillStyle = colour; c.strokeStyle = '#1d1e23'; c.lineWidth = 2; c.beginPath(); c.moveTo(-s * 0.6, s * 0.7); c.lineTo(-s * 0.6, -s * 0.3); c.lineTo(0, -s * 0.85); c.lineTo(s * 0.6, -s * 0.3); c.lineTo(s * 0.6, s * 0.7); c.closePath(); c.fill(); c.stroke(); c.restore() }
  if (move?.plot) block({ ...move.plot, yaw: Math.PI }, '#ffbe3d')
  if (move?.house) block({ ...move.house, yaw: Math.PI }, '#f0e4cc')
  if (!truck) return
  c.save()
  c.translate(truck.x * k + t / 2, truck.z * k + t / 2); c.rotate(-truck.yaw)
  const s = Math.max(9, t * 0.8)
  c.fillStyle = '#2b5fd9'; c.strokeStyle = '#fff'; c.lineWidth = 2
  c.beginPath(); c.moveTo(0, s); c.lineTo(s * 0.7, -s * 0.7); c.lineTo(0, -s * 0.3); c.lineTo(-s * 0.7, -s * 0.7); c.closePath(); c.fill(); c.stroke()
  c.restore()
}
