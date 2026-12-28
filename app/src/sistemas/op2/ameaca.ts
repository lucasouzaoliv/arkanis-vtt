import { avaliarTeste, danoDoAtaque, ehDado, type Dado, type DadoRolado, type ResultadoDoTeste } from './dados'

// Ameaças do Ordem 2 na ficha da mesa: atributos em dados, testes "d8+d10" e dano "RA+6 impacto".

export const ATRIBUTOS_DA_AMEACA_OP2 = [
  { id: 'fisico', rotulo: 'Físico' },
  { id: 'mente', rotulo: 'Mente' },
  { id: 'emocao', rotulo: 'Emoção' },
] as const

export const ehAmeacaOP2 = (atributos: Record<string, unknown> | null | undefined): boolean => !!atributos && 'fisico' in atributos

// "Intuição d8+d10, Luta d8+d10" → cada perícia com os dados dela.
export function periciasOP2(texto: string | null | undefined): { nome: string; teste: string }[] {
  return (texto ?? '').split(',').flatMap((p) => {
    const m = /^\s*(.+?)\s+(d\d+(?:\s*\+\s*d\d+)*)\s*$/i.exec(p)
    return m ? [{ nome: m[1], teste: m[2] }] : []
  })
}

export function dadosDoTexto(texto: string | null | undefined): Dado[] {
  return [...(texto ?? '').matchAll(/(\d*)d(\d+)/gi)].flatMap((m) => {
    const lados = Number(m[2])
    return ehDado(lados) ? Array.from({ length: Math.min(4, Number(m[1] || 1)) }, () => lados) : []
  })
}

export function rolarDadosOP2(dados: Dado[], dt?: number, rnd: () => number = Math.random): ResultadoDoTeste {
  const rolados: DadoRolado[] = dados.map((lados, i) => ({ lados, origem: i ? 'pericia' : 'atributo', valor: 1 + Math.floor(rnd() * lados) }))
  return avaliarTeste(rolados, null, dt)
}

// "RA+3 impacto de Conhecimento" → o modificador e o tipo; null quando o dano não vem do teste.
export function danoPelaRA(texto: string | null | undefined): { mod: number; tipo: string } | null {
  const m = /^\s*RA\s*\+\s*(\d+)\s*(.*)$/i.exec(texto ?? '')
  return m ? { mod: Number(m[1]), tipo: m[2].trim() } : null
}

export function danoDaAmeaca(r: ResultadoDoTeste, texto: string | null | undefined): { total: number; tipo: string } | null {
  const d = danoPelaRA(texto)
  return d && { total: danoDoAtaque(r, d.mod), tipo: d.tipo }
}

// Dano só de dados: "2d8 emocional", ou "d8 perfuração + d8 emocional" (cada parte com o tipo dela).
export function partesDoDano(texto: string | null | undefined): { formula: string; dados: Dado[]; tipo: string }[] {
  if (danoPelaRA(texto)) return []
  return (texto ?? '').split('+').flatMap((p) => {
    const m = /^\s*(\d*d\d+)\s*(.*)$/i.exec(p)
    const dados = m ? dadosDoTexto(m[1]) : []
    return m && dados.length ? [{ formula: m[1], dados, tipo: m[2].trim() }] : []
  })
}

export const detalheDosDados = (r: Pick<ResultadoDoTeste, 'dados'>) => r.dados.map((d) => `d${d.lados}: ${d.valor}`).join(' · ')
