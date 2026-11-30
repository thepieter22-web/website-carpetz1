/**
 * 3D-blokken rond de standvloer in de ontwerper: de wanden van de stand (de render staat in lib/render3d).
 * Alles in meter; de standvloer ligt gecentreerd rond (0, 0, 0), achteraan = -z, voorkant = +z.
 * Kleuren in lineaire RGB (0–1), zoals glTF verwacht.
 */

export type StandType = 'corner' | 'row' | 'island'

type Vec3 = [number, number, number]
export type SceneBox = { min: Vec3; max: Vec3; color: Vec3 }

export const WALL_HEIGHT_M = 2.5
const WALL_THICKNESS_M = 0.08
// Lichtgrijze panelen: steken af tegen de achtergrond, het tapijt blijft de blikvanger.
const WALL_COLOR: Vec3 = [0.6, 0.6, 0.58]
// Aluminium frame zoals bij een standbouwsysteem: bovenrail en staanders om de ± 1 m.
const PROFILE_COLOR: Vec3 = [0.22, 0.23, 0.25]
const PROFILE_M = 0.04
const PANEL_M = 1

/** Eén wand met bovenrail en staanders; `axis` = richting waarin de wand loopt. */
function wallWithFrame(min: Vec3, max: Vec3, axis: 'x' | 'z', color: Vec3 = WALL_COLOR): SceneBox[] {
  const boxes: SceneBox[] = [{ min, max, color }]
  const p = PROFILE_M
  const h = max[1]
  // Profielen steken aan beide kanten iets uit, zodat ze vanaf elke kant zichtbaar zijn.
  const [a0, a1] = axis === 'x' ? [min[0], max[0]] : [min[2], max[2]]
  const [b0, b1] = axis === 'x' ? [min[2] - 0.012, max[2] + 0.012] : [min[0] - 0.012, max[0] + 0.012]
  const box = (from: number, to: number, y0: number, y1: number): SceneBox =>
    axis === 'x'
      ? { min: [from, y0, b0], max: [to, y1, b1], color: PROFILE_COLOR }
      : { min: [b0, y0, from], max: [b1, y1, to], color: PROFILE_COLOR }
  boxes.push(box(a0, a1, h - p, h + 0.01))
  const panels = Math.max(1, Math.round((a1 - a0) / PANEL_M))
  for (let i = 0; i <= panels; i++) {
    const at = a0 + ((a1 - a0) * i) / panels
    boxes.push(box(Math.max(a0, at - p / 2), Math.min(a1, at + p / 2), 0, h))
  }
  return boxes
}

/** Wanden van de stand zelf. */
export function standWalls(type: StandType, w: number, d: number): SceneBox[] {
  if (type === 'island') return []
  const t = WALL_THICKNESS_M
  const h = WALL_HEIGHT_M
  const [x0, x1, z0, z1] = [-w / 2, w / 2, -d / 2, d / 2]
  const boxes = [
    ...wallWithFrame([x0 - t, 0, z0 - t], [type === 'row' ? x1 + t : x1, h, z0], 'x'),
    ...wallWithFrame([x0 - t, 0, z0], [x0, h, z1], 'z'),
  ]
  if (type === 'row') boxes.push(...wallWithFrame([x1, 0, z0], [x1 + t, h, z1], 'z'))
  return boxes
}
