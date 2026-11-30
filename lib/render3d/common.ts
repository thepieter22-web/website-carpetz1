/**
 * Gedeelde bouwstenen voor de fotorealistische renders (three.js, enkel in de browser).
 * Wordt pas geladen wanneer de klant op "Maak je render" klikt.
 */
import * as THREE from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js'
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js'

export { THREE }

export const OUT_W = 1600
export const OUT_H = 1000

/** Renderer met zachte schaduwen en kleurtrouwe tonemapping (het ontwerp van de klant moet kloppen). */
export function createStage(background: string, exposure = 0.85) {
  const canvas = document.createElement('canvas')
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true })
  // Supersampling: groter renderen en verkleinen geeft gladde randen. Kleinere toestellen: zonder.
  const ss = renderer.capabilities.maxTextureSize >= 4096 && !window.matchMedia('(pointer: coarse)').matches ? 2 : 1
  renderer.setPixelRatio(1)
  renderer.setSize(OUT_W * ss, OUT_H * ss, false)
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFSoftShadowMap
  renderer.toneMapping = THREE.NeutralToneMapping
  renderer.toneMappingExposure = exposure
  renderer.outputColorSpace = THREE.SRGBColorSpace

  const scene = new THREE.Scene()
  scene.background = new THREE.Color(background)
  const pmrem = new THREE.PMREMGenerator(renderer)
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture
  scene.environmentIntensity = 0.3
  pmrem.dispose()

  return { renderer, scene, ss, shadowSize: ss === 2 ? 4096 : 2048 }
}

/** Beeld maken (met een lichte gloed rond lampen), verkleinen en als canvas teruggeven. Ruimt alles op. */
export function finish(stage: ReturnType<typeof createStage>, camera: THREE.PerspectiveCamera): HTMLCanvasElement {
  const { renderer, scene, ss } = stage
  const composer = new EffectComposer(renderer)
  composer.setSize(OUT_W * ss, OUT_H * ss)
  composer.addPass(new RenderPass(scene, camera))
  // Gloed enkel rond echte lichtbronnen (lampen, kaarsen), niet op een wit ontwerp onder een spot.
  composer.addPass(new UnrealBloomPass(new THREE.Vector2(OUT_W * ss, OUT_H * ss), 0.16, 0.35, 1.6))
  composer.addPass(new OutputPass())
  composer.render()

  const out = document.createElement('canvas')
  out.width = OUT_W
  out.height = OUT_H
  const ctx = out.getContext('2d')!
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(renderer.domElement, 0, 0, OUT_W, OUT_H)

  // Opruimen: geometrie, materialen, texturen en de WebGL-context.
  scene.traverse((obj) => {
    const mesh = obj as THREE.Mesh
    mesh.geometry?.dispose()
    const mats = Array.isArray(mesh.material) ? mesh.material : mesh.material ? [mesh.material] : []
    for (const m of mats) {
      for (const value of Object.values(m)) if (value instanceof THREE.Texture) value.dispose()
      m.dispose()
    }
  })
  composer.dispose()
  renderer.dispose()
  renderer.forceContextLoss()
  return out
}

export function addTo(scene: THREE.Scene, mesh: THREE.Object3D, castShadow = true) {
  mesh.traverse((o) => {
    o.castShadow = castShadow
    o.receiveShadow = true
  })
  scene.add(mesh)
  return mesh
}

/** Textuur getekend op een canvas (herhaalbaar). */
export function canvasTexture(
  w: number,
  h: number,
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
  repeat: [number, number] = [1, 1],
) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  draw(c.getContext('2d')!, w, h)
  const t = new THREE.CanvasTexture(c)
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.repeat.set(...repeat)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  return t
}

export function addNoise(ctx: CanvasRenderingContext2D, w: number, h: number, amount: number) {
  const img = ctx.getImageData(0, 0, w, h)
  for (let i = 0; i < img.data.length; i += 4) {
    const n = (Math.random() - 0.5) * amount
    img.data[i] += n
    img.data[i + 1] += n
    img.data[i + 2] += n
  }
  ctx.putImageData(img, 0, 0)
}

/** Gepolijste natuursteen/beton in tegels of platen (`tileM`). */
export function stoneMaterial(base: string, tileM: number, sizeM: number, joint = 0.6) {
  const map = canvasTexture(1024, 1024, (ctx, w, h) => {
    ctx.fillStyle = base
    ctx.fillRect(0, 0, w, h)
    for (let i = 0; i < 2500; i++) {
      const v = 60 + Math.random() * 90
      ctx.fillStyle = `rgba(${v},${v * 0.92},${v * 0.84},${Math.random() * 0.12})`
      const r = Math.random() * 18
      ctx.beginPath()
      ctx.ellipse(Math.random() * w, Math.random() * h, r, r * 0.4, Math.random() * 3, 0, Math.PI * 2)
      ctx.fill()
    }
    addNoise(ctx, w, h, 10)
    if (joint > 0) {
      ctx.strokeStyle = `rgba(40,36,32,${joint})`
      ctx.lineWidth = 3
      ctx.strokeRect(0, 0, w, h)
    }
  }, [sizeM / tileM, sizeM / tileM])
  return new THREE.MeshPhysicalMaterial({ map, roughness: 0.3, clearcoat: 0.35, clearcoatRoughness: 0.2 })
}

export type PileTextures = { normal: THREE.Texture }

export async function loadPileTextures(): Promise<PileTextures> {
  const normal = await new THREE.TextureLoader().loadAsync('/textures/carpet-pile-normal.jpg')
  return { normal }
}

/**
 * Het tapijt van de klant: het ontwerp (canvas uit de ontwerper, met poolstructuur erin) bovenop,
 * reliëf van echte lussen en een fluwelen glans; zijkanten in de gemiddelde kleur, iets donkerder.
 * Ligt gecentreerd; breedte langs x, lengte/diepte langs z; onderkant van het ontwerp = +z (voorkant).
 */
export function carpetMesh(design: HTMLCanvasElement, widthM: number, depthM: number, pile: PileTextures, edgeHex: string, thicknessM = 0.012) {
  const map = new THREE.CanvasTexture(design)
  map.colorSpace = THREE.SRGBColorSpace
  map.anisotropy = 16
  const normal = pile.normal.clone()
  normal.needsUpdate = true
  normal.wrapS = normal.wrapT = THREE.RepeatWrapping
  normal.repeat.set(widthM / 0.2, depthM / 0.2)
  const edge = new THREE.Color(edgeHex)
  const top = new THREE.MeshPhysicalMaterial({
    map,
    normalMap: normal,
    normalScale: new THREE.Vector2(1.4, 1.4),
    roughness: 0.92,
    sheen: 0.8,
    sheenRoughness: 0.45,
    sheenColor: edge.clone().lerp(new THREE.Color('#ffffff'), 0.25),
  })
  const side = new THREE.MeshStandardMaterial({ color: edge.clone().multiplyScalar(0.55), roughness: 0.95 })
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(widthM, thicknessM, depthM), [side, side, top, side, side, side])
  mesh.position.y = thicknessM / 2
  mesh.receiveShadow = true
  return mesh
}

export const brass = () => new THREE.MeshPhysicalMaterial({ color: '#c8a15a', metalness: 1, roughness: 0.2, clearcoat: 0.3 })
export const blackMetal = () => new THREE.MeshStandardMaterial({ color: '#141414', roughness: 0.35, metalness: 0.8 })
export const glow = (hex: string, intensity: number) => new THREE.MeshStandardMaterial({ color: '#000', emissive: hex, emissiveIntensity: intensity })

/** Messing afzetpaal (gedraaid profiel). */
export function stanchionGeometry() {
  const profile: [number, number][] = [
    [0, 0], [0.165, 0], [0.17, 0.008], [0.165, 0.02], [0.12, 0.035], [0.05, 0.05], [0.028, 0.075],
    [0.025, 0.88], [0.034, 0.9], [0.042, 0.93], [0.04, 0.955], [0.03, 0.97], [0.012, 0.98], [0, 0.982],
  ]
  return new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), 64)
}

/** Fluwelen koord dat doorhangt tussen twee punten. */
export function ropeMesh(a: THREE.Vector3, b: THREE.Vector3, material: THREE.Material, sag = 0.14) {
  const pts = Array.from({ length: 24 }, (_, k) => {
    const t = k / 23
    const p = a.clone().lerp(b, t)
    p.y -= Math.sin(t * Math.PI) * sag
    return p
  })
  return new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 64, 0.019, 16, false), material)
}

export const velvet = () =>
  new THREE.MeshPhysicalMaterial({ color: '#5a0710', roughness: 0.85, sheen: 1, sheenColor: new THREE.Color('#ff4b5c'), sheenRoughness: 0.4 })

/** Buxusbol: duizenden blaadjes rond een donkere kern. */
export function boxwood(radius: number) {
  const group = new THREE.Group()
  const core = new THREE.Mesh(new THREE.SphereGeometry(radius * 0.93, 48, 32), new THREE.MeshStandardMaterial({ color: '#16290f', roughness: 1 }))
  const count = Math.round(5200 * (radius / 0.36) ** 2)
  const leaves = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.03, 0.018), new THREE.MeshStandardMaterial({ roughness: 0.7, side: THREE.DoubleSide }), count)
  const m = new THREE.Matrix4()
  const q = new THREE.Quaternion()
  const dir = new THREE.Vector3()
  const pos = new THREE.Vector3()
  const scl = new THREE.Vector3()
  const col = new THREE.Color()
  const up = new THREE.Vector3(0, 0, 1)
  for (let i = 0; i < count; i++) {
    dir.set(Math.random() * 2 - 1, Math.random() * 2 - 1, Math.random() * 2 - 1).normalize()
    pos.copy(dir).multiplyScalar(radius * (0.94 + Math.random() * 0.08))
    const tilt = new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(1.2)
    q.setFromUnitVectors(up, dir.clone().add(tilt).normalize())
    const s = 0.8 + Math.random() * 0.6
    scl.set(s, s, s)
    m.compose(pos, q, scl)
    leaves.setMatrixAt(i, m)
    col.setHSL(0.27 + Math.random() * 0.05, 0.45 + Math.random() * 0.2, 0.16 + Math.random() * 0.12)
    leaves.setColorAt(i, col)
  }
  group.add(core, leaves)
  return group
}

/** Ronde plantenbak met buxusbol. */
export function planter() {
  const g = new THREE.Group()
  const pot = new THREE.Mesh(
    new THREE.LatheGeometry([[0.2, 0], [0.27, 0.62], [0.29, 0.64], [0.29, 0.66], [0, 0.66]].map(([r, y]) => new THREE.Vector2(r, y)), 48),
    new THREE.MeshStandardMaterial({ color: '#2b2b2c', roughness: 0.55, metalness: 0.1 }),
  )
  const ball = boxwood(0.36)
  ball.position.y = 0.98
  g.add(pot, ball)
  return g
}

/** Lantaarn met brandende kaars (met eigen lichtje). */
export function lantern() {
  const g = new THREE.Group()
  const metal = blackMetal()
  const lw = 0.26
  const lh = 0.5
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.018, lh, 0.018), metal)
    bar.position.set((x * lw) / 2, lh / 2, (z * lw) / 2)
    g.add(bar)
  }
  const lid = new THREE.Mesh(new THREE.ConeGeometry(lw * 0.78, 0.12, 4), metal)
  lid.rotation.y = Math.PI / 4
  lid.position.y = lh + 0.06
  const base = new THREE.Mesh(new THREE.BoxGeometry(lw + 0.03, 0.03, lw + 0.03), metal)
  base.position.y = 0.015
  const candle = new THREE.Mesh(
    new THREE.CylinderGeometry(0.045, 0.045, 0.18, 24),
    new THREE.MeshStandardMaterial({ color: '#f3ead8', emissive: '#ffb860', emissiveIntensity: 0.6, roughness: 0.6 }),
  )
  candle.position.y = 0.12
  const flame = new THREE.Mesh(new THREE.SphereGeometry(0.018, 16, 12), glow('#ffc96b', 5))
  flame.scale.y = 1.8
  flame.position.y = 0.24
  const light = new THREE.PointLight('#ffb35c', 0.9, 2.2, 2)
  light.position.y = 0.26
  g.add(lid, base, candle, flame, light)
  return g
}

export function softKeyLight(scene: THREE.Scene, shadowSize: number, position: [number, number, number], intensity: number, extent: number) {
  const key = new THREE.DirectionalLight('#fff3e2', intensity)
  key.position.set(...position)
  key.castShadow = true
  key.shadow.mapSize.set(shadowSize, shadowSize)
  key.shadow.camera.left = -extent
  key.shadow.camera.right = extent
  key.shadow.camera.top = extent
  key.shadow.camera.bottom = -extent
  key.shadow.camera.far = 60
  key.shadow.radius = 4
  key.shadow.bias = -0.0003
  scene.add(key)
  return key
}
