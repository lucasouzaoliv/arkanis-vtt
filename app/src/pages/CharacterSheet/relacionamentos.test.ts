import { expect, it } from 'vitest'
import { ALIADOS, dtDaDica, efeitoDaMudanca, faixaDoBonus, lerPerfil, limitarAfinidade, nivelDeAfinidade } from './relacionamentos'

it('relacionamentos: tabela da afinidade, faixas de bônus e DT da dica', () => {
  expect(nivelDeAfinidade(0).chance).toBe('Você não tem chance')
  expect(nivelDeAfinidade(5)).toMatchObject({ atitude: 'Indiferente', chance: 'Há luz no fim do túnel' })
  expect(nivelDeAfinidade(10)).toMatchObject({ atitude: 'Prestativo', chance: 'Beija logo!' })
  expect([0, 3, 4, 6, 7, 9, 10].map(faixaDoBonus)).toEqual([0, 0, 1, 1, 2, 2, 3])
  // DT 20 + 2 por nível que se quer alcançar: do 0 pro 1 é 22; do 9 pro 10 é 40.
  expect(dtDaDica(0)).toBe(22)
  expect(dtDaDica(9)).toBe(40)
  expect(limitarAfinidade(14)).toBe(10)
  expect(limitarAfinidade(-2)).toBe(0)
  expect(efeitoDaMudanca('pendente', 'sucesso')).toBe(1)
  expect(efeitoDaMudanca('sucesso', 'fracasso')).toBe(-2)
  expect(efeitoDaMudanca('fracasso', 'pendente')).toBe(1)
  expect(ALIADOS.map((a) => a.nome)).toEqual(['Acólito', 'Faz-Tudo', 'Guerrilheiro', 'Socorrista'])
  expect(lerPerfil({ idade: '22 anos', lixo: 1, conceito: 5 })).toEqual({ idade: '22 anos' })
})
