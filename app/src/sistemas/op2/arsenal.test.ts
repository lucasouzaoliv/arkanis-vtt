import { describe, expect, it } from 'vitest'
import { atacar, cargaDaFicha, dadoDaRajada, doArsenal, type ArmaOP2 } from './arsenal'

// Sorteio de mentira: devolve os valores pedidos, na ordem ([valor, lados]).
const dados = (...v: [number, number][]) => { let i = 0; return () => { const [valor, lados] = v[i++]; return (valor - 1) / lados } }
const pistola: ArmaOP2 = { mod: 3, tipo: 'perfuracao', pericia: 'pontaria', maos: 1, habilidades: '', municao: 10, fogo: true }
const martelo: ArmaOP2 = { mod: 1, tipo: 'impacto', pericia: 'luta', maos: 1, habilidades: 'Cruel', cruel: true }

describe('ataque do Ordem 2', () => {
  it('DT 7 em curto e 10 em longo; dano é a rolagem alta mais o da arma', () => {
    const curto = atacar(pistola, { atributo: 10, pericia: 10, distancia: 'curto' }, dados([6, 10], [2, 10]))
    expect(curto).toMatchObject({ dt: 7, acertou: true, dano: 9, gasta: 1 })
    const longo = atacar(pistola, { atributo: 10, pericia: 10, distancia: 'longo' }, dados([6, 10], [2, 10]))
    expect(longo).toMatchObject({ dt: 10, acertou: false, dano: null, gasta: 1 })
  })
  it('crítico soma as duas maiores; cruel dá mais um d6', () => {
    expect(atacar(martelo, { atributo: 8, pericia: 8, distancia: 'curto' }, dados([7, 8], [7, 8], [4, 6]))).toMatchObject({ dano: 7 + 7 + 1 + 4, gasta: 0 })
  })
  it('espingarda sobe um passo em alcance curto', () => {
    const r = atacar({ ...pistola, passoNoCurto: true }, { atributo: 6, pericia: 8, distancia: 'curto' }, () => 0.5)
    expect(r.teste.dados.map((d) => d.lados)).toEqual([6, 10])
  })
  it('rajada gasta 10 e cada d4 soma, até sair 1', () => {
    expect(atacar(pistola, { atributo: 10, pericia: 10, distancia: 'curto', rajada: true }, () => 0.5).gasta).toBe(10)
    expect(dadoDaRajada(9, () => 0.5)).toEqual({ valor: 3, dano: 12 })
    expect(dadoDaRajada(9, () => 0)).toEqual({ valor: 1, dano: null })
  })
})

describe('carga', () => {
  const item = (espacos: number, mais = {}) => ({ ...doArsenal({ id: 'x', nome: 'X', categoria: '', preco: 'I', espacos, texto: '' }, 'i'), ...mais })
  it('até o Físico livre, até o dobro lento; mochila vestida soma 2', () => {
    expect(cargaDaFicha([item(6)], 6)).toMatchObject({ livre: 6, maximo: 12, estado: 'livre' })
    expect(cargaDaFicha([item(6), item(0.5)], 6).estado).toBe('lento')
    expect(cargaDaFicha([item(8), item(0, { carga: 2, vestido: true })], 6).estado).toBe('livre')
    expect(cargaDaFicha([item(13)], 6).estado).toBe('demais')
  })
  it('arma do arsenal entra carregada', () => {
    expect(doArsenal({ id: 'p', nome: 'Pistola', categoria: 'Armas', preco: 'III', espacos: 1, texto: '', arma: pistola }, 'i')).toMatchObject({ municao: 10, usos: null })
  })
})
