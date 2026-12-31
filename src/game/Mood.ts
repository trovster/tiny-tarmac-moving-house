import type { Mood } from '../world/Light'
import type { Weather } from '../world/Scenery'
import type { ShiftId } from './Shift'

/** The time of day and the weather for each shift. */
export const MOODS: Record<ShiftId, { light: Mood; weather: Weather }> = {
  settee: { light: { sun: 0xffd9a0, power: 2.7, from: [0.85, 0.8, -0.3], sky: 0xc4ccee, earth: 0x8a7468, fill: 1.35, back: 0xd9b58e, glow: 0, haze: 0xf5b870, sea: [0x1f5a80, 0x3f8ea0] }, weather: { kind: 'none', falling: 0 } },
  gulch: { light: { sun: 0xfff2dc, power: 2.9, from: [0.25, 1.5, -0.2], sky: 0xbfdcff, earth: 0xc9a878, fill: 1.3, back: 0xead2a4, glow: 0, haze: 0xffd890, sea: [0x1c6c9a, 0x4fb0b0] }, weather: { kind: 'none', falling: 0 } },
  woods: { light: { sun: 0xc0c4e8, power: 1.5, from: [-0.8, 0.8, -0.4], sky: 0x9aaad4, earth: 0x5c6c74, fill: 2.05, back: 0x39465e, glow: 0.65, haze: 0x223050, sea: [0x18344a, 0x2c5864] }, weather: { kind: 'rain', falling: 0.7 } },
  tide: { light: { sun: 0xfff0d8, power: 1.8, from: [0.9, 0.6, 0.2], sky: 0xd4e4ee, earth: 0x8c9498, fill: 1.8, back: 0xc4d2d8, glow: 0, haze: 0xdce8ec, sea: [0x40687c, 0x78a4a8] }, weather: { kind: 'none', falling: 0 } },
  christmas: { light: { sun: 0xa8c0ff, power: 0.9, from: [0.5, 1.1, -0.5], sky: 0x7c94dc, earth: 0x44507c, fill: 1.3, back: 0x22305e, glow: 1, haze: 0x182450, sea: [0x14284a, 0x2a5070] }, weather: { kind: 'snow', falling: 0.55, festive: true } },
}
