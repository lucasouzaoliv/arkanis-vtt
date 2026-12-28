// Peças prontas que as receitas usam: tiro, golpe, fumaça, sangue, círculo… Tudo em "u" (o tamanho
// do token), pra ficar proporcional em qualquer mapa.
import * as THREE from 'three'
import { chega, faixa, parte, sorteio, suave, v3, type Cor, type Motor, type Particula, type Plano, type V } from './motor'
import { desenhoDoCirculo, linear, modelo, type Modelo } from './modelos'
import { tocarEfeito, type SomDeEfeito } from './sonsSinteticos'
import type { Elemento } from './catalogo'

export type Ponto3D = { p: V; u: number; errou: boolean }

export const CORES: Record<Elemento, { a: Cor; b: Cor; escuro: Cor }> = {
  sangue: { a: 0xe0142c, b: 0xff5a4a, escuro: 0x4a0410 },
  morte: { a: 0x8d86a0, b: 0xd8d4e6, escuro: 0x0c0a12 },
  conhecimento: { a: 0xffc23d, b: 0xffecb0, escuro: 0x4a2f08 },
  energia: { a: 0x8a4dff, b: 0x59c8ff, escuro: 0x1c0b45 },
  medo: { a: 0xdfe6f5, b: 0xffffff, escuro: 0x07070c },
}

export class Palco {
  m: Motor
  de: Ponto3D
  alvos: Ponto3D[]
  u: number
  // Um metro da cena, em pixels do mapa.
  metro: number
  frente: number
  critico = false
  constructor(m: Motor, de: Ponto3D, alvos: Ponto3D[], metro: number, frente: number) {
    this.m = m
    this.de = de
    this.alvos = alvos
    this.u = de.u
    this.metro = metro
    this.frente = frente
  }

  // ---- Alvos ----
  alvosOuEu(): Ponto3D[] { return this.alvos.length ? this.alvos : [this.de] }
  alvosOuFrente(longe = 3): Ponto3D[] {
    if (this.alvos.length) return this.alvos
    return [{ p: v3(this.de.p.x + Math.cos(this.frente) * this.u * longe, this.de.p.y + Math.sin(this.frente) * this.u * longe), u: this.u, errou: true }]
  }
  // Centro de uma área: o meio dos alvos, ou um ponto à frente.
  centro(emMim = false): V {
    const l = this.alvos.length ? this.alvos : emMim ? [this.de] : this.alvosOuFrente()
    return l.reduce((s, x) => s.add(x.p), v3(0, 0)).multiplyScalar(1 / l.length)
  }
  area(metros: number) { return Math.min(12 * this.u, Math.max(1.4 * this.u, metros * this.metro)) }
  angulo(a: V, b: V) { return Math.atan2(b.y - a.y, b.x - a.x) || this.frente }

  em(s: number, fn: () => void) { if (s <= 0) fn(); else this.m.anim(s, undefined, fn) }
  som(s: SomDeEfeito, volume = 1, em = 0) { this.em(em, () => tocarEfeito(s, volume)) }
  alto(p: V, z: number) { return v3(p.x, p.y, z * this.u) }
  perto(p: V, r: number, z = 0) { const a = sorteio(0, 6.283), d = Math.sqrt(Math.random()) * r * this.u; return v3(p.x + Math.cos(a) * d, p.y + Math.sin(a) * d, z * this.u) }

  // ---- Partículas ----
  por(p: Particula) { this.m.particula(p) }
  clarao(p: V, cor: Cor, tam = 1.6, dur = 0.35, luz = 1) {
    this.por({ p, cor, tam: [tam * this.u, tam * 1.5 * this.u], vida: dur, tipo: 'brilho', soma: true, alfa: 1 })
    if (luz) this.m.luz(v3(p.x, p.y, p.z + this.u * 0.5), cor, luz, this.u * 2, dur * 1.4)
  }
  // Explosão de partículas pra todo lado (ou num cone, com dir + abre).
  solta(p: V, n: number, o: Omit<Particula, 'p' | 'v' | 'tam' | 'vida' | 'g'> & { vel: number; tam: number; cresce?: number; vida: number; sobe?: number; dir?: number; abre?: number; raio?: number; g?: number }) {
    const u = this.u
    for (let i = 0; i < n; i++) {
      const a = o.dir === undefined ? sorteio(0, 6.283) : o.dir + sorteio(-1, 1) * (o.abre ?? 0.4)
      const v = o.vel * u * sorteio(0.25, 1)
      const t = o.tam * u * sorteio(0.6, 1.3)
      this.por({ ...o, p: o.raio ? this.perto(p, o.raio, p.z / u) : p, v: v3(Math.cos(a) * v, Math.sin(a) * v, (o.sobe ?? 0) * u * sorteio(0.2, 1)), tam: [t, t * (o.cresce ?? 1)], vida: o.vida * sorteio(0.6, 1.2), g: (o.g ?? 0) * u })
    }
  }
  fagulhas(p: V, n: number, cor: Cor | [Cor, Cor], o: { vel?: number; vida?: number; dir?: number; abre?: number; tam?: number } = {}) {
    this.solta(p, n, { cor, tipo: 'fagulha', soma: true, vel: o.vel ?? 5, tam: o.tam ?? 0.26, cresce: 0.3, vida: o.vida ?? 0.45, sobe: 3, g: 9, arrasto: 2, dir: o.dir, abre: o.abre })
  }
  fumaca(p: V, n: number, cor: Cor | [Cor, Cor], o: { vel?: number; vida?: number; tam?: number; alfa?: number; dir?: number; abre?: number; sobe?: number; raio?: number } = {}) {
    this.solta(p, n, { cor, tipo: 'fumaca', vel: o.vel ?? 0.8, tam: o.tam ?? 0.7, cresce: 2.4, vida: o.vida ?? 1.4, alfa: o.alfa ?? 0.6, sobe: o.sobe ?? 0.5, arrasto: 1.6, giro: sorteio(-0.8, 0.8), turb: this.u * 0.6, dir: o.dir, abre: o.abre, raio: o.raio })
  }
  fogo(p: V, n: number, o: { cor?: Cor; vel?: number; vida?: number; tam?: number; dir?: number; abre?: number; raio?: number; sobe?: number } = {}) {
    this.solta(p, n, { cor: o.cor ?? 0xff6a12, tipo: 'fogo', soma: true, alfa: 0.7, vel: o.vel ?? 1.2, tam: o.tam ?? 0.6, cresce: 1.7, vida: o.vida ?? 0.6, sobe: o.sobe ?? 1.4, arrasto: 1.2, giro: sorteio(-1, 1), dir: o.dir, abre: o.abre, raio: o.raio })
  }
  sangue(p: V, n: number, o: { vel?: number; dir?: number; abre?: number; poca?: number; cor?: Cor } = {}) {
    const cor = o.cor ?? 0xa80d1c
    this.solta(p, n, { cor, tipo: 'gota', vel: o.vel ?? 2.6, tam: 0.1, vida: 1.5, sobe: 3.2, g: 9, chao: true, dir: o.dir, abre: o.abre })
    this.solta(p, Math.ceil(n / 4), { cor: [cor, 0x3a0308], tipo: 'fumaca', vel: (o.vel ?? 2.6) * 0.5, tam: 0.35, cresce: 1.8, vida: 0.5, alfa: 0.55, dir: o.dir, abre: o.abre })
    if (o.poca) this.poca(p, o.poca, cor, 3)
  }
  // Solta partículas durante um tempo.
  jorro(dur: number, porSegundo: number, fn: (k: number) => void) {
    let falta = 0
    this.m.anim(dur, (k, _t, dt) => { falta += dt * porSegundo; while (falta >= 1) { falta--; fn(k) } })
  }

  // ---- Formas ----
  plano(t: Plano, p: V, raio: number, dur: number, o: Parameters<Motor['plano']>[4]) { return this.m.plano(t, p, raio * this.u, dur, o) }
  onda(p: V, raio: number, cor: Cor, dur = 0.7, alfa = 1) { this.plano('onda', v3(p.x, p.y, p.z + 2), raio, dur, { cor, soma: true, alfa, ordem: 5 }) }
  poca(p: V, raio: number, cor: Cor, dur: number, brilho: Cor = 0xffffff) { this.plano('poca', v3(p.x, p.y, 0.5), raio, dur, { cor, cor2: brilho, par: [sorteio(0, 50), 0, 0, 0], ordem: 1, alfa: 0.95 }) }
  espiral(p: V, raio: number, dur: number, o: { cor?: Cor; cor2?: Cor; bracos?: number; torce?: number; gira?: number; alfa?: number; fecha?: boolean; soma?: boolean; z?: number } = {}) {
    this.plano('espiral', v3(p.x, p.y, (o.z ?? 0) * this.u + 1), raio, dur, { cor: o.cor ?? 0x0b0910, cor2: o.cor2 ?? 0x6f6780, par: [o.bracos ?? 3, o.torce ?? 7, o.gira ?? 4, o.fecha ? 1 : 0], soma: o.soma, alfa: o.alfa ?? 0.92, ordem: o.soma ? 5 : 3 })
  }
  sol(p: V, raio: number, cor: Cor, dur = 0.8) { this.plano('sol', v3(p.x, p.y, p.z + 3), raio, dur, { cor, soma: true, par: [sorteio(0, 90), 0, 0, 0], ordem: 6 }) }
  domo(p: V, raio: number, cor: Cor, dur: number, o: { hexa?: boolean; miolo?: number } = {}) {
    this.m.casca(v3(p.x, p.y, 0), dur, { cor, hexa: o.hexa, miolo: o.miolo ?? 0.2, raio: (k) => raio * this.u * chega(faixa(k, 0, 0.22)), alfa: (k) => 1 - faixa(k, 0.7, 1) })
  }
  estouro(p: V, raio: number, cor: Cor, dur = 0.5) { this.m.casca(p.clone(), dur, { cor, miolo: 0.35, raio: (k) => raio * this.u * chega(k), alfa: (k) => (1 - k) * 1.2 }) }
  bola(p: V, raio: number, cor: Cor, dur: number, segue?: () => V) { this.m.casca(p.clone(), dur, { cor, miolo: 1.1, segue, raio: (k) => raio * this.u * chega(faixa(k, 0, 0.3)) * (1 - parte(faixa(k, 0.85, 1))), alfa: () => 1 }) }
  feixe(p: V, raio: number, cor: Cor, dur: number, alfa = 0.9) { this.m.feixe(v3(p.x, p.y, 0), raio * this.u, 2.6 * this.u, cor, dur, alfa) }
  raio(a: V, b: V, cor: Cor = CORES.energia.a, dur = 0.5, o: { larg?: number; ramos?: number; desvio?: number; alfa?: number } = {}) {
    this.m.raio(a, b, cor, dur, { larg: (o.larg ?? 0.16) * this.u, ramos: o.ramos ?? 3, desvio: o.desvio === undefined ? undefined : o.desvio * this.u, alfa: o.alfa })
  }
  // Faíscas elétricas correndo em volta de alguém.
  eletrizar(p: V, dur: number, cor: Cor = CORES.energia.a, r = 0.55) {
    this.jorro(dur, 16, () => {
      const a = sorteio(0, 6.283), b = a + sorteio(0.8, 2.4)
      this.raio(v3(p.x + Math.cos(a) * r * this.u, p.y + Math.sin(a) * r * this.u, sorteio(0.05, 0.6) * this.u), v3(p.x + Math.cos(b) * r * this.u, p.y + Math.sin(b) * r * this.u, sorteio(0.05, 0.6) * this.u), cor, 0.13, { larg: 0.07, ramos: 1, desvio: 0.16 })
    })
  }
  circulo(p: V, raio: number, el: Elemento, dur = 1.6, cor: Cor = CORES[el].a) {
    const tex = new THREE.CanvasTexture(desenhoDoCirculo(el))
    const g = new THREE.Group()
    const mk = (c: Cor, soma: boolean) => {
      const m = new THREE.MeshBasicMaterial({ map: tex, color: soma ? c : linear(c), transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false })
      if (soma) Object.assign(m, { blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor })
      return m
    }
    const r = raio * this.u
    const chao = new THREE.Mesh(new THREE.PlaneGeometry(r * 2.06, r * 2.06), mk(CORES[el].escuro, false))
    const luz = new THREE.Mesh(new THREE.PlaneGeometry(r * 2, r * 2), mk(cor, true))
    const alto = new THREE.Mesh(new THREE.PlaneGeometry(r * 1.5, r * 1.5), mk(cor, true))
    for (const [i, x] of [chao, luz, alto].entries()) { x.renderOrder = 1 + i; g.add(x) }
    g.position.set(p.x, p.y, 1)
    this.m.objeto(g, dur, (k, t) => {
      const e = faixa(k, 0, 0.18), f = 1 - faixa(k, 0.72, 1)
      g.scale.setScalar(0.4 + 0.6 * chega(e))
      chao.rotation.z = luz.rotation.z = t * 0.7
      alto.rotation.z = -t * 1.2
      alto.position.z = 0.35 * this.u * chega(e)
      ;(chao.material as THREE.Material).opacity = 0.75 * e * f
      ;(luz.material as THREE.Material).opacity = 1.1 * e * f
      ;(alto.material as THREE.Material).opacity = 0.45 * e * f
      if (k >= 1) tex.dispose()
    })
  }

  // ---- Objetos ----
  objeto(m: Modelo, dur: number, passo: (o: THREE.Object3D, k: number, t: number) => void, tam = 1, cor?: Cor) {
    const o = modelo(m, cor)
    const fora = new THREE.Group()
    fora.add(o)
    fora.scale.setScalar(tam * this.u)
    this.m.objeto(fora, dur, (k, t) => passo(fora, k, t))
  }
  // Símbolo 3D que sobe do token, gira e some.
  simbolo(m: Modelo, p: V, o: { cor?: Cor; dur?: number; tam?: number; gira?: number; z?: number; em?: number; pulsa?: boolean } = {}) {
    this.em(o.em ?? 0, () => {
      const tam = (o.tam ?? 0.7) * this.u
      this.objeto(m, o.dur ?? 1.5, (g, k, t) => {
        const e = faixa(k, 0, 0.2), f = 1 - faixa(k, 0.8, 1)
        g.position.set(p.x, p.y, ((o.z ?? 0.7) * chega(e) + 0.25 * k) * this.u)
        g.rotation.set(Math.sin(t * 2.2) * 0.3, Math.sin(t * (o.gira ?? 2.4)) * 0.75, 0)
        g.scale.setScalar(Math.max(0.001, tam * chega(e) * suave(f) * (o.pulsa ? 1 + 0.16 * Math.max(0, Math.sin(t * 9)) : 1)))
        g.getObjectByName('horas')?.rotation.set(0, 0, -t * 1.4)
        g.getObjectByName('minutos')?.rotation.set(0, 0, -t * 9)
      }, 1, o.cor)
    })
  }
  sombra(dur: number, tam: number, onde: () => V) {
    this.plano('sombra', onde(), tam, dur, { cor: 0x000000, ordem: 0, segue: () => { const p = onde(); return v3(p.x + p.z * 0.25, p.y - p.z * 0.3, 0.4) } })
  }
  // Pedaços voando: lascas, estilhaços, dentes, vidro.
  lascas(m: Modelo, p: V, n: number, o: { cor?: Cor; vel?: number; tam?: number; vida?: number; sobe?: number; dir?: number; abre?: number } = {}) {
    for (let i = 0; i < n; i++) {
      const a = o.dir === undefined ? sorteio(0, 6.283) : o.dir + sorteio(-1, 1) * (o.abre ?? 0.5)
      const v = (o.vel ?? 3) * this.u * sorteio(0.4, 1), giro = v3(sorteio(-9, 9), sorteio(-9, 9), sorteio(-9, 9))
      const pos = p.clone(), vel = v3(Math.cos(a) * v, Math.sin(a) * v, (o.sobe ?? 3) * this.u * sorteio(0.4, 1))
      let antes = 0
      const tam = (o.tam ?? 0.3) * sorteio(0.6, 1.3)
      this.objeto(m, (o.vida ?? 0.9) * sorteio(0.7, 1.2), (g, k, t) => {
        const dt = t - antes
        antes = t
        vel.z -= 9 * this.u * dt
        pos.addScaledVector(vel, dt)
        if (pos.z < 0) { pos.z = 0; vel.multiplyScalar(0.35); vel.z = Math.abs(vel.z); giro.multiplyScalar(0.5) }
        g.position.copy(pos)
        g.rotation.set(giro.x * t, giro.y * t, giro.z * t)
        g.scale.setScalar(Math.max(0.001, tam * this.u * (1 - faixa(k, 0.75, 1))))
      }, 1, o.cor)
    }
  }

  // Coisa que voa de um ponto a outro: bala, flecha, granada em arco…
  voar(a: V, b: V, o: { m?: Modelo; cor?: Cor; tam?: number; vel: number; arco?: number; giro?: number; sombra?: number; rastro?: (p: V, k: number) => void; rastros?: number }, chegou: () => void) {
    const dist = a.distanceTo(b), dur = Math.max(0.07, dist / (o.vel * this.u))
    const ang = Math.atan2(b.y - a.y, b.x - a.x)
    const onde = (k: number) => { const p = a.clone().lerp(b, k); p.z += Math.sin(k * Math.PI) * (o.arco ?? 0) * this.u; return p }
    let p = a.clone()
    if (o.m) this.objeto(o.m, dur, (g, k, t) => {
      p = onde(k)
      g.position.copy(p)
      const q = onde(Math.min(1, k + 0.02))
      g.rotation.set(0, 0, 0)
      if (o.giro) g.rotation.set(t * o.giro * 0.7, t * o.giro * 0.4, ang + t * o.giro)
      else { g.rotation.order = 'ZYX'; g.rotation.set(0, -Math.atan2(q.z - p.z, Math.hypot(q.x - p.x, q.y - p.y) || 1), ang) }
    }, o.tam ?? 1, o.cor)
    if (o.sombra) this.sombra(dur, o.sombra, () => p)
    let feito = 0
    const total = (o.rastros ?? 14) * Math.max(1, dist / this.u / 2)
    this.m.anim(dur, (k) => {
      if (!o.m) p = onde(k)
      while (o.rastro && feito < total * k) { o.rastro(onde(feito / total), k); feito++ }
    }, chegou)
  }

  // ---- Combate ----
  // Para onde o ataque vai de verdade: quem errou passa do lado e segue.
  mira(a: Ponto3D, z = 0.35): V {
    const ang = this.angulo(this.de.p, a.p)
    if (!a.errou || !this.alvos.length) return this.alto(a.p, z).add(v3(sorteio(-0.08, 0.08) * a.u, sorteio(-0.08, 0.08) * a.u))
    const lado = Math.random() < 0.5 ? 1 : -1
    return v3(a.p.x + Math.cos(ang) * a.u * 1.6 - Math.sin(ang) * a.u * 0.8 * lado, a.p.y + Math.sin(ang) * a.u * 1.6 + Math.cos(ang) * a.u * 0.8 * lado, z * this.u)
  }
  boca(a: V, z = 0.4, longe = 0.5): V { const g = this.angulo(this.de.p, a); return v3(this.de.p.x + Math.cos(g) * longe * this.u, this.de.p.y + Math.sin(g) * longe * this.u, z * this.u) }

  tiro(a: Ponto3D, o: { tam?: number; vel?: number; espalha?: number; cor?: Cor; m?: Modelo; fumaca?: number; impacto?: (p: V, dir: number) => void; capsula?: boolean; clarao?: number }) {
    const fim = this.mira(a)
    if (o.espalha) fim.add(v3(sorteio(-1, 1) * o.espalha * this.u, sorteio(-1, 1) * o.espalha * this.u))
    const ini = this.boca(fim), dir = this.angulo(ini, fim), cor = o.cor ?? 0xffb347
    const f = o.clarao ?? 1
    if (f) {
      this.clarao(ini, cor, 0.9 * f, 0.13, 1.4 * f)
      this.fogo(ini, 5, { vel: 3 * f, tam: 0.3 * f, vida: 0.12, dir, abre: 0.35, sobe: 0 })
      this.fagulhas(ini, 6, cor, { vel: 6, vida: 0.18, dir, abre: 0.5, tam: 0.18 })
      this.fumaca(ini, Math.round(4 * (o.fumaca ?? 1)), 0xb9b4ac, { vel: 1, tam: 0.3 * f, vida: 0.8, alfa: 0.35, dir, abre: 0.6 })
    }
    if (o.capsula !== false) this.lascas('capsula', ini, 1, { vel: 1.8, tam: 0.9, dir: dir - 1.6, abre: 0.3, sobe: 2.6, vida: 0.7 })
    this.voar(ini, fim, {
      m: o.m ?? 'bala', tam: (o.tam ?? 1) * 1.7, vel: o.vel ?? 10, sombra: 0.12, rastros: 20,
      rastro: (p) => {
        this.por({ p, v: v3(Math.cos(dir), Math.sin(dir)).multiplyScalar(this.u * 0.8), cor, tam: [this.u * 0.3 * (o.tam ?? 1), 0], vida: 0.16, tipo: 'fagulha', soma: true, alfa: 0.9 })
        if (Math.random() < 0.25) this.por({ p, cor: 0xcfcac0, tam: [this.u * 0.08, this.u * 0.26], vida: 0.5, tipo: 'fumaca', alfa: 0.25 })
      },
    }, () => (a.errou ? this.poeira(fim, dir) : (o.impacto ?? ((p, d) => this.ferir(p, d)))(fim, dir)))
  }
  poeira(p: V, dir?: number) {
    this.fagulhas(p, 7, 0xffd9a0, { vel: 3, dir: dir === undefined ? undefined : dir + Math.PI, abre: 0.9 })
    this.fumaca(p, 5, 0xa89a86, { tam: 0.35, vida: 0.7, vel: 0.9 })
  }
  ferir(p: V, dir?: number, forca = 1) {
    const f = forca * (this.critico ? 1.7 : 1)
    this.clarao(p, 0xff5a3c, 0.7 * f, 0.16, 0.7)
    this.sangue(p, Math.round(14 * f), { vel: 2.8 * f, dir, abre: 0.8 })
    this.fagulhas(p, Math.round(6 * f), 0xffc27a, { vel: 4, dir: dir === undefined ? undefined : dir + Math.PI, abre: 1 })
    this.som('impacto-carne', 0.8)
    if (this.critico) { this.onda(p, 1.5, 0xff5030, 0.5); this.m.tremer(0.6) }
  }

  // Golpe corpo a corpo: a arma aparece perto do alvo, arma o golpe e passa com o rastro.
  golpe(a: Ponto3D, m: Modelo, o: { estilo?: 'corte' | 'estocada' | 'pancada'; cor?: Cor; tam?: number; vezes?: number; som?: SomDeEfeito; abre?: number; impacto?: (p: V, dir: number) => void } = {}) {
    const fim = this.mira(a, 0.25)
    const dir = this.angulo(this.de.p, a.p), tam = (o.tam ?? 1.25), alcance = tam * 0.95
    const base = v3(fim.x - Math.cos(dir) * alcance * this.u, fim.y - Math.sin(dir) * alcance * this.u, 0.35 * this.u)
    // De longe a arma corre até o alvo; de perto, já sai da mão.
    const ini = this.alto(this.de.p, 0.45)
    const vezes = o.vezes ?? 1
    for (let i = 0; i < vezes; i++) this.em(i * 0.26, () => {
      const lado = i % 2 ? -1 : 1, estilo = o.estilo ?? 'corte', dur = 0.62
      this.som(o.som ?? 'vento', 0.7, 0.16)
      this.sombra(dur, 0.4 * tam, () => fim)
      this.objeto(m, dur, (g, k) => {
        const vem = chega(faixa(k, 0, 0.3)), bate = suave(faixa(k, 0.3, 0.52)), sai = faixa(k, 0.72, 1)
        g.position.lerpVectors(ini, base, vem)
        g.rotation.order = 'ZYX'
        if (estilo === 'corte') {
          g.rotation.set(-0.5 * lado, -0.35 + 0.5 * bate, dir + lado * (1.75 * (vem - bate * 1.0) - bate * 1.25))
          g.position.z += Math.sin(bate * Math.PI) * 0.3 * this.u
        } else if (estilo === 'estocada') {
          const e = -0.55 * vem + bate * 0.85 - faixa(k, 0.55, 0.8) * 0.3
          g.position.x += Math.cos(dir) * e * this.u
          g.position.y += Math.sin(dir) * e * this.u
          g.rotation.set(0, 0.06, dir)
        } else {
          g.rotation.set(0, -1.75 * vem + 1.85 * bate, dir)
          g.position.z += 0.25 * this.u * (vem - bate)
        }
        g.scale.setScalar(Math.max(0.001, tam * this.u * vem * (1 - sai)))
      })
      this.em(dur * 0.3, () => {
        if (estilo === 'corte') this.plano('golpe', v3(base.x, base.y, 0.45 * this.u), alcance * 1.25, 0.42, { cor: o.cor ?? 0xbfe0ff, soma: true, gira: dir, par: [o.abre ?? 1.25, 0, 0, 0], inclina: [0.28 * lado, 0], ordem: 7 })
        else if (estilo === 'estocada') this.jorro(0.1, 90, () => this.por({ p: this.perto(fim, 0.12, 0.3), v: v3(Math.cos(dir), Math.sin(dir)).multiplyScalar(5 * this.u), cor: o.cor ?? 0xcfe6ff, tam: [this.u * 0.55, this.u * 0.2], vida: 0.16, tipo: 'fagulha', soma: true }))
      })
      this.em(dur * 0.45, () => {
        if (a.errou) return
        ;(o.impacto ?? ((p, d) => this.ferir(p, d)))(fim, dir + (estilo === 'corte' ? -lado * 0.9 : 0))
        if (estilo === 'pancada') { this.onda(v3(fim.x, fim.y, 0), 1.3, 0xffe2b8, 0.4); this.fumaca(v3(fim.x, fim.y, 0), 8, 0xa89a86, { vel: 2, tam: 0.35, vida: 0.7 }); this.m.tremer(0.5) }
      })
    })
  }
  // Garras: três riscos de uma vez.
  riscos(a: Ponto3D, cor: Cor, n = 3, impacto?: (p: V, d: number) => void) {
    const fim = this.mira(a, 0.3), dir = this.angulo(this.de.p, a.p)
    this.som('corte', 0.9)
    for (let i = 0; i < n; i++) {
      const s = (i - (n - 1) / 2) * 0.24
      this.em(i * 0.03, () => this.plano('golpe', v3(fim.x - Math.cos(dir) * (0.75 - s) * this.u, fim.y - Math.sin(dir) * (0.75 - s) * this.u, (0.35 + i * 0.05) * this.u), 1, 0.4, { cor, soma: true, gira: dir, par: [0.75, 0, 0, 0], inclina: [0.3, 0.1], ordem: 7 }))
    }
    if (!a.errou) this.em(0.14, () => (impacto ?? ((p, d) => this.ferir(p, d)))(fim, dir + 0.9))
  }

  explosao(p: V, raio: number, o: { cor?: Cor; fumaca?: Cor; estilhaco?: boolean; som?: SomDeEfeito | null; forca?: number } = {}) {
    const cor = o.cor ?? 0xff8a2a, n = Math.min(2.2, 0.7 + raio * 0.25)
    if (o.som !== null) this.som(o.som ?? 'explosao')
    this.m.tremer((o.forca ?? 1) * Math.min(1.6, 0.6 + raio * 0.2))
    this.clarao(v3(p.x, p.y, this.u * 0.3), cor, raio * 1.9, 0.3, 2)
    this.sol(p, raio * 1.6, cor, 0.55)
    this.m.casca(p.clone(), 0.32, { cor, miolo: 0.3, raio: (k) => raio * 0.8 * this.u * chega(k), alfa: (k) => (1 - k) * 0.7 })
    this.onda(p, raio * 1.35, 0xffe6c0, 0.6)
    this.fogo(p, Math.round(26 * n), { cor, vel: raio * 1.8, tam: raio * 0.55, vida: 0.75, sobe: raio * 1.2, raio: raio * 0.2 })
    this.fagulhas(p, Math.round(34 * n), [0xfff0b0, cor], { vel: raio * 5, vida: 0.8 })
    this.em(0.12, () => this.fumaca(p, Math.round(20 * n), [o.fumaca ?? 0x5c524a, 0x24201e], { vel: raio * 1.1, tam: raio * 0.55, vida: 2, alfa: 0.75, sobe: raio * 0.7, raio: raio * 0.3 }))
    if (o.estilhaco !== false) this.lascas('peca', p, Math.round(9 * n), { cor: 0x3a3a3e, vel: raio * 2.4, sobe: 5, tam: 0.35 })
    this.plano('poca', v3(p.x, p.y, 0.4), raio * 0.95, 3.2, { cor: 0x14100e, cor2: 0x14100e, par: [sorteio(0, 50), 0, 0, 0], alfa: 0.7, ordem: 0 })
  }
  // Nuvem que se espalha e fica um tempo na área.
  nuvem(p: V, raio: number, cor: Cor | [Cor, Cor], dur = 2.6, o: { alfa?: number; n?: number } = {}) {
    const n = Math.round((o.n ?? 26) * Math.min(3, Math.max(1, raio * 0.55)))
    this.fumaca(p, Math.round(n / 3), cor, { vel: raio * 1.6, tam: raio * 0.35, vida: dur * 0.8, alfa: o.alfa ?? 0.6 })
    this.jorro(dur * 0.45, n / (dur * 0.45), () => this.por({ p: this.perto(p, raio * 0.85, sorteio(0.05, 0.6)), v: v3(sorteio(-0.3, 0.3) * this.u, sorteio(-0.3, 0.3) * this.u, 0.1 * this.u), cor, tam: [raio * 0.35 * this.u, raio * 0.95 * this.u], vida: dur * sorteio(0.45, 0.65), tipo: 'fumaca', alfa: o.alfa ?? 0.6, giro: sorteio(-0.5, 0.5), turb: this.u * 0.5 }))
  }
  // Arremesso em arco (granada, dinamite, frasco).
  arremesso(p: V, m: Modelo, tam: number, chegou: () => void, rastro?: (p: V, k: number) => void) {
    this.som('vento', 0.6)
    this.voar(this.alto(this.de.p, 0.5), v3(p.x, p.y, 0.1 * this.u), { m, tam, vel: 6.5, arco: 1.5, giro: 9, sombra: 0.35, rastro, rastros: 10 }, chegou)
  }
  tentaculo(p: V, ang: number, o: { cor?: Cor; dur?: number; alto?: number; longe?: number; grosso?: number; agarra?: V; emite?: Cor; brilho?: number } = {}) {
    const u = this.u, fase = sorteio(0, 6), alt = (o.alto ?? 1) * u, lon = (o.longe ?? 0.7) * u
    this.m.tubo(o.dur ?? 2, o.cor ?? 0x0d0b12, (s, k, t) => {
      const sai = chega(faixa(k, 0, 0.2)) * (1 - parte(faixa(k, 0.82, 1)))
      const l = s * sai, w = Math.sin(t * 4 + s * 5 + fase) * 0.2 * s * u
      const q = v3(p.x + Math.cos(ang) * lon * l - Math.sin(ang) * w, p.y + Math.sin(ang) * lon * l + Math.cos(ang) * w, Math.sin(l * 2.2) * alt)
      if (o.agarra) q.lerp(v3(o.agarra.x + Math.cos(ang * 1 + s * 5 + t) * 0.35 * u, o.agarra.y + Math.sin(ang * 1 + s * 5 + t) * 0.35 * u, (0.2 + s * 0.35) * u), Math.pow(l, 2) * suave(faixa(k, 0.15, 0.35)))
      return q
    }, (s) => (o.grosso ?? 0.11) * u * (1 - s * 0.88), { emite: o.emite, brilho: o.brilho })
  }
  // Laço/anel que aperta em volta do alvo.
  laco(p: V, cor: Cor, dur: number, o: { z?: number; r?: number; em?: number; grosso?: number; volta?: number } = {}) {
    this.em(o.em ?? 0, () => this.m.tubo(dur, cor, (s, k, t) => {
      const r = (o.r ?? 0.55) * this.u * (2 - chega(faixa(k, 0, 0.3))), a = s * 6.4 * chega(faixa(k, 0, 0.3)) + t * (o.volta ?? 1.5)
      return v3(p.x + Math.cos(a) * r, p.y + Math.sin(a) * r, ((o.z ?? 0.4) + Math.sin(a * 2 + t * 3) * 0.07) * this.u)
    }, () => (o.grosso ?? 0.045) * this.u, { emite: cor, brilho: 1.3, soma: true }))
  }
  // Fluido/energia correndo de um pro outro.
  fluxo(a: V, b: V, dur: number, o: { cor: Cor | [Cor, Cor]; tipo?: Particula['tipo']; soma?: boolean; taxa?: number; tam?: number; arco?: number }, chegou?: () => void) {
    const ini = this.alto(a, 0.35), fim = this.alto(b, 0.35), viaja = Math.max(0.3, ini.distanceTo(fim) / (7 * this.u))
    this.jorro(dur, o.taxa ?? 60, () => {
      const lado = sorteio(-0.3, 0.3) * this.u, z = sorteio(0.3, 1) * (o.arco ?? 0.7) * this.u, ang = this.angulo(a, b), sai = this.perto(ini, 0.25, 0.35)
      const t = (o.tam ?? 0.14) * this.u * sorteio(0.6, 1.3)
      this.m.anim(viaja, (k) => {
        const p = sai.clone().lerp(fim, suave(k)); const arco = Math.sin(k * Math.PI)
        p.x += -Math.sin(ang) * lado * arco * 2; p.y += Math.cos(ang) * lado * arco * 2; p.z += z * arco
        this.por({ p, cor: o.cor, tam: [t, t * 0.6], vida: 0.09, tipo: o.tipo ?? 'gota', soma: o.soma, alfa: 0.95 })
      })
    })
    if (chegou) this.em(viaja, chegou)
  }
  subindo(p: V, dur: number, taxa: number, o: { cor: Cor | [Cor, Cor]; tipo: Particula['tipo']; tam?: number; raio?: number; vel?: number; soma?: boolean; vida?: number; alfa?: number }) {
    this.jorro(dur, taxa, () => {
      const t = (o.tam ?? 0.16) * this.u * sorteio(0.6, 1.3)
      this.por({ p: this.perto(p, o.raio ?? 0.55, 0.05), v: v3(sorteio(-0.15, 0.15) * this.u, sorteio(0, 0.35) * this.u, (o.vel ?? 1.1) * this.u * sorteio(0.6, 1.2)), cor: o.cor, tam: [t, t * 0.8], vida: (o.vida ?? 1) * sorteio(0.7, 1.2), tipo: o.tipo, soma: o.soma ?? true, alfa: o.alfa ?? 1, turb: this.u * 0.5, giro: o.tipo === 'cruz' ? 0 : sorteio(-2, 2) })
    })
  }
  // Partículas de volta pro centro (sugar, implodir).
  sugar(p: V, raio: number, dur: number, taxa: number, o: { cor: Cor | [Cor, Cor]; tipo?: Particula['tipo']; soma?: boolean; tam?: number }) {
    const c = this.alto(p, 0.25)
    this.jorro(dur, taxa, () => {
      const a = sorteio(0, 6.283), r = raio * this.u * sorteio(0.7, 1), t = (o.tam ?? 0.2) * this.u
      this.por({ p: v3(p.x + Math.cos(a) * r, p.y + Math.sin(a) * r, sorteio(0, 0.8) * this.u), v: v3(-Math.sin(a) * raio * 1.4 * this.u, Math.cos(a) * raio * 1.4 * this.u), cor: o.cor, tam: [t, t * 0.2], vida: 0.75, tipo: o.tipo ?? 'fagulha', soma: o.soma ?? true, puxa: { p: c, forca: raio * 9 * this.u, roda: raio * 2 * this.u } })
    })
  }
  curar(p: V, cor: Cor = 0x3fe07f, dur = 1.5) {
    this.som('cura')
    this.feixe(p, 0.55, cor, dur, 0.55)
    this.onda(p, 1.1, cor, 0.8, 0.8)
    this.subindo(p, dur * 0.7, 15, { cor, tipo: 'cruz', tam: 0.24, vida: 1.1, soma: false })
    this.subindo(p, dur * 0.8, 26, { cor: [0xffffff, cor], tipo: 'estrela', tam: 0.18 })
  }
  // Mão que conjura: um brilho do elemento junta antes de sair.
  conjura(el: Elemento, dur = 0.5) {
    this.circulo(this.de.p, 0.95, el, dur + 0.9)
    this.sugar(this.de.p, 0.9, dur, 45, el === 'morte' ? { cor: 0x15121c, tipo: 'cinza', soma: false, tam: 0.14 } : { cor: CORES[el].b })
  }
}
