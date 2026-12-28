import { describe, expect, it } from 'vitest'
import { dadosDoTexto, danoDaAmeaca, ehAmeacaOP2, partesDoDano, periciasOP2, rolarDadosOP2 } from './ameaca'

describe('ameaça do Ordem 2', () => {
  it('lê perícias e testes em dados', () => {
    expect(periciasOP2('Intuição d8+d10, Percepção d10 + d10')).toEqual([{ nome: 'Intuição', teste: 'd8+d10' }, { nome: 'Percepção', teste: 'd10 + d10' }])
    expect(dadosDoTexto('2d8')).toEqual([8, 8])
    expect(ehAmeacaOP2({ fisico: 8 })).toBe(true)
    expect(ehAmeacaOP2({ agi: 1 })).toBe(false)
  })
  it('dano pela rolagem alta e dano só de dados', () => {
    const v = [2, 7]; let i = 0
    const r = rolarDadosOP2([8, 10], 7, () => (v[i++] - 1) / [8, 10][i - 1])
    expect(danoDaAmeaca(r, 'RA+6 impacto de Conhecimento')).toEqual({ total: 13, tipo: 'impacto de Conhecimento' })
    expect(danoDaAmeaca(r, 'd6 impacto')).toBeNull()
    expect(partesDoDano('d8 perfuração + d8 emocional')).toMatchObject([{ dados: [8], tipo: 'perfuração' }, { dados: [8], tipo: 'emocional' }])
    expect(partesDoDano('RA+3 impacto')).toEqual([])
  })
})
