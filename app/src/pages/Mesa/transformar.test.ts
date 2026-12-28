import { describe, expect, it } from 'vitest'
import type { Ator } from './atores'
import { alternarMonstruoso, chaveAtual, FORMA_MONSTRUOSA, formasDaFamilia, transformarEm, type CriaturaDaForma } from './transformar'

const jonas = {
  id: 'a', campaign_id: 'c', folder_id: null, tipo: 'ameaca', character_id: null, creature_id: 'jonas', name: 'Jonas', token_url: 'jonas.png', token_variacoes: [], token_pastas: [],
  acesso_padrao: 'limitado', acesso_jogadores: {}, mostrar_mestres: false, pv_atual: 90, condicoes: ['Abalado'], condicoes_personalizadas: [], pv_maximo: null, resistencias_ajustadas: [], formas: [], sort: 0, created_at: '',
} as Ator
const mutilador: CriaturaDaForma = { id: 'mut', name: 'Mutilador Noturno', vd: 160, image_url: null, pv_maximo: 260, token_variacoes: null }
const ficha: CriaturaDaForma = { id: 'jonas', name: 'Jonas Aguiar', vd: 80, image_url: null, pv_maximo: 120, token_variacoes: null }

describe('Transformar', () => {
  it('conhece as duas formas das revistas', () => {
    expect(formasDaFamilia('Jonas Aguiar')).toEqual(['Mutilador Noturno'])
    expect(formasDaFamilia('Simulacro (Krypto)')).toHaveLength(3)
    expect(formasDaFamilia('Zumbi')).toEqual([])
  })

  it('troca a ficha, mantém a condição e o token quando a forma não tem imagem', () => {
    const n = transformarEm(jonas, mutilador, { nome: 'Mutilador Noturno', imagem: null, vida: 'cheia', maximoAtual: 120 })
    expect(n).toMatchObject({ creature_id: 'mut', name: 'Mutilador Noturno', token_url: 'jonas.png', pv_atual: 260, pv_maximo: null, condicoes: ['Abalado'] })
    expect(n.formas).toHaveLength(1)
  })

  it('leva os ferimentos junto', () => {
    expect(transformarEm(jonas, mutilador, { nome: '', imagem: 'm.png', vida: 'ferida', maximoAtual: 120 }).pv_atual).toBe(230)
    expect(transformarEm({ ...jonas, pv_atual: 1 }, { ...mutilador, pv_maximo: 50 }, { nome: '', imagem: null, vida: 'ferida', maximoAtual: 120 }).pv_atual).toBe(1)
  })

  it('volta à forma anterior com a vida que tinha, sem repetir formas', () => {
    const m = { ...jonas, ...transformarEm(jonas, mutilador, { nome: 'M', imagem: 'm.png', vida: 'cheia', maximoAtual: 120 }), pv_atual: 10 } as Ator
    const j = transformarEm(m, ficha, { nome: 'Jonas', imagem: 'jonas.png', vida: 'guardada', maximoAtual: 260 })
    expect(j).toMatchObject({ creature_id: 'jonas', pv_atual: 90, token_url: 'jonas.png' })
    expect(j.formas!.map((f) => f.chave)).toEqual(['mut'])
  })

  it('doppelganger monstruoso: bônus por cima da mesma ficha, e volta', () => {
    const d = { ...jonas, creature_id: 'dop' }
    const m = { ...d, ...alternarMonstruoso(d, { nome: '', imagem: 'mon.png', maximoAtual: 120 }) } as Ator
    expect(m).toMatchObject({ pv_atual: 100, pv_maximo: 130, token_url: 'mon.png', condicoes: ['Abalado', FORMA_MONSTRUOSA] })
    expect(chaveAtual(m)).toBe('dop:monstruoso')
    const v = alternarMonstruoso(m, { nome: '', imagem: null, maximoAtual: 130 })
    expect(v).toMatchObject({ pv_atual: 100, pv_maximo: 120, token_url: 'jonas.png', condicoes: ['Abalado'], condicoes_personalizadas: [] })
  })
})
