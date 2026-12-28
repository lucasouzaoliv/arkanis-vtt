// Efeitos 3D das ações (pedido da Millie, 28/12): qual animação cada arma, item e ritual tem.
// Só regras puras aqui; o desenho fica em receitas.ts e o motor em motor.ts.
import type { Mensagem } from '../chat'
import type { Alvo } from '../mira'
import { armaDoRotulo, ehSomDeArma, type SomDeArma } from '../../../lib/somDasArmas'

const sem = (t: string | null | undefined) => (t ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim()

export const EFEITOS_DE_ARMA = [
  'pistola', 'revolver', 'escopeta', 'rajada', 'fuzil', 'preciso', 'foguete', 'granadeira', 'chamas', 'gelo', 'fuzil-raio', 'taser',
  'prego', 'dardo', 'sinalizador', 'flecha', 'virote', 'pedra', 'shuriken',
  'espada', 'katana', 'montante', 'florete', 'faca', 'machado', 'marreta', 'maca', 'bastao', 'corrente', 'lanca', 'foice', 'motosserra',
  'serra-lodo', 'soco', 'coronhada', 'garra', 'mordida', 'tentaculo',
  'golpe-sangue', 'golpe-morte', 'golpe-conhecimento', 'golpe-energia', 'golpe-medo', 'golpe-mental', 'golpe-quimico',
] as const
export type EfeitoDeArma = (typeof EFEITOS_DE_ARMA)[number]

// Ordem importa: o mais específico primeiro.
const ARMA_POR_NOME: [RegExp, EfeitoDeArma][] = [
  [/desarmad|soco|chute|soqueira|punho|pancada/, 'soco'],
  [/coronhada/, 'coronhada'],
  [/lanca-?\s?raio/, 'fuzil-raio'],
  [/lanca-?\s?nitrogenio/, 'gelo'],
  [/lanca-?\s?chamas/, 'chamas'],
  [/lancador de granada/, 'granadeira'],
  [/bazuca|foguete|missil/, 'foguete'],
  [/lamina corta-?\s?serra/, 'serra-lodo'],
  [/motosserra/, 'motosserra'],
  [/taser/, 'taser'],
  [/pregador/, 'prego'],
  [/dardo/, 'dardo'],
  [/sinalizador/, 'sinalizador'],
  [/espingarda|escopeta|shotgun|cano duplo/, 'escopeta'],
  [/submetralhadora|metralhadora|\bsmg\b|\buzi\b/, 'rajada'],
  [/fuzil de precisao|sniper|\bdmr\b|marksman|fuzil de caca/, 'preciso'],
  [/fuzil|rifle|\bm4\b|\bak\b|\bak-?47/, 'fuzil'],
  [/revolver/, 'revolver'],
  [/pistola|glock/, 'pistola'],
  [/besta\b|balestra/, 'virote'],
  [/\barco\b|flecha/, 'flecha'],
  [/estilingue|pedra/, 'pedra'],
  [/shuriken|kunai/, 'shuriken'],
  [/katana/, 'katana'],
  [/montante/, 'montante'],
  [/florete/, 'florete'],
  [/gadanho|foice/, 'foice'],
  [/garra|gancho|unha|apanhar os culpados/, 'garra'],
  [/mordida|morder|presas|dentada|devorar|bocarra/, 'mordida'],
  [/tentaculo|chicotada|cauda|lingua/, 'tentaculo'],
  [/faca|facao|punhal|adaga|canivete|estilete|navalha|bisturi|baioneta|sai\b|tanto\b/, 'faca'],
  [/machad|\bacha\b|picareta/, 'machado'],
  [/marreta|martelo/, 'marreta'],
  [/\bmaca\b/, 'maca'],
  [/corrente|nunchaku|chicote/, 'corrente'],
  [/bastao|cajado|cassetete|pe de cabra|improvisad|\bpa\b|taco|\bvaras?\b/, 'bastao'],
  [/\blanca\b|tridente|arpao/, 'lanca'],
  [/espada|machete|sabre|lamina/, 'espada'],
]

const ARMA_POR_DANO: [RegExp, EfeitoDeArma][] = [
  [/^b$|balistic/, 'pistola'],
  [/sangue/, 'golpe-sangue'],
  [/morte/, 'golpe-morte'],
  [/conhecimento/, 'golpe-conhecimento'],
  [/energia|eletric/, 'golpe-energia'],
  [/medo/, 'golpe-medo'],
  [/mental/, 'golpe-mental'],
  [/quimic|veneno|acido/, 'golpe-quimico'],
  [/fogo/, 'chamas'],
  [/frio|gelo/, 'gelo'],
  [/^c$|corte/, 'espada'],
  [/^p$|perfura/, 'lanca'],
  [/^i$|impacto/, 'soco'],
]

// O som escolhido pela ficha diz de que arma o ataque veio ("Slash 💔" que é um punhal).
const ARMA_PELO_SOM: Record<SomDeArma, EfeitoDeArma> = {
  katana: 'katana', espada: 'espada', faca: 'faca', machado: 'machado', arco: 'flecha', pistola: 'pistola', revolver: 'revolver',
  escopeta: 'escopeta', 'escopeta-estrondosa': 'escopeta', fuzil: 'fuzil', submetralhadora: 'rajada', metralhadora: 'rajada', sniper: 'preciso', 'lanca-chamas': 'chamas',
}

export function efeitoDaArma(nome: string | null | undefined, tipoDano?: string | null, som?: string | null): EfeitoDeArma {
  const n = sem(nome)
  for (const [re, e] of ARMA_POR_NOME) if (re.test(n)) return e
  if (ehSomDeArma(som)) return ARMA_PELO_SOM[som]
  const d = sem(tipoDano)
  for (const [re, e] of ARMA_POR_DANO) if (re.test(d)) return e
  return 'soco'
}

// ---- Itens ----
export const EFEITOS_DE_ITEM = [
  'spray-cura', 'injecao', 'adrenalina', 'comprimido', 'desfibrilador', 'comida', 'bebida', 'sedativo',
  'dinamite', 'explosivo', 'fragmentacao', 'atordoamento', 'fumaca', 'lacrimogeneo', 'sonifero', 'pem', 'tinta', 'incendiaria', 'mina', 'galao',
  'estrepes', 'dardo', 'sinalizador', 'pimenta', 'taser', 'isqueiro', 'lanterna', 'amuleto', 'arpeu', 'algemas', 'drone', 'carta', 'ligacao',
  'amarras', 'catalisador', 'lodo', 'pulso', 'esquife', 'gota', 'rubra', 'sal', 'vela', 'cranio', 'gaiola', 'flash', 'coelho', 'carretel', 'cura-generica',
] as const
export type EfeitoDeItem = (typeof EFEITOS_DE_ITEM)[number]

const ITEM_POR_NOME: [RegExp, EfeitoDeItem][] = [
  [/cicatrizante|spray de cura|spray medic/, 'spray-cura'],
  [/adrenalina/, 'adrenalina'],
  [/sedativo|tranquilizante/, 'sedativo'],
  [/kit de reanimacao|desfibrilador/, 'desfibrilador'],
  [/coagulante|antidoto|aplicador de medicamento|seringa|injec|morfina/, 'injecao'],
  [/anti-?\s?inflamatorio|antibiotico|antiemetico|anti-?\s?histaminico|antitermico|broncodilatador|comprimido|remedio|medicamento/, 'comprimido'],
  [/alimento|pacoca|comida|lanche|barrinha|marmita/, 'comida'],
  [/bloody mary|bebida|cafe\b|energetico/, 'bebida'],
  [/dinamite/, 'dinamite'],
  [/explosivo plastico|\bc4\b/, 'explosivo'],
  [/atordoamento|flashbang/, 'atordoamento'],
  [/granada de fumaca/, 'fumaca'],
  [/lacrimogeneo/, 'lacrimogeneo'],
  [/sonifero/, 'sonifero'],
  [/granada de pem|\bpem\b/, 'pem'],
  [/granada de tinta/, 'tinta'],
  [/incendiaria|molotov/, 'incendiaria'],
  [/fragmentacao|granada/, 'fragmentacao'],
  [/\bmina\b/, 'mina'],
  [/galao vermelho/, 'galao'],
  [/estrepes|faixa de pregos/, 'estrepes'],
  [/pistola de dardos/, 'dardo'],
  [/sinalizadora/, 'sinalizador'],
  [/spray de pimenta/, 'pimenta'],
  [/taser/, 'taser'],
  [/isqueiro/, 'isqueiro'],
  [/lanterna/, 'lanterna'],
  [/amuleto sagrado|crucifixo/, 'amuleto'],
  [/arpeu/, 'arpeu'],
  [/algemas/, 'algemas'],
  [/drone/, 'drone'],
  [/valete da salvacao/, 'carta'],
  [/ligacao direta infernal/, 'ligacao'],
  [/amarras/, 'amarras'],
  [/catalisador/, 'catalisador'],
  [/cilindro com lodo/, 'lodo'],
  [/emissor de pulsos/, 'pulso'],
  [/esquife de lodo/, 'esquife'],
  [/gota carmesim/, 'gota'],
  [/\brubra\b/, 'rubra'],
  [/sal dourado/, 'sal'],
  [/vela do desespero/, 'vela'],
  [/cranio dominador/, 'cranio'],
  [/gaiola do corvo/, 'gaiola'],
  [/camera de aura/, 'flash'],
  [/pe de coelho/, 'coelho'],
  [/carretel espectral/, 'carretel'],
]

export function efeitoDoItem(nome: string | null | undefined): EfeitoDeItem | null {
  const n = sem(nome)
  for (const [re, e] of ITEM_POR_NOME) if (re.test(n)) return e
  return null
}

// Itens que acabam ao usar (o texto deles diz que são arremessados, detonados ou consumidos).
export function gastaAoUsar(nome: string | null | undefined): boolean {
  const e = efeitoDoItem(nome)
  return !!e && ['spray-cura', 'injecao', 'adrenalina', 'comprimido', 'comida', 'bebida', 'sedativo', 'dinamite', 'explosivo', 'fragmentacao', 'atordoamento',
    'fumaca', 'lacrimogeneo', 'sonifero', 'pem', 'tinta', 'incendiaria', 'mina', 'galao', 'carta', 'gota', 'rubra'].includes(e)
    && !/aplicador de medicamento/.test(sem(nome))
}

// ---- Rituais: cada um tem a sua cena, pelo nome e pela descrição ----
export const RITUAIS = [
  // Conhecimento
  'compreensao paranormal', 'desfazer sinapses', 'enfeiticar', 'hesitacao forcada', 'ouvir os sussurros', 'perturbacao', 'tecer ilusao', 'terceiro olho',
  'aprimorar mente', 'aurora da verdade', 'deteccao de ameacas', 'esconder dos olhos', 'invadir mente', 'labirinto mental', 'localizacao',
  'alterar memoria', 'contato paranormal', 'mergulho mental', 'relembrar fragmento', 'videncia', 'controle mental', 'inexistir', 'possessao', 'pronunciar sigilo',
  // Energia
  'amaldicoar tecnologia', 'coincidencia forcada', 'eletrocussao', 'embaralhar', 'luz', 'overclock', 'polarizacao caotica', 'backup', 'chamas do caos',
  'contencao fantasmagorica', 'dissonancia acustica', 'rajada caotica', 'sopro do caos', 'tela de ruido', 'tremeluzir', 'convocacao instantanea', 'milagre ionizante',
  'mutar', 'salto fantasma', 'transfigurar agua', 'transfigurar terra', 'alterar destino', 'deflagracao de energia', 'teletransporte',
  // Medo
  'cineraria', 'protecao contra rituais', 'rejeitar nevoa', 'dissipar ritual', 'canalizar o medo', 'conhecendo o medo', 'lamina do medo', 'medo tangivel', 'presenca do medo',
  // Morte
  'apagar as luzes', 'cicatrizacao', 'consumir manancial', 'decadencia', 'definhar', 'espirais da perdicao', 'nuvem de cinzas', 'capturar momento',
  'desacelerar impacto', 'eco espiral', 'lingua morta', 'miasma entropico', 'paradoxo', 'velocidade mortal', 'ancora temporal', 'fedor putrido', 'poeira da podridao',
  'tentaculos de lodo', 'zerar entropia', 'convocar o algoz', 'distorcao temporal', 'fim inevitavel', 'singularidade temporal',
  // Sangue
  'arma atroz', 'armadura de sangue', 'corpo adaptado', 'distorcer aparencia', 'esfolar', 'fortalecimento sensorial', 'odio incontrolavel', 'aprimorar fisico',
  'descarnar', 'flagelo de sangue', 'hemofagia', 'mapa sanguineo', 'passagem de conhecimento', 'sede de adrenalina', 'transfusao vital', 'vampirismo', 'ferver sangue',
  'forma monstruosa', 'odor da cacada', 'purgatorio', 'vomitar pestes', 'capturar o coracao', 'involucro de carne', 'martirio de sangue', 'vinculo de sangue',
  // Varia (o elemento é escolhido)
  'amaldicoar arma',
] as const
export type RitualConhecido = (typeof RITUAIS)[number]
export type Elemento = 'sangue' | 'morte' | 'conhecimento' | 'energia' | 'medo'

export function elementoDe(texto: string | null | undefined): Elemento {
  const e = sem(texto)
  return e === 'sangue' || e === 'morte' || e === 'conhecimento' || e === 'energia' ? e : 'medo'
}

const LISTA_DE_RITUAIS = new Set<string>(RITUAIS)
// "TecerIlusão" (como está no banco) e "Tecer Ilusão" são o mesmo.
export function ritualConhecido(nome: string | null | undefined): RitualConhecido | null {
  const n = sem((nome ?? '').replace(/([a-zà-ú])([A-Z])/g, '$1 $2')).replace(/\s+/g, ' ')
  if (LISTA_DE_RITUAIS.has(n)) return n as RitualConhecido
  // Nomes que as fichas antigas usam.
  if (n === 'eletrocucao') return 'eletrocussao'
  return null
}

// Ritual criado pela mesa: pela descrição do nome cai numa destas; sem pista, o padrão do elemento.
export type JeitoDoRitual = 'ataque' | 'cura' | 'protecao' | 'mente' | 'area' | 'melhoria'
export function jeitoDoRitual(nome: string | null | undefined, temDano: boolean): JeitoDoRitual {
  const n = sem(nome)
  if (/cura|cicatriz|regener|restaur|milagre/.test(n)) return 'cura'
  if (/escudo|armadura|protec|barreira|manto|carapaca/.test(n)) return 'protecao'
  if (/nuvem|nevoa|explos|chuva|tempestade|campo|onda/.test(n)) return 'area'
  if (temDano) return 'ataque'
  if (/mente|mental|sonho|memoria|sussurro|olho|visao|control/.test(n)) return 'mente'
  return 'melhoria'
}

// ---- O que cada mensagem do chat dispara ----
export type Disparo =
  | { tipo: 'arma'; efeito: EfeitoDeArma; som: { nome: string; dano: string | null; som: string | null }; erros: string[]; critico: boolean }
  | { tipo: 'dano'; danos: string[]; critico: boolean; atingidos: string[] }
  | { tipo: 'item'; efeito: EfeitoDeItem }
  | { tipo: 'ritual'; nome: string; ritual: RitualConhecido | null; elemento: Elemento; jeito: JeitoDoRitual }

export type AcaoNaMesa = {
  chave: string
  origem: { character_id?: string | null; actor_id?: string | null }
  alvos: string[]
  disparo: Disparo
}

// Quem fez e em quem: vai junto com a rolagem do ritual e do item (28/12).
export type EfeitoDaRolagem = {
  tipo: 'ritual' | 'item' | 'arma'
  nome: string
  elemento?: string | null
  alvos: Alvo[]
  // Ataque do Ordem 2, que já sai resolvido: o tipo de dano, se errou e se foi crítico.
  dano?: string | null
  errou?: boolean
  critico?: boolean
  // Ameaça que rolou (o jogador vai pelo personagem da mensagem).
  origem?: { actor_id: string }
}

const nomeDaFonte = (fonte: string) => {
  const m = /^o (ritual|item)\s+(.+)$/i.exec(fonte.trim())
  return m ? { tipo: m[1].toLowerCase() as 'ritual' | 'item', nome: m[2].replace(/\s*\((discente|verdadeiro)\)\s*$/i, '') } : { tipo: 'item' as const, nome: fonte }
}

// Tudo que a mensagem dispara até agora; cada pedaço com uma chave, pra tocar uma vez só.
export function acoesDaMensagem(m: Mensagem): AcaoNaMesa[] {
  const lista: AcaoNaMesa[] = []
  const a = m.acao
  if (a?.tipo === 'ataque') {
    const origem = { character_id: a.origem?.character_id ?? m.character_id, actor_id: a.origem?.actor_id ?? null }
    const alvos = a.alvos.map((x) => x.token_id)
    const { ataque, dano } = a.estado
    if (ataque) {
      const tipoDano = a.ataque.partes[0]?.tipo ?? null
      lista.push({
        chave: `${m.id}:arma`, origem, alvos,
        disparo: {
          tipo: 'arma', efeito: efeitoDaArma(a.ataque.nome, tipoDano, a.ataque.som), som: { nome: a.ataque.nome, dano: tipoDano, som: a.ataque.som ?? null },
          erros: alvos.filter((t) => ataque.acertos[t] === false), critico: ataque.critico,
        },
      })
      if (dano) {
        const danos = [...new Set(dano.partes.map((p) => sem(p.elemento && !p.tipo ? p.elemento : p.tipo)).filter(Boolean))]
        lista.push({ chave: `${m.id}:dano`, origem, alvos, disparo: { tipo: 'dano', danos, critico: dano.critico, atingidos: alvos.filter((t) => ataque.acertos[t] !== false) } })
      }
    }
  } else if (a?.tipo === 'cura') {
    if (a.estado.cura) {
      const f = nomeDaFonte(a.fonte)
      const origem = { character_id: m.character_id, actor_id: null }
      const disparo: Disparo = f.tipo === 'ritual'
        ? { tipo: 'ritual', nome: f.nome, ritual: ritualConhecido(f.nome), elemento: elementoDe(a.elemento), jeito: 'cura' }
        : { tipo: 'item', efeito: efeitoDoItem(f.nome) ?? 'cura-generica' }
      lista.push({ chave: `${m.id}:cura`, origem, alvos: a.alvos.map((x) => x.token_id), disparo })
    }
  } else if (m.rolagem) {
    const r = m.rolagem
    const origem = { character_id: m.character_id, actor_id: r.efeito?.origem?.actor_id ?? null }
    const alvos = (r.efeito?.alvos ?? []).map((x) => x.token_id)
    const nome = r.efeito?.nome ?? r.ritual?.nome ?? ''
    if (r.efeito?.tipo === 'item') {
      const efeito = efeitoDoItem(nome)
      if (efeito) lista.push({ chave: `${m.id}:item`, origem, alvos, disparo: { tipo: 'item', efeito } })
    } else if (r.efeito?.tipo === 'arma') {
      const { dano = null, errou = false, critico = false } = r.efeito
      lista.push({ chave: `${m.id}:arma`, origem, alvos, disparo: { tipo: 'arma', efeito: efeitoDaArma(nome, dano, r.som), som: { nome, dano, som: r.som ?? null }, erros: errou ? alvos : [], critico } })
      if (dano && !errou && alvos.length) lista.push({ chave: `${m.id}:dano`, origem, alvos, disparo: { tipo: 'dano', danos: [sem(dano)], critico, atingidos: alvos } })
    } else if (r.ritual || r.efeito?.tipo === 'ritual') {
      const elemento = elementoDe(r.efeito?.elemento ?? r.ritual?.elemento)
      lista.push({ chave: `${m.id}:ritual`, origem, alvos, disparo: { tipo: 'ritual', nome, ritual: ritualConhecido(nome), elemento, jeito: jeitoDoRitual(nome, !!r.dice?.length) } })
    } else {
      // Ataque sem alvo marcado: sai pra frente do token.
      const arma = armaDoRotulo(r.label)
      if (arma && r.dice?.length) {
        lista.push({ chave: `${m.id}:arma`, origem, alvos: [], disparo: { tipo: 'arma', efeito: efeitoDaArma(arma, null, r.som), som: { nome: arma, dano: null, som: r.som ?? null }, erros: [], critico: /cr[ií]tico!/i.test(r.label) } })
      }
    }
  }
  return lista
}
