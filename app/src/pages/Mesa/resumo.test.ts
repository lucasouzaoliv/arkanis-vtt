import { describe, expect, it, vi } from 'vitest'
vi.mock('../../lib/supabase', () => ({ supabase: {} }))
import { cenasDoTexto, comDestaques, destaquesDaSessao, duracaoDoQuadro, quadroDeHistoria, sessoesDoChat, type MensagemDoResumo, type QuadroPremio } from './resumo'

const msg = (user_id: string, x: Partial<MensagemDoResumo>): MensagemDoResumo => ({ user_id, modo: 'publico_personagem', autor_nome: user_id, autor_foto: null, conteudo: null, rolagem: null, revelada: false, ...x })
const teste = (natural: number, bonus = 0, label = 'Teste de Luta') => ({ label, total: natural + bonus, detail: '', bonus, dice: [{ sides: 20, value: natural }, { sides: 20, value: 2, discarded: true }] })
const dano = (total: number, label = 'Dano: Machado') => ({ label, total, detail: '', bonus: 0, dice: [{ sides: 20, value: 7 }] })
const pessoas = [{ userId: 'ana', nome: 'Ana Souza', foto: 'ana.png' }, { userId: 'bia', nome: 'Bia Lima', foto: null }]
const premio = (l: ReturnType<typeof destaquesDaSessao>, id: string) => l.find((q): q is QuadroPremio => q.tipo === 'premio' && q.premio === id)

describe('Resumo da sessão', () => {
  it('separa as sessões pelo silêncio, a mais nova primeiro', () => {
    const s = sessoesDoChat(['2026-12-12T23:00:00Z', '2026-12-05T22:00:00Z', '2026-12-13T02:30:00Z', '2026-12-05T23:10:00Z'])
    expect(s.map((x) => x.mensagens)).toEqual([2, 2])
    expect(s[0].inicio).toBe('2026-12-12T23:00:00Z')
  })

  it('cada parágrafo vira uma cena, e texto maior fica mais tempo', () => {
    const c = cenasDoTexto('Eles chegaram.\r\n\r\n\r\nA porta\nabriu.\n \n')
    expect(c.map((q) => q.texto)).toEqual(['Eles chegaram.', 'A porta\nabriu.'])
    expect(duracaoDoQuadro(quadroDeHistoria('a '.repeat(40)))).toBeGreaterThan(duracaoDoQuadro(c[0]))
  })

  it('acha os destaques dos jogadores, com nome e foto do personagem', () => {
    const l = destaquesDaSessao([
      msg('ana', { rolagem: teste(20, 5) }), msg('ana', { rolagem: teste(3) }), msg('ana', { rolagem: teste(1) }),
      msg('bia', { rolagem: teste(18, 15, 'Teste de Ocultismo') }), msg('bia', { rolagem: dano(14) }), msg('bia', { rolagem: dano(30, 'Dano Crítico: Katana (x2)') }),
      msg('mestre', { autor_nome: 'Zumbi', rolagem: dano(50, 'Dano: Garras') }),
    ], 'mestre', pessoas)
    expect(premio(l, 'melhor')).toMatchObject({ nome: 'Bia Lima', valor: 33, unidade: 'em Ocultismo' })
    expect(premio(l, 'criticos')).toMatchObject({ nome: 'Ana Souza', foto: 'ana.png', valor: 1, unidade: 'crítico' })
    expect(premio(l, 'golpe')).toMatchObject({ nome: 'Bia Lima', valor: 30, detalhe: 'Com Katana (x2).' })
    expect(premio(l, 'dano')?.valor).toBe(44)
    expect(premio(l, 'azar')).toMatchObject({ nome: 'Ana Souza', valor: 2, detalhe: '1 deles foi 1.', ruim: true })
    expect(premio(l, 'pior')?.valor).toBe(1)
    expect(premio(l, 'ameaca')).toMatchObject({ nome: 'Zumbi', valor: 50 })
    expect(l[l.length - 1]).toMatchObject({ tipo: 'numeros' })
  })

  it('lê o ataque e a cura feitos com mira', () => {
    const l = destaquesDaSessao([
      msg('ana', { acao: { tipo: 'ataque', atacante: 'Ana', alvos: [], ataque: { nome: 'Arco', dados: 2, bonus: 0, margem: 19, multiplicador: 3, partes: [], bonus_dano: 0 }, estado: { ataque: { rolls: [19], kept: 19, bonus: 0, total: 19, critico: true, acertos: {} }, dano: { total: 21, partes: [], dados: [], critico: true } } } }),
      msg('bia', { acao: { tipo: 'cura', curador: 'Bia', fonte: 'o item Cicatrizante', formula: '2d8+2', recurso: 'pv', teste: null, alvos: [], estado: { cura: { total: 9, dados: [] } } } }),
    ], 'mestre', pessoas)
    expect(premio(l, 'criticos')?.nome).toBe('Ana Souza')
    expect(premio(l, 'golpe')?.valor).toBe(21)
    expect(premio(l, 'cura')).toMatchObject({ nome: 'Bia Lima', valor: 9 })
  })

  it('rolagem escondida não vira spoiler; empate junta os nomes; sem rolagem não inventa', () => {
    expect(destaquesDaSessao([msg('mestre', { modo: 'privado_mestres', rolagem: dano(99) }), msg('ana', { conteudo: 'oi' })], 'mestre', pessoas)).toEqual([])
    const l = destaquesDaSessao([msg('ana', { rolagem: teste(20) }), msg('bia', { rolagem: teste(20) })], 'mestre', pessoas)
    expect(premio(l, 'criticos')?.nome).toBe('Ana Souza e Bia Lima')
  })

  it('puxar os destaques de novo não mexe na história', () => {
    const [a, b] = cenasDoTexto('um\n\ndois')
    const d = destaquesDaSessao([msg('ana', { rolagem: teste(20) })], 'mestre', pessoas)
    const junto = comDestaques([a, ...d, b], d.slice(0, 1))
    expect(junto.map((q) => q.id)).toEqual([a.id, d[0].id, b.id])
    expect(comDestaques([a, b], d).slice(0, 2)).toEqual([a, b])
  })
})
