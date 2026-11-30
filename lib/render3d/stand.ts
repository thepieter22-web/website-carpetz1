/**
 * Render van een beursstand met het beurstapijt van de klant in een beurshal:
 * gepolijste hallenvloer, gangtapijt, witte standwanden met aluminium staanders en spots,
 * een statafel met krukken, buurstanden en meer stands die in de waas van de hal verdwijnen.
 */
import { THREE, addNoise, addTo, canvasTexture, carpetMesh, createStage, finish, loadPileTextures, OUT_H, OUT_W, softKeyLight, stoneMaterial } from './common'
import type { StandType } from '@/lib/stand-scene'

const WALL_H = 2.5
const WALL_T = 0.06
const HAZE = '#c9c6c0'

const aluminium = () => new THREE.MeshStandardMaterial({ color: '#c9ccd0', metalness: 1, roughness: 0.35 })

/** Wand langs x (axis 'x') of z, van a0 tot a1, op positie `at` (z resp. x). Met staanders om de meter en bovenrail. */
function wall(scene: THREE.Scene, axis: 'x' | 'z', a0: number, a1: number, at: number, color: string, alu: THREE.Material) {
  const len = a1 - a0
  const panel = new THREE.Mesh(
    axis === 'x' ? new THREE.BoxGeometry(len, WALL_H, WALL_T) : new THREE.BoxGeometry(WALL_T, WALL_H, len),
    new THREE.MeshStandardMaterial({ color, roughness: 0.75 }),
  )
  const mid = (a0 + a1) / 2
  panel.position.set(axis === 'x' ? mid : at, WALL_H / 2, axis === 'x' ? at : mid)
  addTo(scene, panel)
  const rail = new THREE.Mesh(axis === 'x' ? new THREE.BoxGeometry(len, 0.05, 0.08) : new THREE.BoxGeometry(0.08, 0.05, len), alu)
  rail.position.set(panel.position.x, WALL_H + 0.02, panel.position.z)
  addTo(scene, rail)
  const n = Math.max(1, Math.round(len))
  for (let i = 0; i <= n; i++) {
    const a = a0 + (len * i) / n
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, WALL_H + 0.04, 16), alu)
    post.position.set(axis === 'x' ? a : at, (WALL_H + 0.04) / 2, axis === 'x' ? at : a)
    addTo(scene, post)
  }
}

/** Spot op een arm boven op de achterwand, gericht schuin naar beneden de stand in. */
function armSpot(scene: THREE.Scene, x: number, zWall: number, castShadow: boolean, shadowSize: number) {
  const dark = new THREE.MeshStandardMaterial({ color: '#1b1b1b', metalness: 0.6, roughness: 0.4 })
  const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.5, 12), dark)
  arm.rotation.x = Math.PI / 2
  arm.position.set(x, WALL_H + 0.06, zWall + 0.25)
  const head = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.06, 0.15, 24), dark)
  head.rotation.x = 0.55 // open kant schuin naar beneden en naar voren
  head.position.set(x, WALL_H + 0.01, zWall + 0.52)
  addTo(scene, arm, false)
  addTo(scene, head, false)
  const spot = new THREE.SpotLight('#fff1dc', 5, 7, 0.6, 0.9, 1.5)
  spot.position.set(x, WALL_H - 0.05, zWall + 0.56)
  spot.target.position.set(x, 0, zWall + 2.2)
  spot.castShadow = castShadow
  spot.shadow.mapSize.set(shadowSize / 2, shadowSize / 2)
  spot.shadow.bias = -0.0004
  scene.add(spot, spot.target)
}

/** Statafel met twee barkrukken. */
function tableSet() {
  const g = new THREE.Group()
  const white = new THREE.MeshStandardMaterial({ color: '#f4f2ee', roughness: 0.4 })
  const oak = new THREE.MeshStandardMaterial({ color: '#b98d5f', roughness: 0.55 })
  const black = new THREE.MeshStandardMaterial({ color: '#1a1a1a', roughness: 0.4, metalness: 0.5 })
  const table = new THREE.Mesh(
    new THREE.LatheGeometry([[0, 0], [0.3, 0], [0.3, 0.02], [0.04, 0.04], [0.035, 1.05], [0.36, 1.06], [0.36, 1.1], [0, 1.1]].map(([r, y]) => new THREE.Vector2(r, y)), 48),
    white,
  )
  g.add(table)
  for (const a of [0.6, 2.4]) {
    const stool = new THREE.Group()
    const seat = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.17, 0.05, 32), oak)
    seat.position.y = 0.76
    stool.add(seat)
    for (let k = 0; k < 4; k++) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.014, 0.78, 8), black)
      const ang = (k / 4) * Math.PI * 2 + Math.PI / 4
      leg.position.set(Math.cos(ang) * 0.12, 0.38, Math.sin(ang) * 0.12)
      leg.rotation.set(Math.sin(ang) * 0.12, 0, -Math.cos(ang) * 0.12)
      stool.add(leg)
    }
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.008, 8, 32), black)
    ring.rotation.x = Math.PI / 2
    ring.position.y = 0.3
    stool.add(ring)
    stool.position.set(Math.cos(a) * 0.55, 0, Math.sin(a) * 0.55)
    g.add(stool)
  }
  return g
}

/** Eenvoudige stand op afstand (vloer + twee wanden in een kleur), als achtergrond. */
function distantBooth(scene: THREE.Scene, x: number, z: number, w: number, d: number, color: string, floor: string) {
  const f = new THREE.Mesh(new THREE.BoxGeometry(w, 0.01, d), new THREE.MeshStandardMaterial({ color: floor, roughness: 0.95 }))
  f.position.set(x, 0.005, z)
  addTo(scene, f, false)
  const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.7 })
  const back = new THREE.Mesh(new THREE.BoxGeometry(w, WALL_H, WALL_T), mat)
  back.position.set(x, WALL_H / 2, z - d / 2)
  const side = new THREE.Mesh(new THREE.BoxGeometry(WALL_T, WALL_H, d), mat)
  side.position.set(x - w / 2, WALL_H / 2, z)
  addTo(scene, back)
  addTo(scene, side)
  const alu = aluminium()
  const rail = new THREE.Mesh(new THREE.BoxGeometry(w, 0.05, 0.08), alu)
  rail.position.set(x, WALL_H + 0.02, z - d / 2)
  addTo(scene, rail)
  const graphic = new THREE.Mesh(
    new THREE.PlaneGeometry(w * 0.55, WALL_H * 0.42),
    new THREE.MeshStandardMaterial({ color: new THREE.Color(color).offsetHSL(0, -0.1, 0.25), roughness: 0.6 }),
  )
  graphic.position.set(x + w * 0.08, WALL_H * 0.6, z - d / 2 + WALL_T / 2 + 0.002)
  addTo(scene, graphic, false)
}

export async function renderStandPhoto({
  design,
  widthM: W,
  depthM: D,
  type,
  edgeHex,
}: {
  design: HTMLCanvasElement
  widthM: number
  depthM: number
  type: StandType
  edgeHex: string
}): Promise<HTMLCanvasElement> {
  const pile = await loadPileTextures()
  const stage = createStage(HAZE, 0.9)
  const { scene, shadowSize } = stage
  // Waas van de grote hal: verre stands vervagen.
  scene.fog = new THREE.Fog(HAZE, 16 + Math.max(W, D), 48 + Math.max(W, D) * 1.5)

  // Hallenvloer (gepolijst beton) en gangtapijt rond de stand
  const hall = addTo(scene, new THREE.Mesh(new THREE.PlaneGeometry(160, 160), stoneMaterial('#8d8b87', 4, 160, 0.25)), false)
  hall.rotation.x = -Math.PI / 2
  const aisleMat = new THREE.MeshStandardMaterial({
    map: canvasTexture(256, 256, (ctx, w, h) => {
      ctx.fillStyle = '#525862'
      ctx.fillRect(0, 0, w, h)
      addNoise(ctx, w, h, 26)
    }, [30, 30]),
    roughness: 1,
  })
  const AISLE = 3
  const strip = (xa: number, xb: number, za: number, zb: number) => {
    const m = addTo(scene, new THREE.Mesh(new THREE.BoxGeometry(xb - xa, 0.006, zb - za), aisleMat), false)
    m.position.set((xa + xb) / 2, 0.003, (za + zb) / 2)
  }
  strip(-W / 2 - 30, W / 2 + 30, D / 2 + 0.02, D / 2 + AISLE) // gangpad voor de stand
  if (type !== 'row') strip(W / 2 + 0.02, W / 2 + AISLE, -D / 2 - 30, D / 2 + 0.02) // open zijkant rechts
  if (type === 'island') {
    strip(-W / 2 - AISLE, -W / 2 - 0.02, -D / 2 - 30, D / 2 + 0.02)
    strip(-W / 2 - 0.02, W / 2 + 0.02, -D / 2 - AISLE, -D / 2 - 0.02)
  }

  // Het beurstapijt van de klant
  addTo(scene, carpetMesh(design, W, D, pile, edgeHex), false)

  // Standwanden
  const alu = aluminium()
  const x0 = -W / 2
  const x1 = W / 2
  const z0 = -D / 2
  const z1 = D / 2
  if (type !== 'island') {
    wall(scene, 'x', x0 - WALL_T, type === 'row' ? x1 + WALL_T : x1, z0 - WALL_T / 2, '#f3f1ed', alu)
    wall(scene, 'z', z0, z1, x0 - WALL_T / 2, '#f3f1ed', alu)
    if (type === 'row') wall(scene, 'z', z0, z1, x1 + WALL_T / 2, '#f3f1ed', alu)
    // Spots op de achterwand
    const spots = Math.max(2, Math.round(W / 1.5))
    for (let i = 0; i < spots; i++) armSpot(scene, x0 + (W * (i + 0.5)) / spots, z0, i < 3, shadowSize)

    // Buurstanden naast de gesloten zijkant(en)
    const nb = (side: -1 | 1, color: string) => {
      const nx = side * (W / 2 + WALL_T + 1.75)
      const f = new THREE.Mesh(new THREE.BoxGeometry(3.5, 0.01, D), new THREE.MeshStandardMaterial({ color: '#2c3038', roughness: 0.95 }))
      f.position.set(nx, 0.006, 0)
      addTo(scene, f, false)
      wall(scene, 'x', nx - 1.75, nx + 1.75, z0 - WALL_T / 2, color, alu)
      wall(scene, 'z', z0, z1, nx + side * 1.75, color, alu)
    }
    nb(-1, '#1f3550')
    if (type === 'row') nb(1, '#b8a58a')
  }

  // Statafel met krukken achteraan in de stand (niet op het midden van het ontwerp)
  if (W >= 3 && D >= 2.5) addTo(scene, tableSet()).position.set(x1 - Math.min(1.1, W * 0.22), 0, z0 + Math.min(1.0, D * 0.3))

  // Verder in de hal: rijen stands die in de waas verdwijnen
  const colors = ['#e8e4dc', '#2d4a6b', '#c9b38f', '#efefef', '#7a2e2e', '#3d5f4a']
  let c = 0
  for (const zz of [z0 - 7, z0 - 13]) {
    for (let xx = -24; xx <= 24; xx += 4.5) distantBooth(scene, xx, zz, 4, 3, colors[c++ % colors.length], '#33363c')
  }
  for (let zz = z1 + 2; zz >= z0 - 3; zz -= 4.5) distantBooth(scene, x1 + 6.5, zz, 3.5, 3.5, colors[c++ % colors.length], '#33363c')

  // Licht: hal-verlichting van boven + zachte vulling
  scene.add(new THREE.HemisphereLight('#f1f3f6', '#6b665e', 0.65))
  softKeyLight(scene, shadowSize, [5, 12, 8], 1.1, Math.max(10, Math.max(W, D) * 1.3))

  // Camera schuin vooraan vanuit het gangpad, iets boven ooghoogte
  const size = Math.hypot(W, D)
  const camera = new THREE.PerspectiveCamera(40, OUT_W / OUT_H, 0.05, 300)
  camera.position.set(W * 0.35 + size * 0.45 + 1.6, 2.4 + size * 0.22, D / 2 + size * 0.75 + 2.4)
  camera.lookAt(-W * 0.05, 0.7, -D * 0.12)

  return finish(stage, camera)
}
