// Busca das regras do Ordem 2 (28/12): a pessoa digita uma palavra ou pergunta do jeito dela
// ("como faço pra me esconder?") e vem primeiro o trecho que responde.

export type Regra = { id: string; grupo: string; titulo: string; texto: string }
export type Trecho = { regra: Regra; verbete: string | null; texto: string; pontos: number }

export const semAcento = (t: string) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

const VAZIAS = new Set(
  'a o as os um uma uns umas de do da dos das em no na nos nas por pra pro para com sem e ou que qual quais quando como onde quem quanto quantos quantas eu voce voces ele ela eles me meu minha meus minhas seu sua se ser e sao esta estou tem ter tenho faz faco fazer fazem funciona funcionam serve servem posso pode podem consigo devo preciso precisa acontece significa usar uso usa isso isto esse essa este esta ao aos mais muito vou vai regra regras jogo la ai entao ja so porque porquê'.split(' '),
)

// Como a pessoa fala → como o livro escreve.
const SINONIMOS: Record<string, string[]> = {
  vida: ['pv', 'pontos de vida'], hp: ['pv'], sanidade: ['pd', 'determinacao'], mana: ['pd'], pe: ['pd'], esforco: ['pd'],
  morrer: ['morte', 'morrendo'], morri: ['morte', 'morrendo'], morreu: ['morte', 'morrendo'], cair: ['morte', 'caido', 'lesao'], cai: ['caido', 'lesao'],
  bater: ['ataque', 'luta'], bato: ['ataque', 'luta'], atacar: ['ataque'], ataco: ['ataque'], soco: ['ataque', 'luta', 'desarmado'],
  atirar: ['pontaria', 'ataque a distancia'], atiro: ['pontaria', 'ataque a distancia'], tiro: ['pontaria', 'disparo'], bala: ['municao', 'balas'], balas: ['municao'], recarregar: ['recarrega', 'municao'], recarrego: ['recarrega', 'municao'],
  esconder: ['furtividade', 'esconderijo'], escondo: ['furtividade', 'esconderijo'], escondido: ['esconderijo', 'furtividade'],
  curar: ['cura', 'recupera', 'primeiros socorros'], curo: ['cura', 'recupera', 'primeiros socorros'], cura: ['recupera', 'primeiros socorros'],
  correr: ['perseguicao', 'mover'], fugir: ['perseguicao', 'fuga'], fujo: ['perseguicao', 'fuga'], andar: ['mover', 'movimento'], ando: ['mover', 'movimento'],
  medo: ['pavor'], assustado: ['pavor'], louco: ['trauma'], loucura: ['trauma'], enlouquecer: ['trauma'], ferimento: ['lesao'], machucado: ['lesao'], ferido: ['lesao'],
  critico: ['sucesso critico', 'falha critica'], ajudar: ['ajuda', 'ajudar'], ajudo: ['ajuda', 'ajudar'], descansar: ['descanso', 'interludio'], descanso: ['interludio'], dormir: ['descanso', 'interludio'],
  inventario: ['carga', 'espacos'], peso: ['carga', 'espacos'], carregar: ['carga', 'espacos'], mochila: ['carga', 'espacos'], defesa: ['defender', 'armadura', 'cobertura'], defender: ['reacao', 'cobertura'],
  desviar: ['esquivar', 'cobertura'], iniciativa: ['fases do combate', 'sequencia'], turno: ['fases do combate', 'rodada'], vantagem: ['aumento de passo', 'dado bonus'], desvantagem: ['reducao de passo'],
  dificuldade: ['dt'], upar: ['nivel', 'progressao'], evoluir: ['nivel', 'progressao'], classe: ['perfil', 'vocacao'], distancia: ['alcance'], longe: ['alcance'], porta: ['arrombar', 'destrancar', 'acesso'], fechadura: ['destrancar'],
  pista: ['investigacao', 'investigar'], pistas: ['investigacao', 'investigar'], ra: ['rolagem alta'], rb: ['rolagem baixa'], pa: ['pontuacao acumulada'], mp: ['meta de pontos'], rd: ['reducao de dano'],
}

// Expressões inteiras que as palavras soltas não pegam.
const EXPRESSOES: [RegExp, string][] = [
  [/\b(0|zero|zerei|zerar|zerado|zerou)( de)?( pv| vida)?\b(?! *pd)/, 'lesao ferimentos'],
  [/\b(recuper\w*|ganh\w*|volt\w*)( \w+)? (pd|determinacao|sanidade)\b/, 'descanso pd'],
  [/\b(o que e|significa) (a |o )?ra\b|^ra$/, 'rolagem alta caracteristicas dano'],
  [/\b(o que e|significa) (a |o )?rb\b|^rb$/, 'rolagem baixa'],
  [/\b(passar|subir|sobe|passo|subo) de nivel\b/, 'nivel ganhando'],
]

const raiz = (p: string) => (p.length > 5 ? p.replace(/(coes|cao|oes|ndo|dos|das|do|da|ar|er|ir|es|as|os|s|a|o|e)$/, '') : p.length > 3 ? p.replace(/s$/, '') : p)

export function termosDaPergunta(pergunta: string): { palavra: string; formas: string[] }[] {
  const limpa = semAcento(pergunta).replace(/[^a-z0-9+ ]/g, ' ').trim()
  const expressao = EXPRESSOES.find(([re]) => re.test(limpa))?.[1]
  const palavras = (expressao ?? semAcento(pergunta)).replace(/[^a-z0-9+ ]/g, ' ').split(/\s+/).filter((p) => p && !VAZIAS.has(p))
  return [...new Set(palavras)].map((palavra) => ({ palavra, formas: [raiz(palavra), ...(SINONIMOS[palavra] ?? [])] }))
}

// Cada parágrafo que começa com um termo em negrito é um verbete ("**Agarrar.** Você…"). O que vem
// sem termo gruda no anterior, e a tabela fica inteira.
export function verbetes(r: Regra): { verbete: string | null; texto: string }[] {
  const lista: { verbete: string | null; linhas: string[] }[] = []
  for (const linha of r.texto.split('\n')) {
    const m = /^(?:- )?\*\*(.+?)[.:]?\*\*/.exec(linha)
    const sub = linha.startsWith('§') ? linha.slice(1) : null
    if (sub || (m && m[1].length <= 60)) lista.push({ verbete: sub ?? m![1], linhas: [linha] })
    else if (lista.length) lista[lista.length - 1].linhas.push(linha)
    else lista.push({ verbete: null, linhas: [linha] })
  }
  return lista.map((v) => ({ verbete: v.verbete, texto: v.linhas.join('\n') }))
}

const acha = (texto: string, forma: string) => {
  // No começo de uma palavra: "ra" não pode achar "rapidez" (siglas valem inteiras).
  const re = forma.length <= 2 ? new RegExp(`(^|[^a-z0-9])${forma}($|[^a-z0-9])`) : new RegExp(`(^|[^a-z0-9])${forma}`)
  return re.test(texto)
}

export function buscarRegras(regras: Regra[], pergunta: string, maximo = 30): Trecho[] {
  const termos = termosDaPergunta(pergunta)
  if (!termos.length) return []
  const frase = semAcento(pergunta).replace(/[^a-z0-9 ]/g, ' ').trim()
  const achados: Trecho[] = []
  for (const regra of regras) {
    const titulo = semAcento(regra.titulo)
    const partes = verbetes(regra)
    for (const { verbete, texto } of partes) {
      const nome = semAcento(verbete ?? '')
      const corpo = semAcento(texto)
      let pontos = 0
      let batidos = 0
      for (const { formas } of termos) {
        let melhor = 0
        formas.forEach((f, i) => {
          const peso = i === 0 ? 1 : 0.7 // a palavra da pessoa vale mais que o sinônimo
          if (nome && acha(nome, f)) melhor = Math.max(melhor, 12 * peso)
          if (acha(titulo, f)) melhor = Math.max(melhor, 9 * peso)
          if (acha(corpo, f)) melhor = Math.max(melhor, 3 * peso)
        })
        if (melhor) batidos++
        pontos += melhor
      }
      if (!batidos) continue
      pontos *= batidos / termos.length
      if (nome && nome === frase) pontos += 20
      if (titulo === frase) pontos += partes[0].texto === texto ? 22 : 10
      if (/^exemplo/.test(nome)) pontos *= 0.4
      if (corpo.length > 1800) pontos *= 0.85
      achados.push({ regra, verbete, texto, pontos })
    }
  }
  return achados.sort((a, b) => b.pontos - a.pontos).slice(0, maximo)
}
