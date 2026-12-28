// As cenas: o que acontece no mapa em cada arma, item e ritual (28/12).
import { chega, faixa, sorteio, suave, v3, type V } from './motor'
import { CORES, type Palco, type Ponto3D } from './palco'
import type { Disparo, EfeitoDeArma, EfeitoDeItem, Elemento, JeitoDoRitual, RitualConhecido } from './catalogo'

type Receita = (c: Palco) => void
const SANGUE = CORES.sangue.a, OURO = CORES.conhecimento.a, ROXO = CORES.energia.a, AZUL = CORES.energia.b, LODO = 0x0d0b12, BRANCO = 0xffffff
const cada = (c: Palco, fn: (a: Ponto3D, i: number) => void) => c.alvosOuFrente().forEach(fn)
const cadaOuEu = (c: Palco, fn: (a: Ponto3D, i: number) => void) => c.alvosOuEu().forEach(fn)

// ---------- Peças compartilhadas ----------
const chamas = (c: Palco, p: V, dur = 1.2, cor = 0xff7a1a) => {
  c.jorro(dur, 34, () => c.fogo(c.perto(p, 0.4), 1, { cor, tam: 0.5, vida: 0.6, vel: 0.3 }))
  c.jorro(dur, 8, () => c.fumaca(c.perto(p, 0.35, 0.5), 1, 0x2b2623, { tam: 0.35, vida: 1, alfa: 0.4 }))
  c.jorro(dur, 12, () => c.fagulhas(c.perto(p, 0.3), 1, cor, { vel: 1, vida: 0.7, tam: 0.14 }))
}
const congelar = (c: Palco, p: V) => {
  c.som('gelo')
  c.nuvem(p, 1, [0xe8f8ff, 0x9fd4ee], 1.6, { alfa: 0.45, n: 12 })
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * 6.283 + sorteio(-0.2, 0.2), d = sorteio(0.32, 0.62) * c.u, gira = sorteio(0, 6), t = sorteio(0.7, 1.15)
    c.objeto('cristal', 2.1, (g, k) => {
      g.position.set(p.x + Math.cos(a) * d, p.y + Math.sin(a) * d, 0.12 * c.u)
      g.rotation.set(Math.PI / 2 - Math.sin(a) * 0.7, Math.cos(a) * 0.7, gira)
      g.scale.setScalar(Math.max(0.001, t * c.u * chega(faixa(k, i * 0.02, 0.16 + i * 0.02)) * (1 - faixa(k, 0.85, 1))))
    })
  }
  c.em(1.8, () => { c.som('vidro', 0.7); c.lascas('cristal', p, 9, { tam: 0.25, vel: 2 }) })
}
const jato = (c: Palco, a: Ponto3D, dur: number, fn: (p: V, v: V, dir: number) => void, taxa = 110) => {
  const fim = c.mira(a, 0.25), ini = c.boca(fim, 0.4), dir = c.angulo(ini, fim), dist = ini.distanceTo(fim)
  c.jorro(dur, taxa, () => { const g = dir + sorteio(-0.13, 0.13), v = dist * 2.4 * sorteio(0.85, 1.1); fn(ini, v3(Math.cos(g) * v, Math.sin(g) * v, sorteio(-0.1, 0.25) * c.u), dir) })
}
const nosTeusOlhos = (c: Palco, a: Ponto3D, cor: number) => { c.simbolo('olho', a.p, { cor, tam: 0.75, dur: 1.7 }); c.sol(a.p, 1.2, cor, 1.2) }
const fios = (c: Palco, a: V, b: V, cor: number, dur = 1.4, n = 3) => {
  for (let i = 0; i < n; i++) c.m.tubo(dur, cor, (s, k, t) => {
    const w = Math.sin(s * 9 - t * 7 + i * 2.1) * 0.2 * c.u * Math.sin(s * Math.PI), g = c.angulo(a, b), q = c.alto(a, 0.4).lerp(c.alto(b, 0.4), s * chega(faixa(k, 0, 0.3)))
    return v3(q.x - Math.sin(g) * w, q.y + Math.cos(g) * w, q.z + (0.2 + Math.cos(s * 9 - t * 7 + i * 2.1) * 0.15) * c.u)
  }, () => 0.022 * c.u, { emite: cor, brilho: 1.6, soma: true })
}
const glifos = (c: Palco, p: V, dur: number, cor = OURO, taxa = 18) => {
  c.subindo(p, dur, taxa, { cor: [cor, 0xfff2cc], tipo: 'estrela', tam: 0.24, raio: 0.7 })
  c.circulo(p, 0.85, 'conhecimento', dur + 0.4, cor)
}
const copia = (c: Palco, p: V, cor: number, dur: number, tam = 1.05) => {
  c.objeto('vulto', dur, (g, k, t) => {
    g.position.set(p.x, p.y, Math.sin(t * 3) * 0.03 * c.u)
    const s = tam * c.u * chega(faixa(k, 0, 0.2)) * (1 - faixa(k, 0.85, 1))
    g.scale.set(Math.max(0.001, s), Math.max(0.001, s), Math.max(0.001, s * (1 + sorteio(-0.05, 0.05))))
  }, 1, cor)
  c.plano('chuvisco', v3(p.x, p.y, 0.75 * c.u), 0.7, dur, { cor, cor2: BRANCO, soma: true, par: [16, 0, 0, 0], alfa: 0.55, ordem: 8 })
}
const tique = (c: Palco, p: V, o: { cor?: number; dur?: number; tam?: number } = {}) => { c.som('relogio'); c.simbolo('relogio', p, { tam: o.tam ?? 0.95, dur: o.dur ?? 1.8, gira: 1.2, cor: o.cor }) }
const cinzas = (c: Palco, p: V, n: number, vel = 1.6, dir?: number) => {
  c.solta(p, n, { cor: [0x4a4650, 0x17141c], tipo: 'cinza', vel, tam: 0.12, vida: 1.5, sobe: 1, arrasto: 1, turb: c.u * 1.5, giro: 3, dir, abre: 0.4 })
}
const protege = (c: Palco, p: V, cor: number, o: { hexa?: boolean; dur?: number; m?: boolean } = {}) => {
  c.som('escudo')
  c.domo(p, 0.95, cor, o.dur ?? 2.2, { hexa: o.hexa })
  c.onda(p, 1.4, cor, 0.7)
  if (o.m !== false) c.simbolo('escudo', p, { cor, tam: 0.6, dur: 1.6 })
}
const fortalece = (c: Palco, p: V, cor: number, dur = 1.6) => {
  c.feixe(p, 0.6, cor, dur, 0.7)
  c.onda(p, 1.2, cor, 0.6)
  for (let i = 0; i < 3; i++) c.simbolo('seta', v3(p.x + (i - 1) * 0.36 * c.u, p.y - 0.1 * c.u), { cor, tam: 0.42, dur: 1.1, em: i * 0.13, gira: 5, z: 0.9 })
}
const veias = (c: Palco, p: V, dur: number, n = 7, r = 0.75) => {
  for (let i = 0; i < n; i++) {
    const a = (i / n) * 6.283 + sorteio(-0.2, 0.2), f = sorteio(0, 6)
    c.m.tubo(dur, 0x8c0a18, (s, k) => { const l = s * chega(faixa(k, 0, 0.35)), w = Math.sin(s * 7 + f) * 0.09 * c.u; return v3(p.x + Math.cos(a) * l * r * c.u - Math.sin(a) * w, p.y + Math.sin(a) * l * r * c.u + Math.cos(a) * w, (0.14 + Math.sin(l * 3) * 0.14) * c.u) },
      (s) => 0.045 * c.u * (1 - s * 0.7), { emite: 0xff1530, brilho: 0.5 })
  }
}
const arrebenta = (c: Palco, p: V, f = 1) => {
  c.m.tremer(0.9 * f)
  c.clarao(c.alto(p, 0.3), SANGUE, 2 * f, 0.35, 1.6)
  c.estouro(c.alto(p, 0.2), 0.9 * f, SANGUE, 0.35)
  c.sangue(c.alto(p, 0.3), Math.round(70 * f), { vel: 4.2 * f, poca: 1.4 * f })
  c.fumaca(p, 14, [0xb01022, 0x3a0308], { vel: 2.2 * f, tam: 0.6 * f, vida: 0.9, alfa: 0.7 })
  c.lascas('peca', c.alto(p, 0.3), 10, { cor: 0x7a0a16, vel: 3 * f, tam: 0.38 })
}
const nevoaDoMedo = (c: Palco, p: V, raio: number, dur = 2.6) => {
  c.nuvem(p, raio, [0xe6e9f2, 0x3b3d49], dur, { alfa: 0.55 })
  c.subindo(p, dur * 0.6, 14, { cor: BRANCO, tipo: 'cinza', raio: raio * 0.7, soma: false, tam: 0.12 })
}

// ---------- Armas ----------
type ReceitaDeArma = (c: Palco, a: Ponto3D) => void
const tiros = (n: number, passo: number, o: Parameters<Palco['tiro']>[1]): ReceitaDeArma => (c, a) => { for (let i = 0; i < n; i++) c.em(i * passo, () => c.tiro(a, { espalha: 0.1, ...o })) }
const golpeElemental = (el: Elemento, chegou: (c: Palco, p: V, d: number) => void): ReceitaDeArma => (c, a) => {
  const fim = c.mira(a), ini = c.boca(fim), cor = CORES[el]
  c.bola(ini, 0.24, cor.a, 0.3)
  c.em(0.22, () => {
    c.som('vento-grave', 0.7)
    c.voar(ini, fim, { vel: 8, rastros: 26, rastro: (p) => { c.por({ p, cor: el === 'morte' ? 0x14111a : [cor.b, cor.a], tam: [c.u * 0.5, c.u * 0.1], vida: 0.35, tipo: el === 'morte' ? 'fumaca' : 'brilho', soma: el !== 'morte' }); c.fagulhas(p, 1, cor.a, { vel: 1, tam: 0.14 }) } }, () => (a.errou ? c.poeira(fim) : chegou(c, fim, c.angulo(ini, fim))))
  })
}

export const ARMAS: Record<EfeitoDeArma, ReceitaDeArma> = {
  pistola: (c, a) => c.tiro(a, {}),
  revolver: (c, a) => c.tiro(a, { tam: 1.25, clarao: 1.3, fumaca: 2, capsula: false }),
  escopeta: (c, a) => { for (let i = 0; i < 8; i++) c.tiro(a, { tam: 0.65, espalha: 0.42, clarao: i ? 0 : 1.9, fumaca: 2, capsula: !i, vel: sorteio(8, 11) }); c.m.tremer(0.5) },
  rajada: tiros(7, 0.075, { tam: 0.85, espalha: 0.22, clarao: 0.85, fumaca: 0.4 }),
  fuzil: tiros(3, 0.09, { tam: 1.05, vel: 13 }),
  preciso: (c, a) => {
    const fim = c.mira(a)
    c.tiro(a, { tam: 1.5, vel: 20, clarao: 1.6, impacto: (p, d) => { c.ferir(p, d, 1.5); c.onda(p, 1, BRANCO, 0.35) } })
    c.jorro(0.12, 160, () => { const p = c.boca(fim).lerp(fim, Math.random()); c.por({ p, cor: 0xd8e6f2, tam: [c.u * 0.1, c.u * 0.34], vida: 0.9, tipo: 'fumaca', alfa: 0.3 }) })
  },
  foguete: (c, a) => {
    const fim = c.mira(a, 0.2), ini = c.boca(fim), dir = c.angulo(ini, fim)
    c.som('foguete')
    c.fumaca(c.de.p, 14, 0xc9c2b8, { dir: dir + Math.PI, abre: 0.5, vel: 3, tam: 0.5 })
    c.voar(ini, fim, { m: 'foguete', tam: 1.1, vel: 8.5, sombra: 0.4, rastros: 36, rastro: (p) => { c.fogo(p, 1, { tam: 0.32, vida: 0.25, vel: 0.2 }); c.fumaca(p, 1, [0xd8d2ca, 0x7a746e], { tam: 0.24, vida: 1.2, vel: 0.2, alfa: 0.55 }) } }, () => c.explosao(fim, 2.4))
  },
  granadeira: (c, a) => { const f = c.mira(a, 0); c.clarao(c.boca(f), 0xffb347, 1, 0.15); c.som('cravar'); c.arremesso(f, 'granada', 0.8, () => c.explosao(f, 2)) },
  chamas: (c, a) => {
    c.som('fogo')
    jato(c, a, 1.1, (p, v) => { c.por({ p, v, cor: 0xff7a1a, tam: [c.u * 0.18, c.u * 0.95], vida: sorteio(0.45, 0.65), tipo: 'fogo', soma: true, arrasto: 1.2, giro: 2 }); if (Math.random() < 0.18) c.por({ p, v: v.clone().multiplyScalar(0.8), cor: 0x2a2522, tam: [c.u * 0.2, c.u * 0.9], vida: 1, tipo: 'fumaca', alfa: 0.35, arrasto: 1.2 }) })
    if (!a.errou) c.em(0.4, () => { c.m.luz(c.alto(a.p, 0.8), 0xff7a1a, 1.6, c.u * 2.5, 1.6); chamas(c, a.p, 1.5) })
  },
  gelo: (c, a) => { c.som('spray'); jato(c, a, 0.9, (p, v) => c.por({ p, v, cor: [0xffffff, 0xa6dcf5], tam: [c.u * 0.16, c.u * 0.8], vida: 0.6, tipo: 'fumaca', arrasto: 1.2, alfa: 0.55 })); jato(c, a, 0.9, (p, v) => c.por({ p, v, cor: 0xd8f4ff, tam: [c.u * 0.16, 0], vida: 0.55, tipo: 'estrela', soma: true }), 40); if (!a.errou) c.em(0.55, () => congelar(c, a.p)) },
  'fuzil-raio': (c, a) => { const f = c.mira(a), i = c.boca(f); c.som('carga', 0.7); c.bola(i, 0.22, AZUL, 0.45); c.em(0.4, () => { c.som('trovao'); c.raio(i, f, 0x6fc4ff, 0.55, { larg: 0.26, ramos: 5 }); c.clarao(i, 0x9ad8ff, 1.4, 0.3); if (!a.errou) { c.clarao(f, 0x9ad8ff, 1.8, 0.4, 1.5); c.fagulhas(f, 26, 0xbfe6ff); c.eletrizar(a.p, 0.9, 0x6fc4ff) } }) },
  taser: (c, a) => { const f = c.mira(a), i = c.boca(f); c.som('taser'); for (const l of [-1, 1]) c.raio(i, f.clone().add(v3(0, l * 0.1 * c.u)), 0x8fd4ff, 0.7, { larg: 0.06, ramos: 0, desvio: 0.09 }); if (!a.errou) { c.eletrizar(a.p, 0.9, 0x8fd4ff); c.clarao(f, 0x8fd4ff, 0.9, 0.7) } },
  prego: tiros(3, 0.11, { m: 'prego', tam: 1, clarao: 0.35, capsula: false }),
  dardo: (c, a) => { c.som('vento', 0.5); c.tiro(a, { m: 'dardo', tam: 1, vel: 11, clarao: 0, capsula: false, cor: 0xffffff, impacto: (p) => { c.som('injecao'); c.fumaca(p, 5, 0x9fe8b8, { tam: 0.3 }) } }) },
  sinalizador: (c, a) => { const f = c.mira(a, 0.2); c.som('foguete', 0.7); c.clarao(c.boca(f), 0xff3a2a, 1.3, 0.2); c.voar(c.boca(f), f, { vel: 9, arco: 0.4, rastros: 32, rastro: (p) => { c.por({ p, cor: 0xff3322, tam: [c.u * 0.9, c.u * 0.2], vida: 0.25, tipo: 'brilho', soma: true }); c.fumaca(p, 1, [0xff8a7a, 0x8a4a44], { tam: 0.22, vida: 1, vel: 0.2 }) } }, () => { c.sol(f, 2.2, 0xff3322, 1.8); c.fagulhas(f, 40, 0xff6a4a, { vel: 5, vida: 0.9 }); if (!a.errou) { c.som('fogo'); chamas(c, a.p, 1.5, 0xff4a22) } }) },
  flecha: (c, a) => { c.som('mola'); fincar(c, a, 'flecha', 12, 0.35) },
  virote: (c, a) => { c.som('mola'); fincar(c, a, 'virote', 17, 0.08) },
  pedra: (c, a) => { c.som('mola', 0.7); const f = c.mira(a, 0.3); c.voar(c.boca(f), f, { m: 'pedra', vel: 11, arco: 0.3, giro: 14, sombra: 0.12 }, () => { c.lascas('pedra', f, 4, { tam: 0.4, vel: 2 }); if (a.errou) c.poeira(f); else { c.som('soco', 0.8); c.fagulhas(f, 6, 0xffe2b8) } }) },
  shuriken: (c, a) => { for (let i = 0; i < 3; i++) c.em(i * 0.1, () => { c.som('vento', 0.5); const f = c.mira(a, 0.3); const p0 = c.boca(f); const d = c.angulo(p0, f); c.voar(p0, f, { vel: 13, rastros: 18, rastro: (p) => c.por({ p, cor: 0xcfe6ff, tam: [c.u * 0.28, 0], vida: 0.13, tipo: 'fagulha', soma: true, v: v3(Math.cos(d), Math.sin(d)) }) }, () => (a.errou ? c.poeira(f) : c.ferir(f, d, 0.6))); c.objeto('shuriken', p0.distanceTo(f) / (13 * c.u), (g, k, t) => { g.position.lerpVectors(p0, f, k); g.rotation.set(0.35, 0.2, t * 34) }) }) },

  espada: (c, a) => c.golpe(a, 'espada', { som: 'vento' }),
  katana: (c, a) => c.golpe(a, 'katana', { cor: 0xffb8c4, vezes: 2, abre: 1.5, impacto: (p, d) => { c.ferir(p, d, 0.8); c.plano('golpe', v3(p.x, p.y, 0.4 * c.u), 1.1, 0.35, { cor: 0xff4a62, soma: true, gira: d, par: [0.6, 0, 0, 0], ordem: 8 }) } }),
  montante: (c, a) => c.golpe(a, 'montante', { tam: 1.4, som: 'vento-grave', abre: 1.5, impacto: (p, d) => { c.ferir(p, d, 1.3); c.m.tremer(0.4) } }),
  florete: (c, a) => c.golpe(a, 'florete', { estilo: 'estocada', vezes: 2 }),
  faca: (c, a) => c.golpe(a, 'faca', { tam: 1.25, vezes: 2, abre: 0.95 }),
  machado: (c, a) => c.golpe(a, 'machado', { cor: 0xffd0a0, som: 'vento-grave', impacto: (p, d) => { c.ferir(p, d, 1.2); c.som('impacto-pesado', 0.6) } }),
  marreta: (c, a) => c.golpe(a, 'marreta', { estilo: 'pancada', som: 'vento-grave', impacto: (p) => { c.som('impacto-pesado'); c.clarao(p, 0xffe2b8, 1.2, 0.2); c.lascas('pedra', p, 6, { vel: 2.6, tam: 0.6 }) } }),
  maca: (c, a) => c.golpe(a, 'maca', { estilo: 'pancada', som: 'vento-grave', impacto: (p, d) => { c.som('impacto-pesado', 0.8); c.ferir(p, d, 0.8) } }),
  bastao: (c, a) => c.golpe(a, 'bastao', { cor: 0xffe6c0, impacto: (p) => pancada(c, p) }),
  corrente: (c, a) => { c.som('corrente'); c.golpe(a, 'corrente', { cor: 0xd8dee8, abre: 1.6, impacto: (p) => pancada(c, p) }) },
  lanca: (c, a) => c.golpe(a, 'lanca', { estilo: 'estocada', tam: 1.4 }),
  foice: (c, a) => c.golpe(a, 'foice', { tam: 1.4, cor: 0xd6c8ff, abre: 1.8, som: 'vento-grave' }),
  motosserra: (c, a) => serrar(c, a, 0xffb347, SANGUE),
  'serra-lodo': (c, a) => serrar(c, a, 0x9a8fb0, 0x17131d),
  soco: (c, a) => c.golpe(a, 'punho', { estilo: 'estocada', tam: 1.05, cor: 0xffe6c0, impacto: (p) => pancada(c, p) }),
  coronhada: (c, a) => c.golpe(a, 'bastao', { estilo: 'pancada', tam: 0.8, impacto: (p) => pancada(c, p) }),
  garra: (c, a) => c.riscos(a, 0xff5a4a),
  mordida: (c, a) => {
    const f = c.mira(a, 0.3), dir = c.angulo(c.de.p, a.p)
    c.som('mordida')
    for (const l of [-1, 1]) for (let i = 0; i < 5; i++) c.objeto('espinho', 0.55, (g, k) => {
      const fecha = suave(faixa(k, 0.1, 0.4)), w = (i - 2) * 0.17 * c.u, d = l * (0.95 - 0.62 * fecha) * c.u
      g.position.set(f.x + Math.cos(dir) * d - Math.sin(dir) * w, f.y + Math.sin(dir) * d + Math.cos(dir) * w, 0.5 * c.u)
      g.rotation.set(0, 0, dir + (l > 0 ? Math.PI : 0))
      g.scale.setScalar(Math.max(0.001, (i === 0 || i === 4 ? 0.62 : 0.45) * c.u * faixa(k, 0, 0.12) * (1 - faixa(k, 0.8, 1))))
    }, 1, 0xf0e8d6)
    if (!a.errou) c.em(0.22, () => c.ferir(f, undefined, 1.3))
  },
  tentaculo: (c, a) => {
    const f = c.mira(a, 0.3), dist = Math.min(12, c.de.p.distanceTo(f) / c.u), dir = c.angulo(c.de.p, a.p)
    c.som('lodo', 0.7)
    c.m.tubo(0.9, 0x3b1420, (s, k, t) => { const e = chega(faixa(k, 0, 0.35)) * (1 - suave(faixa(k, 0.65, 1))), w = Math.sin(s * 6 - t * 14) * 0.28 * c.u * s * (1 - faixa(k, 0.3, 0.4) * 0.7); return v3(c.de.p.x + Math.cos(dir) * dist * c.u * s * e - Math.sin(dir) * w, c.de.p.y + Math.sin(dir) * dist * c.u * s * e + Math.cos(dir) * w, (0.2 + Math.sin(s * 3) * 0.45) * c.u) }, (s) => 0.13 * c.u * (1 - s * 0.75))
    if (!a.errou) c.em(0.32, () => c.ferir(f, dir))
  },
  'golpe-sangue': golpeElemental('sangue', (c, p) => { c.som('sangue'); c.sangue(p, 34, { vel: 3, poca: 0.8 }); c.clarao(p, SANGUE, 1.4) }),
  'golpe-morte': golpeElemental('morte', (c, p) => { c.som('morte', 0.7); c.espiral(p, 1.1, 1.3); c.fumaca(p, 10, [0x2b2733, 0x0a090d], { tam: 0.5 }); cinzas(c, p, 20) }),
  'golpe-conhecimento': golpeElemental('conhecimento', (c, p) => { c.som('sigilo', 0.6); c.circulo(p, 0.9, 'conhecimento', 1.2); c.sol(p, 1.4, OURO); c.fagulhas(p, 20, OURO) }),
  'golpe-energia': golpeElemental('energia', (c, p) => { c.som('eletrico'); c.estouro(p, 1, ROXO); c.eletrizar(p, 0.8); c.fagulhas(p, 24, [AZUL, ROXO]) }),
  'golpe-medo': golpeElemental('medo', (c, p) => { c.som('pavor', 0.7); c.simbolo('caveira', p, { tam: 0.8, dur: 1.2 }); nevoaDoMedo(c, p, 1, 1.4) }),
  'golpe-mental': (c, a) => { c.som('mente'); const f = c.mira(a); for (let i = 0; i < 3; i++) c.em(i * 0.14, () => c.voar(c.boca(f), f, { vel: 7, rastros: 9, rastro: (p) => c.onda(p, 0.4, 0xe6b8ff, 0.35, 0.7) }, () => c.onda(f, 1.1, 0xe6b8ff, 0.5))); if (!a.errou) c.simbolo('cerebro', a.p, { em: 0.5, pulsa: true }) },
  'golpe-quimico': (c, a) => { c.som('spray'); jato(c, a, 0.7, (p, v) => c.por({ p, v, cor: [0xa6e84a, 0x4d7a1a], tam: [c.u * 0.15, c.u * 0.6], vida: 0.6, tipo: 'fumaca', arrasto: 1.2 })); jato(c, a, 0.7, (p, v) => c.por({ p, v, cor: 0x9adf3a, tam: [c.u * 0.12, c.u * 0.1], vida: 0.6, tipo: 'gota' }), 50); if (!a.errou) c.em(0.5, () => { c.som('vapor', 0.7); c.poca(a.p, 0.9, 0x6aa81e, 2.4); c.subindo(a.p, 1.4, 14, { cor: 0xb8f05a, tipo: 'bolha', tam: 0.2, soma: false }) }) },
}
function pancada(c: Palco, p: V) {
  c.som('soco')
  c.clarao(p, 0xffe9c4, 1, 0.16)
  c.onda(p, 1, 0xffe9c4, 0.35)
  c.fagulhas(p, c.critico ? 20 : 9, 0xffe2b8, { vel: 3.6 })
  c.fumaca(p, 4, 0xb8ab98, { tam: 0.3, vida: 0.5 })
  if (c.critico) { c.sangue(p, 14); c.m.tremer(0.6) }
}
function serrar(c: Palco, a: Ponto3D, faisca: number, jorra: number) {
  const f = c.mira(a, 0.3), dir = c.angulo(c.de.p, a.p)
  c.som('motosserra')
  c.objeto('motosserra', 1.1, (g, k) => {
    const e = chega(faixa(k, 0, 0.2)), t = 1.25 * c.u
    g.position.set(f.x - Math.cos(dir) * (1.5 - 0.6 * e) * c.u + sorteio(-0.02, 0.02) * c.u, f.y - Math.sin(dir) * (1.5 - 0.6 * e) * c.u + sorteio(-0.02, 0.02) * c.u, 0.4 * c.u)
    g.rotation.set(0, 0, dir + Math.sin(k * 9) * 0.16)
    g.scale.setScalar(Math.max(0.001, t * e * (1 - faixa(k, 0.85, 1))))
  })
  c.em(0.2, () => c.jorro(0.7, 60, () => { c.fagulhas(f, 1, faisca, { vel: 5, dir: dir + 2.2, abre: 0.7 }); if (!a.errou && Math.random() < 0.6) c.solta(f, 1, { cor: jorra, tipo: 'gota', vel: 3.4, tam: 0.11, vida: 1.2, sobe: 3, g: 9, chao: true, dir: dir - 2.2, abre: 0.7 }) }))
  if (!a.errou) c.em(0.5, () => { if (jorra === SANGUE) c.ferir(f, dir, 1.3); else { c.som('lodo'); c.poca(a.p, 0.9, LODO, 2.4, 0x8d86a0); c.espiral(a.p, 0.9, 1.4) } })
}
function fincar(c: Palco, a: Ponto3D, m: 'flecha' | 'virote', vel: number, arco: number) {
  const f = c.mira(a, 0.25), ini = c.boca(f), dir = c.angulo(ini, f)
  c.voar(ini, f, { m, tam: 1.15, vel, arco, sombra: 0.2, rastros: 14, rastro: (p) => c.por({ p, cor: 0xe8f0ff, tam: [c.u * 0.2, 0], vida: 0.14, tipo: 'fagulha', soma: true, v: v3(Math.cos(dir), Math.sin(dir)), alfa: 0.6 }) }, () => {
    c.som('cravar')
    // Fica fincada, tremendo.
    c.objeto(m, 1.4, (g, k, t) => { g.position.set(f.x - Math.cos(dir) * 0.3 * c.u, f.y - Math.sin(dir) * 0.3 * c.u, f.z + 0.1 * c.u); g.rotation.order = 'ZYX'; g.rotation.set(0, 0.3, dir + Math.sin(t * 60) * 0.07 * Math.exp(-t * 7)); g.scale.setScalar(Math.max(0.001, 1.15 * c.u * (1 - faixa(k, 0.85, 1)))) })
    if (a.errou) c.poeira(f, dir)
    else c.ferir(f, dir, 0.8)
  })
}

// O dano que saiu: marca no corpo do alvo, pelo tipo.
export const DANOS: [RegExp, (c: Palco, a: Ponto3D) => void][] = [
  [/fogo/, (c, a) => { c.som('fogo', 0.7); chamas(c, a.p, 0.9) }],
  [/frio/, (c, a) => { c.som('gelo', 0.6); c.lascas('cristal', c.alto(a.p, 0.3), 8, { tam: 0.35 }); c.fumaca(a.p, 7, 0xd8f0fa, { tam: 0.4 }) }],
  [/eletric|energia/, (c, a) => { c.som('eletrico', 0.7); c.eletrizar(a.p, 0.7); c.fagulhas(c.alto(a.p, 0.3), 16, [AZUL, ROXO]) }],
  [/quimic|veneno|acido/, (c, a) => { c.som('vapor', 0.6); c.subindo(a.p, 0.8, 18, { cor: 0xa6e84a, tipo: 'bolha', soma: false, tam: 0.2 }); c.fumaca(a.p, 7, 0x8ac43a, { tam: 0.4 }) }],
  [/mental|conhecimento/, (c, a) => { c.som('mente', 0.6); c.onda(c.alto(a.p, 0.3), 1.2, OURO, 0.6); c.subindo(a.p, 0.6, 24, { cor: OURO, tipo: 'estrela', tam: 0.22 }) }],
  [/morte/, (c, a) => { c.som('morte', 0.6); c.espiral(a.p, 1, 1); cinzas(c, a.p, 22) }],
  [/medo/, (c, a) => { c.som('pavor', 0.5); nevoaDoMedo(c, a.p, 0.9, 1.1) }],
  [/^i$|impacto/, (c, a) => { c.som('impacto-pesado', 0.7); c.onda(a.p, 1.2, 0xffe2b8, 0.45); c.sangue(c.alto(a.p, 0.3), 10); c.fumaca(a.p, 6, 0xb0a290, { tam: 0.35 }) }],
  [/./, (c, a) => { c.som('sangue', 0.7); c.sangue(c.alto(a.p, 0.3), 26, { vel: 2.4, poca: 0.55 }) }],
]

// ---------- Itens ----------
const naMao = (c: Palco, m: Parameters<Palco['objeto']>[0], a: Ponto3D, dur: number, tam = 0.9, longe = 0.62) => {
  const eu = a.p.distanceTo(c.de.p) < c.u * 0.2, dir = c.angulo(c.de.p, a.p)
  const p = eu ? v3(a.p.x + 0.55 * c.u, a.p.y + 0.2 * c.u, 0.6 * c.u) : v3(a.p.x - Math.cos(dir) * longe * c.u, a.p.y - Math.sin(dir) * longe * c.u, 0.6 * c.u)
  const ini = c.alto(c.de.p, 0.4)
  c.objeto(m, dur, (g, k, t) => { const e = chega(faixa(k, 0, 0.25)); g.position.lerpVectors(ini, p, e); g.rotation.set(0.35, Math.sin(t * 5) * 0.15, 0); g.scale.setScalar(Math.max(0.001, tam * c.u * e * (1 - faixa(k, 0.85, 1)))) })
  c.sombra(dur, 0.2, () => p)
  return { p, dir: eu ? Math.PI + 0.35 : dir }
}
const engolir = (m: Parameters<Palco['objeto']>[0], som: 'comprimido' | 'mastigar' | 'gole', cor: number): Receita => (c) => cadaOuEu(c, (a) => {
  c.som(som)
  c.voar(c.alto(c.de.p, 0.6), c.alto(a.p, 0.5), { m, tam: 0.9, vel: 3, arco: 0.9, giro: 4, sombra: 0.2 }, () => { c.som('brilho', 0.8); c.onda(a.p, 1.1, cor, 0.7); c.subindo(a.p, 0.9, 24, { cor: [BRANCO, cor], tipo: 'estrela', tam: 0.2 }); c.feixe(a.p, 0.5, cor, 1, 0.4) })
})
const injetar = (cor: number, depois: (c: Palco, a: Ponto3D) => void): Receita => (c) => cadaOuEu(c, (a) => {
  const longe = a === c.de ? 0.35 : c.angulo(c.de.p, a.p) + Math.PI
  const p = v3(a.p.x + Math.cos(longe) * 0.8 * c.u, a.p.y + Math.sin(longe) * 0.8 * c.u, 0.7 * c.u)
  const alvo = c.alto(a.p, 0.35), dir = c.angulo(p, alvo), ini = c.alto(c.de.p, 0.5)
  c.objeto('seringa', 1.1, (g, k) => { const e = chega(faixa(k, 0, 0.3)), f = suave(faixa(k, 0.35, 0.5)); g.position.lerpVectors(ini, p, e).lerp(alvo, f * 0.45); g.rotation.set(0.3, 0, dir); g.scale.setScalar(Math.max(0.001, c.u * e * (1 - faixa(k, 0.88, 1)))) })
  c.som('injecao', 1, 0.45)
  c.em(0.5, () => { c.clarao(alvo, cor, 0.7, 0.4, 0.5); depois(c, a) })
})
const granada = (m: Parameters<Palco['objeto']>[0], chegou: (c: Palco, p: V) => void, espera = 0.35): Receita => (c) => {
  const p = c.centro()
  c.arremesso(p, m, 0.95, () => {
    c.som('granada', 0.6)
    if (espera) c.objeto(m, espera, (g, _k, t) => { g.position.set(p.x + t * 0.3 * c.u, p.y, 0.14 * c.u); g.rotation.set(1.4, t * 8, 0) }, 0.95)
    c.em(espera, () => chegou(c, p))
  })
}

export const ITENS: Record<EfeitoDeItem, Receita> = {
  'spray-cura': (c) => cadaOuEu(c, (a) => {
    const { p, dir } = naMao(c, 'spray', a, 1.7, 1)
    c.em(0.35, () => {
      c.som('spray')
      const bico = v3(p.x, p.y, p.z + 0.15 * c.u)
      c.jorro(0.95, 75, () => { const g = dir + sorteio(-0.35, 0.35), v = c.u * sorteio(0.7, 1.7); c.por({ p: bico, v: v3(Math.cos(g) * v, Math.sin(g) * v, sorteio(-0.5, 0.2) * c.u), cor: [0xb8ffd0, 0x34c46c], tam: [c.u * 0.1, c.u * 0.85], vida: sorteio(0.8, 1.3), tipo: 'fumaca', alfa: 0.5, arrasto: 1.6, giro: sorteio(-1, 1) }) })
      c.jorro(0.95, 30, () => { const g = dir + sorteio(-0.4, 0.4); c.por({ p: bico, v: v3(Math.cos(g), Math.sin(g)).multiplyScalar(c.u * 1.5), cor: 0x8affb0, tam: [c.u * 0.14, 0], vida: 0.7, tipo: 'estrela', soma: true }) })
    })
    c.em(0.8, () => c.curar(a.p))
  }),
  'cura-generica': (c) => cadaOuEu(c, (a) => { c.simbolo('mais', a.p, { tam: 0.65 }); c.curar(a.p) }),
  injecao: injetar(0x46e08a, (c, a) => { c.curar(a.p, 0x46e0a8, 1.2) }),
  adrenalina: injetar(0xffa02e, (c, a) => { c.som('coracao'); c.simbolo('coracao', a.p, { cor: 0xff5a1e, pulsa: true, dur: 1.7 }); fortalece(c, a.p, 0xffa02e); veias(c, a.p, 1.4, 6) }),
  sedativo: injetar(0x7f9dff, (c, a) => { c.som('mente', 0.6); c.nuvem(a.p, 0.9, [0xb8c8ff, 0x5a6cb0], 1.8, { alfa: 0.4, n: 10 }); c.subindo(a.p, 1.2, 9, { cor: 0xb8c8ff, tipo: 'bolha', tam: 0.3, vel: 0.6, soma: false }) }),
  comprimido: engolir('comprimido', 'comprimido', 0x7fe0ff),
  comida: engolir('barra', 'mastigar', 0xffc14a),
  bebida: engolir('taca', 'gole', 0xff4a5e),
  desfibrilador: (c) => cadaOuEu(c, (a) => {
    for (const l of [-1, 1]) c.objeto('desfibrilador', 1.25, (g, k) => { const e = chega(faixa(k, 0, 0.3)), b = suave(faixa(k, 0.32, 0.42)); g.position.set(a.p.x + l * (1.1 - 0.75 * e) * c.u, a.p.y + 0.1 * l * c.u, (0.9 - 0.45 * b + 0.3 * faixa(k, 0.5, 0.7)) * c.u); g.rotation.z = -l * 0.3; g.scale.setScalar(Math.max(0.001, 0.85 * c.u * e * (1 - faixa(k, 0.85, 1)))) })
    c.som('choque')
    c.em(0.48, () => { c.clarao(c.alto(a.p, 0.4), 0xbfe6ff, 1.6, 0.3, 1.6); c.raio(v3(a.p.x - 0.35 * c.u, a.p.y, 0.45 * c.u), v3(a.p.x + 0.35 * c.u, a.p.y, 0.45 * c.u), 0x9ad8ff, 0.4, { larg: 0.14 }); c.eletrizar(a.p, 0.5, 0x9ad8ff); c.m.tremer(0.4) })
    c.em(0.95, () => { c.som('coracao', 0.9); c.simbolo('coracao', a.p, { pulsa: true, dur: 1.8 }); c.curar(a.p, 0xff6a78, 1.3) })
  }),
  dinamite: (c) => { const p = c.centro(); c.arremesso(p, 'dinamite', 1, () => { c.objeto('dinamite', 0.45, (g) => { g.position.set(p.x, p.y, 0.16 * c.u); g.rotation.z = 1.2 }); c.jorro(0.45, 60, () => c.fagulhas(c.alto(p, 0.3), 1, 0xffe08a, { vel: 2, vida: 0.25 })); c.em(0.45, () => c.explosao(p, 3)) }, (q) => c.fagulhas(q, 2, 0xffe08a, { vel: 1.4, vida: 0.3 })) },
  explosivo: (c) => { const p = c.centro(); c.som('digital', 0.4); c.objeto('c4', 1, (g, k) => { g.position.set(p.x, p.y, 0.1 * c.u); g.scale.setScalar(c.u * chega(faixa(k, 0, 0.2))) }); for (const e of [0.3, 0.6, 0.8]) c.em(e, () => c.clarao(c.alto(p, 0.3), 0xff2a1a, 0.6, 0.12, 0.6)); c.em(1, () => c.explosao(p, 2.4, { som: 'explosao-grave', forca: 1.4 })) },
  fragmentacao: granada('granada', (c, p) => { c.explosao(p, 2.6); c.lascas('peca', p, 22, { cor: 0x8b8f96, vel: 9, sobe: 3, tam: 0.28 }); c.fagulhas(p, 50, 0xfff0c0, { vel: 13, vida: 0.45 }) }),
  atordoamento: granada('lata', (c, p) => { c.som('atordoar'); c.m.tremer(1); c.clarao(c.alto(p, 0.4), BRANCO, 7, 0.55, 3); c.sol(p, 5, BRANCO, 1); c.onda(p, 3.4, BRANCO, 0.5); c.fagulhas(p, 40, BRANCO, { vel: 9 }); c.fumaca(p, 10, 0xe8e8ee, { vel: 2 }); c.alvos.forEach((a) => c.subindo(a.p, 1.6, 10, { cor: 0xfff6b0, tipo: 'estrela', tam: 0.34, vel: 0.5 })) }),
  fumaca: granada('lata', (c, p) => { c.som('vapor'); c.nuvem(p, Math.max(2.2, c.area(6) / c.u * 0.8), [0xdedede, 0x8d8f93], 4.2, { alfa: 0.8, n: 34 }) }),
  lacrimogeneo: granada('lata', (c, p) => { c.som('vapor'); c.nuvem(p, Math.max(2, c.area(6) / c.u * 0.7), [0xf0eeb0, 0x9aa05a], 3.6, { alfa: 0.6 }); c.alvos.forEach((a) => c.subindo(a.p, 1.5, 10, { cor: 0x9fd8ff, tipo: 'gota', tam: 0.1, soma: false })) }),
  sonifero: granada('lata', (c, p) => { c.som('vapor', 0.8); c.som('mente', 0.6, 0.5); c.nuvem(p, Math.max(2, c.area(6) / c.u * 0.7), [0xc6b8ff, 0x6a5cb0], 3.6, { alfa: 0.55 }); c.subindo(p, 2, 16, { cor: 0xe0d8ff, tipo: 'bolha', raio: 1.6, tam: 0.32, vel: 0.5, soma: false }) }),
  pem: granada('lata', (c, p) => { const r = c.area(18) / c.u * 0.7; c.som('carga', 0.6); c.sugar(p, 1.5, 0.5, 70, { cor: AZUL }); c.em(0.5, () => { c.som('trovao', 0.8); c.m.tremer(0.8); c.estouro(p, r * 0.7, 0x4ab8ff, 0.7); c.onda(p, r, 0x7fd0ff, 0.8); c.clarao(c.alto(p, 0.3), 0x9ad8ff, 4, 0.4, 2); for (let i = 0; i < 9; i++) { const a = (i / 9) * 6.283; c.raio(c.alto(p, 0.2), v3(p.x + Math.cos(a) * r * 0.6 * c.u, p.y + Math.sin(a) * r * 0.6 * c.u, 0.1 * c.u), 0x6fc4ff, 0.5, { larg: 0.13 }) } }) }),
  tinta: granada('granada', (c, p) => { c.som('sangue', 0.8); for (const cor of [0xff3fa4, 0x29c7ff, 0xffd21f, 0x54e346]) { c.solta(p, 26, { cor, tipo: 'gota', vel: 4.4, tam: 0.17, vida: 2, sobe: 4, g: 9, chao: true }); c.em(0.12, () => c.poca(c.perto(p, 1.5), sorteio(0.6, 1.1), cor, 3.4)) } c.alvos.forEach((a, i) => c.poca(a.p, 0.8, [0xff3fa4, 0x29c7ff, 0xffd21f][i % 3], 3.4)) }),
  incendiaria: granada('granada', (c, p) => { const r = 2.2; c.som('fogo'); c.explosao(p, 1.7); c.jorro(2.4, 60, () => c.fogo(c.perto(p, r), 1, { tam: 0.8, vida: 0.8, vel: 0.3 })); c.jorro(2.2, 10, () => c.fumaca(c.perto(p, r, 0.6), 1, 0x2b2623, { tam: 0.6, vida: 1.4, alfa: 0.45 })) }),
  mina: (c) => { const p = c.centro(), r = 2.3; c.som('digital', 0.4); c.clarao(c.alto(p, 0.1), 0xff2a1a, 0.7, 0.3, 0.6); c.em(0.35, () => { c.explosao(p, r); c.fagulhas(p, 60, 0xfff0c0, { vel: 12, dir: c.angulo(c.de.p, p), abre: 0.6 }) }) },
  galao: (c) => { const p = c.centro(); c.arremesso(p, 'galao', 1.1, () => { c.explosao(p, 3, { som: 'explosao-grave', forca: 1.4 }); c.jorro(2.4, 55, () => c.fogo(c.perto(p, 2.3), 1, { tam: 0.8, vida: 0.8, vel: 0.3 })); c.som('fogo', 0.8, 0.4) }) },
  estrepes: (c) => { const p = c.centro(); c.som('corrente', 0.7); for (let i = 0; i < 16; i++) { const f = c.perto(p, 0.75, 0.08); c.em(i * 0.025, () => c.voar(c.alto(c.de.p, 0.5), f, { m: 'estrepe', vel: 6, arco: 0.9, giro: 12 }, () => c.objeto('estrepe', 2, (g, k) => { g.position.copy(f); g.scale.setScalar(Math.max(0.001, c.u * (1 - faixa(k, 0.9, 1)))) }))) } },
  dardo: (c) => cada(c, (a) => ARMAS.dardo(c, a)),
  sinalizador: (c) => cada(c, (a) => ARMAS.sinalizador(c, a)),
  taser: (c) => cada(c, (a) => ARMAS.taser(c, a)),
  pimenta: (c) => cada(c, (a) => { const { p, dir } = naMao(c, 'spray-pimenta', a, 1.3, 1, 0.8); c.som('spray', 1, 0.3); c.em(0.3, () => c.jorro(0.7, 90, () => { const g = dir + sorteio(-0.28, 0.28), v = sorteio(1, 2.3) * c.u; c.por({ p, v: v3(Math.cos(g) * v, Math.sin(g) * v, 0), cor: [0xff8a3a, 0xb8321a], tam: [c.u * 0.1, c.u * 0.7], vida: 0.9, tipo: 'fumaca', alfa: 0.55, arrasto: 1.6 }) })) }),
  isqueiro: (c) => { const { p } = naMao(c, 'isqueiro', c.de, 2, 1); c.som('comprimido', 0.5); c.som('fogo', 0.35, 0.2); c.m.luz(p, 0xffa040, 0.9, c.u * 2, 2); c.jorro(1.5, 30, () => c.fogo(v3(p.x, p.y + 0.12 * c.u, p.z + 0.1 * c.u), 1, { tam: 0.22, vida: 0.4, vel: 0.05, sobe: 0.9 })); c.clarao(p, 0xffa040, 2.4, 1.6, 0) },
  lanterna: (c) => cada(c, (a) => { naMao(c, 'lanterna', c.de, 1.4, 1); c.som('flash', 0.7); const f = c.alto(a.p, 0.4); c.em(0.25, () => { c.sol(f, 1.9, 0xfff6d0, 0.9); c.clarao(f, 0xfffbe6, 2.8, 0.6, 1.5); c.fluxo(c.de.p, a.p, 0.5, { cor: 0xfff3c4, tipo: 'brilho', soma: true, tam: 0.5, arco: 0, taxa: 45 }) }) }),
  amuleto: (c) => cadaOuEu(c, (a) => { c.som('sagrado'); c.simbolo('mais', a.p, { cor: 0xffd873, tam: 0.7, dur: 2 }); c.feixe(a.p, 0.8, 0xffe9a8, 2, 0.9); c.sol(a.p, 1.8, 0xffd873, 1.8) }),
  arpeu: (c) => cada(c, (a) => { c.som('corrente', 0.7); const f = c.alto(a.p, 0.3), i = c.alto(c.de.p, 0.4); c.voar(i, f, { m: 'arpeu', vel: 9, arco: 0.7, sombra: 0.2 }, () => { c.som('cravar'); c.poeira(f) }); c.m.tubo(1.8, 0xb59a6a, (s, k) => { const q = i.clone().lerp(f, s * chega(faixa(k, 0, 0.3))); q.z += Math.sin(s * Math.PI) * 0.35 * c.u * (1 - faixa(k, 0.3, 0.5)); return q }, () => 0.028 * c.u, { aspero: 0.9 }) }),
  algemas: (c) => cada(c, (a) => { c.som('metal'); c.simbolo('algema', a.p, { tam: 1, dur: 1.4, gira: 5 }); c.em(0.5, () => { c.som('cravar'); c.fagulhas(c.alto(a.p, 0.6), 10, 0xdfe8f2) }) }),
  drone: (c) => cada(c, (a) => { c.som('zumbido', 0.6); const i = c.alto(c.de.p, 0.6), v = c.alto(a.p, 1.3), dir = c.angulo(c.de.p, a.p); v.x -= Math.cos(dir) * 1.3 * c.u; v.y -= Math.sin(dir) * 1.3 * c.u; c.sombra(2.2, 0.35, () => v); c.objeto('drone', 2.2, (g, k, t) => { const e = suave(faixa(k, 0, 0.35)), r = suave(faixa(k, 0.75, 1)); g.position.lerpVectors(i, v, e * (1 - r)); g.position.z += Math.sin(t * 6) * 0.04 * c.u; g.rotation.set(0, 0.12, dir) }); for (let n = 0; n < 5; n++) c.em(0.85 + n * 0.09, () => { const f = c.alto(a.p, 0.3); c.som('cravar', 0.5); c.clarao(v, 0xffb347, 0.5, 0.08, 0.6); c.voar(v, f, { m: 'bala', tam: 0.7, vel: 17, rastros: 10, rastro: (p) => c.por({ p, cor: 0xffb347, tam: [c.u * 0.18, 0], vida: 0.1, tipo: 'brilho', soma: true }) }, () => (a.errou ? c.poeira(f) : c.fagulhas(f, 7, 0xffd9a0))) }) }),
  carta: (c) => cada(c, (a) => { c.som('vento'); c.som('brilho', 0.7, 0.4); c.voar(c.alto(c.de.p, 0.5), c.alto(a.p, 0.5), { m: 'carta', vel: 5, arco: 0.7, giro: 11, sombra: 0.2, rastros: 30, rastro: (p) => { c.por({ p, cor: [0xffe08a, SANGUE], tam: [c.u * 0.3, 0], vida: 0.7, tipo: 'estrela', soma: true }) } }, () => { c.onda(a.p, 1.4, 0xffe08a, 0.7); c.lascas('carta', c.alto(a.p, 0.5), 7, { tam: 0.4, vel: 2.4 }) }) }),
  ligacao: (c) => cada(c, (a) => { c.som('motosserra', 0.6); c.som('eletrico', 0.6, 0.2); for (let i = 0; i < 5; i++) c.tentaculo(a.p, i * 1.256, { cor: 0x6a0a18, emite: i % 2 ? ROXO : SANGUE, brilho: 0.7, alto: 0.6, grosso: 0.05, dur: 1.8 }); c.eletrizar(a.p, 1.3, 0xff4a7a, 0.7); c.fogo(a.p, 12, { cor: 0xff3a4a }) }),
  amarras: (c) => cada(c, (a) => { c.som('corrente'); for (let i = 0; i < 3; i++) c.laco(a.p, OURO, 2, { z: 0.2 + i * 0.22, em: i * 0.12, volta: i % 2 ? -2 : 2 }); c.onda(a.p, 1.2, OURO) }),
  catalisador: (c) => { c.som('brilho'); c.circulo(c.de.p, 1.2, 'conhecimento', 1.8, 0xc9a6ff); c.simbolo('cristal', c.de.p, { cor: 0xc9a6ff, tam: 0.9, gira: 6 }); c.sugar(c.de.p, 1.4, 1, 50, { cor: 0xd8c0ff }) },
  lodo: (c) => { const p = c.centro(); c.arremesso(p, 'cilindro', 0.9, () => { c.som('vidro', 0.6); c.som('lodo'); c.solta(p, 34, { cor: LODO, tipo: 'gota', vel: 2.8, tam: 0.15, vida: 1.8, sobe: 3, g: 9, chao: true }); c.poca(p, 1.4, LODO, 3, 0x9a92b0); for (let i = 0; i < 4; i++) c.tentaculo(p, i * 1.57, { alto: 0.7, dur: 2 }) }) },
  pulso: (c) => { c.som('sonico', 0.7); for (let i = 0; i < 4; i++) c.em(i * 0.28, () => { c.onda(c.de.p, 3.2, [SANGUE, 0xb8b0c8, OURO, ROXO][i], 1.1); c.clarao(c.alto(c.de.p, 0.5), [SANGUE, 0xb8b0c8, OURO, ROXO][i], 0.9, 0.2, 0.5) }) },
  esquife: (c) => { naMao(c, 'cilindro', c.de, 1.6, 0.9); c.som('lodo', 0.8); c.som('relogio', 0.5); c.espiral(c.de.p, 1.4, 2); c.subindo(c.de.p, 1.2, 20, { cor: LODO, tipo: 'gota', tam: 0.13, soma: false }) },
  gota: (c) => cadaOuEu(c, (a) => { c.som('gole'); c.voar(c.alto(c.de.p, 0.7), c.alto(a.p, 0.5), { m: 'frasco', vel: 3, arco: 0.7, sombra: 0.2 }, () => { c.som('coracao'); c.som('monstro', 0.4, 0.3); veias(c, a.p, 1.7, 9, 0.9); c.simbolo('coracao', a.p, { pulsa: true, dur: 1.7 }); c.onda(a.p, 1.4, SANGUE) }) }),
  rubra: (c) => cadaOuEu(c, (a) => { c.som('sangue', 0.6); c.som('coracao', 0.9, 0.3); c.nuvem(a.p, 0.9, [0xff4a5e, 0x6a0a18], 1.5, { alfa: 0.5, n: 12 }); veias(c, a.p, 1.6, 8); fortalece(c, a.p, SANGUE) }),
  sal: (c) => { const p = c.centro(true); c.som('cinzas', 0.7); c.som('brilho', 0.7, 0.5); let g = 0; c.jorro(1.1, 90, () => { g += 6.283 / 99; const q = v3(p.x + Math.cos(g) * 1.1 * c.u, p.y + Math.sin(g) * 1.1 * c.u, 0.5 * c.u); c.por({ p: q, v: v3(0, 0, -0.2 * c.u), cor: [0xfff2b8, 0xe0a93a], tam: [c.u * 0.12, c.u * 0.1], vida: 2.2, tipo: 'cinza', g: c.u * 4, chao: true }); c.por({ p: v3(q.x, q.y, 3), cor: 0xffd873, tam: [c.u * 0.24, 0], vida: 1.3, tipo: 'estrela', soma: true }) }) },
  vela: (c) => { const { p } = naMao(c, 'vela', c.de, 2.6, 1); c.som('pavor', 0.6); c.jorro(2, 26, () => c.fogo(v3(p.x, p.y + 0.24 * c.u, p.z), 1, { cor: 0x7fffd0, tam: 0.22, vida: 0.4, vel: 0.05, sobe: 0.9 })); c.clarao(p, 0x7fffd0, 2.4, 2, 0.5); nevoaDoMedo(c, c.de.p, 1.5, 2.2) },
  cranio: (c) => cada(c, (a) => { c.som('corrente'); c.som('pavor', 0.6); c.simbolo('caveira', c.de.p, { tam: 0.9, dur: 1.8 }); const f = c.alto(a.p, 0.4), i = c.alto(c.de.p, 0.7); c.m.tubo(1.8, 0x6f7480, (s, k) => { const q = i.clone().lerp(f, s * chega(faixa(k, 0.05, 0.3))); q.z += Math.sin(s * 40) * 0.03 * c.u; return q }, (s) => (0.03 + 0.022 * Math.abs(Math.sin(s * 60))) * c.u, { aspero: 0.3 }); for (let n = 0; n < 3; n++) c.laco(a.p, 0x9aa0b0, 1.6, { z: 0.2 + n * 0.2, em: 0.35 + n * 0.1, grosso: 0.05 }) }),
  gaiola: (c) => { const p = c.de.p, r = c.area(18) / c.u * 0.6; c.simbolo('gaiola', p, { tam: 1.6, dur: 2, gira: 1 }); c.som('metal', 0.6); c.som('lodo', 1, 0.4); c.em(0.4, () => { c.poca(p, r, LODO, 3.2, 0x9a92b0); c.espiral(p, r * 0.8, 2.6); for (let i = 0; i < 7; i++) { const g = i * 0.9; c.tentaculo(v3(p.x + Math.cos(g) * r * 0.5 * c.u, p.y + Math.sin(g) * r * 0.5 * c.u), g, { dur: 2.2 }) } cinzas(c, p, 40, 3) }) },
  flash: (c) => { const p = c.centro(); c.som('flash'); c.clarao(c.alto(c.de.p, 0.7), BRANCO, 4, 0.35, 2.5); c.em(0.25, () => [SANGUE, OURO, ROXO, 0xb8b0c8].forEach((cor, i) => c.em(i * 0.1, () => c.onda(p, 1.5, cor, 1)))) },
  coelho: (c) => { c.som('brilho'); c.simbolo('trevo', c.de.p, { cor: 0x4fe07a, tam: 0.8 }); c.subindo(c.de.p, 1.2, 26, { cor: [0xfff2b8, 0x4fe07a], tipo: 'estrela', tam: 0.22 }) },
  carretel: (c) => { c.som('eletrico', 0.7); for (let i = 0; i < 4; i++) c.laco(c.de.p, i % 2 ? AZUL : ROXO, 1.6, { z: 0.15 + i * 0.17, r: 0.62, em: i * 0.08, volta: 6 }); c.eletrizar(c.de.p, 1.3) },
}

// ---------- Rituais ----------
// Cada cena segue o que a descrição do ritual diz.
export const CENAS: Record<RitualConhecido, Receita> = {
  // ---- Conhecimento ----
  'compreensao paranormal': (c) => { c.conjura('conhecimento'); c.som('sussurros', 0.7); cadaOuEu(c, (a) => { c.em(0.4, () => { glifos(c, a.p, 1.6, OURO, 26); nosTeusOlhos(c, a, OURO); c.som('brilho', 0.7) }) }) },
  'desfazer sinapses': (c) => { c.conjura('conhecimento', 0.4); cada(c, (a) => { c.som('mente'); fios(c, c.de.p, a.p, OURO, 0.9, 4); c.em(0.35, () => { c.simbolo('cerebro', a.p, { tam: 0.95, dur: 1 }); c.eletrizar(a.p, 0.9, OURO, 0.4) }); c.em(1.25, () => { c.som('vidro'); c.lascas('peca', c.alto(a.p, 0.8), 18, { cor: 0xf0b0a8, vel: 3.2, tam: 0.3 }); c.fagulhas(c.alto(a.p, 0.6), 34, OURO); c.som('apagar', 0.5); c.subindo(a.p, 0.8, 40, { cor: [OURO, 0xffffff], tipo: 'cinza', tam: 0.13, vel: 1.6 }) }) }) },
  enfeiticar: (c) => { c.conjura('conhecimento', 0.4); cada(c, (a) => { c.som('brilho'); c.fluxo(c.de.p, a.p, 0.9, { cor: [0xffd873, 0xff9ad0], tipo: 'estrela', soma: true, tam: 0.3 }, () => { c.simbolo('coracao', a.p, { cor: 0xffb03a, tam: 0.7, dur: 1.8, pulsa: true }); c.espiral(a.p, 1, 1.6, { cor: OURO, cor2: 0xff9ad0, soma: true, alfa: 0.7 }) }) }) },
  'hesitacao forcada': (c) => { c.conjura('conhecimento', 0.3); cada(c, (a) => { c.som('sussurros'); c.em(0.4, () => { for (let i = 0; i < 5; i++) c.em(i * 0.16, () => { const g = i * 1.256; c.simbolo('olho', v3(a.p.x + Math.cos(g) * 0.75 * c.u, a.p.y + Math.sin(g) * 0.75 * c.u), { cor: OURO, tam: 0.38, dur: 1.3 }) }); c.laco(a.p, OURO, 1.8, { z: 0.5 }); c.fumaca(a.p, 9, [0x5a4a20, 0x1a1408], { tam: 0.4, alfa: 0.5 }) }) }) },
  'ouvir os sussurros': (c) => { c.conjura('conhecimento'); c.som('sussurros'); c.som('sussurros', 0.8, 1); for (let i = 0; i < 5; i++) c.em(i * 0.25, () => { c.onda(c.alto(c.de.p, 0.3), 1.9, OURO, 1, 0.7) }); c.sugar(c.de.p, 2, 1.6, 30, { cor: [OURO, BRANCO], tipo: 'estrela' }) },
  perturbacao: (c) => { c.conjura('conhecimento', 0.3); c.som('sigilo'); cada(c, (a) => { const f = c.alto(a.p, 0.3), i = c.boca(f); for (let n = 0; n < 4; n++) c.em(0.3 + n * 0.13, () => c.voar(i, f, { vel: 6, rastros: 7, rastro: (p) => c.onda(p, 0.5, OURO, 0.35, 0.8) }, () => c.onda(f, 1.2, OURO, 0.4))); c.em(0.8, () => { c.circulo(a.p, 0.9, 'conhecimento', 1.4); c.laco(a.p, OURO, 1.4, { z: 0.65, r: 0.4 }) }) }) },
  'tecer ilusao': (c) => { const p = c.centro(); c.conjura('conhecimento', 0.4); c.som('mente'); c.em(0.4, () => { c.plano('aurora', v3(p.x, p.y, 0.4 * c.u), 1.8, 2.4, { cor: OURO, cor2: 0xff8ad8, soma: true, ordem: 6 }); copia(c, p, 0xffd873, 2.2, 1.2); c.subindo(p, 1.6, 30, { cor: [OURO, 0xb48cff], tipo: 'estrela', raio: 1.1, tam: 0.2 }) }) },
  'terceiro olho': (c) => { c.conjura('conhecimento'); c.som('mente', 0.8); c.simbolo('olho', c.de.p, { cor: OURO, tam: 1.3, dur: 2.4, gira: 1.2, em: 0.4 }); c.em(0.5, () => { c.sol(c.alto(c.de.p, 0.6), 2, OURO, 2); [SANGUE, ROXO, 0xb8b0c8].forEach((k, i) => c.em(0.4 + i * 0.2, () => c.onda(c.de.p, 3, k, 1.1, 0.7))) }) },
  'aprimorar mente': (c) => { c.conjura('conhecimento', 0.4); cadaOuEu(c, (a) => { c.som('brilho', 1, 0.3); c.simbolo('cerebro', a.p, { cor: 0xffd873, tam: 0.95, dur: 2, em: 0.3, pulsa: true }); c.em(0.3, () => { fortalece(c, a.p, OURO); c.fagulhas(c.alto(a.p, 0.6), 24, OURO, { vel: 2.4 }) }) }) },
  'aurora da verdade': (c) => { const p = c.centro(), r = c.area(3) / c.u; c.conjura('conhecimento', 0.4); c.som('sagrado'); c.em(0.3, () => { for (let i = 0; i < 3; i++) c.plano('aurora', v3(p.x, p.y, (0.3 + i * 0.35) * c.u), Math.max(2, r * (1.1 + i * 0.15)), 3.2, { cor: 0xffb52e, cor2: 0xfff0a0, soma: true, gira: i * 0.8, ordem: 5 + i, alfa: 0.9 }); c.subindo(p, 2.2, 34, { cor: [0xfff2c0, OURO], tipo: 'estrela', raio: r * 0.8, tam: 0.2 }) }) },
  'deteccao de ameacas': (c) => { const r = c.area(18) / c.u * 0.8; c.conjura('conhecimento'); for (let i = 0; i < 3; i++) c.em(0.3 + i * 0.5, () => { c.som('sonico', 0.25); c.onda(c.de.p, r, OURO, 1.4) }); c.simbolo('olho', c.de.p, { cor: 0xff5a2a, tam: 0.8, dur: 2 }); c.em(0.8, () => c.alvos.forEach((a) => { c.laco(a.p, 0xff4a2a, 1.4, { z: 0.3 }); c.clarao(c.alto(a.p, 0.4), 0xff4a2a, 1.2, 0.6, 0.6) })) },
  'esconder dos olhos': (c) => { const p = c.de.p; c.conjura('conhecimento'); c.som('apagar', 0.8); c.em(0.3, () => { c.plano('chuvisco', v3(p.x, p.y, 0.5 * c.u), 0.75, 1.6, { cor: OURO, cor2: 0x6a5a30, soma: true, par: [12, 0, 0, 0], ordem: 8 }); c.subindo(p, 1.3, 70, { cor: [0xfff2c0, OURO], tipo: 'cinza', raio: 0.5, tam: 0.13, vel: 1.8 }); c.domo(p, 0.8, 0xfff2d0, 1.8, { miolo: 0.05 }) }) },
  'invadir mente': (c) => { c.conjura('conhecimento', 0.4); cada(c, (a) => { c.som('carga', 0.5); c.em(0.45, () => { c.som('mente'); const i = c.alto(c.de.p, 0.6), f = c.mira(a, 0.6); c.raio(i, f, OURO, 0.7, { larg: 0.24, ramos: 5 }); fios(c, c.de.p, a.p, 0xffe9a8, 1, 3); if (a.errou) return; c.clarao(f, OURO, 1.8, 0.5, 1.3); c.simbolo('cerebro', a.p, { tam: 0.9, dur: 1.5, pulsa: true }); for (let n = 0; n < 3; n++) c.em(n * 0.15, () => c.onda(f, 1.3, OURO, 0.5)) }) }) },
  'labirinto mental': (c) => { c.conjura('conhecimento', 0.4); cada(c, (a) => { c.som('sigilo', 0.7); c.em(0.35, () => { for (let r = 1; r <= 3; r++) for (let i = 0; i < 3 + r * 2; i++) { if ((i * 7 + r) % 4 === 0) continue; const n = 3 + r * 2, g = (i / n) * 6.283; c.objeto('cubo', 2.4, (o, k, t) => { const w = g + t * (r % 2 ? 0.5 : -0.5), d = (0.35 + r * 0.28) * c.u, s = c.u * chega(faixa(k, r * 0.05, 0.2 + r * 0.05)) * (1 - faixa(k, 0.85, 1)); o.position.set(a.p.x + Math.cos(w) * d, a.p.y + Math.sin(w) * d, 0.2 * c.u); o.rotation.z = w; o.scale.set(Math.max(0.001, 0.12 * s), Math.max(0.001, (4.4 * (0.35 + r * 0.28)) / n * 1.6 * s), Math.max(0.001, 0.9 * s)) }, 1, OURO) } c.simbolo('olho', a.p, { cor: OURO, tam: 0.5, dur: 2.2 }) }) }) },
  localizacao: (c) => { c.conjura('conhecimento'); c.som('brilho'); const g0 = c.frente; c.objeto('seta', 2.4, (g, k, t) => { const e = faixa(k, 0, 0.15), v = suave(faixa(k, 0.1, 0.65)); g.position.set(c.de.p.x, c.de.p.y, 0.8 * c.u); g.rotation.set(0, 0, (1 - v) * 14 + g0 - Math.PI / 2 + Math.sin(t * 12) * 0.08 * (1 - v)); g.scale.setScalar(Math.max(0.001, 1.1 * c.u * chega(e) * (1 - faixa(k, 0.88, 1)))) }, 1, OURO); for (let i = 0; i < 3; i++) c.em(0.5 + i * 0.4, () => c.onda(c.de.p, 6, OURO, 1.6, 0.8)) },
  'alterar memoria': (c) => { c.conjura('conhecimento', 0.4); cada(c, (a) => { c.som('mente'); c.som('sussurros', 0.6, 0.4); c.em(0.4, () => { c.simbolo('cerebro', a.p, { tam: 0.9, dur: 2.2 }); for (let i = 0; i < 9; i++) c.objeto('carta', 2.2, (g, k, t) => { const w = i * 0.7 + t * 2.6, r = (0.5 + 0.35 * Math.sin(k * 3.14)) * c.u; g.position.set(a.p.x + Math.cos(w) * r, a.p.y + Math.sin(w) * r, (0.3 + k * 0.8) * c.u); g.rotation.set(t * 2 + i, t * 3, w); g.scale.setScalar(Math.max(0.001, 0.5 * c.u * faixa(k, 0, 0.12) * (1 - faixa(k, 0.6 + i * 0.03, 0.75 + i * 0.03)))) }); c.em(1.3, () => c.solta(c.alto(a.p, 0.8), 40, { cor: [0xfff2c8, OURO], tipo: 'cinza', soma: true, vel: 1.4, tam: 0.13, vida: 1.2, sobe: 1.4 })) }) }) },
  'contato paranormal': (c) => { const p = c.de.p; c.conjura('conhecimento', 0.6); c.som('sigilo'); c.som('sussurros', 0.7, 0.6); c.em(0.5, () => { c.circulo(p, 1.9, 'conhecimento', 2.6); c.feixe(p, 1, OURO, 2.4); c.simbolo('olho', p, { cor: OURO, tam: 1.8, dur: 2.4, gira: 0.8, z: 1 }); for (let i = 0; i < 6; i++) c.simbolo('olho', v3(p.x + Math.cos(i * 1.047) * 1.35 * c.u, p.y + Math.sin(i * 1.047) * 1.35 * c.u), { cor: 0xff9a2a, tam: 0.4, em: 0.3 + i * 0.12, dur: 1.6 }) }) },
  'mergulho mental': (c) => { c.conjura('conhecimento', 0.4); cada(c, (a) => { c.som('mente'); c.som('agua', 0.5, 0.4); fios(c, c.de.p, a.p, 0xffe9a8, 2.2, 4); c.fluxo(c.de.p, a.p, 1.2, { cor: [OURO, 0x9fd8ff], tipo: 'brilho', soma: true, tam: 0.35 }); c.em(0.6, () => { c.espiral(a.p, 1.1, 1.9, { cor: OURO, cor2: 0x9fd8ff, soma: true, bracos: 4, gira: -6 }); for (let i = 0; i < 4; i++) c.em(i * 0.3, () => c.onda(c.alto(a.p, 0.3), 1.2, 0x9fd8ff, 0.8)) }) }) },
  'relembrar fragmento': (c) => { const p = c.centro(true); c.conjura('conhecimento', 0.4); c.som('vidro', 0.5); c.som('relogio', 0.6, 0.3); for (let i = 0; i < 16; i++) { const o = c.perto(p, 1.5, sorteio(0.2, 1)), d = v3(p.x + sorteio(-0.2, 0.2) * c.u, p.y + sorteio(-0.2, 0.2) * c.u, 0.4 * c.u); c.objeto('peca', 1.7, (g, k, t) => { const e = suave(faixa(k, 0.15, 0.75)); g.position.lerpVectors(o, d, e); g.rotation.set((1 - e) * t * 4, (1 - e) * t * 5, 0); g.scale.setScalar(Math.max(0.001, 0.7 * c.u * faixa(k, 0, 0.1) * (1 - faixa(k, 0.9, 1)))) }, 1, 0xffe2a0) } c.em(1.3, () => { c.som('brilho'); c.sol(c.alto(p, 0.4), 1.7, OURO, 1.1); c.fagulhas(c.alto(p, 0.4), 22, OURO) }) },
  videncia: (c) => { c.conjura('conhecimento'); c.som('agua', 0.5); c.som('mente', 0.7, 0.3); c.simbolo('espelho', c.de.p, { cor: OURO, tam: 1.5, dur: 2.6, gira: 1, em: 0.3 }); c.em(0.7, () => { for (let i = 0; i < 4; i++) c.em(i * 0.3, () => c.onda(c.alto(c.de.p, 1), 0.9, 0x9fd8ff, 0.9)) }); c.alvos.forEach((a) => c.em(0.9, () => { nosTeusOlhos(c, a, OURO); c.domo(a.p, 0.9, 0xffe9a8, 1.6, { miolo: 0.08 }) })) },
  'controle mental': (c) => { c.conjura('conhecimento', 0.5); cada(c, (a) => { c.som('sigilo', 0.8); c.em(0.4, () => { // fios de marionete
    for (let i = 0; i < 5; i++) { const g = i * 1.256, f = v3(a.p.x + Math.cos(g) * 0.42 * c.u, a.p.y + Math.sin(g) * 0.42 * c.u, 0.2 * c.u), i0 = v3(c.de.p.x + Math.cos(g) * 0.12 * c.u, c.de.p.y + Math.sin(g) * 0.12 * c.u, 1.1 * c.u); c.m.tubo(2.4, OURO, (s, k, t) => { const q = i0.clone().lerp(f, s * chega(faixa(k, 0, 0.25))); q.z += Math.sin(s * 3.14) * (0.5 + 0.12 * Math.sin(t * 6 + i)) * c.u; return q }, () => 0.018 * c.u, { emite: OURO, brilho: 1.8, soma: true }) }
    nosTeusOlhos(c, a, 0xff9a1e); c.circulo(a.p, 1, 'conhecimento', 2.2) }) }) },
  inexistir: (c) => { c.conjura('conhecimento', 0.6); cada(c, (a) => { fios(c, c.de.p, a.p, BRANCO, 0.8, 2); c.som('sigilo', 0.7); c.em(0.6, () => { c.som('apagar'); c.circulo(a.p, 1.2, 'conhecimento', 2.6); c.clarao(c.alto(a.p, 0.3), 0xfff6dc, 2.4, 0.6, 1.4); for (let i = 0; i < 3; i++) c.em(i * 0.45, () => c.plano('golpe', v3(a.p.x, a.p.y, 0.4 * c.u), 1, 0.5, { cor: BRANCO, soma: true, gira: i * 2.1, par: [1.6, 0, 0, 0], ordem: 8 })); c.jorro(2, 130, (k) => { const q = c.perto(a.p, 0.55, 0.15); c.por({ p: q, v: v3((0.8 + k) * c.u, sorteio(0.2, 0.9) * c.u, sorteio(0.4, 1.4) * c.u), cor: [BRANCO, OURO], tam: [c.u * 0.13, c.u * 0.03], vida: 1.3, tipo: 'cinza', soma: true, turb: c.u * 2 }) }); c.em(1.7, () => c.m.casca(c.alto(a.p, 0.2), 0.6, { cor: BRANCO, miolo: 1.4, raio: (k) => Math.max(0.01, (1 - chega(k)) * 0.8 * c.u), alfa: () => 1 })) }) }) },
  possessao: (c) => { c.conjura('conhecimento', 0.5); cada(c, (a) => { c.som('sussurros'); const i = c.alto(c.de.p, 0.5), f = c.alto(a.p, 0.3); c.em(0.4, () => { c.objeto('vulto', 1.1, (g, k) => { const e = suave(faixa(k, 0.1, 0.8)); g.position.lerpVectors(i, f, e); g.position.z += Math.sin(e * 3.14) * 0.8 * c.u; g.scale.setScalar(Math.max(0.001, c.u * faixa(k, 0, 0.15) * (1 - 0.8 * faixa(k, 0.75, 1)))); c.por({ p: g.position, cor: [0xfff2c0, OURO], tam: [c.u * 0.8, c.u * 0.2], vida: 0.5, tipo: 'brilho', soma: true, alfa: 0.5 }) }, 1, 0xffe08a); c.em(0.95, () => { c.som('monstro', 0.6); c.estouro(f, 1, OURO); nosTeusOlhos(c, a, 0xffb01e); c.fumaca(a.p, 12, [0xffd873, 0x3a2a08], { tam: 0.5 }) }) }) }) },
  'pronunciar sigilo': (c) => { c.conjura('conhecimento', 0.7); c.som('sigilo'); cada(c, (a) => { c.em(0.6, () => { c.circulo(a.p, 2, 'conhecimento', 2.4); c.circulo(a.p, 1.2, 'conhecimento', 2.4, 0xff9a1e); c.feixe(a.p, 1.1, OURO, 1.8) }); c.em(1.1, () => { c.m.tremer(1); c.sol(c.alto(a.p, 0.3), 3, 0xffd873, 1.2); c.onda(a.p, 2.8, OURO, 0.8); c.simbolo('olho', a.p, { cor: OURO, tam: 1.3, dur: 1.6 }); c.fagulhas(c.alto(a.p, 0.3), 60, OURO, { vel: 7 }) }) }) },

  // ---- Energia ----
  'amaldicoar tecnologia': (c) => { c.conjura('energia', 0.4); cadaOuEu(c, (a) => { c.som('digital'); c.som('eletrico', 0.6, 0.4); c.simbolo('engrenagem', a.p, { cor: ROXO, tam: 0.85, dur: 2, gira: 5, em: 0.3 }); c.em(0.3, () => { c.eletrizar(a.p, 1.3); c.plano('chuvisco', v3(a.p.x, a.p.y, 0.4 * c.u), 0.8, 1.5, { cor: ROXO, cor2: AZUL, soma: true, par: [14, 0, 0, 0], ordem: 7 }) }) }) },
  'coincidencia forcada': (c) => { c.conjura('energia', 0.4); cadaOuEu(c, (a) => { c.som('brilho', 1, 0.3); c.simbolo('trevo', a.p, { cor: 0x9a6bff, tam: 0.95, dur: 2, em: 0.3 }); c.em(0.3, () => { c.subindo(a.p, 1.3, 30, { cor: [AZUL, 0xff7ae0], tipo: 'estrela', tam: 0.24 }); c.espiral(a.p, 1.1, 1.6, { cor: ROXO, cor2: AZUL, soma: true, alfa: 0.7 }) }) }) },
  eletrocussao: (c) => { c.conjura('energia', 0.35); c.som('carga', 0.6); c.bola(c.alto(c.de.p, 0.5), 0.28, ROXO, 0.5); cada(c, (a) => c.em(0.42, () => { const i = c.boca(a.p, 0.5, 0.35), f = c.mira(a, 0.35); c.som('trovao'); c.m.tremer(0.5); c.raio(i, f, 0x7a3cff, 0.9, { larg: 0.5, ramos: 6 }); c.raio(i, f, 0x4a8cff, 0.85, { larg: 0.24, ramos: 4 }); c.clarao(i, ROXO, 1.4, 0.4); c.clarao(f, 0x8fb4ff, 2.2, 0.5, 1.8); if (a.errou) return; c.fagulhas(f, 36, [0xd8e8ff, ROXO], { vel: 6 }); c.eletrizar(a.p, 1.3); c.fumaca(a.p, 7, 0x4a4458, { tam: 0.35, vida: 1.2, alfa: 0.4 }) })) },
  embaralhar: (c) => { const p = c.de.p; c.conjura('energia', 0.4); c.som('teleporte'); c.em(0.5, () => { c.clarao(c.alto(p, 0.3), ROXO, 2, 0.35); for (let i = 0; i < 3; i++) { const g = Math.PI / 2 + (i * 6.283) / 3; copia(c, v3(p.x + Math.cos(g) * 1.05 * c.u, p.y + Math.sin(g) * 1.05 * c.u), [ROXO, AZUL, 0xd06bff][i], 2.4, 0.95) } c.onda(p, 1.8, AZUL) }) },
  luz: (c) => { c.conjura('energia', 0.3); cadaOuEu(c, (a) => { c.som('brilho'); [0xff5ad0, 0x5ad0ff, 0xfff27a, 0x8a5aff, 0x6affa0].forEach((cor, i) => c.em(0.25 + i * 0.32, () => { c.sol(c.alto(a.p, 0.5), 2.2, cor, 0.6); c.clarao(c.alto(a.p, 0.5), cor, 1.2, 0.4, 0.5) })); c.bola(c.alto(a.p, 0.7), 0.22, BRANCO, 2.2) }) },
  overclock: (c) => { c.conjura('energia', 0.4); c.som('digital'); c.som('carga', 0.7, 0.2); c.simbolo('engrenagem', c.de.p, { cor: AZUL, tam: 1, dur: 1.9, gira: 9 }); c.em(0.4, () => { fortalece(c, c.de.p, AZUL); c.eletrizar(c.de.p, 1.2, AZUL); c.fagulhas(c.alto(c.de.p, 0.6), 26, 0xffc04a) }) },
  'polarizacao caotica': (c) => { c.conjura('energia', 0.4); c.som('zumbido', 0.7); c.som('metal', 0.5, 0.7); const p = c.de.p; for (let i = 0; i < 5; i++) c.laco(p, i % 2 ? AZUL : ROXO, 2, { r: 0.6 + i * 0.22, z: 0.15 + i * 0.1, volta: i % 2 ? -4 : 4, em: i * 0.07, grosso: 0.03 }); for (let i = 0; i < 9; i++) { const o = c.perto(p, 2.6, 0.2); c.objeto(i % 2 ? 'capsula' : 'prego', 1.6, (g, k, t) => { const e = suave(faixa(k, 0.2, 0.6)), w = t * 3 + i; g.position.set(o.x + (p.x + Math.cos(w) * 0.75 * c.u - o.x) * e, o.y + (p.y + Math.sin(w) * 0.75 * c.u - o.y) * e, (0.2 + 0.4 * e) * c.u); g.rotation.set(t * 5, t * 4, w); g.scale.setScalar(Math.max(0.001, 1.4 * c.u * (1 - faixa(k, 0.88, 1)))) }) } },
  backup: (c) => { const p = c.alvos.length ? c.centro() : v3(c.de.p.x + 1.2 * c.u, c.de.p.y); c.conjura('energia', 0.4); c.som('digital'); c.som('teleporte', 0.7, 0.3); c.fluxo(c.de.p, p, 0.6, { cor: [ROXO, AZUL], tipo: 'brilho', soma: true, tam: 0.3 }); c.em(0.6, () => { c.feixe(p, 0.55, AZUL, 1, 0.8); copia(c, p, ROXO, 2.6, 1.1); c.onda(p, 1.2, AZUL) }) },
  'chamas do caos': (c) => { c.conjura('energia', 0.4); c.som('fogo', 1, 0.3); cada(c, (a) => { const f = c.mira(a, 0.25), i = c.boca(f); c.em(0.4, () => { c.voar(i, f, { vel: 6.5, arco: 0.4, rastros: 34, rastro: (p) => { c.fogo(p, 1, { cor: 0xff5a1e, tam: 0.6, vida: 0.4, vel: 0.3 }); c.fogo(p, 1, { cor: 0xb03aff, tam: 0.45, vida: 0.45, vel: 0.5 }) } }, () => { c.explosao(f, 1.5, { cor: 0xff6a2a, estilhaco: false }); if (a.errou) return; chamas(c, a.p, 1.4, 0xff6a2a); chamas(c, a.p, 1.4, 0xa03aff) }) }) }) },
  'contencao fantasmagorica': (c) => { c.conjura('energia', 0.4); cada(c, (a) => { c.som('eletrico', 0.7, 0.3); c.som('corrente', 0.4, 0.4); c.em(0.35, () => { for (let i = 0; i < 3; i++) { const g = i * 2.094; c.tentaculo(v3(a.p.x + Math.cos(g) * 0.9 * c.u, a.p.y + Math.sin(g) * 0.9 * c.u), g + Math.PI, { cor: 0x5a2ad0, emite: i % 2 ? AZUL : ROXO, brilho: 1.4, grosso: 0.06, dur: 2.5, agarra: a.p }); c.poca(v3(a.p.x + Math.cos(g) * 0.9 * c.u, a.p.y + Math.sin(g) * 0.9 * c.u), 0.3, 0x3a14a0, 2.4, AZUL); c.laco(a.p, i % 2 ? AZUL : ROXO, 2, { z: 0.15 + i * 0.22, em: 0.35 + i * 0.12, volta: i % 2 ? 2 : -2 }) } c.eletrizar(a.p, 1.8) }) }) },
  'dissonancia acustica': (c) => { const p = c.centro(), r = c.area(6) / c.u; c.conjura('energia', 0.3); c.som('sonico'); c.em(0.2, () => { for (let i = 0; i < 6; i++) c.em(i * 0.22, () => { c.onda(c.alto(p, 0.15 + i * 0.06), r * 1.1, i % 2 ? AZUL : ROXO, 0.95) }); c.simbolo('nota', p, { tam: 1, dur: 1.6, gira: 7 }); c.domo(p, r, ROXO, 1.8, { miolo: 0.06 }); c.m.tremer(0.5) }) },
  'rajada caotica': (c) => { c.conjura('energia', 0.55); c.som('carga'); c.bola(c.alto(c.de.p, 0.55), 0.42, ROXO, 0.75); c.eletrizar(c.de.p, 0.6); cada(c, (a) => c.em(0.65, () => { const i = c.boca(a.p, 0.5, 0.35), f = c.mira(a, 0.35); c.som('trovao'); c.m.tremer(0.9); for (let n = 0; n < 5; n++) c.raio(i, f, [ROXO, 0xff5ae0, AZUL, ROXO, 0xffffff][n], 0.8 - n * 0.07, { larg: 0.4 - n * 0.06, ramos: 4, desvio: 0.25 + n * 0.1 }); c.clarao(i, ROXO, 2, 0.6, 1.5); if (a.errou) return c.poeira(f); c.explosao(f, 1.5, { cor: 0xa05cff, fumaca: 0x3a2a5a, som: null, estilhaco: false }); c.fagulhas(f, 50, [BRANCO, 0xff5ae0], { vel: 8 }); c.eletrizar(a.p, 1.2) })) },
  'sopro do caos': (c) => { c.conjura('energia', 0.3); c.som('vendaval'); cada(c, (a) => { const f = c.mira(a, 0.2), dir = c.angulo(c.de.p, a.p); c.em(0.2, () => { jato(c, a, 1.2, (p, v) => { c.por({ p: c.perto(p, 0.35, 0.3), v: v.clone().multiplyScalar(1.2), cor: [0xe8f0ff, 0x9fb4e0], tam: [c.u * 0.3, c.u * 1.1], vida: 0.7, tipo: 'fumaca', alfa: 0.3, giro: 5 }); c.por({ p: c.perto(p, 0.45, 0.3), v: v.clone().multiplyScalar(1.4), cor: 0xd8e6ff, tam: [c.u * 0.5, c.u * 0.3], vida: 0.5, tipo: 'fagulha', soma: true, alfa: 0.6 }) }, 70); for (let i = 0; i < 4; i++) c.em(i * 0.24, () => c.voar(c.boca(f), f, { vel: 5, rastros: 5, rastro: (p) => c.espiral(p, 0.6, 0.5, { cor: 0xcfdcff, cor2: BRANCO, soma: true, bracos: 2, gira: 14, alfa: 0.55, z: 0.3 }) }, () => c.poeira(f, dir + Math.PI))) }) }) },
  'tela de ruido': (c) => { cadaOuEu(c, (a) => { c.conjura('energia', 0.3); c.som('digital', 0.8); protege(c, a.p, ROXO, { hexa: true, dur: 2.6, m: false }); c.plano('chuvisco', v3(a.p.x, a.p.y, 0.8 * c.u), 0.95, 2.4, { cor: 0xb8a6ff, cor2: AZUL, soma: true, par: [26, 0, 0, 0], alfa: 0.7, ordem: 8 }) }) },
  tremeluzir: (c) => { const p = c.de.p; c.conjura('energia', 0.3); c.som('digital'); for (let i = 0; i < 8; i++) c.em(0.2 + i * 0.2, () => { copia(c, c.perto(p, 0.5), i % 2 ? AZUL : 0xff7ae0, 0.22, 1); c.clarao(c.alto(p, 0.4), i % 2 ? ROXO : AZUL, 1.2, 0.1, 0.5) }); c.plano('chuvisco', v3(p.x, p.y, 0.6 * c.u), 0.9, 1.9, { cor: ROXO, cor2: 0xff7ae0, soma: true, par: [10, 0, 0, 0], ordem: 8 }) },
  'convocacao instantanea': (c) => { const p = c.de.p; c.conjura('energia', 0.5); c.som('teleporte'); c.em(0.5, () => { c.espiral(p, 0.9, 1.4, { cor: ROXO, cor2: AZUL, soma: true, gira: 9, z: 0.6 }); c.simbolo('cubo', p, { cor: AZUL, tam: 0.7, dur: 1.6, gira: 5 }); c.clarao(c.alto(p, 0.7), BRANCO, 1.6, 0.3); c.fagulhas(c.alto(p, 0.7), 30, [AZUL, ROXO]) }) },
  'milagre ionizante': (c) => { c.conjura('energia', 0.5); cadaOuEu(c, (a) => c.em(0.4, () => { c.som('zumbido', 0.4); c.som('cura', 1, 0.3); for (let i = 0; i < 3; i++) c.laco(a.p, 0x7affc0, 2.2, { r: 0.72, z: 0.25 + i * 0.2, volta: 5 - i, em: i * 0.1, grosso: 0.03 }); c.domo(a.p, 0.95, 0x6affb0, 2.2); c.feixe(a.p, 0.7, 0x8affc8, 2); c.subindo(a.p, 1.6, 34, { cor: [BRANCO, 0x4affa0], tipo: 'estrela', tam: 0.22 }) })) },
  mutar: (c) => { const p = c.de.p; c.conjura('energia', 0.3); c.som('dissipar', 0.7); c.simbolo('nota', p, { tam: 0.9, dur: 1.2 }); c.em(0.3, () => { for (let i = 0; i < 3; i++) c.em(i * 0.18, () => c.m.casca(c.alto(p, 0), 0.8, { cor: ROXO, miolo: 0.05, raio: (k) => (2.4 - 1.5 * chega(k)) * c.u, alfa: (k) => k })) }); c.em(1, () => { c.som('vidro', 0.4); c.lascas('peca', c.alto(p, 0.8), 10, { cor: 0xb48cff, vel: 2.4, tam: 0.25 }); c.domo(p, 0.9, 0x9a8ad0, 1.4, { miolo: 0.05 }) }) },
  'salto fantasma': (c) => { const p = c.de.p, f = c.centro(); c.conjura('energia', 0.35); c.som('teleporte'); c.em(0.4, () => { copia(c, p, ROXO, 0.5, 1.1); c.estouro(c.alto(p, 0.3), 1, ROXO); c.raio(c.alto(p, 0.4), c.alto(f, 0.4), AZUL, 0.5, { larg: 0.3 }); for (let i = 1; i < 5; i++) c.em(i * 0.05, () => copia(c, p.clone().lerp(f, i / 5), i % 2 ? ROXO : AZUL, 0.55, 1)); c.em(0.3, () => { c.som('eletrico', 0.6); c.clarao(c.alto(f, 0.3), AZUL, 2, 0.4, 1.4); c.onda(f, 1.5, ROXO); c.fagulhas(c.alto(f, 0.3), 30, [AZUL, ROXO]) }) }) },
  'transfigurar agua': (c) => { const p = c.centro(), r = 2.4; c.conjura('energia', 0.4); c.som('agua'); c.em(0.3, () => { c.poca(p, r, 0x1f6fb8, 3, 0xcfeeff); c.espiral(p, r * 0.8, 2.6, { cor: 0x4ab0ff, cor2: BRANCO, soma: true, alfa: 0.6 }); for (let i = 0; i < 6; i++) { const g = i * 1.047; c.tentaculo(v3(p.x + Math.cos(g) * c.u, p.y + Math.sin(g) * c.u), g, { cor: 0x2f8fd8, emite: 0x2a7ad0, brilho: 0.4, dur: 2.3, grosso: 0.15 }) } c.jorro(1.8, 40, () => c.solta(c.perto(p, r * 0.7), 1, { cor: 0x9fdcff, tipo: 'gota', vel: 1, tam: 0.13, vida: 1.3, sobe: 4, g: 8, chao: true })) }) },
  'transfigurar terra': (c) => { const p = c.centro(); c.conjura('energia', 0.4); c.som('terra'); c.em(0.3, () => { c.m.tremer(1.1); for (let i = 0; i < 13; i++) { const g = i * 2.4, d = Math.sqrt(i / 13) * 1.9 * c.u, h = sorteio(0.6, 1.5), a = sorteio(0, 6); c.objeto('pedra', 2.4, (o, k) => { const e = chega(faixa(k, i * 0.015, 0.16 + i * 0.015)) * (1 - suave(faixa(k, 0.85, 1))); o.position.set(p.x + Math.cos(g) * d, p.y + Math.sin(g) * d, 0.1 * c.u); o.rotation.z = a; o.scale.set(3.4 * c.u, 3.4 * c.u, Math.max(0.001, 6 * h * e * c.u)) }, 1) } c.fumaca(p, 24, [0xa08a68, 0x5a4a34], { vel: 2.4, tam: 0.7, raio: 1.6, vida: 1.8 }); c.lascas('pedra', p, 14, { vel: 3.4, sobe: 5, tam: 0.8 }); c.eletrizar(p, 1.2, ROXO, 1.5) }) },
  'alterar destino': (c) => { const p = c.de.p; c.conjura('energia', 0.5); tique(c, p, { cor: 0xb48cff, dur: 2.2 }); c.som('brilho', 0.7, 0.8); c.em(0.4, () => { for (let i = 0; i < 9; i++) { const g = i * 0.698, f = v3(p.x + Math.cos(g) * 1.8 * c.u, p.y + Math.sin(g) * 1.8 * c.u); fios(c, p, f, i === 3 ? 0xffe08a : ROXO, i === 3 ? 2 : 1.1, 1) } c.em(1, () => { c.sol(c.alto(p, 0.4), 1.8, 0xffe08a, 1); c.onda(p, 1.6, 0xffe08a) }) }) },
  'deflagracao de energia': (c) => { const p = c.de.p, r = c.area(15) / c.u * 0.8; c.conjura('energia', 1.1); c.som('carga', 1); c.sugar(p, 3, 1.1, 130, { cor: [AZUL, 0xff5ae0], tam: 0.34 }); c.m.casca(c.alto(p, 0.4), 1.25, { cor: 0xb06bff, miolo: 1.5, raio: (k) => (0.15 + 0.7 * k * k) * c.u, alfa: () => 1 }); c.em(1.2, () => { c.som('explosao-grave'); c.som('trovao', 0.8); c.m.tremer(1.8); c.clarao(c.alto(p, 0.5), 0xd8b8ff, r * 1.3, 0.35, 1.4); c.sol(p, r, 0x9a5cff, 0.9); c.estouro(p, r, ROXO, 0.8); for (let i = 0; i < 3; i++) c.em(i * 0.12, () => c.onda(p, r * 1.2, i % 2 ? AZUL : 0xe0b0ff, 0.9)); for (let i = 0; i < 12; i++) { const g = i * 0.5236; c.raio(c.alto(p, 0.4), v3(p.x + Math.cos(g) * r * 0.9 * c.u, p.y + Math.sin(g) * r * 0.9 * c.u, 0.2 * c.u), i % 2 ? ROXO : 0xff5ae0, 0.9, { larg: 0.24, ramos: 2 }) } c.fagulhas(p, 110, [BRANCO, ROXO], { vel: r * 3.4, vida: 1 }); c.fogo(p, 16, { cor: 0x6a2aff, vel: r * 1.3, tam: r * 0.32, vida: 0.7 }); c.em(0.3, () => c.fumaca(p, 26, [0x4a3a6a, 0x17121f], { vel: r * 0.8, tam: r * 0.3, vida: 2 })) }) },
  teletransporte: (c) => { c.conjura('energia', 0.7); c.som('carga', 0.7); const l = [c.de, ...c.alvos]; l.forEach((a, i) => c.em(0.5 + i * 0.08, () => { c.som('teleporte'); c.feixe(a.p, 0.7, AZUL, 1.6, 1.2); c.circulo(a.p, 1, 'energia', 1.6); copia(c, a.p, ROXO, 0.9, 1.1); c.subindo(a.p, 1, 80, { cor: [BRANCO, ROXO], tipo: 'fagulha', tam: 0.24, vel: 3 }); c.em(0.8, () => { c.clarao(c.alto(a.p, 0.4), BRANCO, 2.4, 0.4, 1.5); c.onda(a.p, 1.6, AZUL) }) })) },

  // ---- Medo ----
  cineraria: (c) => { const p = c.centro(true), r = c.area(6) / c.u; c.conjura('medo', 0.4); c.som('cinzas'); c.som('pavor', 0.5, 0.3); c.em(0.3, () => { c.nuvem(p, r, [0xd8dae4, 0x5a5c6a], 3.8, { alfa: 0.65, n: 34 }); c.circulo(p, r * 0.7, 'medo', 3); c.subindo(p, 2.6, 26, { cor: BRANCO, tipo: 'cinza', raio: r * 0.8, tam: 0.12, soma: false, vel: 0.7 }) }) },
  'protecao contra rituais': (c) => { c.conjura('medo', 0.4); cadaOuEu(c, (a) => c.em(0.3, () => { protege(c, a.p, 0xe8eeff, { dur: 2.6 }); c.circulo(a.p, 1.1, 'medo', 2.4); c.nuvem(a.p, 1, [0x2a2b36, 0x0a0a10], 1.8, { alfa: 0.4, n: 10 }) })) },
  'rejeitar nevoa': (c) => { const p = c.centro(true), r = c.area(6) / c.u; c.conjura('medo', 0.4); c.som('vendaval', 0.8); c.em(0.2, () => { c.espiral(p, r, 3.2, { cor: 0xdfe4f0, cor2: BRANCO, bracos: 4, torce: 5, gira: 3, alfa: 0.55 }); c.sugar(p, r, 2.4, 40, { cor: [0xf0f2fa, 0x8a8d9c], tipo: 'fumaca', soma: false, tam: 1.1 }) }) },
  'dissipar ritual': (c) => { c.conjura('medo', 0.4); cadaOuEu(c, (a) => { (['sangue', 'morte', 'conhecimento', 'energia'] as const).forEach((el, i) => c.circulo(a.p, 0.8 + i * 0.16, el, 0.9)); c.em(0.75, () => { c.som('dissipar'); c.som('vidro', 0.6); c.onda(a.p, 2, BRANCO, 0.7); c.clarao(c.alto(a.p, 0.3), BRANCO, 2, 0.35, 1.2); [SANGUE, OURO, ROXO, 0x8d86a0].forEach((cor) => c.lascas('peca', c.alto(a.p, 0.3), 6, { cor, vel: 3.4, tam: 0.3 })); c.solta(c.alto(a.p, 0.2), 40, { cor: [BRANCO, 0x6a6c7a], tipo: 'cinza', vel: 2.6, tam: 0.13, vida: 1.2, sobe: 1 }) }) }) },
  'canalizar o medo': (c) => { c.conjura('medo', 0.6); cada(c, (a) => { c.som('pavor', 0.8); c.fluxo(c.de.p, a.p, 1.4, { cor: [BRANCO, 0x3a3c4a], tipo: 'fumaca', tam: 0.5, taxa: 50 }, () => { c.circulo(a.p, 1.1, 'medo', 2); c.feixe(a.p, 0.7, 0xe8eeff, 1.8); c.simbolo('caveira', a.p, { tam: 0.7, dur: 1.8 }) }); fios(c, c.de.p, a.p, 0xe8eeff, 1.8, 3) }) },
  'conhecendo o medo': (c) => { c.conjura('medo', 0.5); cada(c, (a) => { c.som('pavor'); c.em(0.4, () => { nevoaDoMedo(c, a.p, 1.4, 2.6); c.espiral(a.p, 1.3, 2.6, { cor: 0x050508, cor2: 0xb0b4c4, gira: -3 }); for (let i = 0; i < 7; i++) { const g = i * 0.898; c.simbolo('olho', v3(a.p.x + Math.cos(g) * 1.05 * c.u, a.p.y + Math.sin(g) * 1.05 * c.u), { cor: BRANCO, tam: 0.42, dur: 1.9, em: i * 0.09 }) } c.simbolo('caveira', a.p, { tam: 1.5, dur: 1.8, em: 0.7, gira: 1, z: 0.9 }) }); c.em(1.3, () => { c.som('monstro', 0.6); c.m.tremer(1); c.onda(a.p, 2.2, BRANCO, 0.6) }) }) },
  'lamina do medo': (c) => { c.conjura('medo', 0.5); cada(c, (a) => { const dir = c.angulo(c.de.p, a.p); c.em(0.5, () => { c.som('fenda'); c.m.tremer(1.2); c.plano('fenda', v3(a.p.x, a.p.y, 0.5 * c.u), 2.1, 1.7, { cor: 0x000000, cor2: 0xf0f4ff, gira: dir + 1.2, par: [sorteio(0, 90), 0, 0, 0], ordem: 8 }); c.plano('golpe', v3(a.p.x - Math.cos(dir) * 0.9 * c.u, a.p.y - Math.sin(dir) * 0.9 * c.u, 0.6 * c.u), 1.5, 0.5, { cor: BRANCO, soma: true, gira: dir, par: [1.5, 0, 0, 0], ordem: 9 }); c.clarao(c.alto(a.p, 0.3), BRANCO, 2.4, 0.25, 1.6); if (a.errou) return; c.sangue(c.alto(a.p, 0.3), 40, { vel: 3.4, dir: dir + 1.2, abre: 0.5, poca: 0.9 }); c.sugar(a.p, 1.6, 1, 50, { cor: [BRANCO, 0x4a4c5a], tipo: 'cinza', soma: false, tam: 0.16 }); c.lascas('peca', c.alto(a.p, 0.4), 12, { cor: 0x0a0a10, vel: 3, tam: 0.35 }) }) }) },
  'medo tangivel': (c) => { const p = c.de.p; c.conjura('medo', 0.6); c.som('pavor'); c.som('monstro', 0.7, 0.6); c.em(0.5, () => { c.fumaca(p, 26, [0x15151c, 0x000000], { vel: 1.4, tam: 0.8, vida: 2.4, alfa: 0.85 }); for (let i = 0; i < 9; i++) c.tentaculo(p, i * 0.698, { cor: 0x08080c, emite: 0x9aa0b4, brilho: 0.06, longe: 1.3, dur: 2.4 }); c.simbolo('caveira', p, { tam: 1.3, dur: 2.2, gira: 1 }); c.onda(p, 2.2, BRANCO, 0.8) }) },
  'presenca do medo': (c) => { const p = c.de.p, r = c.area(9) / c.u; c.conjura('medo', 0.6); c.som('pavor'); for (let i = 0; i < 4; i++) c.em(0.4 + i * 0.42, () => { c.som('coracao', 0.5); c.m.tremer(0.5); c.onda(p, r * 1.05, i % 2 ? 0x9aa0b4 : BRANCO, 1.3); c.estouro(p, r * 0.8, 0xaab0c4, 1); c.fumaca(p, 14, [0x24252e, 0x050508], { vel: r * 0.9, tam: r * 0.25, vida: 1.6, alfa: 0.6 }) }); c.em(1, () => c.alvos.forEach((a) => c.simbolo('caveira', a.p, { tam: 0.7, dur: 1.5 }))) },

  // ---- Morte ----
  'apagar as luzes': (c) => { const p = c.de.p; c.conjura('morte', 0.4); c.som('morte'); c.som('dissipar', 0.5, 0.2); c.em(0.2, () => { c.sugar(p, 4, 0.9, 90, { cor: [0xffe9a8, 0x4a3a1a], tam: 0.3 }); c.nuvem(p, 3.4, [0x0c0b10, 0x000000], 3.4, { alfa: 0.9, n: 30 }); c.espiral(p, 2.8, 2.8, { cor: 0x000000, cor2: 0x3a3644 }) }) },
  cicatrizacao: (c) => { c.conjura('morte', 0.4); cadaOuEu(c, (a) => { tique(c, a.p, { cor: 0xbfe8c8, tam: 0.8, dur: 1.9 }); c.em(0.3, () => { c.espiral(a.p, 1, 1.8, { cor: 0x2c6a48, cor2: 0xb8ffd0, gira: -5, alfa: 0.75 }); for (let i = 0; i < 4; i++) c.em(0.25 + i * 0.16, () => { const q = c.perto(a.p, 0.35, 0.4); c.plano('golpe', q, 0.4, 0.45, { cor: 0x8affb0, soma: true, gira: sorteio(0, 6), par: [0.7, 0, 0, 0], ordem: 8 }) }); c.em(0.5, () => c.curar(a.p, 0x6adf9a)) }) }) },
  'consumir manancial': (c) => { const p = c.de.p; c.conjura('morte', 0.3); c.som('lodo'); c.sugar(p, 2.4, 1.6, 60, { cor: [0x6ac04a, 0x17141c], tipo: 'cinza', soma: false, tam: 0.2 }); for (let i = 0; i < 7; i++) { const g = i * 0.898; c.fluxo(v3(p.x + Math.cos(g) * 2 * c.u, p.y + Math.sin(g) * 2 * c.u), p, 1, { cor: [0x5aa03a, 0x15121c], tipo: 'gota', taxa: 12, arco: 0.2 }) } c.em(1, () => { c.poca(p, 1, LODO, 2.2, 0x9a92b0); c.domo(p, 0.85, 0x8a84a0, 1.6) }) },
  decadencia: (c) => { c.conjura('morte', 0.45); cada(c, (a) => { c.som('morte'); const f = c.mira(a, 0.3), i = c.boca(f), dir = c.angulo(i, f), dist = i.distanceTo(f); c.em(0.35, () => { // espirais de trevas da mão até o alvo
    for (let n = 0; n < 3; n++) c.m.tubo(1.5, LODO, (s, k, t) => { const l = s * chega(faixa(k, 0, 0.35)), w = s * 13 - t * 9 + n * 2.094, r = (0.1 + 0.2 * Math.sin(s * 3.14)) * c.u; return v3(i.x + Math.cos(dir) * dist * l - Math.sin(dir) * Math.cos(w) * r, i.y + Math.sin(dir) * dist * l + Math.cos(dir) * Math.cos(w) * r, i.z + Math.sin(w) * r) }, (s) => 0.055 * c.u * (1.1 - s * 0.6), { emite: 0x4a3a70, brilho: 0.25 }) })
    c.em(0.75, () => { if (a.errou) return cinzas(c, f, 20); c.som('lodo'); c.poca(a.p, 1.05, LODO, 3, 0xa79cc0); c.espiral(a.p, 1.25, 2.4); for (let n = 0; n < 5; n++) c.tentaculo(a.p, n * 1.256, { dur: 2.2, alto: 0.7, longe: 0.8, agarra: a.p, grosso: 0.08 }); c.jorro(1.6, 26, () => c.solta(c.perto(a.p, 0.4, 0.8), 1, { cor: LODO, tipo: 'gota', vel: 0.3, tam: 0.15, vida: 1.2, g: 4, chao: true })); cinzas(c, a.p, 26) }) }) },
  definhar: (c) => { c.conjura('morte', 0.35); cada(c, (a) => { c.som('cinzas'); c.em(0.3, () => { jato(c, a, 0.9, (p, v) => { c.por({ p: c.perto(p, 0.15, 0.4), v, cor: [0x8d8896, 0x2a2730], tam: [c.u * 0.2, c.u * 0.85], vida: 0.75, tipo: 'fumaca', alfa: 0.55, arrasto: 1.2, giro: 2 }); c.por({ p, v: v.clone().multiplyScalar(1.1), cor: [0x55505e, 0x17141c], tam: [c.u * 0.13, c.u * 0.1], vida: 0.9, tipo: 'cinza', arrasto: 1, turb: c.u * 2 }) }, 90); if (!a.errou) c.em(0.55, () => { c.som('morte', 0.7); c.fluxo(a.p, c.de.p, 0.9, { cor: [0xc8c2d4, 0x4a4654], tipo: 'brilho', soma: true, tam: 0.24 }); c.espiral(a.p, 0.9, 1.5, { alfa: 0.7 }); cinzas(c, a.p, 30, 1) }) }) }) },
  'espirais da perdicao': (c) => { c.conjura('morte', 0.4); cada(c, (a) => { c.som('morte'); c.som('relogio', 0.6, 0.3); c.em(0.35, () => { for (let i = 0; i < 6; i++) { const q = i ? c.perto(a.p, 0.55, 0.2 + i * 0.08) : a.p; c.em(i * 0.14, () => c.espiral(q, i ? 0.42 : 1.2, 2.2, { gira: i % 2 ? -5 : 5, z: q.z / c.u })) } for (let i = 0; i < 2; i++) c.laco(a.p, 0x6a6380, 2.2, { z: 0.25 + i * 0.3, volta: i ? -0.8 : 0.8 }) }) }) },
  'nuvem de cinzas': (c) => { const p = c.centro(), r = c.area(6) / c.u; c.conjura('morte', 0.4); c.som('cinzas'); c.em(0.3, () => { c.feixe(p, 0.8, 0x6a6674, 1.2, 0.4); c.nuvem(p, r, [0x4c4852, 0x131116], 4, { alfa: 0.85, n: 38 }); cinzas(c, p, 80, r * 1.4) }) },
  'capturar momento': (c) => { const p = c.de.p, r = c.area(18) / c.u * 0.7; c.conjura('morte', 0.5); tique(c, p, { dur: 2.4, tam: 1.3 }); c.em(0.4, () => { c.estouro(p, r, 0xb8b0c8, 1.4); c.espiral(p, r * 0.7, 2.4, { cor: 0x3a3644, cor2: 0xd8d4e6, alfa: 0.55, bracos: 5, gira: -2 }); for (let i = 0; i < 24; i++) { const q = c.perto(p, r * 0.7, sorteio(0.2, 1)); c.por({ p: q, cor: 0xe8e4f4, tam: [c.u * 0.18, c.u * 0.18], vida: 2, tipo: 'estrela', soma: true }) } }) },
  'desacelerar impacto': (c) => { c.conjura('morte', 0.3); cadaOuEu(c, (a) => { c.som('relogio', 0.8); c.em(0.2, () => { for (let i = 0; i < 4; i++) c.laco(a.p, 0xa8a0bc, 2, { r: 0.8 - i * 0.12, z: 0.95 - i * 0.22, em: i * 0.18, volta: 0.6 }); c.espiral(a.p, 1.2, 2.2, { gira: 1.4, alfa: 0.7 }); c.jorro(1.4, 22, () => c.por({ p: c.perto(a.p, 0.7, 1.2), v: v3(0, 0, -0.45 * c.u), cor: 0xd8d4e6, tam: [c.u * 0.13, c.u * 0.1], vida: 1.8, tipo: 'cinza', turb: c.u * 0.5 })) }) }) },
  'eco espiral': (c) => { c.conjura('morte', 0.4); cada(c, (a) => { c.som('cinzas'); const m = c.alto(c.de.p, 0.9); c.fluxo(a.p, c.de.p, 0.8, { cor: [0x8d8896, 0x2a2730], tipo: 'cinza', tam: 0.18 }); c.em(0.5, () => c.objeto('vulto', 1.6, (g, k, t) => { g.position.copy(m); g.rotation.z = t * 1.5; g.scale.setScalar(Math.max(0.001, 0.6 * c.u * chega(faixa(k, 0, 0.3)) * (1 - faixa(k, 0.9, 1)))) }, 1, 0x4a4654)); c.em(1.7, () => { c.som('morte', 0.8); c.solta(m, 30, { cor: [0x6a6674, 0x17141c], tipo: 'cinza', vel: 2, tam: 0.13, vida: 1 }); if (a.errou) return; for (let i = 0; i < 3; i++) c.em(i * 0.14, () => c.espiral(a.p, 1.1 - i * 0.2, 1.4, { gira: i % 2 ? -8 : 8 })); cinzas(c, a.p, 40, 2.6); c.onda(a.p, 1.4, 0xb8b0c8) }) }) },
  'lingua morta': (c) => { c.conjura('morte', 0.4); cada(c, (a) => { c.som('sussurros'); c.som('morte', 0.6); c.em(0.4, () => { c.poca(a.p, 0.9, LODO, 2.6, 0x9a92b0); c.simbolo('caveira', a.p, { tam: 0.95, dur: 2.4, gira: 1.6 }); c.subindo(a.p, 1.8, 22, { cor: [0x9affc0, 0x1a3a28], tipo: 'fumaca', tam: 0.5, soma: false, alfa: 0.4 }); for (let i = 0; i < 4; i++) c.em(0.3 + i * 0.35, () => c.onda(c.alto(a.p, 0.6), 0.9, 0x9affc0, 0.6, 0.7)) }) }) },
  'miasma entropico': (c) => { const p = c.centro(), r = c.area(6) / c.u; c.conjura('morte', 0.4); c.em(0.4, () => { c.som('explosao', 0.5); c.som('vapor'); c.estouro(p, r * 0.8, 0x7ac84a, 0.5); c.onda(p, r, 0xa6e84a, 0.7); c.nuvem(p, r, [0x9ac84a, 0x24331a], 3.4, { alfa: 0.7, n: 32 }); c.subindo(p, 2.2, 26, { cor: 0xb8f05a, tipo: 'bolha', raio: r * 0.8, tam: 0.3, vel: 0.7, soma: false }); c.alvos.forEach((a) => c.simbolo('caveira', a.p, { cor: 0xc8e89a, tam: 0.55, em: 0.5 })) }) },
  paradoxo: (c) => { const p = c.centro(), r = c.area(6) / c.u; c.conjura('morte', 0.4); c.som('implosao'); c.em(0.1, () => { c.espiral(p, r * 1.1, 1, { fecha: true, gira: -10, cor: 0x000000, cor2: 0xb8b0d0 }); c.sugar(p, r, 0.75, 130, { cor: [0xd8d4e6, 0x2a2638], tam: 0.3 }); c.m.casca(c.alto(p, 0.2), 0.78, { cor: 0x9a92b8, miolo: 0.4, raio: (k) => r * c.u * (1 - k * k * 0.9), alfa: (k) => 0.3 + k }) }); c.em(0.85, () => { c.m.tremer(1.3); c.clarao(c.alto(p, 0.3), 0xe0d8ff, r * 1.6, 0.35, 2); c.onda(p, r * 1.2, 0xc8c0e0, 0.6); c.estouro(p, r * 0.7, 0x6a6290, 0.45); c.fumaca(p, 26, [0x2a2636, 0x050508], { vel: r * 1.4, tam: r * 0.35, vida: 1.6, alfa: 0.8 }); c.alvos.forEach((a) => cinzas(c, a.p, 18)) }) },
  'velocidade mortal': (c) => { c.conjura('morte', 0.3); cadaOuEu(c, (a) => { c.som('relogio'); c.som('vento', 0.8, 0.7); c.simbolo('relogio', a.p, { tam: 0.8, dur: 1.8 }); c.em(0.3, () => { c.espiral(a.p, 1.2, 1.8, { gira: 16, alfa: 0.8 }); for (let i = 0; i < 6; i++) c.em(0.4 + i * 0.12, () => { const g = i * 2.2; c.jorro(0.1, 120, () => c.por({ p: c.perto(a.p, 0.4, 0.4), v: v3(Math.cos(g), Math.sin(g)).multiplyScalar(6 * c.u), cor: 0xd8d4e6, tam: [c.u * 0.7, c.u * 0.3], vida: 0.25, tipo: 'fagulha', soma: true })) }) }) }) },
  'ancora temporal': (c) => { c.conjura('morte', 0.4); cada(c, (a) => { tique(c, a.p, { dur: 2, tam: 0.8 }); c.em(0.35, () => { c.espiral(a.p, 1.35, 2.6, { gira: 2, bracos: 2 }); c.som('corrente', 0.7); for (let i = 0; i < 4; i++) { const g = i * 1.57 + 0.78, o = v3(a.p.x + Math.cos(g) * 1.3 * c.u, a.p.y + Math.sin(g) * 1.3 * c.u, 0); c.m.tubo(2.2, 0x5a5668, (s, k) => { const q = o.clone().lerp(c.alto(a.p, 0.3), s * chega(faixa(k, 0, 0.25))); q.z += Math.sin(s * 3.14) * 0.15 * c.u; return q }, (s) => (0.028 + 0.022 * Math.abs(Math.sin(s * 34))) * c.u, { aspero: 0.35 }); c.poca(o, 0.28, LODO, 2.2) } }) }) },
  'fedor putrido': (c) => { const p = c.de.p; c.conjura('morte', 0.3); c.som('vapor', 0.8); c.som('zumbido', 0.4, 0.3); c.em(0.3, () => { c.nuvem(p, 1.6, [0x8a9a4a, 0x2a2e14], 3, { alfa: 0.6 }); c.jorro(1.8, 16, () => c.por({ p: c.perto(p, 1, 0.6), v: v3(sorteio(-2, 2) * c.u, sorteio(-2, 2) * c.u, 0), cor: 0x0a0a08, tam: [c.u * 0.07, c.u * 0.07], vida: 1.2, tipo: 'gota', puxa: { p: c.alto(p, 0.5), forca: c.u * 7, roda: c.u * 5 } })) }) },
  'poeira da podridao': (c) => { const p = c.centro(), r = c.area(6) / c.u; c.conjura('morte', 0.4); c.som('cinzas'); c.som('zumbido', 0.3, 0.4); c.em(0.3, () => { c.nuvem(p, r, [0x9a8258, 0x2e2416], 3.8, { alfa: 0.7, n: 32 }); cinzas(c, p, 70, r); c.alvos.forEach((a) => c.em(0.6, () => { c.poca(a.p, 0.8, 0x2a2412, 2.4, 0x9a8258); c.subindo(a.p, 1.4, 20, { cor: [0x6a5a34, 0x17120a], tipo: 'cinza', soma: false, tam: 0.16 }) })) }) },
  'tentaculos de lodo': (c) => { const p = c.centro(), r = c.area(6) / c.u; c.conjura('morte', 0.45); c.som('terra', 0.7); c.som('lodo', 1, 0.3); c.em(0.35, () => { c.m.tremer(0.9); c.plano('fenda', v3(p.x, p.y, 1), r * 1.05, 3.4, { cor: 0x000000, cor2: 0x6a6090, gira: sorteio(0, 3), par: [sorteio(0, 90), 0, 0, 0], ordem: 1 }); c.poca(p, r * 0.95, LODO, 3.4, 0xa79cc0); const n = Math.min(16, 6 + Math.round(r * 2)); for (let i = 0; i < n; i++) { const g = i * 2.4, d = Math.sqrt(i / n) * r * 0.75 * c.u, q = v3(p.x + Math.cos(g) * d, p.y + Math.sin(g) * d); c.em(sorteio(0, 0.35), () => c.tentaculo(q, sorteio(0, 6.28), { alto: sorteio(1, 1.7), longe: sorteio(0.7, 1.3), grosso: sorteio(0.12, 0.2), dur: 2.7 })) } c.alvos.forEach((a) => { for (let i = 0; i < 3; i++) c.tentaculo(v3(a.p.x + Math.cos(i * 2.1) * 0.8 * c.u, a.p.y + Math.sin(i * 2.1) * 0.8 * c.u), i * 2.1 + 3.14, { agarra: a.p, dur: 2.8, grosso: 0.1 }) }) }) },
  'zerar entropia': (c) => { c.conjura('morte', 0.4); cada(c, (a) => { c.som('relogio', 0.8); c.simbolo('relogio', a.p, { tam: 0.9, dur: 1 }); c.em(0.9, () => { c.som('gelo', 0.8); c.clarao(c.alto(a.p, 0.3), 0xd8d4f0, 1.8, 0.3); c.domo(a.p, 0.9, 0xc0bce0, 2.4, { hexa: true, miolo: 0.35 }); c.espiral(a.p, 1.2, 2.2, { gira: 0.15, alfa: 0.85 }); for (let i = 0; i < 26; i++) c.por({ p: c.perto(a.p, 0.8, sorteio(0.1, 1)), cor: 0xd8d4e6, tam: [c.u * 0.12, c.u * 0.12], vida: 2.2, tipo: 'cinza' }) }) }) },
  'convocar o algoz': (c) => { c.conjura('morte', 0.6); cada(c, (a) => { const dir = c.angulo(a.p, c.de.p), q = v3(a.p.x + Math.cos(dir) * 1.25 * c.u, a.p.y + Math.sin(dir) * 1.25 * c.u); c.som('morte'); c.som('monstro', 0.8, 0.8); c.em(0.4, () => { c.poca(q, 1, LODO, 3, 0x9a92b0); c.espiral(q, 1.4, 2.8); c.objeto('vulto', 2.6, (g, k, t) => { const e = chega(faixa(k, 0.05, 0.35)); g.position.set(q.x, q.y, (-0.4 + 0.5 * e) * c.u); g.rotation.set(0, 0, dir + Math.PI / 2 + Math.sin(t * 3) * 0.08); g.scale.setScalar(Math.max(0.001, 1.7 * c.u * e * (1 - faixa(k, 0.88, 1)))) }, 1, 0x100d16); c.fumaca(q, 26, [0x1c1926, 0x000000], { vel: 0.8, tam: 0.8, vida: 2.4, alfa: 0.8 }); c.em(0.9, () => { for (const l of [-0.13, 0.13]) for (let i = 0; i < 5; i++) c.em(i * 0.25, () => c.clarao(v3(q.x + Math.cos(dir + 1.57) * l * c.u - Math.cos(dir) * 0.2 * c.u, q.y + Math.sin(dir + 1.57) * l * c.u - Math.sin(dir) * 0.2 * c.u, c.u), 0xff2a3a, 0.35, 0.4, 0)); for (let i = 0; i < 5; i++) c.tentaculo(q, dir + Math.PI + (i - 2) * 0.35, { longe: 1.3, dur: 1.5, grosso: 0.08 }) }) }) }) },
  'distorcao temporal': (c) => { const p = c.de.p; c.conjura('morte', 0.5); tique(c, p, { tam: 1.7, dur: 2.8 }); c.em(0.4, () => { c.espiral(p, 2.4, 2.8, { bracos: 5, gira: 7 }); c.espiral(p, 2, 2.6, { bracos: 3, gira: -9, alfa: 0.6, z: 0.4 }); for (let i = 0; i < 4; i++) c.em(i * 0.35, () => c.estouro(p, 2.2, 0xb8b0d0, 0.9)); for (let i = 0; i < 3; i++) c.simbolo('relogio', v3(p.x + Math.cos(i * 2.1) * 1.6 * c.u, p.y + Math.sin(i * 2.1) * 1.6 * c.u), { tam: 0.55, em: 0.3 + i * 0.2, dur: 1.7 }) }) },
  'fim inevitavel': (c) => { const p = c.centro(); c.conjura('morte', 0.6); c.som('implosao'); c.som('morte', 1, 0.7); c.som('morte', 0.8, 2); c.em(0.5, () => { const dur = 4; c.espiral(p, 4.2, dur, { bracos: 4, torce: 9, gira: 7, cor: 0x000000, cor2: 0x8a80b0, fecha: true }); c.espiral(p, 2.2, dur, { bracos: 2, torce: 8, gira: 10, cor: 0xff9a4a, cor2: 0xfff0d0, soma: true, alfa: 0.9, fecha: true }); c.sugar(p, 4.4, dur * 0.8, 90, { cor: [0xffd0a0, 0x6a5aa0], tam: 0.3 }); c.sugar(p, 3.6, dur * 0.8, 26, { cor: [0x4a4654, 0x000000], tipo: 'fumaca', soma: false, tam: 1 }); c.m.plano('poca', v3(p.x, p.y, 0.45 * c.u), 0.95 * c.u, dur, { cor: 0x000000, cor2: 0x000000, ordem: 6, par: [3, 0, 0, 0] }); c.m.casca(c.alto(p, 0.4), dur, { cor: 0xffb87a, miolo: 0, raio: (k) => 0.72 * c.u * chega(faixa(k, 0, 0.12)) * (1 - faixa(k, 0.92, 1)) + 0.01, alfa: () => 1.2 }); c.jorro(dur * 0.8, 3, () => c.m.tremer(0.4)); c.lascas('pedra', p, 8, { vel: 2 }); c.em(dur, () => { c.clarao(c.alto(p, 0.3), 0xffe0c0, 4, 0.5, 2); c.onda(p, 4, 0xd8c8ff, 0.8); c.som('explosao-grave', 0.7) }) }) },
  'singularidade temporal': (c) => { const p = c.centro(); c.conjura('morte', 0.5); tique(c, p, { dur: 2.6, tam: 1 }); c.em(0.4, () => { c.espiral(p, 1.5, 2.4, { gira: 14, bracos: 4 }); c.domo(p, 1.1, 0xb0a8c8, 2.2); c.em(1.1, () => { c.som('cinzas'); cinzas(c, p, 60, 1.4); c.lascas('peca', c.alto(p, 0.3), 12, { cor: 0x7a5a3a, vel: 1.6, tam: 0.4 }); c.fumaca(p, 12, [0x9a8a70, 0x3a3228], { tam: 0.5 }) }) }) },

  // ---- Sangue ----
  'arma atroz': (c) => { c.conjura('sangue', 0.4); cadaOuEu(c, (a) => { c.som('sangue', 0.7); c.som('metal', 0.6, 0.5); c.em(0.3, () => { c.simbolo('espada', v3(a.p.x - 0.35 * c.u, a.p.y), { tam: 1.1, dur: 2, gira: 1.2 }); veias(c, a.p, 1.9, 8); c.subindo(a.p, 1.4, 34, { cor: [0xff3a4a, 0x5a0612], tipo: 'fogo', tam: 0.42 }); c.onda(a.p, 1.4, SANGUE) }) }) },
  'armadura de sangue': (c) => { const p = c.de.p; c.conjura('sangue', 0.4); c.som('sangue'); c.som('escudo', 0.7, 0.6); c.poca(p, 0.9, 0x8a0a18, 2.4); c.em(0.2, () => { c.jorro(0.6, 90, () => { const g = sorteio(0, 6.283); c.por({ p: v3(p.x + Math.cos(g) * 0.8 * c.u, p.y + Math.sin(g) * 0.8 * c.u, 0), v: v3(0, 0, sorteio(0.6, 1.8) * c.u), cor: 0xa80d1c, tam: [c.u * 0.16, c.u * 0.12], vida: 0.6, tipo: 'gota', puxa: { p: c.alto(p, 0.6), forca: c.u * 5 } }) }) }); for (let i = 0; i < 10; i++) { const g = i * 0.628; c.em(0.5 + i * 0.04, () => c.objeto('escudo', 1.7, (o, k) => { const e = chega(faixa(k, 0, 0.18)), r = (1.3 - 0.75 * e) * c.u; o.position.set(p.x + Math.cos(g) * r, p.y + Math.sin(g) * r, 0.35 * c.u); o.rotation.order = 'ZYX'; o.rotation.set(0, 0.75, g); o.scale.setScalar(Math.max(0.001, 0.42 * c.u * e * (1 - faixa(k, 0.88, 1)))) }, 1, 0x7a0a18)) } c.em(0.8, () => c.domo(p, 0.85, SANGUE, 1.6, { miolo: 0.15 })) },
  'corpo adaptado': (c) => { c.conjura('sangue', 0.4); cadaOuEu(c, (a) => { c.som('coracao'); c.em(0.3, () => { veias(c, a.p, 1.8, 9); c.domo(a.p, 0.9, 0xff7a6a, 2); c.nuvem(a.p, 1.1, [0xbfe6ff, 0x5a8ab0], 1.6, { alfa: 0.25, n: 8 }); c.fogo(a.p, 10, { raio: 0.8, vida: 0.9 }) }) }) },
  'distorcer aparencia': (c) => { const p = c.de.p; c.conjura('sangue', 0.4); c.som('lodo', 0.8); c.som('monstro', 0.3, 0.4); c.simbolo('mascara', p, { cor: 0xd8a890, tam: 1, dur: 1.1, gira: 6 }); c.simbolo('mascara', p, { cor: 0x9c1626, tam: 1, dur: 1.4, em: 0.9, gira: 6 }); c.em(0.4, () => { c.fumaca(p, 18, [0xb0303a, 0x3a0a10], { tam: 0.6, vida: 1.5 }); veias(c, p, 1.6, 8, 0.6) }) },
  esfolar: (c) => { c.conjura('sangue', 0.4); cada(c, (a) => { c.som('vento', 0.8, 0.3); for (let i = 0; i < 16; i++) c.em(0.35 + i * 0.035, () => { const f = c.mira(a, sorteio(0.15, 0.5)), o = c.perto(c.de.p, 0.45, sorteio(0.3, 0.9)), dir = c.angulo(o, f); c.voar(o, f, { m: i % 3 ? 'espinho' : 'faca', cor: 0xc01024, tam: i % 3 ? 0.42 : 0.7, vel: 13, rastros: 9, rastro: (p) => c.por({ p, cor: SANGUE, tam: [c.u * 0.26, 0], vida: 0.14, tipo: 'fagulha', soma: true, v: v3(Math.cos(dir), Math.sin(dir)) }) }, () => { if (a.errou) return; if (i % 4 === 0) { c.som('corte', 0.6); c.plano('golpe', c.alto(c.perto(a.p, 0.3), 0.4), 0.55, 0.3, { cor: 0xff4a5e, soma: true, gira: sorteio(0, 6), par: [0.8, 0, 0, 0], ordem: 8 }) } c.sangue(f, 3, { vel: 2, dir }) }) }); c.em(1.1, () => { if (!a.errou) { c.som('sangue', 0.8); c.sangue(c.alto(a.p, 0.3), 30, { poca: 0.8 }) } }) }) },
  'fortalecimento sensorial': (c) => { const p = c.de.p; c.conjura('sangue', 0.4); c.som('coracao'); nosTeusOlhos(c, c.de, 0xff3a3a); for (let i = 0; i < 3; i++) c.em(0.3 + i * 0.3, () => c.onda(c.alto(p, 0.3), 2.6, 0xff6a5a, 1, 0.8)); veias(c, p, 1.6, 6, 0.6) },
  'odio incontrolavel': (c) => { c.conjura('sangue', 0.4); cadaOuEu(c, (a) => { c.som('monstro'); c.som('coracao', 0.8, 0.5); c.em(0.3, () => { c.m.tremer(0.6); c.subindo(a.p, 1.6, 60, { cor: [0xff3a2a, 0x7a0612], tipo: 'fogo', tam: 0.6, vel: 1.4 }); veias(c, a.p, 1.8, 9); c.onda(a.p, 1.7, SANGUE); c.simbolo('mascara', a.p, { cor: 0xc01024, tam: 0.8, dur: 1.7 }) }) }) },
  'aprimorar fisico': (c) => { c.conjura('sangue', 0.4); cadaOuEu(c, (a) => { c.som('coracao'); c.em(0.3, () => { veias(c, a.p, 1.7, 8); fortalece(c, a.p, 0xff4a3a, 1.8); c.simbolo('punho', v3(a.p.x - 0.4 * c.u, a.p.y), { tam: 0.9, dur: 1.6 }) }) }) },
  descarnar: (c) => { c.conjura('sangue', 0.5); cada(c, (a) => { fios(c, c.de.p, a.p, SANGUE, 0.7, 3); c.em(0.5, () => { c.som('descarnar'); const dir = c.angulo(c.de.p, a.p); if (a.errou) return c.riscos(a, SANGUE, 3)
    for (let i = 0; i < 9; i++) c.em(i * 0.09, () => { const g = sorteio(0, 6.283), q = c.perto(a.p, 0.28, 0.4); c.plano('golpe', q, sorteio(0.55, 0.9), 0.32, { cor: 0xff3048, soma: true, gira: g, par: [0.75, 0, 0, 0], ordem: 8, inclina: [sorteio(-0.4, 0.4), 0] }); c.sangue(q, 7, { vel: 2.6, dir: g + 1.57, abre: 0.4 })
      // tiras de pele arrancadas
      const h = sorteio(0, 6.283); c.m.tubo(1, 0xc06a5a, (s, k, t) => { const l = (0.2 + faixa(k, 0, 0.7) * 1.3) * c.u + s * 0.4 * c.u, w = Math.sin(s * 5 + t * 12) * 0.08 * c.u; return v3(a.p.x + Math.cos(h) * l - Math.sin(h) * w, a.p.y + Math.sin(h) * l + Math.cos(h) * w, (0.35 + Math.sin(k * 3.14) * 0.8) * c.u) }, (s, k) => 0.05 * c.u * Math.sin(s * 3.14) * (1 - faixa(k, 0.8, 1)), { emite: 0x6a0a14, brilho: 0.4 }) })
    c.em(0.85, () => { arrebenta(c, a.p, 1.25); c.onda(a.p, 2, SANGUE, 0.5); c.jorro(1.6, 22, () => c.solta(c.perto(a.p, 0.3, 0.4), 1, { cor: 0xa80d1c, tipo: 'gota', vel: 0.8, tam: 0.12, vida: 1.2, sobe: 2, g: 8, chao: true, dir })) }) }) }) },
  'flagelo de sangue': (c) => { c.conjura('sangue', 0.4); cada(c, (a) => { c.som('fogo', 0.5, 0.3); c.som('corte', 0.8, 0.3); c.em(0.35, () => { c.circulo(a.p, 0.75, 'sangue', 2.4); for (let i = 0; i < 3; i++) c.em(i * 0.15, () => c.plano('golpe', c.alto(a.p, 0.4), 0.7, 0.4, { cor: 0xff4a3a, soma: true, gira: i * 2.1, par: [0.9, 0, 0, 0], ordem: 8 })); c.subindo(a.p, 1.3, 24, { cor: [0xff7a4a, 0x7a0612], tipo: 'fumaca', tam: 0.35, soma: false }); c.sangue(c.alto(a.p, 0.3), 18); c.laco(a.p, SANGUE, 1.8, { z: 0.6, r: 0.4 }) }) }) },
  hemofagia: (c) => { c.conjura('sangue', 0.4); cada(c, (a) => { c.som('sangue', 1, 0.3); c.em(0.35, () => { if (a.errou) return c.sangue(c.alto(a.p, 0.3), 8); c.sangue(c.alto(a.p, 0.3), 30, { vel: 2, poca: 0.7 }); c.fluxo(a.p, c.de.p, 1.5, { cor: [0xd01226, 0x7a0814], tipo: 'gota', taxa: 110, tam: 0.2, arco: 1.1 }, () => { c.som('coracao', 0.7); c.em(0.4, () => { c.onda(c.de.p, 1.3, SANGUE); veias(c, c.de.p, 1.3, 8); c.curar(c.de.p, 0xff4a5e, 1.2) }) }) }) }) },
  'mapa sanguineo': (c) => { const p = c.centro(true); c.conjura('sangue', 0.4); c.som('sangue', 0.6); c.poca(p, 1.8, 0x7a0814, 3.2); c.em(0.5, () => { for (let i = 0; i < 12; i++) { const q = c.perto(p, 1.4, 0.12); c.em(i * 0.09, () => { c.solta(c.alto(q, 0.9), 1, { cor: 0xd01226, tipo: 'gota', vel: 0, tam: 0.18, vida: 2, g: 6, chao: true }); c.onda(q, 0.5, 0xff5a5a, 0.7); c.clarao(q, SANGUE, 0.5, 1.6, 0) }) } for (let i = 0; i < 5; i++) { const g = i * 1.256; c.m.tubo(2, 0x9a0c1c, (s, k) => { const l = s * chega(faixa(k, 0, 0.4)) * 1.5 * c.u, w = Math.sin(s * 8 + i) * 0.14 * c.u; return v3(p.x + Math.cos(g) * l - Math.sin(g) * w, p.y + Math.sin(g) * l + Math.cos(g) * w, 0.05 * c.u) }, () => 0.02 * c.u, { emite: SANGUE, brilho: 0.8 }) } }) },
  'passagem de conhecimento': (c) => { c.conjura('sangue', 0.5); cada(c, (a) => { c.som('mente', 0.7); c.som('coracao', 0.8, 0.4); c.fluxo(c.de.p, a.p, 1.4, { cor: [0xff5a4a, OURO], tipo: 'brilho', soma: true, tam: 0.34, taxa: 70 }, () => { c.simbolo('cerebro', a.p, { cor: 0xff7a5a, tam: 0.9, dur: 1.8, pulsa: true }); veias(c, a.p, 1.6, 8) }); fios(c, c.de.p, a.p, SANGUE, 1.7, 4) }) },
  'sede de adrenalina': (c) => { const p = c.de.p; c.conjura('sangue', 0.3); c.som('coracao'); c.som('coracao', 1, 1.1); c.simbolo('coracao', p, { cor: 0xff3a1e, tam: 0.9, dur: 2.2, pulsa: true }); c.em(0.3, () => { fortalece(c, p, 0xff6a2a); for (let i = 0; i < 4; i++) c.em(i * 0.27, () => c.onda(p, 1.5, 0xff4a2a, 0.5)); veias(c, p, 1.8, 9) }) },
  'transfusao vital': (c) => { c.conjura('sangue', 0.4); cada(c, (a) => { c.som('coracao'); const i = c.alto(c.de.p, 0.35), f = c.alto(a.p, 0.35); c.em(0.3, () => { for (let n = 0; n < 2; n++) c.m.tubo(2, 0x9a0c1c, (s, k, t) => { const q = i.clone().lerp(f, s * chega(faixa(k, 0, 0.2))), g = c.angulo(i, f), w = (n ? 1 : -1) * Math.sin(s * 3.14) * 0.22 * c.u; return v3(q.x - Math.sin(g) * w, q.y + Math.cos(g) * w, q.z + Math.sin(s * 3.14) * 0.5 * c.u + Math.sin(t * 5 + s * 6) * 0.03 * c.u) }, (s, k) => (0.04 + 0.025 * Math.max(0, Math.sin(s * 14 - k * 40))) * c.u, { emite: SANGUE, brilho: 0.7 }); c.sangue(i, 10, { vel: 1 }); c.em(0.7, () => { c.curar(a.p, 0xff5a6a); c.simbolo('coracao', a.p, { pulsa: true }) }) }) }) },
  vampirismo: (c) => { c.conjura('sangue', 0.4); cada(c, (a) => { c.em(0.3, () => ARMAS.mordida(c, a)); c.em(0.7, () => { c.som('gole'); c.fluxo(a.p, c.de.p, 1.2, { cor: 0xb80e20, tipo: 'gota', taxa: 60, tam: 0.16 }); c.fluxo(a.p, c.de.p, 1.2, { cor: [0xffd0c0, SANGUE], tipo: 'estrela', soma: true, taxa: 26, tam: 0.24 }); c.simbolo('mascara', c.de.p, { tam: 0.8, dur: 1.7, em: 0.5 }) }) }) },
  'ferver sangue': (c) => { c.conjura('sangue', 0.4); cada(c, (a) => { c.som('ferver', 1, 0.2); c.em(0.3, () => { veias(c, a.p, 2.2, 10); c.m.luz(c.alto(a.p, 0.6), 0xff3a1e, 1, c.u * 2, 2); c.subindo(a.p, 1.8, 36, { cor: 0xff3a3a, tipo: 'bolha', tam: 0.26, soma: false, raio: 0.45 }); c.subindo(a.p, 1.8, 20, { cor: [0xffb0a0, 0xa04a44], tipo: 'fumaca', tam: 0.4, soma: false, alfa: 0.5 }); if (!a.errou) c.em(1.5, () => { c.som('sangue'); arrebenta(c, a.p, 0.75) }) }) }) },
  'forma monstruosa': (c) => { const p = c.de.p; c.conjura('sangue', 0.5); c.som('monstro', 1, 0.6); c.som('descarnar', 0.6); c.em(0.4, () => { arrebenta(c, p, 0.9); for (let i = 0; i < 12; i++) { const g = i * 0.5236; c.objeto('chifre', 2.2, (o, k) => { o.position.set(p.x + Math.cos(g) * 0.32 * c.u, p.y + Math.sin(g) * 0.32 * c.u, 0.25 * c.u); o.rotation.order = 'ZYX'; o.rotation.set(0, -0.35, g); o.scale.setScalar(Math.max(0.001, (i % 2 ? 1.2 : 0.8) * c.u * chega(faixa(k, i * 0.015, 0.18 + i * 0.015)) * (1 - faixa(k, 0.88, 1)))) }, 1, i % 2 ? 0x6a0a16 : 0xb9a48a) } for (let i = 0; i < 6; i++) c.tentaculo(p, i * 1.047 + 0.4, { cor: 0x6a0a18, dur: 2.2, longe: 1.1 }); c.em(0.4, () => { c.onda(p, 2.4, SANGUE); c.m.tremer(1) }) }) },
  'odor da cacada': (c) => { const p = c.de.p; c.conjura('sangue', 0.3); c.som('vapor', 0.6); c.som('monstro', 0.4, 0.5); c.em(0.2, () => { c.nuvem(p, 1.8, [0xc0343e, 0x4a0a12], 2.6, { alfa: 0.4 }); c.alvosOuFrente(3).forEach((a) => c.fluxo(a.p, p, 1.5, { cor: [0xff5a5a, 0x6a0a18], tipo: 'fumaca', tam: 0.4, taxa: 26 })); nosTeusOlhos(c, c.de, 0xff2a2a) }) },
  purgatorio: (c) => { const p = c.centro(), r = c.area(6) / c.u; c.conjura('sangue', 0.4); c.som('sangue'); c.som('lodo', 0.8, 0.3); c.em(0.3, () => { c.poca(p, r * 1.1, 0x8a0a18, 4.2, 0xffb0b0); c.circulo(p, r * 0.75, 'sangue', 3.4); c.jorro(2.6, 24, () => { const q = c.perto(p, r * 0.8); c.por({ p: q, v: v3(0, 0, 0.3 * c.u), cor: 0xc01428, tam: [c.u * 0.1, c.u * 0.34], vida: 0.7, tipo: 'bolha' }); if (Math.random() < 0.3) c.solta(q, 3, { cor: 0xa80d1c, tipo: 'gota', vel: 0.8, tam: 0.12, vida: 1, sobe: 3, g: 9, chao: true }) }); for (let i = 0; i < 6; i++) { const q = c.perto(p, r * 0.7); c.em(0.4 + i * 0.12, () => c.tentaculo(q, sorteio(0, 6), { cor: 0x7a0a18, alto: 0.7, grosso: 0.08, dur: 2.2 })) } }) },
  'vomitar pestes': (c) => { const f = c.centro(); c.conjura('sangue', 0.3); c.som('ferver', 0.6); c.som('zumbido', 1, 0.3); const dir = c.angulo(c.de.p, f); c.em(0.2, () => { c.sangue(c.boca(f, 0.4), 34, { vel: 3.6, dir, abre: 0.3 }); for (let i = 0; i < 26; i++) { const g = sorteio(0, 6.283), r = sorteio(0.2, 0.95) * c.u, w = sorteio(4, 8) * (i % 2 ? 1 : -1), z = sorteio(0.2, 0.9) * c.u, o = c.boca(f, 0.4); c.em(i * 0.03, () => c.objeto('libelula', 2.4, (x, k, t) => { const e = suave(faixa(k, 0, 0.25)), a = g + t * w; const q = v3(f.x + Math.cos(a) * r * (1 + 0.3 * Math.sin(t * 5 + i)), f.y + Math.sin(a) * r, z + Math.sin(t * 8 + i) * 0.1 * c.u); x.position.lerpVectors(o, q, e); x.rotation.set(Math.sin(t * 60) * 0.5, 0, a + (w > 0 ? 1.57 : -1.57)); x.scale.setScalar(Math.max(0.001, 0.42 * c.u * faixa(k, 0, 0.08) * (1 - faixa(k, 0.9, 1)))) })) } }); c.em(0.8, () => { c.poca(f, 0.9, 0x6a0814, 2.2); c.alvos.forEach((a) => c.sangue(c.alto(a.p, 0.3), 12)) }) },
  'capturar o coracao': (c) => { c.conjura('sangue', 0.5); cada(c, (a) => { c.som('coracao'); c.som('coracao', 1, 1.1); const o = c.alto(a.p, 0.7), f = c.alto(c.de.p, 0.8); c.em(0.4, () => { c.som('sangue', 0.6); c.sangue(c.alto(a.p, 0.3), 16); c.objeto('coracao', 2.2, (g, k, t) => { const e = suave(faixa(k, 0.35, 0.85)); g.position.lerpVectors(o, f, e); g.position.z += Math.sin(e * 3.14) * 0.5 * c.u; g.rotation.y = Math.sin(t * 2) * 0.6; g.scale.setScalar(Math.max(0.001, 0.75 * c.u * chega(faixa(k, 0, 0.12)) * (1 + 0.2 * Math.max(0, Math.sin(t * 9))) * (1 - faixa(k, 0.92, 1)))); if (Math.random() < 0.5) c.solta(g.position.clone(), 1, { cor: 0xa80d1c, tipo: 'gota', vel: 0.3, tam: 0.1, vida: 1, g: 6, chao: true }) }); for (let i = 0; i < 4; i++) c.m.tubo(2, 0x8c0a18, (s, k) => { const e = suave(faixa(k, 0.38, 0.93)), fim = o.clone().lerp(f, e), g = i * 1.57, q = c.alto(a.p, 0.2).lerp(fim, s); q.x += Math.cos(g) * Math.sin(s * 3.14) * 0.16 * c.u; q.y += Math.sin(g) * Math.sin(s * 3.14) * 0.16 * c.u; return q }, () => 0.025 * c.u, { emite: SANGUE, brilho: 0.5 }) }) }) },
  'involucro de carne': (c) => { const p = c.alvos.length ? c.centro() : v3(c.de.p.x + 1.25 * c.u, c.de.p.y); c.conjura('sangue', 0.5); c.som('lodo'); c.som('coracao', 0.7, 0.6); c.poca(p, 1.2, 0x8a0a18, 3.4); c.em(0.5, () => { c.objeto('vulto', 2.5, (g, k) => { const e = suave(faixa(k, 0, 0.45)); g.position.set(p.x, p.y, (-0.5 + 0.55 * e) * c.u); g.scale.setScalar(Math.max(0.001, 1.15 * c.u * (0.5 + 0.5 * e) * (1 - faixa(k, 0.9, 1)))) }, 1, 0xa03030); for (let i = 0; i < 6; i++) c.tentaculo(v3(p.x + Math.cos(i * 1.047) * 0.8 * c.u, p.y + Math.sin(i * 1.047) * 0.8 * c.u), i * 1.047 + 3.14, { cor: 0x8a1420, agarra: p, dur: 1.7, grosso: 0.07 }); c.jorro(1.4, 22, () => c.solta(c.perto(p, 0.7), 1, { cor: 0xa80d1c, tipo: 'gota', vel: 0.6, tam: 0.14, vida: 1, sobe: 2.4, g: 8, chao: true })) }) },
  'martirio de sangue': (c) => { const p = c.de.p; c.conjura('sangue', 0.7); c.som('coracao'); c.som('monstro', 1, 0.9); c.som('descarnar', 0.9, 0.3); c.circulo(p, 2.2, 'sangue', 3); c.sugar(p, 2.6, 0.9, 80, { cor: 0xc01024, tipo: 'gota', soma: false }); c.em(0.9, () => { arrebenta(c, p, 1.6); c.feixe(p, 1.1, SANGUE, 2, 1.2); for (let i = 0; i < 10; i++) c.tentaculo(p, i * 0.628, { cor: 0x5a0812, emite: SANGUE, brilho: 0.15, longe: 1.7, alto: 1.3, grosso: 0.15, dur: 2.4 }); c.simbolo('caveira', p, { cor: 0xc02030, tam: 1.5, dur: 2.2, gira: 1 }); c.em(0.4, () => { c.m.tremer(1.4); c.onda(p, 3, SANGUE, 0.8) }) }) },
  'vinculo de sangue': (c) => { c.conjura('sangue', 0.4); cada(c, (a) => { c.som('coracao'); c.som('sigilo', 0.5, 0.3); c.circulo(a.p, 1, 'sangue', 2.6); c.circulo(c.de.p, 1, 'sangue', 2.6); c.em(0.3, () => { fios(c, c.de.p, a.p, SANGUE, 2.1, 5); for (let i = 0; i < 3; i++) c.em(i * 0.5, () => { c.fluxo(c.de.p, a.p, 0.2, { cor: 0xff3a4a, tipo: 'brilho', soma: true, tam: 0.4, taxa: 50 }); c.clarao(c.alto(a.p, 0.4), SANGUE, 1, 0.3, 0.6); c.clarao(c.alto(c.de.p, 0.4), SANGUE, 1, 0.3, 0.6) }) }) }) },

  'amaldicoar arma': (c) => maldicao(c, 'conhecimento'),
}

function maldicao(c: Palco, el: Elemento) {
  const cor = CORES[el]
  c.conjura(el, 0.4)
  cadaOuEu(c, (a) => {
    c.som('metal', 0.8, 0.3)
    c.som(({ sangue: 'sangue', morte: 'lodo', conhecimento: 'sigilo', energia: 'eletrico', medo: 'pavor' } as const)[el], 0.7, 0.5)
    c.em(0.3, () => {
      c.simbolo('espada', v3(a.p.x - 0.35 * c.u, a.p.y), { tam: 1.15, dur: 2.1, gira: 1.4 })
      c.circulo(a.p, 1.1, el, 2.2)
      c.sugar(a.p, 1.4, 1.2, 60, el === 'morte' ? { cor: [0x2a2636, 0x000000], tipo: 'cinza', soma: false } : { cor: [cor.b, cor.a] })
      if (el === 'energia') c.eletrizar(a.p, 1.4)
      if (el === 'morte') c.espiral(a.p, 1, 1.8)
      if (el === 'sangue') veias(c, a.p, 1.8, 7)
      c.em(1, () => { c.clarao(c.alto(a.p, 0.6), cor.a, 1.8, 0.4, 1.2); c.onda(a.p, 1.5, cor.a) })
    })
  })
}

// Ritual criado pela mesa: pela cor do elemento e pelo jeito dele.
const PADRAO: Record<JeitoDoRitual, (c: Palco, el: Elemento) => void> = {
  ataque: (c, el) => { c.conjura(el, 0.45); cada(c, (a) => c.em(0.35, () => ARMAS[`golpe-${el}`](c, a))) },
  cura: (c, el) => { c.conjura(el, 0.4); cadaOuEu(c, (a) => { c.fluxo(c.de.p, a.p, 0.7, { cor: [BRANCO, 0x5affa0], tipo: 'estrela', soma: true, tam: 0.24 }); c.em(0.5, () => c.curar(a.p)) }) },
  protecao: (c, el) => { c.conjura(el, 0.4); cadaOuEu(c, (a) => c.em(0.3, () => protege(c, a.p, CORES[el].a))) },
  mente: (c, el) => { c.conjura(el, 0.4); c.som('sussurros'); cadaOuEu(c, (a) => { fios(c, c.de.p, a.p, CORES[el].a, 1.4, 3); c.em(0.5, () => nosTeusOlhos(c, a, CORES[el].a)) }) },
  area: (c, el) => { const p = c.centro(); c.conjura(el, 0.4); c.em(0.4, () => { c.som(el === 'energia' ? 'trovao' : el === 'sangue' ? 'sangue' : el === 'medo' ? 'pavor' : 'cinzas'); c.circulo(p, 2, el, 2.4); c.nuvem(p, 2.2, [el === 'morte' ? 0x3a3644 : CORES[el].a, CORES[el].escuro], 2.8); c.onda(p, 2.6, CORES[el].a) }) },
  melhoria: (c, el) => { c.conjura(el, 0.4); cadaOuEu(c, (a) => c.em(0.4, () => { c.som('brilho'); c.circulo(a.p, 1.1, el, 1.8); fortalece(c, a.p, CORES[el].a) })) },
}

export function encenar(c: Palco, d: Disparo) {
  if (d.tipo === 'arma') {
    c.critico = d.critico
    c.alvosOuFrente().forEach((a) => ARMAS[d.efeito](c, a))
  } else if (d.tipo === 'dano') {
    c.critico = d.critico
    const tipos = d.danos.length ? d.danos : ['corte']
    c.alvos.forEach((a) => {
      const feitos = new Set<unknown>()
      for (const t of tipos) {
        const r = DANOS.find(([re]) => re.test(t))![1]
        if (!feitos.has(r)) r(c, a)
        feitos.add(r)
      }
      if (d.critico) { c.onda(a.p, 1.8, 0xff3a2a, 0.5); c.m.tremer(0.8) }
    })
  } else if (d.tipo === 'item') ITENS[d.efeito](c)
  else if (d.ritual === 'amaldicoar arma') maldicao(c, d.elemento)
  else if (d.ritual) CENAS[d.ritual](c)
  else PADRAO[d.jeito](c, d.elemento)
}
