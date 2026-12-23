import { describe, expect, it } from 'vitest'
import { camadasDaNevoa, chaveDoLugar, faltaExplorar, pontosDaCaixa, reveladoNoPonto, tokenAparece, type AreaNevoa, type TipoNevoa } from './nevoa'

const area = (tipo: TipoNevoa, x: number, w = 100, chave: string | null = null): AreaNevoa =>
  ({ id: `${tipo}${x}`, scene_id: 's', campaign_id: 'c', tipo, chave, pontos: pontosDaCaixa({ x, y: 0, width: w, height: 100 }), created_at: '' })
const token = (x: number) => ({ x, y: 25, width: 50, height: 50 })

describe('névoa de guerra', () => {
  it('vale a última marca do mestre', () => {
    const p = { x: 50, y: 50 }
    expect(reveladoNoPonto(p, [])).toBe(false)
    expect(reveladoNoPonto(p, [area('revelar', 0)])).toBe(true)
    expect(reveladoNoPonto(p, [area('revelar', 0), area('cobrir', 0)])).toBe(false)
    expect(reveladoNoPonto(p, [area('cobrir', 0), area('revelar', 0)])).toBe(true)
    expect(reveladoNoPonto(p, [area('revelar', 0), area('escurecer', 0)])).toBe(false)
  })
  it('explorar não escurece o que o mestre revelou', () => {
    expect(reveladoNoPonto({ x: 50, y: 50 }, [area('revelar', 0), area('explorado', 0)])).toBe(true)
  })
  it('token no que só já foi visto fica escondido', () => {
    expect(tokenAparece(token(25), [area('explorado', 0)], [])).toBe(false)
    expect(tokenAparece(token(25), [area('escurecer', 0)], [])).toBe(false)
    expect(tokenAparece(token(25), [], [pontosDaCaixa({ x: 0, y: 0, width: 100, height: 100 })])).toBe(true)
  })
  it('token com só um pedaço à mostra aparece', () => expect(tokenAparece(token(85), [area('revelar', 0)], [])).toBe(true))
  it('junta marcas seguidas e respeita a ordem', () => {
    const c = camadasDaNevoa([area('explorado', 0), area('revelar', 100), area('cobrir', 0), area('explorado', 0)])
    expect(c.preto.map((t) => t.abre)).toEqual([true, false, true])
    expect(c.sombra.map((t) => t.abre)).toEqual([true, false])
  })
  it('guarda cada lugar uma vez; cobrir ou abrir porta pede de novo', () => {
    const cel = { w: 100, h: 100 }
    const k = chaveDoLugar({ x: 200, y: 200 }, cel, 800, [])
    expect(chaveDoLugar({ x: 210, y: 195 }, cel, 800, [])).toBe(k)
    expect(chaveDoLugar({ x: 200, y: 200 }, cel, 800, ['p1'])).not.toBe(k)
    const feita = area('explorado', 0, 100, k)
    expect(faltaExplorar(k, [feita])).toBe(false)
    expect(faltaExplorar(k, [feita, area('cobrir', 0)])).toBe(true)
    expect(faltaExplorar(k, [])).toBe(true)
  })
})
