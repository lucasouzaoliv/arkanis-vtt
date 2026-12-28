import { describe, expect, it } from 'vitest'
import { buscarRegras, termosDaPergunta, verbetes, type Regra } from './regras'

// Textos inventados: os das regras de verdade não ficam no repositório.
const regras: Regra[] = [
  { id: 'a', grupo: 'Combate', titulo: 'Manobras', texto: 'Truques de briga.\n**Agarrar.** Segura o outro.\n**Empurrar.** Joga pra longe.' },
  { id: 'b', grupo: 'Furtividade', titulo: 'Furtividade', texto: 'Sumir da vista de alguém.\n§Esconder-se\nEntre num armário.' },
  { id: 'c', grupo: 'Dano', titulo: 'Tabela', texto: '|Dado|Nome\n|{d4}|Agarrar de leve' },
]

describe('busca nas regras', () => {
  it('separa os verbetes', () => {
    expect(verbetes(regras[0]).map((v) => v.verbete)).toEqual([null, 'Agarrar', 'Empurrar'])
    expect(verbetes(regras[1])[1]).toEqual({ verbete: 'Esconder-se', texto: '§Esconder-se\nEntre num armário.' })
  })
  it('acha pelo termo, sem acento e em pergunta', () => {
    expect(buscarRegras(regras, 'AGARRÁR')[0]).toMatchObject({ verbete: 'Agarrar', regra: { id: 'a' } })
    expect(buscarRegras(regras, 'como eu me escondo?')[0].regra.id).toBe('b')
    expect(buscarRegras(regras, 'xyzw')).toEqual([])
    expect(buscarRegras(regras, 'como que eu faço')).toEqual([])
  })
  it('ignora as palavras vazias', () => {
    expect(termosDaPergunta('O que é o dado de pavor?').map((t) => t.palavra)).toEqual(['dado', 'pavor'])
  })
})
