/**
 * Render van een event loper aan een eventingang: gevel in natuursteen, luifel met spots,
 * open glazen deuren naar een warm verlicht interieur, messing paaltjes met fluwelen koorden,
 * buxusbollen en lantaarns. Camera op ooghoogte, zoals een gast die aankomt.
 */
import {
  THREE,
  addNoise,
  addTo,
  blackMetal,
  brass,
  canvasTexture,
  carpetMesh,
  createStage,
  finish,
  glow,
  lantern,
  loadPileTextures,
  OUT_H,
  OUT_W,
  planter,
  ropeMesh,
  softKeyLight,
  stanchionGeometry,
  stoneMaterial,
  velvet,
} from './common'

export async function renderRunnerPhoto({
  design,
  widthM: W,
  lengthM: L,
  edgeHex,
}: {
  design: HTMLCanvasElement
  widthM: number
  lengthM: number
  edgeHex: string
}): Promise<HTMLCanvasElement> {
  const pile = await loadPileTextures()
  const stage = createStage('#2a2622')
  const { scene, shadowSize } = stage

  // Vloer en loper
  const floor = addTo(scene, new THREE.Mesh(new THREE.PlaneGeometry(60, 60), stoneMaterial('#7d776f', 0.8, 60)), false)
  floor.rotation.x = -Math.PI / 2
  addTo(scene, carpetMesh(design, W, L, pile, edgeHex), false)

  // Gevel met diepe deuropening
  const doorZ = -L / 2 - 0.4
  const doorW = Math.max(2.2, W + 0.9)
  const doorH = 3.0
  const wallH = 7
  const depth = 0.45
  const halfWall = Math.max(12, L)
  const plaster = new THREE.MeshStandardMaterial({
    map: canvasTexture(512, 512, (ctx, w, h) => {
      ctx.fillStyle = '#c9bca9'
      ctx.fillRect(0, 0, w, h)
      for (let i = 0; i < 900; i++) {
        ctx.fillStyle = `rgba(${140 + Math.random() * 60},${125 + Math.random() * 50},${105 + Math.random() * 40},${Math.random() * 0.1})`
        ctx.fillRect(Math.random() * w, Math.random() * h, Math.random() * 40, Math.random() * 6)
      }
      addNoise(ctx, w, h, 12)
      ctx.strokeStyle = 'rgba(70,60,50,0.22)'
      ctx.lineWidth = 2
      ctx.strokeRect(0, 0, w, h)
    }, [(halfWall * 2) / 2.4, wallH / 1.2]),
    roughness: 0.95,
  })
  const wallPart = (x0: number, x1: number, y0: number, y1: number) => {
    const m = addTo(scene, new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, y1 - y0, depth), plaster))
    m.position.set((x0 + x1) / 2, (y0 + y1) / 2, doorZ - depth / 2)
  }
  wallPart(-halfWall, -doorW / 2, 0, wallH)
  wallPart(doorW / 2, halfWall, 0, wallH)
  wallPart(-doorW / 2, doorW / 2, doorH, wallH)
  const plinth = new THREE.MeshStandardMaterial({ color: '#3b3732', roughness: 0.6 })
  for (const [x0, x1] of [[-halfWall, -doorW / 2], [doorW / 2, halfWall]]) {
    const m = addTo(scene, new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, 0.12, 0.03), plinth))
    m.position.set((x0 + x1) / 2, 0.06, doorZ + 0.015)
  }

  // Zwart metalen kader en open glazen deuren
  const metal = blackMetal()
  const frameT = 0.08
  for (const x of [-doorW / 2 - frameT / 2, doorW / 2 + frameT / 2]) {
    addTo(scene, new THREE.Mesh(new THREE.BoxGeometry(frameT, doorH + frameT, 0.12), metal)).position.set(x, (doorH + frameT) / 2, doorZ + 0.02)
  }
  addTo(scene, new THREE.Mesh(new THREE.BoxGeometry(doorW + frameT * 2, frameT, 0.12), metal)).position.set(0, doorH + frameT / 2, doorZ + 0.02)
  const glass = new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.05, transmission: 0.9, thickness: 0.01, transparent: true, opacity: 0.35 })
  for (const side of [-1, 1]) {
    const leaf = new THREE.Group()
    const fw = doorW / 2 - 0.02
    const pane = new THREE.Mesh(new THREE.BoxGeometry(fw - 0.12, doorH - 0.16, 0.02), glass)
    pane.position.x = (-side * fw) / 2
    leaf.add(pane)
    for (const [w, h, x, y] of [
      [fw, 0.06, 0, (doorH - 0.04) / 2 - 0.03],
      [fw, 0.06, 0, -(doorH - 0.04) / 2 + 0.03],
      [0.06, doorH - 0.04, fw / 2 - 0.03, 0],
      [0.06, doorH - 0.04, -fw / 2 + 0.03, 0],
    ]) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.05), metal)
      bar.position.set((-side * fw) / 2 + x, y, 0)
      bar.castShadow = true
      leaf.add(bar)
    }
    leaf.position.set(side * (doorW / 2), doorH / 2, doorZ - depth + 0.03)
    leaf.rotation.y = side * -1.25
    scene.add(leaf)
  }

  // Warm verlicht interieur
  const inner = doorZ - depth
  const interiorFloor = addTo(scene, new THREE.Mesh(new THREE.PlaneGeometry(8, 6), new THREE.MeshStandardMaterial({ color: '#6b4a2f', roughness: 0.5 })), false)
  interiorFloor.rotation.x = -Math.PI / 2
  interiorFloor.position.set(0, 0.001, inner - 3)
  addTo(scene, new THREE.Mesh(new THREE.PlaneGeometry(8, 4), new THREE.MeshStandardMaterial({ color: '#7a5a3e', roughness: 0.9 })), false).position.set(0, 2, inner - 5.5)
  for (const [x, z] of [[-1.2, -2], [0.6, -3.2], [1.6, -1.6], [-0.4, -4], [-1.8, -3.6], [1.1, -4.6], [0, -2.4]]) {
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.09, 24, 16), glow('#ffcf8a', 3))
    bulb.position.set(x, 2.6, inner + z)
    scene.add(bulb)
  }
  const inside = new THREE.PointLight('#ffbf7a', 18, 10, 2)
  inside.position.set(0, 2.4, inner - 2.2)
  scene.add(inside)

  // Luifel met inbouwspots
  const canopyW = doorW + 1.4
  addTo(scene, new THREE.Mesh(new THREE.BoxGeometry(canopyW, 0.14, 1.4), new THREE.MeshStandardMaterial({ color: '#1d1c1b', roughness: 0.5, metalness: 0.4 }))).position.set(
    0,
    doorH + 0.45,
    doorZ + 0.7,
  )
  for (const x of [-canopyW / 3, 0, canopyW / 3]) {
    const disc = new THREE.Mesh(new THREE.CircleGeometry(0.06, 24), glow('#fff0d8', 4))
    disc.rotation.x = Math.PI / 2
    disc.position.set(x, doorH + 0.375, doorZ + 0.9)
    scene.add(disc)
    const spot = new THREE.SpotLight('#ffe2bd', 12, 9, 0.6, 0.9, 1.6)
    spot.position.set(x, doorH + 0.37, doorZ + 0.9)
    spot.target.position.set(x * 0.6, 0, doorZ + 2.4)
    spot.castShadow = true
    spot.shadow.mapSize.set(shadowSize / 2, shadowSize / 2)
    spot.shadow.bias = -0.0004
    scene.add(spot, spot.target)
  }
  // Wandlampen
  for (const side of [-1, 1]) {
    addTo(scene, new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 0.34, 32), new THREE.MeshStandardMaterial({ emissive: '#ffd9a0', emissiveIntensity: 1.6, color: '#222' }))).position.set(
      side * (doorW / 2 + 0.75),
      2.3,
      doorZ + 0.09,
    )
    const l = new THREE.PointLight('#ffcf90', 1.2, 3, 2)
    l.position.set(side * (doorW / 2 + 0.75), 2.3, doorZ + 0.3)
    scene.add(l)
  }

  // Buxus naast de deur
  for (const side of [-1, 1]) addTo(scene, planter()).position.set(side * (doorW / 2 + 0.65), 0, doorZ + 0.5)

  // Messing paaltjes met fluwelen koorden langs de loper
  const postGeo = stanchionGeometry()
  const brassMat = brass()
  const velvetMat = velvet()
  const px = W / 2 + 0.4
  const zStart = L / 2 - 0.25
  const zEnd = doorZ + 0.9
  const n = Math.max(2, Math.round((zStart - zEnd) / 1.7) + 1)
  const posts = Array.from({ length: n }, (_, i) => zStart - ((zStart - zEnd) * i) / (n - 1))
  for (const side of [-1, 1]) {
    posts.forEach((z, i) => {
      addTo(scene, new THREE.Mesh(postGeo, brassMat)).position.set(side * px, 0, z)
      const next = posts[i + 1]
      if (next !== undefined) {
        addTo(scene, ropeMesh(new THREE.Vector3(side * px, 0.925, z - 0.035), new THREE.Vector3(side * px, 0.925, next + 0.035), velvetMat))
      }
    })
  }

  // Lantaarns aan het begin
  for (const side of [-1, 1]) addTo(scene, lantern()).position.set(side * (px + 0.7), 0, L / 2 - 0.9)

  // Algemeen licht
  scene.add(new THREE.HemisphereLight('#e8eef8', '#6a5a48', 0.3))
  softKeyLight(scene, shadowSize, [-6, 9, 7], 0.9, Math.max(10, L * 0.7))

  // Camera op ooghoogte; verder naar achter bij een lange loper
  const camera = new THREE.PerspectiveCamera(40, OUT_W / OUT_H, 0.05, 200)
  camera.position.set(-0.75, 1.7 + Math.max(0, L - 8) * 0.06, L / 2 + 4.3)
  camera.lookAt(0.15, 1.0, doorZ + 0.5)

  return finish(stage, camera)
}
