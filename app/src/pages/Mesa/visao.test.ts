import { describe, expect, it } from 'vitest'
import { abrirVao, barreiras, conesComParedes, dentroDoPoligono, encaixarNaPonta, paredesDaSala, poligonoDeVisao, pontaReta, type Parede } from './visao'
import { luzDoObjeto, coneDaLanterna } from './luz'

const parede = (id: string, x1: number, y1: number, x2: number, y2: number, extra: Partial<Parede> = {}): Parede =>
  ({ id, scene_id: 's', campaign_id: 'c', x1, y1, x2, y2, tipo: 'parede', aberta: false, created_at: '', ...extra })
const area = (p: { x: number; y: number }[]) => p.reduce((s, a, i) => { const b = p[(i + 1) % p.length]; return s + a.x * b.y - b.x * a.y }, 0) / 2
const celula = { w: 100, h: 100 }

describe('visão', () => {
  it('sem parede vê o círculo inteiro', () => {
    const v = poligonoDeVisao({ x: 0, y: 0 }, 100, [])
    expect(dentroDoPoligono({ x: 90, y: 0 }, v)).toBe(true)
    expect(dentroDoPoligono({ x: 110, y: 0 }, v)).toBe(false)
  })
  it('não vê atrás da parede, mas vê dos lados', () => {
    const v = poligonoDeVisao({ x: 0, y: 0 }, 500, [parede('a', 100, -50, 100, 50)])
    expect(dentroDoPoligono({ x: 90, y: 0 }, v)).toBe(true)
    expect(dentroDoPoligono({ x: 200, y: 0 }, v)).toBe(false)
    expect(dentroDoPoligono({ x: 200, y: 200 }, v)).toBe(true)
  })
  it('sala fechada não vaza por canto nenhum', () => {
    const sala = paredesDaSala({ x: 0, y: 0, width: 200, height: 100 })
    for (const o of [{ x: 100, y: 50 }, { x: 5, y: 95 }, { x: 190.3, y: 7.7 }]) {
      const v = poligonoDeVisao(o, 5000, sala)
      expect(v.every((p) => p.x >= -0.2 && p.x <= 200.2 && p.y >= -0.2 && p.y <= 100.2)).toBe(true)
      expect(area(v)).toBeCloseTo(20000, -2.2)
    }
  })
  it('gira sempre no mesmo sentido (as áreas se somam)', () => {
    expect(area(poligonoDeVisao({ x: 0, y: 0 }, 100, []))).toBeGreaterThan(0)
  })
  it('porta aberta deixa passar, fechada não', () => {
    const porta = (aberta: boolean) => barreiras([parede('p', 100, -50, 100, 50, { tipo: 'porta', aberta })])
    expect(dentroDoPoligono({ x: 200, y: 0 }, poligonoDeVisao({ x: 0, y: 0 }, 500, porta(false)))).toBe(false)
    expect(dentroDoPoligono({ x: 200, y: 0 }, poligonoDeVisao({ x: 0, y: 0 }, 500, porta(true)))).toBe(true)
  })
})

describe('luz nas paredes', () => {
  const token = { id: 't', x: -50, y: -50, width: 100, height: 100, rotation: 0, layer: 'token' as const }
  it('lanterna para na parede e continua um cone', () => {
    const c = coneDaLanterna(token, 'comum', celula)
    const [r] = conesComParedes([c], [parede('a', 200, -300, 200, 300)])
    expect(dentroDoPoligono({ x: 150, y: -15 }, r.pontos)).toBe(true)
    expect(dentroDoPoligono({ x: 250, y: -15 }, r.pontos)).toBe(false)
    expect(dentroDoPoligono({ x: -100, y: -15 }, r.pontos)).toBe(false)
    expect(dentroDoPoligono({ x: 0, y: 150 }, r.pontos)).toBe(false)
  })
  it('cone de 270° continua com 270°', () => {
    const c = luzDoObjeto({ ...token, luz_ajuste: { raio: 4, angulo: 270, direcao: 0 } }, celula)
    const [r] = conesComParedes([c], [parede('a', 200, -10, 200, 10)])
    expect(dentroDoPoligono({ x: 0, y: 200 }, r.pontos)).toBe(true)
    expect(dentroDoPoligono({ x: -200, y: 0 }, r.pontos)).toBe(false)
    expect(dentroDoPoligono({ x: 300, y: 0 }, r.pontos)).toBe(false)
  })
  it('luz longe das paredes fica igual', () => {
    const c = coneDaLanterna(token, 'comum', celula)
    expect(conesComParedes([c], [parede('a', 9000, 0, 9000, 10)])[0]).toBe(c)
  })
})

describe('desenhar paredes', () => {
  it('encaixa na ponta mais perto', () => {
    expect(encaixarNaPonta({ x: 103, y: 2 }, [parede('a', 0, 0, 100, 0)], 10)).toEqual({ x: 100, y: 0 })
    expect(encaixarNaPonta({ x: 150, y: 2 }, [parede('a', 0, 0, 100, 0)], 10)).toEqual({ x: 150, y: 2 })
  })
  it('Shift deixa reta', () => expect(pontaReta({ x: 0, y: 0 }, { x: 100, y: 8 }).y).toBe(0))
  it('porta em cima da parede abre o vão', () => {
    const r = abrirVao([parede('a', 0, 0, 300, 0)], { x: 200, y: 5 }, { x: 100, y: -4 }, 15)
    expect(r.porta).toEqual({ x1: 100, y1: 0, x2: 200, y2: 0 })
    expect(r.tirar).toEqual(['a'])
    expect(r.criar).toEqual([{ x1: 0, y1: 0, x2: 100, y2: 0 }, { x1: 200, y1: 0, x2: 300, y2: 0 }])
  })
  it('duas salas encostadas: o vão abre nas duas paredes', () => {
    const r = abrirVao([parede('a', 0, 0, 300, 0), parede('b', 250, 2, 50, 2), parede('c', 150, -200, 150, 200)], { x: 100, y: 0 }, { x: 200, y: 0 }, 15)
    expect(r.tirar).toEqual(['a', 'b'])
    expect(r.criar).toHaveLength(4)
  })
  it('porta longe de parede fica solta', () => {
    expect(abrirVao([parede('a', 0, 0, 300, 0)], { x: 100, y: 90 }, { x: 200, y: 90 }, 15).tirar).toEqual([])
  })
})

describe('visão em cone', () => {
  it('vê na frente e não vê nas costas', () => {
    const ab = (110 * Math.PI) / 180
    const v = poligonoDeVisao({ x: 0, y: 0 }, 100, [], -ab / 2, ab)
    expect(dentroDoPoligono({ x: 50, y: 0 }, v)).toBe(true)
    expect(dentroDoPoligono({ x: -20, y: 0 }, v)).toBe(false)
    expect(dentroDoPoligono({ x: 0, y: 50 }, v)).toBe(false)
  })
})
