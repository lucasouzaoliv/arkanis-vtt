// Névoa de guerra (pedido da Millie, 23/12): regras puras, testadas.
import { dentroDoPoligono, type Ponto } from './visao'

// revelar: os jogadores veem; escurecer: já viram (o mapa aparece escuro, sem quem está lá);
// cobrir: preto de novo; explorado: o que os personagens viram andando.
export type TipoNevoa = 'revelar' | 'escurecer' | 'cobrir' | 'explorado'
export type AreaNevoa = { id: string; scene_id: string; campaign_id: string; tipo: TipoNevoa; chave: string | null; pontos: Ponto[]; created_at: string }

export const caminho = (pontos: Ponto[]) => (pontos.length ? `M${pontos.map((p) => `${p.x} ${p.y}`).join('L')}Z` : '')

// No mesmo sentido dos polígonos de visão (horário na tela).
export const pontosDaCaixa = (c: { x: number; y: number; width: number; height: number }): Ponto[] => {
  const r = Math.round
  return [{ x: r(c.x), y: r(c.y) }, { x: r(c.x + c.width), y: r(c.y) }, { x: r(c.x + c.width), y: r(c.y + c.height) }, { x: r(c.x), y: r(c.y + c.height) }]
}

export const porData = (a: AreaNevoa, b: AreaNevoa) => a.created_at.localeCompare(b.created_at)

// São duas camadas: o preto ("nunca viu") e a sombra ("não está vendo agora"). O que cada marca faz
// em cada uma (true = abre, false = fecha, null = não mexe).
const NO_PRETO: Record<TipoNevoa, boolean | null> = { revelar: true, escurecer: true, explorado: true, cobrir: false }
const NA_SOMBRA: Record<TipoNevoa, boolean | null> = { revelar: true, escurecer: false, explorado: null, cobrir: false }

export type Trecho = { d: string; abre: boolean }

// Vale a ordem em que foi feito; marcas seguidas do mesmo tipo viram um desenho só.
function trechos(areas: AreaNevoa[], efeito: Record<TipoNevoa, boolean | null>): Trecho[] {
  const saida: Trecho[] = []
  for (const a of areas) {
    const abre = efeito[a.tipo]
    if (abre === null) continue
    const ultimo = saida[saida.length - 1]
    if (ultimo?.abre === abre) ultimo.d += caminho(a.pontos)
    else saida.push({ d: caminho(a.pontos), abre })
  }
  return saida
}

export const camadasDaNevoa = (areas: AreaNevoa[]) => ({ preto: trechos(areas, NO_PRETO), sombra: trechos(areas, NA_SOMBRA) })

// O mestre deixou esse ponto à mostra?
export function reveladoNoPonto(p: Ponto, areas: AreaNevoa[]): boolean {
  for (let i = areas.length - 1; i >= 0; i--) {
    const abre = NA_SOMBRA[areas[i].tipo]
    if (abre !== null && dentroDoPoligono(p, areas[i].pontos)) return abre
  }
  return false
}

// Token dos outros só aparece no que se está vendo agora: basta um pedaço dele.
export function tokenAparece(o: { x: number; y: number; width: number; height: number }, areas: AreaNevoa[], visao: Ponto[][]): boolean {
  const provas = [[0.5, 0.5], [0.2, 0.2], [0.8, 0.2], [0.2, 0.8], [0.8, 0.8]].map(([a, b]) => ({ x: o.x + o.width * a, y: o.y + o.height * b }))
  return provas.some((p) => visao.some((v) => dentroDoPoligono(p, v)) || reveladoNoPonto(p, areas))
}

// Cada lugar por onde se passou guarda uma área só (meio quadrado de precisão). Porta aberta ou
// alcance diferente mudam o que se vê dali, então contam como outro lugar.
export function chaveDoLugar(p: Ponto, celula: { w: number; h: number }, raio: number, portasAbertas: string[], olhar?: { angulo: number; abertura: number }): string {
  let h = 0
  for (const c of [...portasAbertas].sort().join()) h = (h * 31 + c.charCodeAt(0)) >>> 0
  const lugar = `${Math.round((p.x / celula.w) * 2)}:${Math.round((p.y / celula.h) * 2)}:${Math.round(raio)}:${h.toString(36)}`
  if (!olhar || olhar.abertura >= 360) return lugar
  // Virar a cabeça também descobre (de 20 em 20 graus).
  const lado = ((Math.round((olhar.angulo * 180) / Math.PI / 20) % 18) + 18) % 18
  return `${lugar}:${lado}:${Math.round(olhar.abertura)}`
}

// Falta guardar esse lugar? (Se o mestre cobriu depois, quem está lá abre de novo.)
export function faltaExplorar(chave: string, areas: AreaNevoa[]): boolean {
  for (let i = areas.length - 1; i >= 0; i--) {
    if (areas[i].tipo === 'cobrir') return true
    if (areas[i].chave === chave) return false
  }
  return true
}
