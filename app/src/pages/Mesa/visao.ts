// Paredes, portas e linha de visão (pedido da Millie, 23/12): regras puras, testadas.
import type { Cone } from './luz'

export type Ponto = { x: number; y: number }
export type Segmento = { x1: number; y1: number; x2: number; y2: number }
export type Parede = Segmento & { id: string; scene_id: string; campaign_id: string; tipo: 'parede' | 'porta'; aberta: boolean; created_at: string }

const arred = (n: number) => Math.round(n * 10) / 10
const VOLTA = Math.PI * 2

// O que segura a visão e a luz: parede sempre; porta, só fechada.
export function barreiras(paredes: Pick<Parede, 'x1' | 'y1' | 'x2' | 'y2' | 'tipo' | 'aberta'>[]): Segmento[] {
  return paredes.filter((p) => p.tipo === 'parede' || !p.aberta)
}

export function pontoNoSegmento(p: Ponto, s: Segmento): { x: number; y: number; t: number; dist: number } {
  const dx = s.x2 - s.x1
  const dy = s.y2 - s.y1
  const c2 = dx * dx + dy * dy
  const t = c2 ? Math.min(1, Math.max(0, ((p.x - s.x1) * dx + (p.y - s.y1) * dy) / c2)) : 0
  const x = s.x1 + dx * t
  const y = s.y1 + dy * t
  return { x, y, t, dist: Math.hypot(p.x - x, p.y - y) }
}

// Até onde o raio vai nesse ângulo (no máximo o alcance).
function alcanceDoRaio(o: Ponto, ang: number, raio: number, segs: Segmento[]): number {
  const dx = Math.cos(ang)
  const dy = Math.sin(ang)
  let menor = raio
  for (const s of segs) {
    const ex = s.x2 - s.x1
    const ey = s.y2 - s.y1
    const den = dx * ey - dy * ex
    if (Math.abs(den) < 1e-9) continue
    const wx = s.x1 - o.x
    const wy = s.y1 - o.y
    const t = (wx * ey - wy * ex) / den
    const u = (wx * dy - wy * dx) / den
    if (t >= 0 && t < menor && u >= -1e-6 && u <= 1 + 1e-6) menor = t
  }
  return menor
}

// O que dá pra ver (ou iluminar) desse ponto, de um ângulo até outro. Sempre no sentido horário da
// tela, pra várias áreas juntas se somarem em vez de se anularem.
export function poligonoDeVisao(o: Ponto, raio: number, segs: Segmento[], de = 0, abertura = VOLTA, passos = 72): Ponto[] {
  const perto = segs.filter((s) => pontoNoSegmento(o, s).dist < raio)
  const rel: number[] = []
  const inteiro = abertura >= VOLTA - 1e-6
  const n = Math.max(4, Math.ceil((passos * abertura) / VOLTA))
  for (let i = 0; i < (inteiro ? n : n + 1); i++) rel.push((abertura * i) / n)
  // Um tiquinho pra cada lado de cada ponta: é onde a sombra começa.
  for (const s of perto) {
    for (const [x, y] of [[s.x1, s.y1], [s.x2, s.y2]]) {
      const a = Math.atan2(y - o.y, x - o.x) - de
      for (const d of [-1e-4, 0, 1e-4]) {
        const r = (((a + d) % VOLTA) + VOLTA) % VOLTA
        if (r <= abertura) rel.push(r)
      }
    }
  }
  const pontos = rel.sort((a, b) => a - b).map((r) => {
    const d = alcanceDoRaio(o, de + r, raio, perto)
    return { x: arred(o.x + Math.cos(de + r) * d), y: arred(o.y + Math.sin(de + r) * d) }
  })
  return inteiro ? pontos : [{ x: arred(o.x), y: arred(o.y) }, ...pontos]
}

// A luz (lanterna, lâmpada, fogueira) para nas paredes. O cone vem com o centro no primeiro ponto;
// a luz em volta toda vem só com a borda.
export function conesComParedes(cones: Cone[], segs: Segmento[]): Cone[] {
  if (!segs.length) return cones
  return cones.map((c) => {
    const o = { x: c.cx, y: c.cy }
    if (!segs.some((s) => pontoNoSegmento(o, s).dist < c.raio)) return c
    const p0 = c.pontos[0]
    const parcial = Math.hypot(p0.x - c.cx, p0.y - c.cy) < 1 && c.pontos.length > 2
    if (!parcial) return { ...c, pontos: poligonoDeVisao(o, c.raio, segs) }
    const de = Math.atan2(c.pontos[1].y - c.cy, c.pontos[1].x - c.cx)
    // A abertura é a soma dos passos (um cone de mais de meia volta não cabe numa conta de ângulo só).
    let abertura = 0
    for (let i = 2; i < c.pontos.length; i++) {
      const a = Math.atan2(c.pontos[i - 1].y - c.cy, c.pontos[i - 1].x - c.cx)
      const b = Math.atan2(c.pontos[i].y - c.cy, c.pontos[i].x - c.cx)
      abertura += (((b - a) % VOLTA) + VOLTA) % VOLTA
    }
    return { ...c, pontos: poligonoDeVisao(o, c.raio, segs, de, Math.min(abertura, VOLTA - 1e-3)) }
  })
}

export function dentroDoPoligono(p: Ponto, poly: Ponto[]): boolean {
  let dentro = false
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i]
    const b = poly[j]
    if (a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) dentro = !dentro
  }
  return dentro
}

// ---- Desenhar ----

// Encaixa na ponta de uma parede que já existe, pra não ficar fresta.
export function encaixarNaPonta(p: Ponto, paredes: Segmento[], distancia: number): Ponto {
  let melhor = p
  let d = distancia
  for (const s of paredes) {
    for (const q of [{ x: s.x1, y: s.y1 }, { x: s.x2, y: s.y2 }]) {
      const e = Math.hypot(p.x - q.x, p.y - q.y)
      if (e < d) { d = e; melhor = q }
    }
  }
  return melhor
}

// Shift: parede reta (deitada, em pé ou na diagonal de 45°).
export function pontaReta(a: Ponto, b: Ponto): Ponto {
  const passo = Math.PI / 4
  const ang = Math.round(Math.atan2(b.y - a.y, b.x - a.x) / passo) * passo
  const d = Math.hypot(b.x - a.x, b.y - a.y)
  return { x: arred(a.x + Math.cos(ang) * d), y: arred(a.y + Math.sin(ang) * d) }
}

export function paredesDaSala(c: { x: number; y: number; width: number; height: number }): Segmento[] {
  const x2 = c.x + c.width
  const y2 = c.y + c.height
  return [
    { x1: c.x, y1: c.y, x2, y2: c.y },
    { x1: x2, y1: c.y, x2, y2 },
    { x1: x2, y1: y2, x2: c.x, y2 },
    { x1: c.x, y1: y2, x2: c.x, y2: c.y },
  ]
}

// Porta desenhada em cima de uma parede: ela encaixa na linha da parede e a parede abre o vão
// (senão, com a porta aberta, a parede de trás continuava tampando).
export function abrirVao(paredes: Parede[], de: Ponto, ate: Ponto, distancia: number): { porta: Segmento; tirar: string[]; criar: Segmento[] } {
  const livre = { x1: arred(de.x), y1: arred(de.y), x2: arred(ate.x), y2: arred(ate.y) }
  let alvo: Parede | null = null
  let soma = Infinity
  for (const w of paredes) {
    if (w.tipo !== 'parede') continue
    const a = pontoNoSegmento(de, w)
    const b = pontoNoSegmento(ate, w)
    if (a.dist > distancia || b.dist > distancia || a.dist + b.dist >= soma) continue
    alvo = w
    soma = a.dist + b.dist
  }
  if (!alvo) return { porta: livre, tirar: [], criar: [] }
  const [a, b] = [pontoNoSegmento(de, alvo), pontoNoSegmento(ate, alvo)].sort((p, q) => p.t - q.t)
  if (Math.hypot(a.x - b.x, a.y - b.y) < 1) return { porta: livre, tirar: [], criar: [] }
  const porta = { x1: arred(a.x), y1: arred(a.y), x2: arred(b.x), y2: arred(b.y) }
  // Salas encostadas têm uma parede em cima da outra: o vão abre em todas as que passam por ali.
  const tirar: string[] = []
  const criar: Segmento[] = []
  for (const w of paredes) {
    if (w.tipo !== 'parede') continue
    const dx = w.x2 - w.x1
    const dy = w.y2 - w.y1
    const c = Math.hypot(dx, dy)
    if (!c) continue
    const naLinha = [[porta.x1, porta.y1], [porta.x2, porta.y2]].map(([x, y]) => ({
      t: ((x - w.x1) * dx + (y - w.y1) * dy) / c,
      longe: Math.abs((x - w.x1) * dy - (y - w.y1) * dx) / c,
    })).sort((p, q) => p.t - q.t)
    const de1 = Math.max(0, naLinha[0].t)
    const ate1 = Math.min(c, naLinha[1].t)
    if (naLinha.some((p) => p.longe > distancia) || ate1 - de1 < 1) continue
    tirar.push(w.id)
    const em = (d: number) => ({ x: arred(w.x1 + (dx * d) / c), y: arred(w.y1 + (dy * d) / c) })
    if (de1 > 1) criar.push({ x1: w.x1, y1: w.y1, x2: em(de1).x, y2: em(de1).y })
    if (c - ate1 > 1) criar.push({ x1: em(ate1).x, y1: em(ate1).y, x2: w.x2, y2: w.y2 })
  }
  return { porta, tirar, criar }
}
