import { describe, expect, it } from 'vitest'
import { prepararMesa } from './mesaPronta'
import { fichaCriada, fichaDoPacote } from './criacao'

describe('mesa pronta', () => {
  it('troca cada id de mentira pelo mesmo id novo em todo lugar', () => {
    let n = 0
    const m = prepararMesa({ nome: '', descricao: '', capa: '', cena_inicial: '@cena', tabelas: { campaigns: [{ id: '@mesa', owner_id: '@user' }], scenes: [{ id: '@cena', campaign_id: '@mesa', name: 'fale com @alguem agora', paginas: [{ id: '@p' }], ordem: 1 }], creatures: [{ source_id: '@homebrew' }], scene_tokens: [{ image_url: '@IMAGEM_NOTA' }] } }, 'eu', 'fonte', () => `id${++n}`) as Record<string, Record<string, unknown>[]> & { cena_inicial: string }
    expect(m.campaigns).toEqual([{ id: 'id1', owner_id: 'eu' }])
    expect(m.scenes).toEqual([{ id: 'id2', campaign_id: 'id1', name: 'fale com @alguem agora', paginas: [{ id: 'id3' }], ordem: 1 }])
    expect(m.cena_inicial).toBe('id2')
    expect(m.creatures[0].source_id).toBe('fonte')
    expect(String(m.scene_tokens[0].image_url)).toMatch(/^data:image\/svg/)
  })
})

describe('criação rápida', () => {
  const perfil = { id: 'executor' as const, nome: 'Executor', texto: '', habilidade: { id: 'h', nome: 'H', texto: 'x', contador: { tipo: 'espacos' as const, maximo: 3 } } }
  const ocupacao = { id: 'atleta', numero: 2, nome: 'Atleta', atributos: { fisico: 8 as const, mente: 6 as const, emocao: 8 as const }, pv: 12, pd: 10, pericias: ['luta', 'aptidao:Artes'], natureza: '', texto: '' }
  it('ocupação dá números e perícias; Robusto soma PV', () => {
    const f = fichaCriada(perfil, { id: 'robusto', numero: 9, nome: 'Robusto', texto: '' }, ocupacao)
    expect(f).toMatchObject({ pv: 15, pd: 10, op2: { cenario: 'krampus', nivel: 1, pdMaximo: 10 } })
    expect(f.op2.pericias.filter((l) => l.dado === 6).map((l) => l.campo ?? l.pericia)).toEqual(['Artes', 'luta'])
    expect(f.op2.habilidades[0].contador).toEqual({ tipo: 'espacos', maximo: 3, valor: 0 })
  })
  it('ficha pronta do pacote', () => {
    const f = fichaDoPacote({ id: 'raven', nome: 'Raven', perfil: 'executor', vocacao: 'Focado', nivel: 6, idade: 29, atributos: ocupacao.atributos, pv: 28, pd: 24, pericias: { luta: 10 }, habilidades: ['h'], resumo: '', historico: '', relacoes: [] }, [perfil.habilidade])
    expect(f.op2).toMatchObject({ pronta: 'krampus-raven', idade: '29', pdMaximo: 24 })
    expect(f.op2.pericias.find((l) => l.pericia === 'luta')?.dado).toBe(10)
  })
})
