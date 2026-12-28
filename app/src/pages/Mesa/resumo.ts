import { ehPrivada, textoPuro, type Mensagem } from './chat'

// Resumo da sessão (pedido da Millie, 28/12): a história que o mestre escreve, com imagens, e os
// destaques que saem sozinhos das rolagens do chat. Aqui ficam só as contas; quem toca é o ReprodutorResumo.

export type Enquadre = 'auto' | 'cheia' | 'lado'
export type QuadroHistoria = { id: string; tipo: 'historia'; texto: string; imagem: string | null; enquadre: Enquadre }
export type QuadroPremio = { id: string; tipo: 'premio'; premio: string; titulo: string; nome: string; foto: string | null; valor: number; unidade: string; detalhe: string; ruim?: boolean }
export type QuadroNumeros = { id: string; tipo: 'numeros'; titulo: string; itens: { rotulo: string; valor: number }[] }
export type Quadro = QuadroHistoria | QuadroPremio | QuadroNumeros
export type Musica = { nome: string; url: string }

export type Resumo = {
  id: string
  campaign_id: string
  titulo: string
  sessao_inicio: string | null
  sessao_fim: string | null
  quadros: Quadro[]
  musica: Musica | null
  publicado: boolean
  created_at: string
}

const novoId = () => crypto.randomUUID()

// ---- História ----

export const quadroDeHistoria = (texto = '', imagem: string | null = null): QuadroHistoria => ({ id: novoId(), tipo: 'historia', texto, imagem, enquadre: 'auto' })

// Cada parágrafo (linha em branco entre eles) vira uma cena.
export const cenasDoTexto = (texto: string): QuadroHistoria[] =>
  texto.replace(/\r/g, '').split(/\n\s*\n/).map((t) => t.trim()).filter(Boolean).map((t) => quadroDeHistoria(t))

export const palavras = (t: string) => t.trim().split(/\s+/).filter(Boolean).length

// Segundos de cada quadro na tela: o tempo de ler com calma.
export function duracaoDoQuadro(q: Quadro): number {
  if (q.tipo === 'premio') return 6.5
  if (q.tipo === 'numeros') return 7.5
  return Math.min(45, Math.max(5, 2.8 + palavras(q.texto) * 0.42))
}

export const capaDoResumo = (r: Pick<Resumo, 'quadros'>): string | null =>
  r.quadros.map((q) => (q.tipo === 'historia' ? q.imagem : null)).find(Boolean) ?? null

// ---- Sessões ----

export type Sessao = { inicio: string; fim: string; mensagens: number }

// O chat não marca onde a sessão começa: mais de 5 horas de silêncio separa uma da outra. Mais nova primeiro.
export function sessoesDoChat(datas: string[], horasDeSilencio = 5): Sessao[] {
  const saida: Sessao[] = []
  for (const d of [...datas].sort((a, b) => Date.parse(a) - Date.parse(b))) {
    const atual = saida[saida.length - 1]
    if (atual && Date.parse(d) - Date.parse(atual.fim) <= horasDeSilencio * 3600_000) {
      atual.fim = d
      atual.mensagens++
    } else saida.push({ inicio: d, fim: d, mensagens: 1 })
  }
  return saida.reverse()
}

export function rotuloDaSessao(s: Pick<Sessao, 'inicio' | 'fim'>): string {
  const i = new Date(s.inicio)
  const f = new Date(s.fim)
  const hora = (d: Date) => d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
  return `${i.toLocaleDateString('pt-BR')}, ${hora(i)}${s.fim === s.inicio ? '' : ` às ${hora(f)}`}`
}

// ---- Destaques ----

export type MensagemDoResumo = Pick<Mensagem, 'user_id' | 'modo' | 'autor_nome' | 'autor_foto' | 'conteudo' | 'rolagem' | 'acao' | 'revelada'>
export type PessoaDoResumo = { userId: string; nome: string; foto: string | null }

type Teste = { natural: number; total: number; critico: boolean; rotulo: string }
type Placar = PessoaDoResumo & { chave: string; testes: Teste[]; danos: { total: number; rotulo: string }[]; curas: number[]; falas: number }

const limpar = (rotulo: string) => rotulo.replace(/\s*\(crítico!\)/i, '').replace(/^(Teste de |Teste: |Ataque: |Dano Crítico: |Dano: )/i, '').trim()

function lerMensagem(m: MensagemDoResumo, p: Placar) {
  const r = m.rolagem
  if (r && !r.sem_rolagem) {
    const d20 = (r.dice ?? []).filter((d) => d.sides === 20 && !d.discarded).map((d) => d.value)
    const ehDano = /\bdano\b/i.test(r.label)
    if (ehDano) p.danos.push({ total: r.total, rotulo: limpar(r.label) })
    else if (/\bcura/i.test(r.label)) p.curas.push(r.total)
    // Teste: um d20 mantido (repetido quando dois deram o mesmo número).
    else if (d20.length && new Set(d20).size === 1) p.testes.push({ natural: d20[0], total: r.total, critico: d20[0] === 20 || /crítico!/i.test(r.label), rotulo: limpar(r.label) })
  }
  const a = m.acao
  if (a?.tipo === 'ataque') {
    const t = a.estado.ataque
    if (t) p.testes.push({ natural: t.kept, total: t.total, critico: t.critico || t.kept === 20, rotulo: limpar(a.ataque.nome) })
    if (a.estado.dano) p.danos.push({ total: a.estado.dano.total, rotulo: limpar(a.ataque.nome) })
  } else if (a?.tipo === 'cura') {
    const t = a.estado.teste
    if (t) p.testes.push({ natural: t.kept, total: t.total, critico: t.kept === 20, rotulo: a.teste?.nome ?? a.fonte })
    if (a.estado.cura) p.curas.push(a.estado.cura.total)
  } else if (a?.tipo === 'interacao' && a.teste) {
    p.testes.push({ natural: a.teste.kept, total: a.teste.total, critico: a.teste.kept === 20, rotulo: a.teste.nome })
  }
  if (!r && !a && m.conteudo && textoPuro(m.conteudo)) p.falas++
}

const soma = (l: number[]) => l.reduce((s, x) => s + x, 0)
const juntar = (nomes: string[]) => (nomes.length < 2 ? nomes.join('') : `${nomes.slice(0, -1).join(', ')} e ${nomes[nomes.length - 1]}`)
const plural = (n: number, um: string, muitos: string) => (n === 1 ? um : muitos)

// Só entra o que todo mundo viu: rolagem escondida do mestre não vira spoiler no resumo.
export function destaquesDaSessao(mensagens: MensagemDoResumo[], mestreId: string, pessoas: PessoaDoResumo[]): Quadro[] {
  const placares = new Map<string, Placar>()
  for (const m of mensagens) {
    if (ehPrivada(m)) continue
    const conhecida = pessoas.find((p) => p.userId === m.user_id)
    // O mestre fala por muita gente (ameaças, NPCs): cada nome conta separado.
    const chave = m.user_id === mestreId ? `mestre:${m.autor_nome}` : m.user_id
    let p = placares.get(chave)
    if (!p) {
      p = { userId: m.user_id, chave, nome: (m.user_id !== mestreId && conhecida?.nome) || m.autor_nome, foto: (m.user_id !== mestreId && conhecida?.foto) || m.autor_foto, testes: [], danos: [], curas: [], falas: 0 }
      placares.set(chave, p)
    }
    lerMensagem(m, p)
  }
  const todos = [...placares.values()]
  const rolou = (p: Placar) => p.testes.length + p.danos.length + p.curas.length
  const dosJogadores = todos.filter((p) => p.userId !== mestreId)
  // Mesa de teste, só com o mestre rolando: vale pra quem ele rolou.
  const agentes = dosJogadores.some(rolou) ? dosJogadores : todos
  const ameacas = dosJogadores.some(rolou) ? todos.filter((p) => p.userId === mestreId) : []
  if (!todos.some(rolou)) return []

  const premios: Quadro[] = []
  const premiar = (premio: string, titulo: string, donos: Placar[], valor: number, unidade: string, detalhe: string, ruim?: boolean) =>
    premios.push({ id: novoId(), tipo: 'premio', premio, titulo, nome: juntar(donos.slice(0, 3).map((d) => d.nome)), foto: donos.find((d) => d.foto)?.foto ?? null, valor, unidade, detalhe, ...(ruim ? { ruim } : {}) })
  const campeoes = (medir: (p: Placar) => number, minimo: number): [Placar[], number] => {
    const topo = Math.max(0, ...agentes.map(medir))
    return topo >= minimo ? [agentes.filter((p) => medir(p) === topo), topo] : [[], 0]
  }

  const testes = agentes.flatMap((p) => p.testes.map((t) => ({ p, t })))
  const danos = agentes.flatMap((p) => p.danos.map((d) => ({ p, d })))

  if (testes.length) {
    const { p, t } = testes.reduce((a, b) => (b.t.total > a.t.total || (b.t.total === a.t.total && b.t.natural > a.t.natural) ? b : a))
    premiar('melhor', 'A melhor rolada', [p], t.total, `em ${t.rotulo}`, `Com ${t.natural} no dado.`)
  }
  const [criticos, nCriticos] = campeoes((p) => p.testes.filter((t) => t.critico).length, 1)
  if (criticos.length) premiar('criticos', 'Quem mais critou', criticos, nCriticos, plural(nCriticos, 'crítico', 'críticos'), 'Contando ataques críticos e 20 no dado.')
  if (danos.length) {
    const { p, d } = danos.reduce((a, b) => (b.d.total > a.d.total ? b : a))
    premiar('golpe', 'O golpe mais forte', [p], d.total, 'de dano', d.rotulo && `Com ${d.rotulo}.`)
  }
  const [fortes, nDano] = campeoes((p) => soma(p.danos.map((d) => d.total)), 1)
  if (fortes.length && danos.length > 1) premiar('dano', 'Quem mais causou dano', fortes, nDano, 'de dano na sessão', '')
  const [medicos, nCura] = campeoes((p) => soma(p.curas), 1)
  if (medicos.length) premiar('cura', 'Quem segurou o grupo de pé', medicos, nCura, 'pontos curados', '')
  if (testes.length > 1) {
    const { p, t } = testes.reduce((a, b) => (b.t.total < a.t.total || (b.t.total === a.t.total && b.t.natural < a.t.natural) ? b : a))
    premiar('pior', 'A pior rolada', [p], t.total, `em ${t.rotulo}`, `Com ${t.natural} no dado.`, true)
  }
  const [azarados, nBaixos] = campeoes((p) => p.testes.filter((t) => t.natural <= 5).length, 2)
  if (azarados.length) {
    const uns = soma(azarados.map((p) => p.testes.filter((t) => t.natural === 1).length))
    premiar('azar', 'Quem mais tirou baixo', azarados, nBaixos, 'dados de 5 pra baixo', uns ? `${uns} ${plural(uns, 'deles foi', 'deles foram')} 1.` : '', true)
  }
  const cruel = ameacas.flatMap((p) => p.danos.map((d) => ({ p, d }))).sort((a, b) => b.d.total - a.d.total)[0]
  if (cruel) premiar('ameaca', 'O golpe mais cruel que vocês levaram', [cruel.p], cruel.d.total, 'de dano', cruel.d.rotulo && `Com ${cruel.d.rotulo}.`, true)
  const [falantes, nFalas] = campeoes((p) => p.falas, 5)
  if (falantes.length) premiar('falas', 'Quem mais falou no chat', falantes, nFalas, 'mensagens', '')

  const itens = [
    { rotulo: 'rolagens', valor: soma(todos.map(rolou)) },
    { rotulo: 'críticos', valor: soma(todos.map((p) => p.testes.filter((t) => t.critico).length)) },
    { rotulo: 'vezes 1 no dado', valor: soma(todos.map((p) => p.testes.filter((t) => t.natural === 1).length)) },
    { rotulo: 'de dano rolado', valor: soma(todos.flatMap((p) => p.danos.map((d) => d.total))) },
    { rotulo: 'pontos curados', valor: soma(todos.flatMap((p) => p.curas)) },
  ].filter((i, n) => n === 0 || i.valor > 0)
  return [...premios, { id: novoId(), tipo: 'numeros', titulo: 'A sessão em números', itens }]
}

// Puxar de novo troca só os destaques: a história fica onde está, e eles entram no lugar dos antigos.
export function comDestaques(quadros: Quadro[], novos: Quadro[]): Quadro[] {
  const primeiro = quadros.findIndex((q) => q.tipo !== 'historia')
  const historia = quadros.filter((q) => q.tipo === 'historia')
  const lugar = primeiro < 0 ? historia.length : quadros.slice(0, primeiro).length
  return [...historia.slice(0, lugar), ...novos, ...historia.slice(lugar)]
}
