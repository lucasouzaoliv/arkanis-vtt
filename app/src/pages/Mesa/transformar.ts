import type { Ator, Variacao } from './atores'
import type { CondicaoPersonalizada } from '../CharacterSheet/efeitosEscolhidos'

// Transformar uma ameaça (pedido da Millie, 28/12): Jonas vira o Mutilador no meio da luta. O mesmo
// personagem troca de ficha e de token; a forma anterior fica guardada, com a vida que tinha.

export type FormaGuardada = Pick<Ator, 'name' | 'token_url' | 'token_variacoes' | 'token_pastas' | 'pv_atual'> & {
  chave: string
  creature_id: string
  pv_maximo: number | null
  resistencias_ajustadas: unknown
}

export type CriaturaDaForma = { id: string; name: string; vd: number | null; image_url: string | null; pv_maximo: number | null; token_variacoes: { nome: string; url: string }[] | null }

// Fichas da mesma pessoa nas revistas: as duas formas (ou os estágios, na ordem).
const FAMILIAS = [
  ['Krampus (Fase 1)', 'Krampus (Fase 2)', 'Krampus (Fase 3)'],
  ['Jonas Aguiar', 'Mutilador Noturno'],
  ['Dalmo Magno', 'Colosso'],
  ['Jae-Yoon', 'X'],
  ['Kemi', 'Fantasma'],
  ['Labirinto', 'Forma Transformada (Labirinto)'],
  ['Juan', 'Juan Diabólico'],
  ['Raziel', 'O Verdadeiro Raziel'],
  ['Simulacro (Troyan)', 'Simulacro (Krypto)', 'Simulacro (Vvorm)', 'Simulacro (Botnetz)'],
]

export const formasDaFamilia = (nomeDaCriatura: string): string[] => (FAMILIAS.find((f) => f.includes(nomeDaCriatura)) ?? []).filter((n) => n !== nomeDaCriatura)

// O Doppelganger Monstruoso não é outra ficha: são bônus por cima da mesma.
export const FORMA_MONSTRUOSA = 'Forma Monstruosa'
export const temFormaMonstruosa = (nomeDaCriatura: string) => nomeDaCriatura.startsWith('Doppelganger')
const BONUS_MONSTRUOSO: CondicaoPersonalizada = {
  nome: FORMA_MONSTRUOSA,
  descricao: 'Doppelganger Monstruoso: +10 PV máximos e atuais, +2 na Defesa, +5 em testes, +5 em rolagens de dano e +2 em DT de ações e habilidades. O dano e a DT são somados na hora, à mão.',
  icone: '1',
  efeitos: [{ alvo: 'defesa', modo: 'valor', valor: 2 }, { alvo: 'todos_testes', modo: 'valor', valor: 5 }],
}

type AtorDaMesa = Omit<Ator, 'formas'> & { formas?: FormaGuardada[] }
const monstruoso = (a: AtorDaMesa) => (a.condicoes ?? []).includes(FORMA_MONSTRUOSA)
export const chaveAtual = (a: AtorDaMesa) => `${a.creature_id}${monstruoso(a) ? ':monstruoso' : ''}`

export type Vida = 'cheia' | 'guardada' | 'ferida'

const guardar = (a: AtorDaMesa): FormaGuardada => ({
  chave: chaveAtual(a), creature_id: a.creature_id!, name: a.name, token_url: a.token_url, token_variacoes: a.token_variacoes, token_pastas: a.token_pastas,
  pv_atual: a.pv_atual, pv_maximo: a.pv_maximo ?? null, resistencias_ajustadas: a.resistencias_ajustadas ?? [],
})
const comGuardada = (a: AtorDaMesa, nova: string) => [...(a.formas ?? []).filter((f) => f.chave !== nova && f.chave !== chaveAtual(a)), guardar(a)]

// O que muda no personagem. maximoAtual: a Vida máxima dele agora (pra "leva os ferimentos junto").
export function transformarEm(a: AtorDaMesa, c: CriaturaDaForma, o: { nome: string; imagem: string | null; vida: Vida; maximoAtual: number }): Partial<Ator> {
  const antes = (a.formas ?? []).find((f) => f.chave === c.id)
  const maximo = antes?.pv_maximo ?? c.pv_maximo
  const sofrido = Math.max(0, o.maximoAtual - (a.pv_atual ?? o.maximoAtual))
  const pv = o.vida === 'guardada' && antes ? antes.pv_atual : maximo == null ? null : o.vida === 'ferida' ? Math.max(1, maximo - sofrido) : maximo
  const variacoes: Variacao[] = antes?.token_variacoes ?? (c.token_variacoes ?? []).map((v) => ({ id: crypto.randomUUID(), nome: v.nome, url: v.url, pasta: null }))
  const semBonus = (a.condicoes_personalizadas as CondicaoPersonalizada[] | undefined ?? []).filter((x) => x.nome !== FORMA_MONSTRUOSA)
  return {
    creature_id: c.id,
    name: o.nome.trim() || c.name,
    // Forma sem imagem: continua com o token que já estava na mesa.
    token_url: o.imagem ?? a.token_url,
    token_variacoes: variacoes,
    token_pastas: antes?.token_pastas ?? [],
    pv_atual: pv,
    pv_maximo: antes?.pv_maximo ?? null,
    resistencias_ajustadas: antes?.resistencias_ajustadas ?? [],
    condicoes: (a.condicoes ?? []).filter((x) => x !== FORMA_MONSTRUOSA),
    condicoes_personalizadas: semBonus,
    formas: comGuardada(a, c.id),
  }
}

// Liga ou desliga a forma monstruosa do doppelganger (a ficha é a mesma).
export function alternarMonstruoso(a: AtorDaMesa, o: { nome: string; imagem: string | null; maximoAtual: number }): Partial<Ator> {
  const era = monstruoso(a)
  const pv = a.pv_atual ?? o.maximoAtual
  const destino = era ? a.creature_id! : `${a.creature_id}:monstruoso`
  const antes = (a.formas ?? []).find((f) => f.chave === destino)
  const outras = (a.condicoes_personalizadas as CondicaoPersonalizada[] | undefined ?? []).filter((x) => x.nome !== FORMA_MONSTRUOSA)
  const maximo = o.maximoAtual + (era ? -10 : 10)
  return {
    creature_id: a.creature_id,
    name: o.nome.trim() || a.name,
    token_url: o.imagem ?? antes?.token_url ?? a.token_url,
    pv_maximo: maximo,
    // Ao voltar, os 10 PV do bônus vão embora, mas ninguém cai por isso.
    pv_atual: era ? Math.min(maximo, pv) : pv + 10,
    condicoes: [...(a.condicoes ?? []).filter((x) => x !== FORMA_MONSTRUOSA), ...(era ? [] : [FORMA_MONSTRUOSA])],
    condicoes_personalizadas: era ? outras : [...outras, BONUS_MONSTRUOSO],
    formas: comGuardada(a, destino),
  }
}
