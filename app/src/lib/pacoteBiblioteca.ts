import type { TipoDaBiblioteca } from '../pages/Mesa/bibliotecaExtra'

// Regras, fichas, arsenal e a mesa pronta do Ordem 2 (28/12).
export type ItemOP2DoPacote = { tipo: string; id: string; ordem: number; dados: Record<string, unknown>; so_mestre?: boolean }
export type ItemDoPacote = { tipo: TipoDaBiblioteca; id: string; ordem: number; dados: Record<string, unknown>; arquivo: string; mini?: string }
// Fichas do bestiário (texto das revistas, que não pode ficar no repositório público).
export type FichaDoPacote = { fonte: string; nome: string; nova?: boolean; habilidades: unknown[]; acoes: unknown[]; dados: Record<string, unknown> }
export type Pacote = { pasta: string; itens: ItemDoPacote[]; fichas?: FichaDoPacote[]; op2?: ItemOP2DoPacote[] }

const CAMINHO = /^[a-z]+\/[a-z0-9.-]+\.(webp|mp3)$/

// O que está errado no pacote, ou null se dá pra enviar.
export function conferirPacote(p: Pacote, existe: (caminho: string) => boolean): string | null {
  if (!p || !/^[a-z0-9]{8,}$/.test(p.pasta ?? '') || !Array.isArray(p.itens) || !(p.itens.length || p.fichas?.length || p.op2?.length)) return 'O pacote.json desta pasta está incompleto.'
  if (p.fichas?.some((f) => !f.fonte || !f.nome || !Array.isArray(f.habilidades) || !Array.isArray(f.acoes))) return 'O pacote.json desta pasta está incompleto.'
  if (p.op2?.some((x) => !x.tipo || !x.id || !x.dados)) return 'O pacote.json desta pasta está incompleto.'
  for (const i of p.itens) {
    if (!['token', 'mapa', 'som'].includes(i.tipo) || !i.id) return 'O pacote.json desta pasta está incompleto.'
    for (const c of i.mini ? [i.arquivo, i.mini] : [i.arquivo]) {
      if (!CAMINHO.test(c)) return `Nome de arquivo inválido no pacote: ${c}`
      if (!existe(c)) return `Falta o arquivo ${c} nesta pasta.`
    }
  }
  return null
}

// Faz tudo, alguns de cada vez.
export async function emLotes<T>(lista: T[], juntos: number, fazer: (x: T) => Promise<void>): Promise<void> {
  let i = 0
  await Promise.all(Array.from({ length: juntos }, async () => {
    while (i < lista.length) await fazer(lista[i++])
  }))
}
