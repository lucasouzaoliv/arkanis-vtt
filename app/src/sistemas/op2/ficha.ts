import { DADO_BASE_DO_ATRIBUTO, periciasVazias, type Atributo, type IdCenario, type LinhaDePericia } from './cenarios'
import type { ArmaOP2 } from './arsenal'
import type { Dado } from './dados'
import { periciasDaFichaPronta, type FichaPronta, type Perfil, type Relacao } from './fichasProntas'
import { habilidadeDoCatalogo } from './habilidades'

// A ficha de Ordem Paranormal 2 como fica guardada (characters.op2). Nome, foto, PV atual e máximo
// e PD atual ficam nas colunas de sempre (name, avatar_url, current_pv, max_pv_override, current_pd),
// pra mesa (barras, combate, token) enxergar igual aos outros jogos.

export type HabilidadeNaFicha = {
  id: string
  nome: string
  texto: string
  // Estado do contador da habilidade (espaços do Ímpeto, marcadores da Análise).
  contador?: { tipo: 'espacos' | 'marcadores'; maximo: number; valor: number }
}

export type EquipamentoNaFicha = {
  id: string
  nome: string
  descricao: string
  usos?: { maximo: number; gastos: number } | null
  // Item do arsenal (28/12): o que a ficha precisa pra atacar, contar a carga e usar.
  espacos?: number
  arma?: ArmaOP2
  // Projéteis que ainda estão na arma.
  municao?: number
  armadura?: number
  vestir?: boolean
  vestido?: boolean
  // Espaços a mais que a mochila dá enquanto vestida.
  carga?: number
  consumivel?: boolean
  cura?: { recurso: 'pv' | 'pd'; dados: string }
}

export type FichaOP2 = {
  versao: 1
  cenario: IdCenario
  // Ficha pronta de onde veio (null = criada do zero).
  pronta: string | null
  perfil: Perfil
  vocacao: string
  nivel: number
  sobrenome?: string
  pdMaximo: number
  atributos: Record<Atributo, Dado>
  // Atributos como a ficha nasceu: a seta ↑/↓ mostra quantos passos o atributo andou desde então.
  atributosBase?: Record<Atributo, Dado>
  pericias: LinhaDePericia[]
  habilidades: HabilidadeNaFicha[]
  equipamentos: EquipamentoNaFicha[]
  pontosDeArmadura: number
  relacoes: Relacao[]
  // Painel "Modificadores de Perícias": dados bônus (dois encaixes), passos em todas as perícias e
  // dado de pavor (ativo e/ou usado como bônus).
  modificadores?: Modificadores
  // DT do controle acima das barras de PV e PD (começa em 7).
  dtPv?: number
  dtPd?: number
  // História (playtest Gamma): idade, resumo, histórico e o pecado que o jogador cria.
  idade?: string
  resumo?: string
  historico?: string
  pecado?: string
  ocupacao?: string
}

export type Modificadores = {
  bonus: [Dado | null, Dado | null]
  passos: number
  pavor: Dado
  pavorAtivo: boolean
  pavorComoBonus: boolean
  // O olho do título esconde o painel.
  escondido?: boolean
}

export const MODIFICADORES_PADRAO: Modificadores = { bonus: [null, null], passos: 0, pavor: 6, pavorAtivo: false, pavorComoBonus: false }

// PV e PD da ficha vazia (o playtest não tem fórmula; o site começa em 10/10).
export const PV_INICIAL = 10
export const PD_INICIAL = 10

export type FichaNova = { nome: string; pv: number; pd: number; op2: FichaOP2 }

// Ficha vazia: perfil escolhido, atributos no d6, perícias no d4, nível 1.
export function fichaVazia(cenario: IdCenario, perfil: Perfil): FichaNova {
  return {
    nome: 'Novo Agente',
    pv: PV_INICIAL,
    pd: PD_INICIAL,
    op2: {
      versao: 1, cenario, pronta: null, perfil, vocacao: '', nivel: 1, pdMaximo: PD_INICIAL,
      atributos: { fisico: DADO_BASE_DO_ATRIBUTO, mente: DADO_BASE_DO_ATRIBUTO, emocao: DADO_BASE_DO_ATRIBUTO },
      atributosBase: { fisico: DADO_BASE_DO_ATRIBUTO, mente: DADO_BASE_DO_ATRIBUTO, emocao: DADO_BASE_DO_ATRIBUTO },
      pericias: periciasVazias(cenario), habilidades: [], equipamentos: [], pontosDeArmadura: 0, relacoes: [],
    },
  }
}

// Ficha pronta: cópia do material oficial, editável depois.
export function fichaDaPronta(f: FichaPronta, novoId: () => string = () => crypto.randomUUID()): FichaNova {
  return {
    nome: f.sobrenome ? `${f.nome} ${f.sobrenome}` : f.nome,
    pv: f.pv,
    pd: f.pd,
    op2: {
      versao: 1, cenario: f.cenario, pronta: f.id, perfil: f.perfil, vocacao: f.vocacao, nivel: f.nivel, pdMaximo: f.pd,
      ...(f.sobrenome ? { sobrenome: f.sobrenome } : {}),
      atributos: { ...f.atributos },
      atributosBase: { ...f.atributos },
      pericias: periciasDaFichaPronta(f),
      habilidades: f.habilidades.map((id) => {
        const h = habilidadeDoCatalogo(f.cenario, id)!
        return { id: h.id, nome: h.nome, texto: h.texto, ...(h.contador ? { contador: { ...h.contador, valor: 0 } } : {}) }
      }),
      equipamentos: (f.equipamento ?? []).map((texto) => {
        const m = /^([^(]+?)\s*(?:\((.*)\))?$/.exec(texto)
        return { id: novoId(), nome: (m?.[1] ?? texto).trim(), descricao: (m?.[2] ?? '').trim(), usos: null }
      }),
      pontosDeArmadura: 0,
      relacoes: (f.relacoes ?? []).map((r) => ({ ...r })),
    },
  }
}
