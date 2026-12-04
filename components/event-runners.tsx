'use client'

import { useEffect, useRef } from 'react'

const DIR = '/images/hero-event/'
/** Breedte van de tekstkolom in de hero (max-w-xl) en zijmarge van de container (lg:px-8, max-w-7xl). */
const TEXT_W = 576
const PAD = 32
const CONTAINER = 1280
/** Rechterrand van de meest rechtse rol (wereld-x), komt tegen de rechterrand van de container. */
const RIGHT_X = 2.4
/** Verticaal beeldveld en camerapositie (t.o.v. het kijkpunt). */
const FOV = 30
const CAM_Y = 8.4
const CAM_DZ = 5.7
const LOOK_Z = 0.15

/**
 * Lopers van achter naar voor, met de originele motieven (90° gedraaid: x = lengte van de loper).
 * aspect: breedte/hoogte van het motiefbestand; across: deel van de motiefhoogte over de breedte van de loper
 * (bepaalt de schaal van het motief, afgestemd op de render).
 * width: breedte van de loper; z: diepte; end: x waar de rol stopt; roll: straal van de rol op het einde.
 */
const RUNNERS = [
  { texture: 'patroon-3.webp', aspect: 1.5, across: 0.34, width: 0.8, z: -1.75, end: 0.6, roll: 0.25 },
  { texture: 'patroon-4.webp', aspect: 1.426, across: 0.42, width: 1.1, z: -0.1, end: 2.0, roll: 0.33 },
  { texture: 'patroon-5.webp', aspect: 1.777, across: 0.62, width: 1.5, z: 1.75, end: 0.3, roll: 0.37 },
]

/** Dikte van het tapijt en straal van de kern van de rol. */
const THICK = 0.03
const CORE = 0.045
/** Punten in de lengte (genoeg voor een ronde spiraal). */
const SEGMENTS = 700
const DURATION = 2.2
const STAGGER = 0.28

/**
 * Achtergrond van de hero-slide "Event tapijt": drie lopers rollen in 3D na elkaar open (three.js).
 * Ze komen van onder de tekstkolom tevoorschijn (alsof ze eronder lagen) en rollen naar rechts. Elke loper is één strook: het afgerolde
 * deel ligt plat, de rest zit als spiraal rond de rol, die vooruit rolt en dunner wordt.
 * Alles links van de rechterrand van de tekst is onzichtbaar (korte vervaging), zodat de tekst vrij blijft.
 * Enkel vanaf lg (zoals de andere hero-beelden); "minder beweging": eindbeeld.
 */
export function EventRunners() {
  const holder = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const el = holder.current
    if (!el || !window.matchMedia('(min-width: 1024px)').matches) return
    let disposed = false
    let cleanup = () => {}

    import('three').then(async (THREE) => {
      // Eerst de patronen laden, zodat de lopers meteen met patroon uitrollen
      const loader = new THREE.TextureLoader()
      const textures = await Promise.all(RUNNERS.map((r) => loader.loadAsync(DIR + r.texture))).catch(() => null)
      if (disposed || !textures) {
        textures?.forEach((t) => t.dispose())
        return
      }
      const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches

      let renderer: InstanceType<typeof THREE.WebGLRenderer>
      try {
        renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true })
      } catch {
        textures.forEach((t) => t.dispose())
        return
      }
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
      renderer.outputColorSpace = THREE.SRGBColorSpace
      renderer.shadowMap.enabled = true
      renderer.shadowMap.type = THREE.PCFSoftShadowMap
      el.appendChild(renderer.domElement)

      const scene = new THREE.Scene()
      const camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 60)
      /** x: begin vervaging, y: einde vervaging (in toestelpixels), z: hoogte waaronder tapijt "plat" is. */
      const fade = { value: new THREE.Vector2(0, 1) }
      const halfHeight = Math.tan(((FOV / 2) * Math.PI) / 180) * Math.hypot(CAM_Y, CAM_DZ)

      /** Rechterrand van de tekstkolom (CSS-pixels), voor de vervaging en het vertrekpunt. */
      let textRight = 0
      /** Camera zo plaatsen dat de lopers rechts van de tekst eindigen; vervaging onder de tekst. */
      const layout = () => {
        const w = el.clientWidth
        const h = el.clientHeight
        if (!w || !h) return
        renderer.setSize(w, h)
        camera.aspect = w / h
        const halfW = halfHeight * camera.aspect
        const inner = Math.min(w, CONTAINER)
        const left = (w - inner) / 2 + PAD
        const target = (w + inner) / 2 - PAD - 24
        const k = w / 2 / halfW // pixels per wereldeenheid op de diepte van het kijkpunt
        const cx = RIGHT_X - (target - w / 2) / k
        camera.position.set(cx, CAM_Y, LOOK_Z + CAM_DZ)
        camera.lookAt(cx, 0, LOOK_Z)
        camera.updateProjectionMatrix()
        const ratio = renderer.getPixelRatio()
        textRight = left + TEXT_W
        fade.value.x = (textRight - 10) * ratio
        fade.value.y = (textRight + 70) * ratio
      }
      layout()
      /** Wereld-x die op diepte z samenvalt met schermpositie px (CSS-pixels). */
      const worldXAt = (px: number, z: number) => {
        const ndc = (px / el.clientWidth) * 2 - 1
        const a = new THREE.Vector3(0, 0, z).project(camera).x
        const b = new THREE.Vector3(1, 0, z).project(camera).x
        return (ndc - a) / (b - a)
      }

      scene.add(new THREE.HemisphereLight(0xffffff, 0xd9d2c8, 2.1))
      const sun = new THREE.DirectionalLight(0xffffff, 1.5)
      sun.position.set(-3, 8, 4)
      sun.castShadow = true
      sun.shadow.mapSize.set(2048, 2048)
      sun.shadow.camera.left = -6
      sun.shadow.camera.right = 6
      sun.shadow.camera.top = 6
      sun.shadow.camera.bottom = -6
      sun.shadow.radius = 6
      sun.shadow.bias = -0.0005
      scene.add(sun)

      const floor = new THREE.Mesh(new THREE.PlaneGeometry(30, 30), new THREE.ShadowMaterial({ opacity: 0.18 }))
      floor.rotation.x = -Math.PI / 2
      floor.receiveShadow = true
      scene.add(floor)

      // Snijkant: bovenaan pool in de kleur van het tapijt, onderaan de grijze rug, zodat de spiraal zichtbaar is
      const edgeCanvas = document.createElement('canvas')
      edgeCanvas.width = 2
      edgeCanvas.height = 16
      const ctx = edgeCanvas.getContext('2d')!
      ctx.fillStyle = '#7d1a1e'
      ctx.fillRect(0, 0, 2, 7)
      ctx.fillStyle = '#5d5853'
      ctx.fillRect(0, 7, 2, 7)
      ctx.fillStyle = '#2a2624'
      ctx.fillRect(0, 14, 2, 2)
      const edgeTexture = new THREE.CanvasTexture(edgeCanvas)
      edgeTexture.colorSpace = THREE.SRGBColorSpace
      /** Plat tapijt onder de tekst laten vervagen (in schermruimte); rollen blijven zichtbaar. */
      const withFade = <M extends InstanceType<typeof THREE.Material>>(material: M) => {
        material.transparent = true
        material.onBeforeCompile = (shader) => {
          shader.uniforms.uFade = fade
          shader.vertexShader = shader.vertexShader
            .replace('#include <common>', '#include <common>\nvarying float vWorldY;')
            .replace('#include <project_vertex>', '#include <project_vertex>\nvWorldY = (modelMatrix * vec4(transformed, 1.0)).y;')
          shader.fragmentShader = shader.fragmentShader
            .replace('#include <common>', '#include <common>\nuniform vec2 uFade;\nvarying float vWorldY;')
            .replace(
              '#include <dithering_fragment>',
              '#include <dithering_fragment>\ngl_FragColor.a *= smoothstep(uFade.x, uFade.y, gl_FragCoord.x);',
            )
        }
        return material
      }
      const backing = withFade(new THREE.MeshLambertMaterial({ map: edgeTexture }))
      const disposables: { dispose: () => void }[] = [backing, edgeTexture, floor.geometry, floor.material]

      const runners = RUNNERS.map((r, i) => {
        const texture = textures[i]
        texture.colorSpace = THREE.SRGBColorSpace
        texture.wrapS = THREE.MirroredRepeatWrapping
        texture.wrapT = THREE.MirroredRepeatWrapping
        texture.repeat.set(1, r.across)
        texture.anisotropy = 8
        const face = withFade(new THREE.MeshLambertMaterial({ map: texture }))
        disposables.push(texture, face)

        // Vertrek: de rol ligt nog net onder de tekst (onzichtbaar) en rolt er dan onderuit
        const startX = worldXAt(textRight - 20, r.z) - (r.roll * 1.5 + 0.12)
        const finalS = r.end - startX
        const rolledEnd = (Math.PI * (r.roll * r.roll - CORE * CORE)) / THICK
        const length = finalS + rolledEnd
        // Wereldlengte van één motiefbestand in de lengte van de loper
        const texLength = (r.aspect * r.width) / r.across

        // Vlakken: boven + onder (patroon), zijkanten (rug, toont de spiraal aan de uiteinden)
        const n = SEGMENTS + 1
        const geo = new THREE.BufferGeometry()
        const pos = new Float32Array(n * 8 * 3)
        const uv = new Float32Array(n * 8 * 2)
        // Volgorde per punt: 0 boven-links, 1 boven-rechts, 2 onder-links, 3 onder-rechts, 4-7 kopie voor de zijkanten
        for (let k = 0; k < n; k++) {
          const u = ((k / SEGMENTS) * length) / texLength
          const set = (v: number, a: number, b: number) => uv.set([a, b], (k * 8 + v) * 2)
          set(0, u, 0); set(1, u, 1); set(2, u, 0); set(3, u, 1)
          set(4, u, 0); set(5, u, 1); set(6, u, 0); set(7, u, 1)
        }
        const faces: number[] = []
        const sides: number[] = []
        for (let k = 0; k < SEGMENTS; k++) {
          const a = k * 8, b = (k + 1) * 8
          faces.push(a, a + 1, b, b, a + 1, b + 1) // boven
          faces.push(a + 2, b + 2, a + 3, a + 3, b + 2, b + 3) // onder
          sides.push(a + 4, b + 4, a + 5, a + 5, b + 4, b + 5) // zijkant z-
          sides.push(a + 6, a + 7, b + 6, b + 6, a + 7, b + 7) // zijkant z+
        }
        geo.setIndex([...faces, ...sides])
        geo.addGroup(0, faces.length, 0)
        geo.addGroup(faces.length, sides.length, 1)
        geo.setAttribute('position', new THREE.BufferAttribute(pos, 3))
        geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2))
        const mesh = new THREE.Mesh(geo, [face, backing])
        mesh.castShadow = true
        mesh.receiveShadow = true
        scene.add(mesh)
        disposables.push(geo)

        /** Vorm voor afgerolde lengte s: plat tot s, daarna een spiraal rond de rol (buitenste laag onderaan). */
        const shape = (s: number) => {
          const rest = length - s
          const R = Math.sqrt(CORE * CORE + (rest * THICK) / Math.PI)
          const cx = startX + s
          const cy = R + THICK / 2
          const half = r.width / 2
          for (let k = 0; k < n; k++) {
            const d = (k / SEGMENTS) * length
            let x: number, y: number, nx: number, ny: number
            if (d <= s) {
              x = startX + d; y = THICK / 2; nx = 0; ny = 1
            } else {
              // booglengte a langs de spiraal r(α) = R − t·α/2π  →  α uit de kwadratische vergelijking
              const a = d - s
              const disc = Math.max(0, R * R - (THICK * a) / Math.PI)
              const alpha = ((R - Math.sqrt(disc)) * 2 * Math.PI) / THICK
              const rho = R - (THICK * alpha) / (2 * Math.PI)
              const sx = Math.sin(alpha), cy2 = -Math.cos(alpha)
              x = cx + rho * sx; y = cy + rho * cy2
              // "boven"-kant van het tapijt wijst naar binnen in de rol
              nx = -sx; ny = -cy2
            }
            const o = k * 8 * 3
            const h = THICK / 2
            const tx = x + nx * h, ty = y + ny * h
            const bx = x - nx * h, by = y - ny * h
            const z0 = r.z - half, z1 = r.z + half
            pos.set([tx, ty, z0, tx, ty, z1, bx, by, z0, bx, by, z1, tx, ty, z0, bx, by, z0, tx, ty, z1, bx, by, z1], o)
          }
          geo.attributes.position.needsUpdate = true
          geo.computeVertexNormals()
          geo.computeBoundingSphere()
        }

        return { shape, finalS, delay: i * STAGGER }
      })

      let frame = 0
      const t0 = performance.now()
      const ease = (p: number) => 1 - Math.pow(1 - p, 3)
      const tick = () => {
        const t = (performance.now() - t0) / 1000
        let running = false
        for (const r of runners) {
          const p = reduced ? 1 : Math.min(1, Math.max(0, (t - r.delay) / DURATION))
          if (p < 1) running = true
          r.shape(r.finalS * ease(p))
        }
        renderer.render(scene, camera)
        // Na de animatie staat alles stil: niet meer renderen
        if (running) frame = requestAnimationFrame(tick)
      }
      frame = requestAnimationFrame(tick)

      // Bij een ander venster: camera en vervaging opnieuw (de animatie zelf loopt gewoon door)
      const observer = new ResizeObserver(() => {
        layout()
        renderer.render(scene, camera)
      })
      observer.observe(el)

      cleanup = () => {
        observer.disconnect()
        cancelAnimationFrame(frame)
        disposables.forEach((d) => d.dispose())
        renderer.dispose()
        renderer.forceContextLoss()
        renderer.domElement.remove()
      }
    })

    return () => {
      disposed = true
      cleanup()
    }
  }, [])

  return (
    <div
      ref={holder}
      className="absolute inset-0 [&>canvas]:block"
      aria-hidden="true"
    />
  )
}
