import { describe, expect, it, vi } from 'vitest'
import { conferirPacote, emLotes, type Pacote } from '../../lib/pacoteBiblioteca'

vi.mock('../../lib/supabase', () => ({ supabase: {} }))
import { cenaDoMapa, duracao, filtrarPorTexto, versoesDoMapa, type MapaBiblioteca } from './bibliotecaExtra'

const m = (id: string, x: Partial<MapaBiblioteca> = {}): MapaBiblioteca => ({ id, nome: id, colecao: 'Arquivos Secretos 11', tipo: 'mapa', w: 2880, h: 3960, colunas: 16, linhas: 22, url: `u/${id}`, mini: `m/${id}`, ...x })

describe('Biblioteca de Mapas', () => {
  it('o mapa entra com a grade certa, e o cenário sem grade', () => {
    expect(cenaDoMapa(m('a'))).toEqual({ background_url: 'u/a', grid_type: 'quadrado', grid_colunas: 16, grid_linhas: 22, grid_size: 180 })
    expect(cenaDoMapa(m('b', { colunas: null, linhas: null }))).toEqual({ background_url: 'u/b', grid_type: 'sem', grid_colunas: null, grid_linhas: null })
  })

  it('acha as outras versões do mapa da cena', () => {
    const lista = [m('dia', { serie: 'reta' }), m('noite', { serie: 'reta' }), m('curva', { serie: 'curva' }), m('solto')]
    expect(versoesDoMapa(lista, 'u/noite').map((x) => x.id)).toEqual(['dia', 'noite'])
    expect(versoesDoMapa(lista, 'u/solto')).toEqual([])
    expect(versoesDoMapa(lista, null)).toEqual([])
  })

  it('procura sem acento e com todas as palavras', () => {
    const lista = [m('1', { nome: 'Clínica Panacea' }), m('2', { nome: 'Estrada reta (noite com neve)' })]
    expect(filtrarPorTexto(lista, 'clinica').map((x) => x.id)).toEqual(['1'])
    expect(filtrarPorTexto(lista, 'neve estrada').map((x) => x.id)).toEqual(['2'])
    expect(filtrarPorTexto(lista, 'estrada chuva')).toEqual([])
  })

  it('mostra a duração do som', () => {
    expect(duracao(236)).toBe('3:56')
    expect(duracao(8)).toBe('0:08')
  })
})

describe('Pacote da biblioteca', () => {
  const pacote: Pacote = { pasta: 'abcdef1234', itens: [{ tipo: 'som', id: 'x', ordem: 0, dados: {}, arquivo: 'sons/x.mp3' }] }
  it('confere a lista antes de enviar', () => {
    expect(conferirPacote(pacote, () => true)).toBeNull()
    expect(conferirPacote(pacote, () => false)).toContain('sons/x.mp3')
    expect(conferirPacote({ ...pacote, pasta: '../fora' }, () => true)).toContain('incompleto')
    expect(conferirPacote({ ...pacote, itens: [{ ...pacote.itens[0], arquivo: '../x.mp3' }] }, () => true)).toContain('inválido')
  })

  it('aceita um pacote só de fichas, e recusa ficha sem ações', () => {
    const ficha = { fonte: 'arquivos_secretos_02', nome: 'X', habilidades: [], acoes: [], dados: {} }
    expect(conferirPacote({ pasta: 'abcdef12', itens: [], fichas: [ficha] }, () => false)).toBeNull()
    expect(conferirPacote({ pasta: 'abcdef12', itens: [], fichas: [{ ...ficha, acoes: null as never }] }, () => false)).toContain('incompleto')
    expect(conferirPacote({ pasta: 'abcdef12', itens: [] }, () => false)).toContain('incompleto')
  })

  it('faz todos, uma vez cada', async () => {
    const feitos: number[] = []
    await emLotes([1, 2, 3, 4, 5, 6, 7], 3, async (n) => { await Promise.resolve(); feitos.push(n) })
    expect(feitos.sort()).toEqual([1, 2, 3, 4, 5, 6, 7])
  })
})
