// O que o motor e o líquido dividem: contas, ruído e o passo das partículas.
import * as THREE from 'three'

export type V = THREE.Vector3
export type Cor = number
export const v3 = (x: number, y: number, z = 0) => new THREE.Vector3(x, y, z)
export const sorteio = (a: number, b: number) => a + Math.random() * (b - a)
export const suave = (k: number) => k * k * (3 - 2 * k)
export const chega = (k: number) => 1 - Math.pow(1 - k, 3)
export const parte = (k: number) => k * k * k
export const faixa = (k: number, a: number, b: number) => Math.min(1, Math.max(0, (k - a) / (b - a)))

export const RUIDO = /* glsl */ `
float hash(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float ruido(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 p){ float s=0.,a=.5; for(int i=0;i<4;i++){ s+=a*ruido(p); p=p*2.03+17.1; a*=.5; } return s; }
`

// ---- Partículas ----
export type TipoParticula = 'brilho' | 'fagulha' | 'fumaca' | 'gota' | 'cinza' | 'fogo' | 'estrela' | 'cruz' | 'bolha'
export type Particula = {
  p: V; v?: V
  tam: [number, number]; cor: Cor | [Cor, Cor]; vida: number; tipo: TipoParticula
  alfa?: number; g?: number; arrasto?: number; giro?: number; turb?: number
  soma?: boolean // luz somada (senão, tinta normal por cima)
  chao?: boolean // para ao bater no chão
  puxa?: { p: V; forca: number; roda?: number }
}
export type Viva = Particula & { t: number; vel: V; r: number; semente: number; c0: THREE.Color; c1: THREE.Color }

export function nascer(p: Particula): Viva {
  const [a, b] = Array.isArray(p.cor) ? p.cor : [p.cor, p.cor]
  return { ...p, p: p.p.clone(), t: 0, vel: p.v?.clone() ?? v3(0, 0), r: Math.random() * 6.28, semente: Math.random(), c0: new THREE.Color(a), c1: new THREE.Color(b) }
}
// Um passo no tempo: peso, arrasto, puxão e turbulência.
export function mover(x: Viva, dt: number) {
  x.t += dt
  if (x.arrasto) x.vel.multiplyScalar(Math.exp(-x.arrasto * dt))
  if (x.g) x.vel.z -= x.g * dt
  if (x.puxa) {
    const dx = x.puxa.p.x - x.p.x, dy = x.puxa.p.y - x.p.y, dz = x.puxa.p.z - x.p.z
    const d = Math.max(1, Math.hypot(dx, dy, dz)), f = (x.puxa.forca * dt) / d, w = ((x.puxa.roda ?? 0) * dt) / d
    x.vel.x += dx * f - dy * w
    x.vel.y += dy * f + dx * w
    x.vel.z += dz * f
  }
  if (x.turb) {
    x.vel.x += Math.sin(x.t * 5 + x.semente * 60) * x.turb * dt
    x.vel.y += Math.cos(x.t * 4.3 + x.semente * 90) * x.turb * dt
  }
  x.p.addScaledVector(x.vel, dt)
}
