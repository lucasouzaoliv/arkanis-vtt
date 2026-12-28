import { chaveDaLinha, periciasVazias, type Atributo } from './cenarios'
import type { Dado } from './dados'
import type { FichaNova, HabilidadeNaFicha } from './ficha'
import type { FichaPronta, Perfil, Relacao } from './fichasProntas'

// Criação de personagem do playtest Gamma: perfil + vocação + ocupação. O texto vem do pacote.
export type HabilidadeDoPacote = { id: string; nome: string; texto: string; contador?: { tipo: 'espacos' | 'marcadores'; maximo: number } }
export type PerfilGamma = { id: Perfil; nome: string; texto: string; habilidade: HabilidadeDoPacote }
export type VocacaoGamma = { id: string; numero: number; nome: string; texto: string }
export type OcupacaoGamma = { id: string; numero: number; nome: string; atributos: Record<Atributo, Dado>; pv: number; pd: number; pericias: string[]; natureza: string; texto: string }
export type FichaGamma = {
  id: string; nome: string; perfil: Perfil; vocacao: string; nivel: number; idade: number; atributos: Record<Atributo, Dado>; pv: number; pd: number
  pericias: Record<string, Dado>; habilidades: string[]; resumo: string; historico: string; relacoes: Relacao[]
}

const comPericias = (dados: Record<string, Dado>) => periciasVazias('krampus').map((l) => ({ ...l, dado: dados[chaveDaLinha(l)] ?? l.dado }))
const naFicha = (h: HabilidadeDoPacote): HabilidadeNaFicha => ({ id: h.id, nome: h.nome, texto: h.texto, ...(h.contador ? { contador: { ...h.contador, valor: 0 } } : {}) })

// Ficha nova de nível 1: a ocupação dá atributos, PV, PD e as perícias em d6.
export function fichaCriada(perfil: PerfilGamma, vocacao: VocacaoGamma, ocupacao: OcupacaoGamma, nome = 'Novo Agente'): FichaNova {
  // Robusto e Resoluto já entram na conta (+3 no patamar iniciante).
  const pv = ocupacao.pv + (vocacao.id === 'robusto' ? 3 : 0)
  const pd = ocupacao.pd + (vocacao.id === 'resoluto' ? 3 : 0)
  return {
    nome, pv, pd,
    op2: {
      versao: 1, cenario: 'krampus', pronta: null, perfil: perfil.id, vocacao: vocacao.nome, ocupacao: ocupacao.nome, nivel: 1, pdMaximo: pd,
      atributos: { ...ocupacao.atributos }, atributosBase: { ...ocupacao.atributos },
      pericias: comPericias(Object.fromEntries(ocupacao.pericias.map((p) => [p, 6 as Dado]))),
      habilidades: [naFicha(perfil.habilidade), naFicha({ id: `vocacao-${vocacao.id}`, nome: vocacao.nome, texto: vocacao.texto })],
      equipamentos: [], pontosDeArmadura: 0, relacoes: [],
    },
  }
}

export function fichaDoPacote(f: FichaGamma, habilidades: HabilidadeDoPacote[]): FichaNova {
  return {
    nome: f.nome, pv: f.pv, pd: f.pd,
    op2: {
      versao: 1, cenario: 'krampus', pronta: `krampus-${f.id}`, perfil: f.perfil, vocacao: f.vocacao, nivel: f.nivel, pdMaximo: f.pd,
      atributos: { ...f.atributos }, atributosBase: { ...f.atributos }, pericias: comPericias(f.pericias),
      habilidades: f.habilidades.flatMap((id) => habilidades.filter((h) => h.id === id).map(naFicha)),
      equipamentos: [], pontosDeArmadura: 0, relacoes: f.relacoes.map((r) => ({ ...r })),
      idade: String(f.idade), resumo: f.resumo, historico: f.historico, pecado: '',
    },
  }
}

// Card e rosto dos agentes: as cinco fichas do Krampus são os mesmos agentes do Ídolo de Pedra.
export const idDoCard = (pronta: string | null): FichaPronta['id'] | null => pronta?.replace(/^krampus-/, '') ?? null
