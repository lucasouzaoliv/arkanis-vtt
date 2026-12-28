// Modelos 3D dos efeitos: armas, projéteis, remédios e símbolos, montados com formas simples.
// Todos têm ~1 de comprimento e apontam pra +X (as armas têm o cabo na origem).
import * as THREE from 'three'

type M = THREE.Material
const linear = (c: number) => new THREE.Color(c).convertSRGBToLinear()
const mat = (cor: number, metal = 0, aspero = 0.6, brilho = 0, emite?: number) =>
  new THREE.MeshStandardMaterial({ color: linear(cor), metalness: metal, roughness: aspero, emissive: linear(emite ?? cor), emissiveIntensity: brilho * 0.6, envMapIntensity: metal > 0.5 ? 0.6 : 0.35 })
const aco = () => mat(0xd8dee8, 0.95, 0.22)
const ferro = () => mat(0x5b616b, 0.85, 0.42)
const madeira = () => mat(0x6b4226, 0, 0.75)
const couro = () => mat(0x2a1a14, 0, 0.85)
const ouro = () => mat(0xe0b04a, 0.95, 0.28)

function peca(g: THREE.BufferGeometry, m: M, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0): THREE.Mesh {
  const o = new THREE.Mesh(g, m)
  o.position.set(x, y, z)
  o.rotation.set(rx, ry, rz)
  return o
}
const grupo = (...f: THREE.Object3D[]) => {
  const g = new THREE.Group()
  g.add(...f)
  return g
}
const caixa = (x: number, y: number, z: number) => new THREE.BoxGeometry(x, y, z)
// Cilindro deitado no X.
const vara = (r: number, l: number, r2 = r, n = 16) => new THREE.CylinderGeometry(r2, r, l, n).rotateZ(-Math.PI / 2)
const bola = (r: number, n = 20) => new THREE.SphereGeometry(r, n, Math.round(n * 0.7))

// Lâmina com fio: perfil desenhado e chanfrado (a luz corre no chanfro).
function lamina(pontos: [number, number][], esp = 0.02, m: M = aco()): THREE.Mesh {
  const s = new THREE.Shape(pontos.map(([x, y]) => new THREE.Vector2(x, y)))
  const g = new THREE.ExtrudeGeometry(s, { depth: esp, bevelEnabled: true, bevelThickness: esp * 0.8, bevelSize: 0.012, bevelSegments: 1 })
  g.translate(0, 0, -esp / 2)
  return new THREE.Mesh(g, m)
}

function forma(desenha: (s: THREE.Shape) => void, m: M, esp = 0.22): THREE.Mesh {
  const s = new THREE.Shape()
  desenha(s)
  const g = new THREE.ExtrudeGeometry(s, { depth: esp, bevelEnabled: true, bevelThickness: 0.07, bevelSize: 0.06, bevelSegments: 4, curveSegments: 18 })
  g.center()
  return new THREE.Mesh(g, m)
}

// Pedra quebrada: cada uma sai com um formato.
const rocha = () => {
  const g = new THREE.IcosahedronGeometry(0.11, 2), p = g.attributes.position, f = Math.random() * 50, ex = 0.75 + Math.random() * 0.5
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i)
    const n = 1 + 0.2 * Math.sin(x * 31 + f) * Math.cos(y * 27 + f) + 0.13 * Math.sin(z * 58 + x * 40 + f) + 0.06 * Math.sin(y * 110 + f)
    p.setXYZ(i, x * n * ex, y * n, z * n * 0.8)
  }
  g.computeVertexNormals()
  return g
}
const coracao = (c = 0xd01a2e): THREE.Object3D => forma((s) => { s.moveTo(0, -0.45); s.bezierCurveTo(-0.75, 0.05, -0.45, 0.6, 0, 0.25); s.bezierCurveTo(0.45, 0.6, 0.75, 0.05, 0, -0.45) }, mat(c, 0.1, 0.22, 0.25))

export const MODELOS = {
  espada: () => grupo(
    lamina([[0.2, -0.045], [0.9, -0.04], [1.05, 0], [0.9, 0.04], [0.2, 0.045]]),
    peca(caixa(0.72, 0.014, 0.05), ferro(), 0.55), peca(caixa(0.045, 0.27, 0.06), ouro(), 0.19), peca(vara(0.024, 0.2), couro(), 0.08), peca(bola(0.04), ouro(), -0.03)),
  montante: () => grupo(
    lamina([[0.25, -0.07], [1.15, -0.055], [1.34, 0], [1.15, 0.055], [0.25, 0.07]], 0.03),
    peca(caixa(0.8, 0.022, 0.07), ferro(), 0.66), peca(caixa(0.06, 0.42, 0.07), ferro(), 0.24), peca(vara(0.03, 0.34), couro(), 0.06), peca(bola(0.055), ferro(), -0.13)),
  katana: () => grupo(
    lamina([[0.24, -0.022], [0.6, -0.03], [0.92, -0.012], [1.12, 0.045], [0.9, 0.035], [0.6, 0.02], [0.24, 0.028]], 0.016),
    peca(vara(0.075, 0.022, 0.075, 24), ouro(), 0.23), peca(vara(0.026, 0.26), mat(0x7a1222, 0, 0.6), 0.09)),
  florete: () => grupo(peca(vara(0.014, 0.95, 0.004), aco(), 0.65), peca(new THREE.SphereGeometry(0.09, 20, 10, 0, 6.3, 0, 1.5).rotateZ(Math.PI / 2), ouro(), 0.2), peca(vara(0.02, 0.18), couro(), 0.07)),
  faca: () => grupo(lamina([[0.2, -0.035], [0.52, -0.03], [0.68, 0.03], [0.2, 0.04]], 0.018), peca(caixa(0.03, 0.12, 0.05), ferro(), 0.19), peca(vara(0.03, 0.2), couro(), 0.08)),
  machado: () => grupo(
    peca(vara(0.028, 0.95), madeira(), 0.45),
    lamina([[0.74, 0.02], [0.68, 0.18], [0.62, 0.3], [0.8, 0.36], [0.98, 0.3], [0.92, 0.18], [0.88, 0.02]], 0.04), peca(caixa(0.16, 0.1, 0.09), ferro(), 0.81)),
  marreta: () => grupo(peca(vara(0.028, 0.95), madeira(), 0.45), peca(new THREE.CylinderGeometry(0.11, 0.11, 0.4, 20), ferro(), 0.88), peca(new THREE.CylinderGeometry(0.125, 0.125, 0.05, 20), aco(), 0.88, 0.2), peca(new THREE.CylinderGeometry(0.125, 0.125, 0.05, 20), aco(), 0.88, -0.2)),
  maca: () => {
    const g = grupo(peca(vara(0.028, 0.8), ferro(), 0.38), peca(bola(0.15), ferro(), 0.86))
    for (let i = 0; i < 14; i++) {
      const v = new THREE.Vector3().setFromSphericalCoords(1, Math.acos(1 - (2 * (i + 0.5)) / 14), i * 2.4)
      const e = peca(new THREE.ConeGeometry(0.035, 0.12, 8), aco(), 0.86 + v.x * 0.19, v.y * 0.19, v.z * 0.19)
      e.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), v)
      g.add(e)
    }
    return g
  },
  bastao: () => grupo(peca(vara(0.03, 1, 0.055), madeira(), 0.5), peca(vara(0.036, 0.24), couro(), 0.12)),
  corrente: () => {
    const g = new THREE.Group()
    const m = aco()
    for (let i = 0; i < 13; i++) g.add(peca(new THREE.TorusGeometry(0.05, 0.016, 8, 14).scale(1.4, 1, 1), m, 0.08 + i * 0.09, Math.sin(i * 0.5) * 0.06, 0, i % 2 ? Math.PI / 2 : 0))
    return g
  },
  lanca: () => grupo(peca(vara(0.022, 1.1), madeira(), 0.35), lamina([[0.88, -0.02], [0.98, -0.075], [1.24, 0], [0.98, 0.075], [0.88, 0.02]], 0.025)),
  foice: () => grupo(peca(vara(0.026, 1.05), madeira(), 0.45), lamina([[0.92, 0], [0.98, 0.25], [0.88, 0.48], [0.62, 0.66], [0.8, 0.42], [0.82, 0.2], [0.84, 0]], 0.022)),
  motosserra: () => {
    const g = grupo(peca(caixa(0.36, 0.22, 0.2), mat(0xd9541e, 0.2, 0.45), 0.14), peca(caixa(0.7, 0.13, 0.035), aco(), 0.66), peca(vara(0.025, 0.24), couro(), 0.1, 0.17))
    for (let i = 0; i < 16; i++) g.add(peca(new THREE.ConeGeometry(0.022, 0.05, 4), ferro(), 0.36 + (i % 8) * 0.088, i < 8 ? 0.085 : -0.085, 0, i < 8 ? 0 : Math.PI))
    return g
  },
  punho: () => grupo(
    peca(caixa(0.2, 0.24, 0.17), mat(0x2b2b33, 0.1, 0.6), 0.75), ...[0, 1, 2, 3].map((i) => peca(new THREE.CapsuleGeometry(0.034, 0.06, 4, 10), mat(0x3a3a44, 0.2, 0.5), 0.86, -0.09 + i * 0.06, 0.02, Math.PI / 2)),
    peca(vara(0.085, 0.34, 0.075), mat(0x23232a, 0.1, 0.7), 0.5)),
  bala: () => grupo(peca(vara(0.03, 0.12), ouro()), peca(new THREE.ConeGeometry(0.03, 0.08, 14).rotateZ(-Math.PI / 2), mat(0xd08a4a, 0.95, 0.25), 0.1)),
  capsula: () => peca(vara(0.03, 0.1), ouro()),
  foguete: () => {
    const g = grupo(peca(vara(0.075, 0.5), mat(0x4d5a3c, 0.3, 0.5)), peca(new THREE.ConeGeometry(0.1, 0.26, 18).rotateZ(-Math.PI / 2), mat(0x3a4630, 0.3, 0.45), 0.36))
    for (let i = 0; i < 4; i++) g.add(peca(caixa(0.16, 0.24, 0.012), ferro(), -0.24, 0, 0, (i * Math.PI) / 4))
    return g
  },
  granada: () => {
    const g = grupo(peca(bola(0.2), mat(0x3f4a2e, 0.25, 0.55)), peca(new THREE.CylinderGeometry(0.06, 0.07, 0.1, 12), ferro(), 0, 0.21), peca(caixa(0.05, 0.24, 0.05), aco(), 0.09, 0.16, 0, 0, 0, 0.35), peca(new THREE.TorusGeometry(0.05, 0.01, 8, 16), aco(), -0.1, 0.23))
    for (const y of [-0.08, 0.02, 0.12]) g.add(peca(new THREE.TorusGeometry(Math.sqrt(0.043 - y * y), 0.01, 6, 20).rotateX(Math.PI / 2), mat(0x232b1a), 0, y))
    return g
  },
  lata: () => grupo(peca(new THREE.CylinderGeometry(0.11, 0.11, 0.36, 20), mat(0xc9ced6, 0.7, 0.35)), peca(new THREE.CylinderGeometry(0.113, 0.113, 0.1, 20), mat(0xffffff, 0, 0.6, 0.25)), peca(new THREE.CylinderGeometry(0.05, 0.08, 0.08, 14), ferro(), 0, 0.21)),
  spray: () => {
    const g = grupo(peca(new THREE.CylinderGeometry(0.13, 0.13, 0.4, 24), mat(0xeef6ef, 0.2, 0.35)), peca(new THREE.CylinderGeometry(0.135, 0.135, 0.14, 24), mat(0x2fae5e, 0.1, 0.4, 0.2)), peca(new THREE.CylinderGeometry(0.05, 0.12, 0.07, 18), mat(0xd3d8dc, 0.8, 0.3), 0, 0.23), peca(new THREE.CylinderGeometry(0.045, 0.045, 0.07, 14), mat(0xffffff), 0, 0.3))
    g.add(peca(caixa(0.12, 0.035, 0.02), mat(0xffffff, 0, 0.5, 0.4), 0, 0, 0.135), peca(caixa(0.035, 0.12, 0.02), mat(0xffffff, 0, 0.5, 0.4), 0, 0, 0.135))
    return g
  },
  'spray-pimenta': () => grupo(peca(new THREE.CylinderGeometry(0.1, 0.1, 0.38, 24), mat(0x1c1c20, 0.3, 0.4)), peca(new THREE.CylinderGeometry(0.103, 0.103, 0.1, 24), mat(0xc22a16, 0.1, 0.4, 0.3)), peca(new THREE.CylinderGeometry(0.05, 0.07, 0.1, 14), mat(0xc22a16), 0, 0.24)),
  dinamite: () => {
    const m = mat(0xb3261c, 0, 0.6)
    return grupo(...[[0, 0.07], [-0.065, -0.04], [0.065, -0.04]].map(([x, z]) => peca(new THREE.CylinderGeometry(0.062, 0.062, 0.42, 16), m, x, 0, z)), peca(new THREE.CylinderGeometry(0.145, 0.145, 0.06, 18), mat(0x1c1c1c)), peca(new THREE.CylinderGeometry(0.01, 0.01, 0.16, 6), mat(0xd9c9a0), 0, 0.28))
  },
  c4: () => grupo(peca(caixa(0.42, 0.28, 0.14), mat(0xcfc6ad, 0, 0.85)), peca(caixa(0.18, 0.14, 0.06), mat(0x1d2024), 0, 0, 0.1), peca(caixa(0.12, 0.05, 0.02), mat(0xff2a1a, 0, 0.4, 2.5), 0, 0.02, 0.135)),
  galao: () => grupo(peca(new THREE.CylinderGeometry(0.22, 0.22, 0.6, 24), mat(0xb0201a, 0.4, 0.4)), ...[-0.12, 0.12].map((y) => peca(new THREE.TorusGeometry(0.222, 0.014, 8, 28).rotateX(Math.PI / 2), mat(0x7c1410, 0.5, 0.4), 0, y))),
  seringa: () => grupo(
    peca(vara(0.07, 0.42), new THREE.MeshStandardMaterial({ color: linear(0xdff4ff), transparent: true, opacity: 0.45, roughness: 0.1 }), 0.05), peca(vara(0.055, 0.26), mat(0x46e08a, 0, 0.3, 0.6), 0.1),
    peca(vara(0.008, 0.22), aco(), 0.36), peca(vara(0.016, 0.26), mat(0xe8eef2), -0.24), peca(vara(0.07, 0.025), mat(0xe8eef2), -0.37), peca(caixa(0.02, 0.24, 0.05), mat(0xe8eef2), -0.16)),
  comprimido: () => grupo(peca(new THREE.CapsuleGeometry(0.09, 0.09, 8, 18).rotateZ(Math.PI / 2), mat(0xf6f6f6, 0, 0.25), -0.045), peca(new THREE.CapsuleGeometry(0.092, 0.07, 8, 18).rotateZ(Math.PI / 2), mat(0xd6362f, 0, 0.25), 0.05)),
  barra: () => grupo(peca(caixa(0.44, 0.18, 0.09), mat(0x7a4a22, 0, 0.8)), peca(caixa(0.24, 0.2, 0.11), mat(0xe8b323, 0.4, 0.35), -0.12)),
  taca: () => grupo(peca(new THREE.CylinderGeometry(0.12, 0.09, 0.32, 24, 1, true), new THREE.MeshStandardMaterial({ color: linear(0xe8f4ff), transparent: true, opacity: 0.35, roughness: 0.05, side: THREE.DoubleSide })), peca(new THREE.CylinderGeometry(0.108, 0.085, 0.24, 24), mat(0xa3121b, 0, 0.2, 0.25), 0, -0.03)),
  frasco: () => grupo(peca(bola(0.14), new THREE.MeshStandardMaterial({ color: linear(0x8a0d18), roughness: 0.08, emissive: linear(0x8a0d18), emissiveIntensity: 0.4 })), peca(new THREE.CylinderGeometry(0.045, 0.055, 0.12, 14), mat(0xdfeaf2, 0.1, 0.1), 0, 0.17), peca(new THREE.CylinderGeometry(0.05, 0.05, 0.05, 14), madeira(), 0, 0.25)),
  cilindro: () => grupo(peca(new THREE.CylinderGeometry(0.1, 0.1, 0.4, 22), mat(0x16131c, 0.1, 0.12)), ...[-0.21, 0.21].map((y) => peca(new THREE.CylinderGeometry(0.12, 0.12, 0.05, 22), aco(), 0, y))),
  flecha: () => {
    const g = grupo(peca(vara(0.014, 0.85), madeira()), peca(new THREE.ConeGeometry(0.036, 0.12, 4).rotateZ(-Math.PI / 2), aco(), 0.47))
    for (let i = 0; i < 3; i++) g.add(peca(caixa(0.15, 0.075, 0.005), mat(0xc23a2e, 0, 0.8), -0.36, 0, 0, (i * Math.PI) / 3))
    return g
  },
  virote: () => grupo(peca(vara(0.018, 0.5), ferro()), peca(new THREE.ConeGeometry(0.036, 0.12, 4).rotateZ(-Math.PI / 2), aco(), 0.3), peca(caixa(0.1, 0.09, 0.006), couro(), -0.2)),
  prego: () => grupo(peca(vara(0.015, 0.26, 0.006), aco()), peca(vara(0.035, 0.015), aco(), -0.13)),
  dardo: () => grupo(peca(vara(0.03, 0.2), mat(0xd6dbe0, 0.6, 0.3)), peca(vara(0.006, 0.16), aco(), 0.17), peca(new THREE.ConeGeometry(0.06, 0.14, 12).rotateZ(-Math.PI / 2), mat(0xe2452e, 0, 0.7), -0.15)),
  shuriken: () => {
    const p: [number, number][] = []
    for (let i = 0; i < 8; i++) p.push([Math.cos((i * Math.PI) / 4) * (i % 2 ? 0.07 : 0.24), Math.sin((i * Math.PI) / 4) * (i % 2 ? 0.07 : 0.24)])
    return grupo(lamina(p, 0.015))
  },
  pedra: () => peca(rocha(), mat(0x5d5850, 0, 0.95)),
  carta: () => grupo(peca(caixa(0.26, 0.38, 0.012), mat(0xf4efe2, 0, 0.5)), peca(new THREE.CircleGeometry(0.07, 20), mat(0xb5121f, 0, 0.5, 0.5), 0, 0, 0.012)),
  arpeu: () => {
    const g = grupo(peca(vara(0.028, 0.34), ferro()))
    for (let i = 0; i < 4; i++) g.add(grupo(peca(new THREE.TorusGeometry(0.11, 0.02, 8, 14, Math.PI), aco(), 0.17, 0.11, 0, 0, 0, -Math.PI / 2)).rotateX((i * Math.PI) / 2))
    return g
  },
  drone: () => {
    const g = grupo(peca(bola(0.13).scale(1.2, 1.2, 0.6), mat(0x22262c, 0.5, 0.35)), peca(bola(0.045), mat(0xff2a1a, 0, 0.3, 3), 0.13, 0, 0.03))
    for (const [x, y] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) g.add(peca(vara(0.018, 0.3), ferro(), x * 0.12, y * 0.12, 0, 0, 0, Math.atan2(y, x)), peca(new THREE.TorusGeometry(0.1, 0.012, 8, 24), ferro(), x * 0.23, y * 0.23, 0.03))
    return g
  },
  algema: () => grupo(peca(new THREE.TorusGeometry(0.15, 0.03, 10, 30), aco(), -0.2), peca(new THREE.TorusGeometry(0.15, 0.03, 10, 30), aco(), 0.2), peca(vara(0.018, 0.14), ferro())),
  estrepe: () => {
    const g = new THREE.Group()
    for (const v of [[0, 0, 1], [0.94, 0, -0.33], [-0.47, 0.82, -0.33], [-0.47, -0.82, -0.33]]) {
      const d = new THREE.Vector3(...(v as [number, number, number]))
      const c = peca(new THREE.ConeGeometry(0.025, 0.16, 8), aco(), d.x * 0.08, d.y * 0.08, d.z * 0.08)
      c.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d)
      g.add(c)
    }
    return g
  },
  vela: () => grupo(peca(new THREE.CylinderGeometry(0.075, 0.09, 0.34, 18), mat(0xd9cdb0, 0, 0.55, 0.12)), peca(new THREE.CylinderGeometry(0.008, 0.008, 0.06, 6), mat(0x111111), 0, 0.2)),
  isqueiro: () => grupo(peca(caixa(0.18, 0.28, 0.08), mat(0xbfc5cc, 0.95, 0.2), 0, -0.06), peca(caixa(0.18, 0.13, 0.08), mat(0xbfc5cc, 0.95, 0.2), -0.15, 0.13, 0, 0, 0, 1.5)),
  lanterna: () => grupo(peca(vara(0.05, 0.4), mat(0x1a1c20, 0.6, 0.35)), peca(vara(0.055, 0.12, 0.09), mat(0x1a1c20, 0.6, 0.35), 0.25), peca(vara(0.08, 0.01), mat(0xfff6d0, 0, 0.3, 3), 0.312)),
  desfibrilador: () => grupo(peca(caixa(0.24, 0.3, 0.06), mat(0xe04b33, 0.1, 0.4)), peca(caixa(0.18, 0.23, 0.02), aco(), 0, 0, -0.04), peca(caixa(0.06, 0.2, 0.09), mat(0x22242a), 0, 0, 0.07)),
  gaiola: () => {
    const g = grupo(peca(new THREE.TorusGeometry(0.2, 0.014, 8, 28).rotateX(Math.PI / 2), ferro(), 0, -0.2), peca(bola(0.03), ferro(), 0, 0.27))
    for (let i = 0; i < 9; i++) g.add(peca(new THREE.TorusGeometry(0.23, 0.009, 6, 16, Math.PI * 0.62).rotateZ(-Math.PI * 0.12).scale(0.88, 1, 1), ferro(), 0, 0, 0, 0, (i * Math.PI * 2) / 9))
    return g
  },
  // ---- Símbolos (flutuam e giram) ----
  coracao,
  escudo: (c = 0xcfd6e6) => forma((s) => { s.moveTo(0, 0.5); s.quadraticCurveTo(0.22, 0.38, 0.42, 0.38); s.quadraticCurveTo(0.46, -0.2, 0, -0.52); s.quadraticCurveTo(-0.46, -0.2, -0.42, 0.38); s.quadraticCurveTo(-0.22, 0.38, 0, 0.5) }, mat(c, 0.7, 0.25, 0.25)),
  relampago: (c = 0x9a6bff) => forma((s) => { s.moveTo(0.12, 0.55); s.lineTo(-0.3, -0.06); s.lineTo(-0.03, -0.06); s.lineTo(-0.14, -0.55); s.lineTo(0.3, 0.1); s.lineTo(0.03, 0.1); s.closePath() }, mat(c, 0.2, 0.25, 0.9)),
  mais: (c = 0x3fe07f) => forma((s) => { s.moveTo(-0.14, 0.42); for (const [x, y] of [[0.14, 0.42], [0.14, 0.14], [0.42, 0.14], [0.42, -0.14], [0.14, -0.14], [0.14, -0.42], [-0.14, -0.42], [-0.14, -0.14], [-0.42, -0.14], [-0.42, 0.14], [-0.14, 0.14]]) s.lineTo(x, y); s.closePath() }, mat(c, 0.1, 0.25, 0.8)),
  seta: (c = 0xffd873) => forma((s) => { s.moveTo(0, 0.5); for (const [x, y] of [[0.36, 0.08], [0.14, 0.08], [0.14, -0.45], [-0.14, -0.45], [-0.14, 0.08], [-0.36, 0.08]]) s.lineTo(x, y); s.closePath() }, mat(c, 0.3, 0.25, 0.7)),
  trevo: (c = 0x9a6bff) => grupo(...[0, 1, 2, 3].map((i) => { const h = coracao(c); h.scale.setScalar(0.55); h.position.set(Math.sin((i * Math.PI) / 2) * 0.27, Math.cos((i * Math.PI) / 2) * 0.27, 0); h.rotation.z = Math.PI - (i * Math.PI) / 2; return h })),
  nota: (c = 0xb48cff) => grupo(peca(bola(0.15).scale(1.25, 0.9, 0.6), mat(c, 0.2, 0.3, 0.8), -0.14, -0.32, 0, 0, 0, 0.4), peca(caixa(0.05, 0.75, 0.06), mat(c, 0.2, 0.3, 0.8), 0.02, 0.03), peca(caixa(0.28, 0.1, 0.06), mat(c, 0.2, 0.3, 0.8), 0.15, 0.34, 0, 0, 0, -0.45)),
  olho: (c = 0xffcf5a) => grupo(
    peca(bola(0.34, 30).scale(1.35, 0.78, 0.6), mat(0xf5efe0, 0, 0.12)), peca(bola(0.19, 26).scale(1, 1, 0.5), mat(c, 0.2, 0.15, 1), 0, 0, 0.14), peca(bola(0.09, 20).scale(0.55, 1.4, 0.5), mat(0x050505, 0, 0.1), 0, 0, 0.22),
    peca(new THREE.TorusGeometry(0.42, 0.045, 10, 40).scale(1.2, 0.72, 1), mat(c, 0.8, 0.3, 0.3))),
  cerebro: (c = 0xe6a3a0) => {
    const g = new THREE.Group()
    const m = mat(c, 0, 0.35, 0.15)
    for (let i = 0; i < 26; i++) { const l = i % 2 ? 1 : -1; const a = (i / 26) * Math.PI * 2; g.add(peca(new THREE.TorusGeometry(0.1, 0.052, 8, 14, 4.4), m, l * (0.12 + Math.abs(Math.cos(a)) * 0.13), Math.sin(a) * 0.32, 0.1 + Math.cos(i * 1.7) * 0.05, 0, 0, i * 1.9)) }
    g.add(peca(bola(0.3).scale(0.62, 1.25, 0.6), m, -0.17), peca(bola(0.3).scale(0.62, 1.25, 0.6), m, 0.17))
    return g
  },
  caveira: (c = 0xe6e0d0) => grupo(
    peca(bola(0.33, 28).scale(1, 1.05, 0.95), mat(c, 0, 0.5), 0, 0.1), peca(caixa(0.32, 0.22, 0.26), mat(c, 0, 0.5), 0, -0.24, 0.08),
    ...[-1, 1].map((l) => peca(bola(0.1).scale(1, 1.1, 0.8), mat(0x050505), l * 0.13, 0.05, 0.25)), peca(new THREE.ConeGeometry(0.045, 0.1, 3), mat(0x050505), 0, -0.09, 0.31),
    ...[-0.1, -0.035, 0.035, 0.1].map((x) => peca(caixa(0.014, 0.13, 0.03), mat(0x050505), x, -0.29, 0.21))),
  relogio: (c = 0xcfd2da) => {
    const g = grupo(peca(new THREE.CylinderGeometry(0.46, 0.46, 0.06, 44).rotateX(Math.PI / 2), mat(0x14121a, 0.2, 0.3)), peca(new THREE.TorusGeometry(0.47, 0.05, 12, 44), mat(c, 0.9, 0.25)))
    for (let i = 0; i < 12; i++) g.add(peca(caixa(0.025, i % 3 ? 0.06 : 0.11, 0.03), mat(c, 0.6, 0.3, 0.5), Math.sin((i * Math.PI) / 6) * 0.37, Math.cos((i * Math.PI) / 6) * 0.37, 0.045))
    const h = grupo(peca(caixa(0.04, 0.24, 0.02), mat(c, 0.3, 0.3, 0.8), 0, 0.1)), m2 = grupo(peca(caixa(0.028, 0.36, 0.02), mat(c, 0.3, 0.3, 0.8), 0, 0.16))
    h.position.z = 0.06
    m2.position.z = 0.08
    h.name = 'horas'
    m2.name = 'minutos'
    g.add(h, m2)
    return g
  },
  engrenagem: (c = 0xa98bff) => {
    const g = grupo(peca(new THREE.TorusGeometry(0.3, 0.09, 10, 32), mat(c, 0.8, 0.3, 0.35)))
    for (let i = 0; i < 9; i++) g.add(peca(caixa(0.14, 0.13, 0.14), mat(c, 0.8, 0.3, 0.35), Math.cos((i * Math.PI * 2) / 9) * 0.42, Math.sin((i * Math.PI * 2) / 9) * 0.42, 0, 0, 0, (i * Math.PI * 2) / 9))
    return g
  },
  cubo: (c = 0x9a6bff) => peca(caixa(0.5, 0.5, 0.5), mat(c, 0.3, 0.25, 0.6)),
  espelho: (c = 0xffcf5a) => grupo(peca(new THREE.TorusGeometry(0.42, 0.06, 12, 44).scale(0.82, 1.1, 1), mat(c, 0.95, 0.25, 0.15)), peca(new THREE.CircleGeometry(0.42, 40).scale(0.82, 1.1, 1), mat(0xbfd4e8, 1, 0.04))),
  mascara: (c = 0x9c1626) => grupo(
    peca(bola(0.4, 30).scale(0.8, 1.1, 0.42), mat(c, 0.1, 0.3, 0.1)), ...[-1, 1].map((l) => peca(bola(0.09).scale(1.35, 0.6, 0.6), mat(0x050505), l * 0.14, 0.1, 0.15, 0, 0, l * 0.25)), peca(new THREE.TorusGeometry(0.13, 0.025, 8, 20, Math.PI), mat(0x050505), 0, -0.12, 0.16, 0, 0, Math.PI)),
  chifre: (c = 0xb9a48a) => peca(new THREE.ConeGeometry(0.12, 0.6, 14).rotateZ(-Math.PI / 2), mat(c, 0.1, 0.45), 0.3),
  espinho: (c = 0x8f0f1e) => peca(new THREE.ConeGeometry(0.06, 1, 6).rotateZ(-Math.PI / 2), mat(c, 0.3, 0.18, 0.2), 0.5),
  cristal: (c = 0x9fe4ff) => { const o = peca(new THREE.OctahedronGeometry(0.3, 0).scale(0.5, 1.5, 0.5), mat(c, 0.1, 0.05, 0.35)); return o },
  peca: (c = 0xffffff) => peca(new THREE.TetrahedronGeometry(0.2, 0), mat(c, 0.2, 0.5)),
  // Corpo sem rosto (cópia, clone, algoz): cabeça e tronco vistos de cima.
  vulto: (c = 0x9a6bff) => grupo(peca(bola(0.17, 22), mat(c, 0.1, 0.35, 0.5), 0, 0.03, 0.36), peca(bola(0.36, 24).scale(1.15, 0.62, 0.6), mat(c, 0.1, 0.4, 0.35), 0, 0, 0.05)),
  libelula: (c = 0x7a0d18) => grupo(peca(bola(0.1).scale(1.7, 0.7, 0.7), mat(c, 0.2, 0.3, 0.2)), ...[-1, 1].map((l) => peca(new THREE.CircleGeometry(0.13, 12).scale(0.7, 1.3, 1), new THREE.MeshStandardMaterial({ color: linear(0xff9aa5), transparent: true, opacity: 0.5, side: THREE.DoubleSide }), 0, l * 0.14, 0.04))),
} satisfies Record<string, (cor?: number) => THREE.Object3D>

export type Modelo = keyof typeof MODELOS
export const modelo = (m: Modelo, cor?: number): THREE.Object3D => MODELOS[m](cor as never)
export { linear }

// ---- Círculo ritualístico: desenhado numa textura, um por elemento ----
const circulos = new Map<string, HTMLCanvasElement>()
export function desenhoDoCirculo(elemento: string): HTMLCanvasElement {
  const pronto = circulos.get(elemento)
  if (pronto) return pronto
  const c = document.createElement('canvas')
  c.width = c.height = 512
  const x = c.getContext('2d')!
  x.translate(256, 256)
  x.strokeStyle = x.fillStyle = '#fff'
  x.lineCap = 'round'
  const aro = (r: number, l: number) => { x.lineWidth = l; x.beginPath(); x.arc(0, 0, r, 0, 7); x.stroke() }
  const linhas = (p: [number, number][], fecha = false, l = 4) => { x.lineWidth = l; x.beginPath(); p.forEach(([a, b], i) => (i ? x.lineTo(a, b) : x.moveTo(a, b))); if (fecha) x.closePath(); x.stroke() }
  const em = (a: number, r: number): [number, number] => [Math.cos(a) * r, Math.sin(a) * r]
  aro(248, 5)
  aro(204, 3)
  // Letras do Outro Lado em volta (traços sorteados com semente fixa por elemento).
  let s = elemento.length * 97 + elemento.charCodeAt(0)
  const r = () => ((s = (s * 16807) % 2147483647) / 2147483647)
  for (let i = 0; i < 22; i++) {
    x.save()
    x.rotate((i / 22) * Math.PI * 2)
    x.translate(226, 0)
    x.rotate(Math.PI / 2)
    const p = Array.from({ length: 4 }, () => [(r() - 0.5) * 24, (r() - 0.5) * 28] as [number, number])
    linhas(p, r() > 0.6, 3.4)
    if (r() > 0.5) { x.beginPath(); x.arc((r() - 0.5) * 18, (r() - 0.5) * 18, 3.6, 0, 7); x.fill() }
    x.restore()
  }
  if (elemento === 'sangue') {
    for (let g = 0; g < 2; g++) linhas([0, 1, 2].map((i) => em((i * Math.PI * 2) / 3 - Math.PI / 2 + g * Math.PI, 200)), true, 5)
    for (let i = 0; i < 12; i++) linhas([em((i * Math.PI) / 6, 60), em((i * Math.PI) / 6 + 0.12, 96), em((i * Math.PI) / 6 - 0.05, 132)], false, 4)
    aro(58, 5)
  } else if (elemento === 'morte') {
    for (let b = 0; b < 3; b++) linhas(Array.from({ length: 70 }, (_, i) => em(i * 0.13 + (b * Math.PI * 2) / 3, 8 + i * 2.7)), false, 6)
  } else if (elemento === 'conhecimento') {
    aro(120, 4)
    linhas([0, 1, 2, 3].map((i) => em((i * Math.PI) / 2, 198)), true, 4)
    x.lineWidth = 6
    x.beginPath(); x.moveTo(-104, 0); x.quadraticCurveTo(0, -92, 104, 0); x.quadraticCurveTo(0, 92, -104, 0); x.stroke()
    aro(34, 6)
    x.beginPath(); x.arc(0, 0, 14, 0, 7); x.fill()
    for (let i = 0; i < 24; i++) linhas([em((i * Math.PI) / 12, 132), em((i * Math.PI) / 12, i % 2 ? 144 : 160)], false, 3)
  } else if (elemento === 'energia') {
    for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4; linhas([em(a, 44), em(a + 0.24, 92), em(a - 0.12, 116), em(a + 0.06, 196)], false, 5) }
    aro(40, 5)
    linhas([0, 1, 2, 3, 4, 5].map((i) => em((i * Math.PI) / 3, 150)), true, 3)
  } else {
    for (let i = 0; i < 5; i++) linhas([em((i * Math.PI * 4) / 5 - Math.PI / 2, 198), em(((i + 1) * Math.PI * 4) / 5 - Math.PI / 2, 198)], false, 5)
    aro(74, 3)
    for (let i = 0; i < 40; i++) { const a = r() * 6.28; const q = 80 + r() * 110; linhas([em(a, q), em(a + 0.05, q + 12)], false, 2.5) }
  }
  circulos.set(elemento, c)
  return c
}
