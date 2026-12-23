import { describe, expect, it } from 'vitest'
import { ehAnimada, limiteDoBucket, nomeWebp, novoTamanho, textoDoTamanho } from './imagens'

const bloco = (nome: string, n = 0) => [0, 0, 0, n, ...nome].map((c) => (typeof c === 'string' ? c.charCodeAt(0) : c)).concat(Array(n + 4).fill(0))
const png = (...b: number[][]) => new Uint8Array([...Array(8).fill(0), ...b.flat()])

describe('imagens', () => {
  it('encolhe só o que passa do limite, sem deformar', () => {
    expect(novoTamanho(8000, 4000, 4096)).toEqual({ w: 4096, h: 2048 })
    expect(novoTamanho(300, 200, 1280)).toEqual({ w: 300, h: 200 })
  })
  it('mapa pode ser maior que token', () => expect(limiteDoBucket('scene_images')).toBeGreaterThan(limiteDoBucket('token_images')))
  it('troca a extensão', () => {
    expect(nomeWebp('u1/12-foto.PNG')).toBe('u1/12-foto.webp')
    expect(nomeWebp('u1/12-foto')).toBe('u1/12-foto.webp')
  })
  it('reconhece PNG e WebP animados', () => {
    expect(ehAnimada(png(bloco('IHDR', 13), bloco('acTL', 8), bloco('IDAT')), 'image/png')).toBe(true)
    expect(ehAnimada(png(bloco('IHDR', 13), bloco('IDAT')), 'image/png')).toBe(false)
    const webp = (flag: number) => new Uint8Array([...Array(12).fill(0), ...[...'VP8X'].map((c) => c.charCodeAt(0)), 10, 0, 0, 0, flag, 0, 0])
    expect(ehAnimada(webp(2), 'image/webp')).toBe(true)
    expect(ehAnimada(webp(16), 'image/webp')).toBe(false)
  })
  it('mostra o tamanho em MB', () => expect(textoDoTamanho(39 * 1024 * 1024)).toBe('39 MB'))
})
