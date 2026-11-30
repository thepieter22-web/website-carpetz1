/**
 * Bouwt in de browser een GLB-bestand (binaire glTF 2.0) van een logomat:
 * een platte balk op ware grootte, met het ontwerp als textuur op de bovenkant
 * en een effen kleur op de zijkanten en onderkant.
 *
 * Geen externe libraries nodig: het resultaat kan rechtstreeks als `src`
 * aan <model-viewer> gegeven worden (via een blob-URL).
 */

import { PILE_BASE_SHADE, pileCutoff } from './pile-texture'

type Vec3 = [number, number, number]

export interface MatGlbOptions {
  /** Breedte in meter (links-rechts). */
  widthM: number
  /** Lengte in meter (voor-achter). */
  depthM: number
  /** Dikte in meter. */
  thicknessM: number
  /** PNG-bytes van het ontwerp, bovenkant van de afbeelding = achterkant van de mat. */
  texturePng: Uint8Array
  /** Kleur van de zijkanten en onderkant, als [r, g, b] tussen 0 en 1. */
  edgeColor: [number, number, number]
  /**
   * Optioneel tapijtreliëf (poolstructuur): naadloze normal map en schaduwtextuur (JPEG),
   * herhaald op ware grootte (tileM = breedte van één tegel in meter).
   */
  pile?: { normalJpg: Uint8Array; occlusionJpg: Uint8Array; tileM: number }
  /** Fluweelachtige glans van de vezels (KHR_materials_sheen). */
  sheen?: boolean
  /**
   * Optioneel echte pool: dunne lagen boven de rug die enkel tonen waar het garen hoog genoeg komt
   * (hoogte in het alfakanaal van texturePng, zie lib/pile-texture.ts). De rug is dan `thicknessM` dik.
   */
  shells?: {
    /** PNG met de kleuren van het ontwerp en de poolhoogte in het alfakanaal. */
    texturePng: Uint8Array
    count: number
    heightM: number
    /** Hoeveel de vezels bovenaan overhellen (in meter), zoals de looprichting van getuft garen. */
    leanM?: number
  }
  /** Extra blokken in effen kleur rond de mat (bv. standwanden), in meter. Kleur als lineaire RGB 0–1. */
  boxes?: { min: Vec3; max: Vec3; color: [number, number, number] }[]
}

/** De zes zijden van een blok, met naar buiten wijzende normalen. */
function boxFaces([x0, y0, z0]: Vec3, [x1, y1, z1]: Vec3): { corners: Vec3[]; normal: Vec3 }[] {
  return [
    { normal: [1, 0, 0], corners: [[x1, y0, z0], [x1, y0, z1], [x1, y1, z1], [x1, y1, z0]] },
    { normal: [-1, 0, 0], corners: [[x0, y0, z0], [x0, y1, z0], [x0, y1, z1], [x0, y0, z1]] },
    { normal: [0, 1, 0], corners: [[x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]] },
    { normal: [0, -1, 0], corners: [[x0, y0, z0], [x0, y0, z1], [x1, y0, z1], [x1, y0, z0]] },
    { normal: [0, 0, 1], corners: [[x0, y0, z1], [x0, y1, z1], [x1, y1, z1], [x1, y0, z1]] },
    { normal: [0, 0, -1], corners: [[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0]] },
  ]
}

const FLOAT = 5126
const UNSIGNED_SHORT = 5123
const ARRAY_BUFFER = 34962
const ELEMENT_ARRAY_BUFFER = 34963

function sub(a: Vec3, b: Vec3): Vec3 {
  return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
}

function cross(a: Vec3, b: Vec3): Vec3 {
  return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
}

function dot(a: Vec3, b: Vec3): number {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
}

/** Twee driehoeken voor een vierhoek, met de juiste draairichting voor de gegeven normaal. */
function quadIndices(corners: Vec3[], normal: Vec3, offset: number): number[] {
  const facing = dot(cross(sub(corners[1], corners[0]), sub(corners[2], corners[0])), normal)
  const local = facing >= 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]
  return local.map((i) => i + offset)
}

function minMax(positions: number[]) {
  const min = [Infinity, Infinity, Infinity]
  const max = [-Infinity, -Infinity, -Infinity]
  for (let i = 0; i < positions.length; i += 3) {
    for (let k = 0; k < 3; k++) {
      min[k] = Math.min(min[k], positions[i + k])
      max[k] = Math.max(max[k], positions[i + k])
    }
  }
  return { min, max }
}

function pad4(length: number) {
  return (4 - (length % 4)) % 4
}

export function buildMatGlb({ widthM, depthM, thicknessM, texturePng, edgeColor, pile, sheen, shells, boxes = [] }: MatGlbOptions): Blob {
  const w = widthM / 2
  const d = depthM / 2
  const t = thicknessM

  // --- Bovenkant (met textuur) ---
  const top: Vec3[] = [
    [-w, t, -d],
    [w, t, -d],
    [w, t, d],
    [-w, t, d],
  ]
  const topNormal: Vec3 = [0, 1, 0]
  const topPositions = top.flat()
  const topNormals = top.flatMap(() => topNormal)
  // glTF: UV (0,0) is linksboven in de afbeelding.
  const topUvs = [0, 0, 1, 0, 1, 1, 0, 1]
  const topIndices = quadIndices(top, topNormal, 0)

  // --- Zijkanten en onderkant (effen kleur) ---
  const faces: { corners: Vec3[]; normal: Vec3 }[] = [
    { normal: [1, 0, 0], corners: [[w, 0, -d], [w, 0, d], [w, t, d], [w, t, -d]] },
    { normal: [-1, 0, 0], corners: [[-w, 0, -d], [-w, t, -d], [-w, t, d], [-w, 0, d]] },
    { normal: [0, 0, 1], corners: [[-w, 0, d], [-w, t, d], [w, t, d], [w, 0, d]] },
    { normal: [0, 0, -1], corners: [[-w, 0, -d], [w, 0, -d], [w, t, -d], [-w, t, -d]] },
    { normal: [0, -1, 0], corners: [[-w, 0, -d], [-w, 0, d], [w, 0, d], [w, 0, -d]] },
  ]
  const edgePositions: number[] = []
  const edgeNormals: number[] = []
  const edgeIndices: number[] = []
  faces.forEach((face, i) => {
    edgePositions.push(...face.corners.flat())
    edgeNormals.push(...face.corners.flatMap(() => face.normal))
    edgeIndices.push(...quadIndices(face.corners, face.normal, i * 4))
  })

  // --- Binaire buffer samenstellen (elk stuk op 4 bytes uitgelijnd) ---
  const chunks: Uint8Array[] = []
  const bufferViews: Record<string, unknown>[] = []
  let byteOffset = 0

  const addView = (bytes: Uint8Array, target?: number) => {
    bufferViews.push({ buffer: 0, byteOffset, byteLength: bytes.byteLength, ...(target ? { target } : {}) })
    chunks.push(bytes)
    const padding = pad4(bytes.byteLength)
    if (padding) chunks.push(new Uint8Array(padding))
    byteOffset += bytes.byteLength + padding
    return bufferViews.length - 1
  }

  const f32 = (values: number[]) => new Uint8Array(new Float32Array(values).buffer)
  const u16 = (values: number[]) => new Uint8Array(new Uint16Array(values).buffer)

  const views = {
    topPos: addView(f32(topPositions), ARRAY_BUFFER),
    topNrm: addView(f32(topNormals), ARRAY_BUFFER),
    topUv: addView(f32(topUvs), ARRAY_BUFFER),
    topIdx: addView(u16(topIndices), ELEMENT_ARRAY_BUFFER),
    edgePos: addView(f32(edgePositions), ARRAY_BUFFER),
    edgeNrm: addView(f32(edgeNormals), ARRAY_BUFFER),
    edgeIdx: addView(u16(edgeIndices), ELEMENT_ARRAY_BUFFER),
    image: addView(texturePng),
    // Tweede UV-set voor het reliëf: herhaalt per tegel op ware grootte.
    pileUv: pile
      ? addView(f32(topUvs.map((v, i) => v * (i % 2 === 0 ? widthM : depthM) / pile.tileM)), ARRAY_BUFFER)
      : -1,
    pileNormal: pile ? addView(pile.normalJpg) : -1,
    pileOcclusion: pile ? addView(pile.occlusionJpg) : -1,
  }

  const topBounds = minMax(topPositions)
  const edgeBounds = minMax(edgePositions)

  const accessors: Record<string, unknown>[] = [
    { bufferView: views.topPos, componentType: FLOAT, count: 4, type: "VEC3", ...topBounds },
    { bufferView: views.topNrm, componentType: FLOAT, count: 4, type: "VEC3" },
    { bufferView: views.topUv, componentType: FLOAT, count: 4, type: "VEC2" },
    { bufferView: views.topIdx, componentType: UNSIGNED_SHORT, count: topIndices.length, type: "SCALAR" },
    { bufferView: views.edgePos, componentType: FLOAT, count: edgePositions.length / 3, type: "VEC3", ...edgeBounds },
    { bufferView: views.edgeNrm, componentType: FLOAT, count: edgeNormals.length / 3, type: "VEC3" },
    { bufferView: views.edgeIdx, componentType: UNSIGNED_SHORT, count: edgeIndices.length, type: "SCALAR" },
    ...(pile ? [{ bufferView: views.pileUv, componentType: FLOAT, count: 4, type: "VEC2" }] : []),
  ]
  const PILE_UV = 7

  // Extra blokken: elk een eigen primitive en materiaal (na "Ontwerp" en "Rand").
  const boxPrimitives = boxes.map((box, b) => {
    const positions: number[] = []
    const normals: number[] = []
    const indices: number[] = []
    boxFaces(box.min, box.max).forEach((face, i) => {
      positions.push(...face.corners.flat())
      normals.push(...face.corners.flatMap(() => face.normal))
      indices.push(...quadIndices(face.corners, face.normal, i * 4))
    })
    const add = (accessor: Record<string, unknown>) => accessors.push(accessor) - 1
    const POSITION = add({ bufferView: addView(f32(positions), ARRAY_BUFFER), componentType: FLOAT, count: 24, type: "VEC3", ...minMax(positions) })
    const NORMAL = add({ bufferView: addView(f32(normals), ARRAY_BUFFER), componentType: FLOAT, count: 24, type: "VEC3" })
    const idx = add({ bufferView: addView(u16(indices), ELEMENT_ARRAY_BUFFER), componentType: UNSIGNED_SHORT, count: indices.length, type: "SCALAR" })
    return { attributes: { POSITION, NORMAL }, indices: idx, material: 2 + b }
  })

  // Poollagen: elk een vierhoek op eigen hoogte, met licht verschoven UV voor overhellende vezels.
  const shellCount = shells?.count ?? 0
  const shellImageIndex = pile ? 3 : 1
  const shellTextureIndex = shellImageIndex
  const shellPrimitives = Array.from({ length: shellCount }, (_, s) => {
    const f = (s + 1) / shellCount
    const y = t + (shells?.heightM ?? 0) * f
    const lean = (shells?.leanM ?? 0) * Math.pow(f, 1.5)
    const positions = top.flatMap(([x, , z]) => [x, y, z])
    const uvs = topUvs.map((v, i) => (i % 2 === 1 ? v - lean / depthM : v))
    const add = (accessor: Record<string, unknown>) => accessors.push(accessor) - 1
    const POSITION = add({ bufferView: addView(f32(positions), ARRAY_BUFFER), componentType: FLOAT, count: 4, type: "VEC3", ...minMax(positions) })
    const TEXCOORD_0 = add({ bufferView: addView(f32(uvs), ARRAY_BUFFER), componentType: FLOAT, count: 4, type: "VEC2" })
    return { attributes: { POSITION, NORMAL: 1, TEXCOORD_0 }, indices: 3, material: 2 + boxes.length + s }
  })
  const shellImageView = shells ? addView(shells.texturePng) : -1
  const sheenExtension = (colorTexture: number) => ({
    extensions: {
      KHR_materials_sheen: {
        sheenColorFactor: [0.55, 0.55, 0.55],
        sheenColorTexture: { index: colorTexture },
        sheenRoughnessFactor: 0.55,
      },
    },
  })

  const gltf = {
    asset: { version: "2.0", generator: "Carpetz configurator" },
    scene: 0,
    scenes: [{ nodes: [0] }],
    nodes: [{ mesh: 0, name: "Logomat" }],
    meshes: [
      {
        name: "Logomat",
        primitives: [
          { attributes: { POSITION: 0, NORMAL: 1, TEXCOORD_0: 2, ...(pile ? { TEXCOORD_1: PILE_UV } : {}) }, indices: 3, material: 0 },
          { attributes: { POSITION: 4, NORMAL: 5 }, indices: 6, material: 1 },
          ...boxPrimitives,
          ...shellPrimitives,
        ],
      },
    ],
    materials: [
      {
        name: "Ontwerp",
        pbrMetallicRoughness: {
          baseColorTexture: { index: 0 },
          // Met poollagen is dit de voet van het garen: in de schaduw van de vezels erboven.
          ...(shells ? { baseColorFactor: [PILE_BASE_SHADE, PILE_BASE_SHADE, PILE_BASE_SHADE, 1] } : {}),
          metallicFactor: 0,
          roughnessFactor: 0.95,
        },
        ...(pile
          ? {
              normalTexture: { index: 1, texCoord: 1, scale: 1.6 },
              occlusionTexture: { index: 2, texCoord: 1, strength: 1 },
            }
          : {}),
        ...(sheen && !shells ? sheenExtension(0) : {}),
      },
      {
        name: "Rand",
        pbrMetallicRoughness: { baseColorFactor: [...edgeColor, 1], metallicFactor: 0, roughnessFactor: 0.9 },
      },
      ...boxes.map((box) => ({
        name: "Blok",
        pbrMetallicRoughness: { baseColorFactor: [...box.color, 1], metallicFactor: 0, roughnessFactor: 0.85 },
      })),
      // Poollagen: lager = donkerder (minder licht tussen de vezels).
      ...shellPrimitives.map((_, s) => {
        const f = (s + 1) / shellCount
        const shade = 0.42 + 0.58 * Math.pow(f, 0.7)
        return {
          name: `Pool ${s + 1}`,
          alphaMode: "MASK",
          alphaCutoff: pileCutoff(f * 0.97),
          pbrMetallicRoughness: {
            baseColorTexture: { index: shellTextureIndex },
            baseColorFactor: [shade, shade, shade, 1],
            metallicFactor: 0,
            roughnessFactor: 1,
          },
          ...(sheen ? sheenExtension(shellTextureIndex) : {}),
        }
      }),
    ],
    textures: [
      { source: 0, sampler: 0 },
      ...(pile
        ? [
            { source: 1, sampler: 1 },
            { source: 2, sampler: 1 },
          ]
        : []),
      ...(shells ? [{ source: shellImageIndex, sampler: 0 }] : []),
    ],
    // 9729 = LINEAR, 9987 = LINEAR_MIPMAP_LINEAR, 33071 = CLAMP_TO_EDGE
    // 10497 = REPEAT (reliëf herhaalt over de hele mat)
    samplers: [
      { magFilter: 9729, minFilter: 9987, wrapS: 33071, wrapT: 33071 },
      { magFilter: 9729, minFilter: 9987, wrapS: 10497, wrapT: 10497 },
    ],
    images: [
      { bufferView: views.image, mimeType: "image/png" },
      ...(pile
        ? [
            { bufferView: views.pileNormal, mimeType: "image/jpeg" },
            { bufferView: views.pileOcclusion, mimeType: "image/jpeg" },
          ]
        : []),
      ...(shells ? [{ bufferView: shellImageView, mimeType: "image/png" }] : []),
    ],
    ...(sheen ? { extensionsUsed: ["KHR_materials_sheen"] } : {}),
    accessors,
    bufferViews,
    buffers: [{ byteLength: byteOffset }],
  }

  // --- GLB-container: header + JSON-chunk + BIN-chunk ---
  const jsonBytes = new TextEncoder().encode(JSON.stringify(gltf))
  const jsonPadding = pad4(jsonBytes.byteLength)
  const jsonChunkLength = jsonBytes.byteLength + jsonPadding
  const totalLength = 12 + 8 + jsonChunkLength + 8 + byteOffset

  const header = new DataView(new ArrayBuffer(12 + 8))
  header.setUint32(0, 0x46546c67, true) // "glTF"
  header.setUint32(4, 2, true)
  header.setUint32(8, totalLength, true)
  header.setUint32(12, jsonChunkLength, true)
  header.setUint32(16, 0x4e4f534a, true) // "JSON"

  const binHeader = new DataView(new ArrayBuffer(8))
  binHeader.setUint32(0, byteOffset, true)
  binHeader.setUint32(4, 0x004e4942, true) // "BIN"

  const spaces = new Uint8Array(jsonPadding).fill(0x20)

  return new Blob([header.buffer, jsonBytes, spaces, binHeader.buffer, ...chunks], { type: "model/gltf-binary" })
}
