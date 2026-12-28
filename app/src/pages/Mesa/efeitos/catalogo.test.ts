import { describe, expect, it } from 'vitest'
import type { Mensagem } from '../chat'
import { acoesDaMensagem, efeitoDaArma, efeitoDoItem, gastaAoUsar, jeitoDoRitual, ritualConhecido, RITUAIS } from './catalogo'
import { ARMAS, CENAS, DANOS, ITENS } from './receitas'
import { EFEITOS_DE_ARMA, EFEITOS_DE_ITEM } from './catalogo'

const base = { id: 'm1', campaign_id: 'c', user_id: 'u', character_id: 'p1', modo: 'publico_personagem', autor_nome: 'A', autor_foto: null, conteudo: null, rolagem: null, destacada: false, revelada: false, created_at: new Date().toISOString() } as Mensagem

describe('efeito de cada arma', () => {
  it('as armas do livro caem no efeito delas', () => {
    const esperado: Record<string, string> = {
      Pistola: 'pistola', 'Pistola Taser': 'taser', 'Pistola pesada': 'pistola', Revólver: 'revolver', 'Espingarda de cano duplo': 'escopeta', 'Fuzil "Lança Raio"': 'fuzil-raio',
      'Lança-chamas': 'chamas', 'Lança-Nitrogênio': 'gelo', Lança: 'lanca', 'Lançador de Granadas Portátil': 'granadeira', Bazuca: 'foguete', 'Fuzil de precisão': 'preciso', 'Fuzil de assalto': 'fuzil',
      Metralhadora: 'rajada', Submetralhadora: 'rajada', Arco: 'flecha', 'Arco composto': 'flecha', Besta: 'virote', Katana: 'katana', Espada: 'espada', 'Faca tática': 'faca', Marreta: 'marreta', Maça: 'maca',
      Machadinha: 'machado', 'Machado de Bombeiro': 'machado', Motosserra: 'motosserra', 'Lâmina Corta-Serra': 'serra-lodo', 'Ataque Desarmado': 'soco', Coronhada: 'coronhada', Shuriken: 'shuriken',
      'Garra do Harpia': 'garra', Gadanho: 'foice', Corrente: 'corrente', 'Pregador pneumático': 'prego', Estilingue: 'pedra', Machete: 'espada', Florete: 'florete',
    }
    for (const [arma, efeito] of Object.entries(esperado)) expect([arma, efeitoDaArma(arma)]).toEqual([arma, efeito])
  })
  it('ataque com nome próprio usa o som da arma e depois o tipo de dano', () => {
    expect(efeitoDaArma('Slash 💔', 'corte', 'faca')).toBe('faca')
    expect(efeitoDaArma('Minha Querida', 'balístico')).toBe('pistola')
    expect(efeitoDaArma('Toque Final', 'Morte')).toBe('golpe-morte')
    expect(efeitoDaArma('Mordida', 'P')).toBe('mordida')
  })
})

describe('efeito de cada item', () => {
  it('itens que agem têm efeito; o resto não', () => {
    expect(efeitoDoItem('Cicatrizante')).toBe('spray-cura')
    expect(efeitoDoItem('Granada de PEM')).toBe('pem')
    expect(efeitoDoItem('Granada de Fumaça')).toBe('fumaca')
    expect(efeitoDoItem('Spray de Pimenta')).toBe('pimenta')
    for (const n of ['Notebook', 'Mochila Militar', 'Celular', 'Binóculos', 'Traje Hazmat', 'Corda', 'Documentos falsos', 'Amuleto Sinalizador de Sangue']) expect([n, efeitoDoItem(n)]).toEqual([n, null])
  })
  it('só gasta o que acaba ao usar', () => {
    expect(gastaAoUsar('Granada de Fragmentação')).toBe(true)
    expect(gastaAoUsar('Spray de Pimenta')).toBe(false)
    expect(gastaAoUsar('Aplicador de medicamentos')).toBe(false)
    expect(gastaAoUsar('Lanterna Tática')).toBe(false)
  })
})

describe('rituais', () => {
  it('todo efeito do catálogo tem cena', () => {
    expect(RITUAIS).toHaveLength(106)
    for (const r of RITUAIS) expect(typeof CENAS[r]).toBe('function')
    for (const e of EFEITOS_DE_ARMA) expect(typeof ARMAS[e]).toBe('function')
    for (const e of EFEITOS_DE_ITEM) expect(typeof ITENS[e]).toBe('function')
    expect(DANOS.some(([re]) => re.test('qualquer coisa'))).toBe(true)
  })
  it('acha pelo nome do banco', () => {
    expect(ritualConhecido('TecerIlusão')).toBe('tecer ilusao')
    expect(ritualConhecido('Eletrocussão')).toBe('eletrocussao')
    expect(ritualConhecido('Ódio Incontrolável')).toBe('odio incontrolavel')
    expect(ritualConhecido('Ritual da Millie')).toBeNull()
  })
  it('ritual próprio cai pelo jeito', () => {
    expect(jeitoDoRitual('Escudo de Ossos', false)).toBe('protecao')
    expect(jeitoDoRitual('Lança Rubra', true)).toBe('ataque')
  })
})

describe('o que a mensagem dispara', () => {
  const acao = { tipo: 'ataque', atacante: 'A', origem: { character_id: 'p1' }, alvos: [{ token_id: 't1', nome: 'Z' }, { token_id: 't2', nome: 'Y' }], ataque: { nome: 'Pistola', dados: 1, bonus: 0, margem: 20, multiplicador: 2, bonus_dano: 0, partes: [{ formula: '1d12', tipo: 'balístico' }] }, estado: {} }
  it('ataque: nada antes do dado; tiro com quem errou; depois o dano só em quem levou', () => {
    expect(acoesDaMensagem({ ...base, acao } as unknown as Mensagem)).toEqual([])
    const ataque = { rolls: [9], kept: 9, bonus: 0, total: 9, critico: false, acertos: { t1: true, t2: false } }
    const [tiro, ...resto] = acoesDaMensagem({ ...base, acao: { ...acao, estado: { ataque } } } as unknown as Mensagem)
    expect(resto).toEqual([])
    expect(tiro).toMatchObject({ chave: 'm1:arma', alvos: ['t1', 't2'], disparo: { efeito: 'pistola', erros: ['t2'] } })
    const dois = acoesDaMensagem({ ...base, acao: { ...acao, estado: { ataque, dano: { total: 5, critico: false, dados: [], partes: [{ valor: 5, tipo: 'balístico' }] } } } } as unknown as Mensagem)
    expect(dois[1]).toMatchObject({ chave: 'm1:dano', disparo: { danos: ['balistico'], atingidos: ['t1'] } })
  })
  it('ritual com alvo, item e cura', () => {
    const r = { label: 'Ritual: Descarnar', total: 0, detail: '', dice: null, bonus: 0, ritual: { nome: 'Descarnar', elemento: 'sangue' }, efeito: { tipo: 'ritual', nome: 'Descarnar', elemento: 'sangue', alvos: [{ token_id: 't9', nome: 'Z' }] } }
    expect(acoesDaMensagem({ ...base, rolagem: r } as unknown as Mensagem)[0]).toMatchObject({ alvos: ['t9'], disparo: { tipo: 'ritual', ritual: 'descarnar', elemento: 'sangue' } })
    const cura = { tipo: 'cura', curador: 'A', fonte: 'o ritual Cicatrização (Discente)', elemento: 'morte', formula: '3d8', recurso: 'pv', teste: null, alvos: [{ token_id: 't1', nome: 'B' }], estado: { cura: { total: 3, dados: [] } } }
    expect(acoesDaMensagem({ ...base, acao: cura } as unknown as Mensagem)[0]).toMatchObject({ disparo: { ritual: 'cicatrizacao' } })
    expect(acoesDaMensagem({ ...base, acao: { ...cura, fonte: 'o item Cicatrizante' } } as unknown as Mensagem)[0]).toMatchObject({ disparo: { tipo: 'item', efeito: 'spray-cura' } })
  })
  it('ataque do Ordem 2: já sai resolvido, da ficha ou da ameaça', () => {
    const r = { label: 'Ataque: Pistola', total: 9, detail: '', dice: [{ sides: 10, value: 6 }], bonus: 0, efeito: { tipo: 'arma', nome: 'Pistola', dano: 'perfuração', errou: false, critico: false, alvos: [{ token_id: 't1', nome: 'K' }] } }
    expect(acoesDaMensagem({ ...base, rolagem: r } as unknown as Mensagem)).toMatchObject([{ chave: 'm1:arma', alvos: ['t1'], disparo: { efeito: 'pistola', erros: [] } }, { chave: 'm1:dano', disparo: { danos: ['perfuracao'], atingidos: ['t1'] } }])
    const errou = acoesDaMensagem({ ...base, rolagem: { ...r, efeito: { ...r.efeito, nome: 'Espancar com Varas', errou: true, origem: { actor_id: 'k' } } } } as unknown as Mensagem)
    expect(errou).toMatchObject([{ origem: { actor_id: 'k' }, disparo: { efeito: 'bastao', erros: ['t1'] } }])
    expect(efeitoDaArma('Apanhar os Culpados')).toBe('garra')
    expect(efeitoDaArma('Chicotear com Correntes')).toBe('corrente')
  })
  it('perícia comum não dispara nada', () => {
    expect(acoesDaMensagem({ ...base, rolagem: { label: 'Teste de Luta', total: 9, detail: '', dice: [{ sides: 20, value: 9 }], bonus: 0 } } as unknown as Mensagem)).toEqual([])
  })
})
