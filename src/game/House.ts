/** What can come off the house, what it costs, and which part a knock takes. Front door to the house's right, the truck at its front end. */
export const PARTS = {
  chimney: { cost: 200, why: 'The chimney' }, gutterL: { cost: 60, why: 'A gutter' }, gutterR: { cost: 60, why: 'The other gutter' },
  boxF: { cost: 25, why: 'A window box' }, boxB: { cost: 25, why: 'Another window box' }, door: { cost: 90, why: 'The front door' },
  porch: { cost: 70, why: 'The porch' }, skylight: { cost: 120, why: 'The skylight' }, tilesL: { cost: 40, why: 'Roof tiles' }, tilesR: { cost: 40, why: 'More roof tiles' },
} as const
export type Part = keyof typeof PARTS
/** Lose this many and it isn't a house any more. */
export const SHED = 6

const RIGHT: Part[] = ['gutterR', 'boxF', 'boxB', 'door', 'porch', 'tilesR', 'skylight', 'chimney']
const LEFT: Part[] = ['gutterL', 'tilesL', 'chimney', 'skylight', 'gutterR', 'porch']
/** x: to the house's left; z: towards the truck. `high`: boughs and lamp arms, which catch the roof. */
export function partAt(x: number, z: number, high: boolean, broken: ReadonlySet<Part>): Part | undefined {
  const side = x > 0 ? LEFT : RIGHT
  const order: Part[] = high ? [x > 0 ? 'tilesL' : 'tilesR', 'chimney', x > 0 ? 'gutterL' : 'gutterR']
    : Math.abs(x) < 2.2 ? z < 0 ? ['chimney', 'tilesL', 'gutterL', 'gutterR'] : ['skylight', 'tilesR', 'gutterR', 'gutterL']
    : z > 0 ? side : [...side.slice(0, 1), ...side.slice(1).reverse()]
  return [...order, ...side, ...RIGHT, ...LEFT].find(p => !broken.has(p))
}
