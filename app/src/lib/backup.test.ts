import { describe, expect, it } from 'vitest'
import { juntarBackup } from './backup'

describe('backup', () => {
  it('pega todas as páginas e pula tabela vazia', async () => {
    const banco: Record<string, number> = { a: 1200, b: 0, c: 500 }
    const d = await juntarBackup(async (t, i) => Array.from({ length: Math.min(500, banco[t] - i) }, (_, k) => i + k), ['a', 'b', 'c'], () => {})
    expect(d.a.length).toBe(1200)
    expect(new Set(d.a).size).toBe(1200)
    expect(d.b).toBeUndefined()
    expect(d.c.length).toBe(500)
  })
  it('erro no meio não vira backup pela metade', async () => {
    await expect(juntarBackup(async () => { throw new Error('x') }, ['a'], () => {})).rejects.toThrow('x')
  })
})
