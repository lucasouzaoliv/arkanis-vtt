import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import {
  faArrowDownWideShort, faArrowUpWideShort, faBullseye, faCopy, faCrosshairs, faLayerGroup, faLock, faLockOpen, faObjectGroup,
  faObjectUngroup, faNoteSticky, faFileLines, faPaste, faLightbulb, faEye, faBriefcase, faHandPointer, faHandHolding, faSquarePlus, faIdCard, faImages, faBolt, faRotateLeft, faRotateRight, faShieldHalved, faSlidersH, faTowerBroadcast, faTrash, faUpDown, faLeftRight, faUserGear, faPenToSquare, faSun, faFire,
} from '@fortawesome/free-solid-svg-icons'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import EfeitoClimatico from './EfeitoClimatico'
import SetaDoSorteio from './SetaDoSorteio'
import NevoaNaTela from './NevoaNaTela'
import MenuContexto, { type ItemMenu } from './MenuContexto'
import AcoesNoPalco from './efeitos/AcoesNoPalco'
import type { Mensagem } from './chat'
import { itensDeImagem, useMostrarImagem } from './mostrarImagem'
import Janela, { Campo } from './Janela'
import {
  ajustarVista, celulaDaGrade, filtroAmbiente, imagemDoArrasto, ladrilhoHex, telaParaMapa, tracoDaGrade, zoomEm,
  type Camada, type Cena, type ObjetoCena, type Vista,
} from './cenas'
import {
  ALCAS, anguloAte, caixaDoGrupo, camposAtuais, escalarGrupo, girarGrupo, comGrupo, deslocamentoDaTecla, desfazer as passoDesfazer, HISTORICO_VAZIO, ordemParaFrente,
  ordemParaTras, redimensionarPorAlca, refazer as passoRefazer, registrar, tocaNaCaixa, type Alca, type Caixa, type CamposObjeto, type Historico, type Passo,
} from './tokens'
import type { Ping, useObjetos } from './useObjetos'
import { TIPO_ARRASTO_ATOR } from './PainelPersonagens'
import { soltouNosPosicionaveis, TIPO_ARRASTO_POSICIONAVEL } from './PainelPosicionaveis'
import { TIPO_ARRASTO_BIBLIOTECA } from './biblioteca'
import { TIPO_ARRASTO_ITEM } from './PainelItens'
import { guardarObjeto, type Posicionavel } from './posicionaveis'
import type { Variacao } from './atores'
import type { MiraDeAlguem } from './useMira'
import { medir, noCentro, textoDaDistancia, type Ponto } from './regua'
import { faixaDaDistancia, faixasDoAlcance, raioDaFaixa, type Alcance } from './alcance'
import { distanciaEmMetros } from './interacao'
import { passouDoDeslocamento } from './movimento'
import { useDesenhoNoPalco } from './DesenhosNoPalco'
import { useSomNoPalco } from './SonsNoPalco'
import { BrilhoDasLanternas, LuzesNoPalco, useEscuridaoNoPalco } from './EscuridaoNoPalco'
import { useEscuridao } from './useEscuridao'
import { useNevoa, useParedes } from './useCamadaDaCena'
import { useParedesNoPalco } from './ParedesNoPalco'
import { NevoaDeGuerra, useNevoaNoPalco, type ConfigNevoa, type Olho } from './NevoaDeGuerra'
import NevoaViva from './NevoaViva'
import { chaveDoLugar, faltaExplorar, tokenAparece } from './nevoa'
import { barreiras, conesComParedes, poligonoDeVisao, type Ponto as PontoDaVisao } from './visao'
import { useMoldesNoPalco } from './MoldesNoPalco'
import VisaoDoOcultoNaTela, { useVisaoDoOcultoLigada } from './VisaoDoOcultoNaTela'
import LoucuraNaTela, { FerimentoNaTela, filtroDaVisao, useLoucuraLigada } from './LoucuraNaTela'
import { ferimentoDaVida, loucuraDaSanidade, SEM_FERIMENTO, SEM_LOUCURA } from './sanidade'
import { ajusteDaSeta, lanternaNoMapa, olharAndando, olharPara, setaNoAlcance, caminhoDaLuzUv, caminhoDoCone, coneDaLanterna, conesDosTokens, IMAGEM_LUZ, IMAGEM_NOTA, LANTERNAS, luzCompleta, luzesDoAmbiente, temLuzAmbiente, veNoEscuroNaCena, visaoDoOcultoAtiva, type AjusteLanterna, type Lanterna, type LuzAmbiente } from './luz'
import ConfigurarLuz from './ConfigurarLuz'
import ConfigurarEfeito from './ConfigurarEfeito'
import EfeitosNoPalco from './EfeitosNoPalco'
import { efeitoPadrao, IMAGEM_EFEITO, type Efeito } from './efeitos'
import type { useSons } from './useSons'
import type { useDesenhos } from './useDesenhos'

const MAPA_PADRAO = { w: 4000, h: 3000 }
const ORDEM_CAMADA: Record<Camada, number> = { mapa: 0, token: 1, mestre: 2 }
const CAMADAS: { id: Camada; rotulo: string }[] = [
  { id: 'token', rotulo: 'Tokens' },
  { id: 'mestre', rotulo: 'Mestre (DM)' },
  { id: 'mapa', rotulo: 'Mapa' },
]

type Objetos = ReturnType<typeof useObjetos>

type Gesto =
  | { tipo: 'mapa'; x: number; y: number; vx: number; vy: number; botao: number; andou: boolean }
  | { tipo: 'mover'; x: number; y: number; ids: string[]; inicio: Record<string, { x: number; y: number }>; dx: number; dy: number }
  | { tipo: 'tamanho'; x: number; y: number; alca: Alca; o: ObjetoCena; ultimo?: CamposObjeto }
  | { tipo: 'girar'; o: ObjetoCena; ultimo?: number }
  | { tipo: 'olhar'; o: ObjetoCena; ultimo?: AjusteLanterna }
  // Vários selecionados (18/10): a caixa do grupo muda de tamanho ou gira, e todos vão juntos.
  | { tipo: 'tamanhoGrupo'; x: number; y: number; alca: Alca; caixa: Caixa; os: ObjetoCena[]; ultimo?: Record<string, CamposObjeto> }
  | { tipo: 'girarGrupo'; os: ObjetoCena[]; centro: { x: number; y: number }; inicio: number; ultimo?: Record<string, CamposObjeto> }
  | { tipo: 'caixa'; inicio: { x: number; y: number }; somar: boolean }
  | { tipo: 'regua' }

// Centro da mesa: a cena com imagem, grade, objetos/tokens, escuridão, ambiente e clima.
// Arrastar com o botão direito move o mapa (o esquerdo faz a caixa de seleção), a rodinha dá zoom.
const TIPO_INTERNO = 'application/x-arkanis-interno'

export default function PalcoCena({ cena, souMestre, userId, nomeUsuario, corDe, meusPersonagens, jogadores, obj, aviso, pings, focoPing, onSoltarImagem, onColocarAtor, onAbrirFicha, variacoesDe, onAbrirVariacoes, onTransformar, ehAmeaca, ferramenta, meusAlvos, outrosAlvos, onAlternarAlvo, onLimparAlvos, combates = [], onAdicionarAoCombate, entraEmCombate, des, pedidoPaleta = 0, pedidoLimpar = 0, sons, pedidoPaletaSom = 0, pedidoLimparSom = 0, pedidoLimparEscuridao = 0, pedidoConfigNevoa = 0, pedidoLimparParedes = 0, personagensDosJogadores = [], onConfigurarNevoa, ehMeuToken, podePingar = true, onInteragir, onColocarItem, itensDaCampanha = [], onEditarItem, podeEditarItem, onColocarPosicionavel, onColocarDaBiblioteca, onGuardarPosicionaveis, onCriarItemDoObjeto, camadaAtiva, alcances = [], deslocamentoDe, turnoDoCombate = null, barrasDe, enxergaNoEscuro, visaoDoOculto, jaNoCombate, documentos = [], onEsconderDocumento, onAcharDocumento, onAbrirDocumento, mensagens = null }: {
  cena: Cena | null
  souMestre: boolean
  userId: string
  nomeUsuario: string
  // A cor que cada pessoa escolheu: ping, mira, régua e moldes.
  corDe: (userId: string) => string
  meusPersonagens: string[]
  jogadores: { userId: string; rotulo: string }[]
  obj: Objetos
  aviso: string | null
  pings: Ping[]
  focoPing: Ping | null
  onSoltarImagem: (origem: File | string, ponto: { x: number; y: number }, mapa: { w: number; h: number }) => void
  onColocarAtor: (atorId: string, ponto: { x: number; y: number }) => void
  onAbrirFicha: (atorId: string) => void
  variacoesDe: (atorId: string) => Variacao[]
  onAbrirVariacoes: (tokenId: string) => void
  // Mestre: trocar a forma de uma ameaça (28/12).
  onTransformar?: (atorId: string) => void
  ehAmeaca?: (atorId: string) => boolean
  // Mira (12.9 e 12.13): ferramenta escolhida na barra esquerda e os alvos marcados.
  ferramenta: string
  meusAlvos: string[]
  outrosAlvos: Record<string, MiraDeAlguem>
  onAlternarAlvo: (ids: string[]) => void
  onLimparAlvos: () => void
  // Adicionar ao Combate (mestre): o personagem do token entra no combate escolhido.
  combates?: { id: string; name: string; ativo: boolean; atores: string[] }[]
  onAdicionarAoCombate?: (combateId: string, atorId: string) => void
  entraEmCombate?: (atorId: string) => boolean
  // Já está nesse combate (quem foi tirado pode voltar pelo botão direito).
  jaNoCombate?: (combate: { id: string; ativo: boolean; atores: string[] }, atorId: string) => boolean
  // Ferramentas de Desenho (KAN-52).
  des: ReturnType<typeof useDesenhos>
  pedidoPaleta?: number
  pedidoLimpar?: number
  // Som Ambiente (KAN-52).
  sons: ReturnType<typeof useSons>
  pedidoPaletaSom?: number
  pedidoLimparSom?: number
  // Áreas de Escuridão (pedido da Millie, 05/10).
  pedidoLimparEscuridao?: number
  // Névoa de guerra e paredes (pedido da Millie, 23/12). personagensDosJogadores: quem revela o mapa.
  pedidoConfigNevoa?: number
  pedidoLimparParedes?: number
  personagensDosJogadores?: string[]
  onConfigurarNevoa?: (c: Partial<ConfigNevoa>) => void
  // O jogador exclui o próprio token (o do personagem dele, ou de um personagem de que é dono).
  ehMeuToken?: (o: ObjetoCena) => boolean
  // Permissões (Configurações): o jogador pode usar o Ping Todos?
  podePingar?: boolean
  // Itens interativos (KAN-53): clicar abre a interação; arrastar da aba Itens coloca na mesa;
  // o mestre liga um item a qualquer token (Vincular Item).
  // coletar: já tenta pegar o item pro inventário (botão direito → Coletar Item).
  onInteragir?: (o: ObjetoCena, celula: { w: number; h: number }, coletar?: boolean) => void
  // Mestre: objeto do mapa (documento, papel…) vira item que os jogadores coletam.
  onCriarItemDoObjeto?: (o: ObjetoCena) => void
  onColocarItem?: (itemId: string, ponto: { x: number; y: number }) => void
  itensDaCampanha?: { id: string; name: string; categoria?: string }[]
  // Duplo clique / botão direito "Editar" abre a ficha do item (loja, documento, baú…) pra quem é dono dele.
  onEditarItem?: (itemId: string) => void
  podeEditarItem?: (itemId: string) => boolean
  // Posicionáveis (12.6): arrastar da aba pra mesa usa; da mesa pra aba guarda.
  onColocarPosicionavel?: (id: string, ponto: { x: number; y: number }) => void
  // Token arrastado da Biblioteca de Tokens.
  onColocarDaBiblioteca?: (token: { url: string; nome: string }, ponto: { x: number; y: number }) => void
  onGuardarPosicionaveis?: (itens: Pick<Posicionavel, 'categoria' | 'name' | 'url' | 'dados'>[]) => void
  // Camada em que o mestre está trabalhando (painel da sessão, 27/10): só ela seleciona e mexe.
  camadaAtiva?: Camada
  // Alcances do sistema (KAN-115): círculos em volta de quem ataca, com a ferramenta de alvos.
  alcances?: Alcance[]
  // Movimento contado (KAN-120): deslocamento do token (metros) e o turno do combate rodando
  // (muda = zera o que cada um andou).
  deslocamentoDe?: (o: ObjetoCena) => number | null
  turnoDoCombate?: string | null
  // Sanidade do personagem (atual, máximo), pra tela derreter com ela baixa (KAN-116).
  barrasDe?: (characterId: string) => { pv: [number, number | null]; san: [number, number | null]; op2?: boolean } | null
  // Tem poder de enxergar no escuro (Visão do Oculto e afins)?
  enxergaNoEscuro?: (characterId: string) => boolean
  // Tem Visão do Oculto? Dentro da escuridão, borda dourada e sigilos na tela.
  visaoDoOculto?: (characterId: string) => boolean
  // Documentos encontráveis (KAN-118): o mestre esconde no mapa; o jogador clica no papel e acha.
  documentos?: { id: string; titulo: string }[]
  onEsconderDocumento?: (documentoId: string, ponto: { x: number; y: number }) => void
  onAcharDocumento?: (o: ObjetoCena) => void
  onAbrirDocumento?: (documentoId: string) => void
  // O chat: cada ataque, item e ritual novo vira animação 3D no mapa (28/12).
  mensagens?: Mensagem[] | null
}) {
  const palcoRef = useRef<HTMLDivElement>(null)
  const [mapa, setMapa] = useState(MAPA_PADRAO)
  const [vista, setVista] = useState<Vista>({ x: 0, y: 0, escala: 1 })
  const [soltando, setSoltando] = useState(false)
  const [selecionados, setSelecionados] = useState<string[]>([])
  const [menu, setMenu] = useState<{ x: number; y: number; mapa: { x: number; y: number }; objeto: ObjetoCena | null } | null>(null)
  const imagem = useMostrarImagem()
  const [propriedade, setPropriedade] = useState<ObjetoCena | null>(null)
  const gesto = useRef<Gesto | null>(null)
  // Token embaixo do mouse: o M mira nele (qualquer um mira tokens alheios).
  const sobre = useRef<string | null>(null)
  // Último objeto apertado com o esquerdo: o duplo clique chega no palco (ponteiro preso) e vale ele.
  const tocado = useRef<string | null>(null)
  // Token de outra pessoa clicado: fica "focado" (contorno leve), pra saber em quem o M vai mirar.
  const [focado, setFocado] = useState<string | null>(null)
  // Medir Distância (12.13): pontos fixos + onde o mouse está. "aberta" = ainda medindo
  // (Ctrl ao soltar deixa um ponto no caminho e continua).
  const [regua, setRegua] = useState<{ pontos: Ponto[]; atual: Ponto; aberta: boolean } | null>(null)
  const apagarRegua = useRef<number | undefined>(undefined)
  // A régua mede pela célula da grade (que cobre a imagem inteira).
  const gradeDaRegua = () => {
    const cel = cena ? celulaDaGrade(cena, mapa) : { w: 100, h: 100 }
    return { ...cena!, grid_size: cel.w, grid_altura: cel.h }
  }
  const ultimoEnvio = useRef(0)
  // Metros que cada token andou neste turno do combate (zera quando o turno passa).
  const andadoNoTurno = useRef<Record<string, number>>({})
  useEffect(() => { andadoNoTurno.current = {} }, [turnoDoCombate])
  // Arrastar com o botão direito move o mapa; aí o menu não abre.
  const panouComDireito = useRef(false)
  const [caixa, setCaixa] = useState<{ a: { x: number; y: number }; b: { x: number; y: number } } | null>(null)
  // Arrasto que começou dentro da própria página (texto, imagem do chat…) não é imagem nova.
  const arrastoInterno = useRef(false)

  useEffect(() => {
    // Arrasto cancelado (o palco cancela o dragstart das imagens do mapa) não termina com dragend,
    // e a marca ficava presa: arquivo vindo do computador abria numa aba nova (bug 18/10).
    // O navegador diz que uma imagem da própria página é "arquivo"; a marca que vai junto com o
    // arrasto separa ela de um arquivo de verdade (retrato do combate virava imagem do mapa, 28/12).
    const comeca = (e: DragEvent) => {
      if (e.defaultPrevented) return
      arrastoInterno.current = true
      e.dataTransfer?.setData(TIPO_INTERNO, '1')
    }
    // Arquivo solto fora de onde a mesa aceita não vira uma aba nova do navegador.
    const ehArquivo = (e: DragEvent) => !!e.dataTransfer?.types.includes('Files')
    const segura = (e: DragEvent) => { if (ehArquivo(e)) e.preventDefault() }
    const acaba = (e: DragEvent) => { arrastoInterno.current = false; segura(e) }
    window.addEventListener('dragstart', comeca)
    window.addEventListener('dragend', acaba)
    window.addEventListener('dragover', segura)
    window.addEventListener('drop', acaba)
    return () => {
      window.removeEventListener('dragstart', comeca)
      window.removeEventListener('dragend', acaba)
      window.removeEventListener('dragover', segura)
      window.removeEventListener('drop', acaba)
    }
  }, [])
  const historico = useRef<Historico>(HISTORICO_VAZIO)
  const [, setVersaoHistorico] = useState(0)
  const copiados = useRef<ObjetoCena[]>([])
  const objetos = obj.objetos
  // Objeto "só na luz UV": o jogador só vê dentro da luz UV (vai numa camada à parte).
  // A lâmpada de uma Luz Ambiente sem imagem só o mestre vê (os jogadores só veem a luz).
  // Ver como jogador (pedido 26/10): o mestre vê a mesa como um jogador vê (escuridão por cima dos
  // tokens, camada do mestre escondida); com o token de um personagem selecionado, como aquele personagem.
  const [comoJogador, setComoJogador] = useState<{ personagens: string[]; nome: string | null } | null>(null)
  const veTudo = souMestre && !comoJogador
  const personagensDaVisao = comoJogador ? comoJogador.personagens : meusPersonagens
  // Sanidade e vida baixas (KAN-116, ajuste 28/10): só na visão do jogador (o mestre vê no Ver como
  // jogador do personagem).
  const loucuraLigada = useLoucuraLigada()
  const barrasDaVisao = loucuraLigada && !veTudo && personagensDaVisao[0] ? barrasDe?.(personagensDaVisao[0]) : null
  // OP2 não tem Sanidade (o PD é pequeno e cai o tempo todo): a tela só reage à vida.
  const loucura = barrasDaVisao && !barrasDaVisao.op2 ? loucuraDaSanidade(...barrasDaVisao.san) : SEM_LOUCURA
  const ferimento = barrasDaVisao ? ferimentoDaVida(...barrasDaVisao.pv) : SEM_FERIMENTO
  const filtroVisao = filtroDaVisao(loucura, ferimento)
  // Quem enxerga no escuro não tem a escuridão por cima (os outros continuam vendo tudo escuro).
  const visaoDoOcultoLigada = useVisaoDoOcultoLigada()
  const veNoEscuro = !veTudo && !!enxergaNoEscuro && veNoEscuroNaCena(personagensDaVisao, objetos, enxergaNoEscuro)

  // ---- Névoa de guerra e paredes ----
  const par = useParedes(cena?.id ?? null)
  const nev = useNevoa(cena?.id ?? null)
  const celulaDaVisao = cena ? celulaDaGrade(cena, mapa) : { w: 100, h: 100 }
  const segs = useMemo(() => barreiras(par.paredes), [par.paredes])
  const portasAbertas = useMemo(() => par.paredes.filter((p) => p.aberta).map((p) => p.id), [par.paredes])
  const raioDaVisao = Number(cena?.nevoa_alcance ?? 8) * Math.max(celulaDaVisao.w, celulaDaVisao.h)
  const aberturaDaVisao = Number(cena?.nevoa_abertura ?? 110)
  // Cada lugar é calculado uma vez só enquanto as paredes não mudam.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const vistas = useMemo(() => new Map<string, PontoDaVisao[]>(), [segs, raioDaVisao, aberturaDaVisao])
  function olharDe(o: ObjetoCena): Olho & { angulo: number } {
    // Arrastando o próprio token, a visão só muda ao soltar: senão dava pra espiar atrás da parede.
    const g = gesto.current
    const p = g?.tipo === 'mover' && g.inicio[o.id] ? g.inicio[o.id] : o
    const cx = Math.round(p.x + o.width / 2)
    const cy = Math.round(p.y + o.height / 2)
    // Só vê pra frente: a mesma direção da lanterna.
    const angulo = lanternaNoMapa(o).angulo
    const emVolta = aberturaDaVisao >= 360
    const chave = `${cx},${cy},${emVolta ? '' : angulo.toFixed(3)}`
    let pontos = vistas.get(chave)
    if (!pontos) {
      if (vistas.size > 300) vistas.clear()
      const abertura = (aberturaDaVisao * Math.PI) / 180
      pontos = emVolta ? poligonoDeVisao({ x: cx, y: cy }, raioDaVisao, segs) : poligonoDeVisao({ x: cx, y: cy }, raioDaVisao, segs, angulo - abertura / 2, abertura)
      vistas.set(chave, pontos)
    }
    return { id: o.id, cx, cy, raio: raioDaVisao, pontos, angulo }
  }
  const ligada = !!cena?.nevoa
  const nevoaSozinha = ligada && !!cena?.nevoa_auto
  const tokensDe = (ids: string[]) => objetos.filter((o) => o.layer === 'token' && o.character_id !== null && ids.includes(o.character_id))
  const meusNaCena = ligada && !veTudo ? tokensDe(personagensDaVisao) : []
  // Sem token nesta cena (assistindo), vê o que o grupo vê.
  const olhos = nevoaSozinha && !veTudo ? (meusNaCena.length ? meusNaCena : tokensDe(personagensDosJogadores)).map(olharDe) : []
  const naNevoa = (o: ObjetoCena) =>
    ligada && o.layer === 'token' && !meusNaCena.includes(o) && !tokenAparece(o, nev.areas, olhos.map((x) => x.pontos))

  // Guarda o que os personagens viram, quando o token para. O mestre guarda por todos; o jogador, o dele.
  const quemRevela = (souMestre ? personagensDosJogadores : meusPersonagens).join()
  useEffect(() => {
    if (!nevoaSozinha) return
    const t = setTimeout(() => {
      if (gesto.current && ['mover', 'olhar', 'girar'].includes(gesto.current.tipo)) return
      for (const o of tokensDe(quemRevela.split(','))) {
        if (obj.noAr.current.has(o.id)) continue
        const v = olharDe(o)
        const chave = chaveDoLugar({ x: v.cx, y: v.cy }, celulaDaVisao, v.raio, portasAbertas, { angulo: v.angulo, abertura: aberturaDaVisao })
        if (faltaExplorar(chave, nev.areas)) nev.explorar(chave, v.pontos)
      }
    }, 500)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nevoaSozinha, quemRevela, objetos, segs, portasAbertas, raioDaVisao, aberturaDaVisao, nev.areas])

  const visiveis = objetos.filter((o) => veTudo || (o.layer !== 'mestre' && !o.so_uv && o.image_url !== IMAGEM_LUZ && o.image_url !== IMAGEM_EFEITO && !naNevoa(o)))

  // Quem pode mexer em cada objeto: o mestre sempre; o jogador no próprio personagem ou
  // quando o mestre liberou (Configurar Propriedade). O banco confere de novo.
  const podeMover = useCallback(
    (o: ObjetoCena) =>
      // A lâmpada da Luz Ambiente e a chama do Efeito (só o mestre vê) mexem em qualquer camada (08/11).
      (souMestre && (!camadaAtiva || o.layer === camadaAtiva || o.image_url === IMAGEM_LUZ || o.image_url === IMAGEM_EFEITO)) ||
      (!o.locked && o.layer !== 'mestre' &&
        ((o.character_id !== null && meusPersonagens.includes(o.character_id)) ||
          o.move_permission === 'todos' ||
          (o.move_permission === 'jogadores' && o.movable_by.includes(userId)))),
    [souMestre, meusPersonagens, userId, camadaAtiva],
  )
  // Trocou de camada: a seleção da outra some.
  useEffect(() => setSelecionados([]), [camadaAtiva])

  // Tamanho real da imagem de fundo.
  useEffect(() => {
    if (!cena?.background_url) {
      setMapa(MAPA_PADRAO)
      return
    }
    const img = new Image()
    img.onload = () => setMapa({ w: img.naturalWidth || MAPA_PADRAO.w, h: img.naturalHeight || MAPA_PADRAO.h })
    img.src = cena.background_url
  }, [cena?.background_url])

  // Trocou de cena ou de imagem: o mapa se ajusta à tela e a seleção some.
  useLayoutEffect(() => {
    const palco = palcoRef.current
    if (palco) setVista(ajustarVista(mapa.w, mapa.h, palco.clientWidth, palco.clientHeight))
    setSelecionados([])
    historico.current = HISTORICO_VAZIO
  }, [cena?.id, mapa])

  // Ping de Foco (12.8): a câmera de todo mundo vai pro ponto.
  useEffect(() => {
    const palco = palcoRef.current
    if (!focoPing || !palco) return
    setVista((v) => ({ ...v, x: palco.clientWidth / 2 - focoPing.x * v.escala, y: palco.clientHeight / 2 - focoPing.y * v.escala }))
  }, [focoPing])

  const pontoNoMapa = useCallback(
    (clientX: number, clientY: number) => {
      const r = palcoRef.current?.getBoundingClientRect()
      return r ? telaParaMapa(clientX - r.left, clientY - r.top, vista) : { x: 0, y: 0 }
    },
    [vista],
  )

  const desenho = useDesenhoNoPalco({ cena, ferramenta, userId, souMestre, des, pontoNoMapa, escala: vista.escala, pedidoPaleta, pedidoLimpar })
  // Quem ouve o Som Ambiente: os tokens do jogador; no mestre, os tokens selecionados.
  const ouvintes = objetos
    .filter((o) => (souMestre ? selecionados.includes(o.id) : o.character_id !== null && meusPersonagens.includes(o.character_id)))
    .map((o) => ({ x: o.x + o.width / 2, y: o.y + o.height / 2 }))
  const esc = useEscuridao(cena?.id ?? null)
  const efeitoDoOculto = veNoEscuro && visaoDoOcultoLigada && !!visaoDoOculto && visaoDoOcultoAtiva(personagensDaVisao, objetos, visaoDoOculto, esc.areas, cena?.darkness ?? 0)
  // Configurar Lanterna: token sendo configurado e a seta que a pessoa está desenhando.
  const [configLanterna, setConfigLanterna] = useState<string | null>(null)
  // Configurar Luz / Efeito: o objeto e como estava ao abrir (fechar sem salvar volta pra isso).
  // Anotação do mestre sendo escrita (KAN-123).
  const [notaEditando, setNotaEditando] = useState<string | null>(null)
  const [configLuz, setConfigLuzBruto] = useState<{ id: string; original: ObjetoCena['luz_ajuste'] } | null>(null)
  const [configEfeito, setConfigEfeitoBruto] = useState<{ id: string; original: ObjetoCena['efeito'] } | null>(null)
  const setConfigLuz = (id: string | null) => setConfigLuzBruto(id ? { id, original: objetos.find((x) => x.id === id)?.luz_ajuste ?? null } : null)
  const setConfigEfeito = (id: string | null) => setConfigEfeitoBruto(id ? { id, original: objetos.find((x) => x.id === id)?.efeito ?? null } : null)
  const [seta, setSeta] = useState<{ a: Ponto; b: Ponto } | null>(null)
  useEffect(() => {
    if (!configLanterna) return
    const cancelar = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      setConfigLanterna(null)
      setSeta(null)
    }
    window.addEventListener('keydown', cancelar)
    return () => window.removeEventListener('keydown', cancelar)
  }, [configLanterna])
  const escuro = useEscuridaoNoPalco({ cena, ferramenta, souMestre, esc, pontoNoMapa, escala: vista.escala, pedidoLimpar: pedidoLimparEscuridao })
  const paredes = useParedesNoPalco({ cena, ferramenta, souMestre, par, pontoNoMapa, escala: vista.escala, pedidoLimpar: pedidoLimparParedes })
  const nevoa = useNevoaNoPalco({ cena, mapa, ferramenta, souMestre, nev, pontoNoMapa, escala: vista.escala, pedidoConfig: pedidoConfigNevoa, onConfigurar: onConfigurarNevoa })
  // Moldes de área (KAN-119): pegam os tokens que o jogador vê (não luz, efeito nem anotação).
  const moldes = useMoldesNoPalco({
    cena, ferramenta, souMestre, userId, corDe, pontoNoMapa, escala: vista.escala, celula: cena ? celulaDaGrade(cena, mapa) : { w: 100, h: 100 },
    tokens: visiveis.filter((o) => o.layer === 'token' && !o.efeito && o.nota == null && o.image_url !== IMAGEM_LUZ),
    meusAlvos, onAlternarAlvo,
  })
  const som = useSomNoPalco({ cena, ferramenta, userId, souMestre, sons, pontoNoMapa, escala: vista.escala, ouvintes, pedidoPaleta: pedidoPaletaSom, pedidoLimpar: pedidoLimparSom })

  // ---- Aplicar mudanças (com desfazer) ----

  const aplicar = useCallback(
    async (passo: Passo) => {
      if (passo.tipo === 'alterar') await obj.alterarVarios(passo.depois)
      else if (passo.tipo === 'criar') await obj.criarVarios(passo.objetos)
      else await obj.excluirVarios(passo.objetos.map((o) => o.id))
    },
    [obj],
  )

  const fazer = useCallback(
    async (passo: Passo) => {
      historico.current = registrar(historico.current, passo)
      setVersaoHistorico((v) => v + 1)
      await aplicar(passo)
    },
    [aplicar],
  )

  const alterar = useCallback(
    (mudancas: Record<string, CamposObjeto>) => {
      const antes = Object.fromEntries(
        Object.entries(mudancas).flatMap(([id, c]) => {
          const o = objetos.find((x) => x.id === id)
          return o ? [[id, camposAtuais(o, c)]] : []
        }),
      )
      return fazer({ tipo: 'alterar', antes, depois: mudancas })
    },
    [objetos, fazer],
  )

  const desfazer = useCallback(() => {
    const r = passoDesfazer(historico.current)
    if (!r) return
    historico.current = r.historico
    setVersaoHistorico((v) => v + 1)
    aplicar(r.aplicar)
  }, [aplicar])

  const refazer = useCallback(() => {
    const r = passoRefazer(historico.current)
    if (!r) return
    historico.current = r.historico
    setVersaoHistorico((v) => v + 1)
    aplicar(r.aplicar)
  }, [aplicar])

  const eliminar = useCallback(
    (ids: string[]) => {
      const lista = objetos.filter((o) => ids.includes(o.id))
      if (!lista.length) return
      setSelecionados([])
      fazer({ tipo: 'excluir', objetos: lista })
    },
    [objetos, fazer],
  )

  // Jogador: exclui só os tokens que são dele (sem desfazer, então pergunta antes).
  const excluirComoDono = useCallback(
    (ids: string[]) => {
      const meus = objetos.filter((o) => ids.includes(o.id) && ehMeuToken?.(o))
      if (!meus.length) return
      if (!window.confirm(meus.length === 1 ? `Excluir o token "${meus[0].name ?? 'Token'}" da cena?` : `Excluir ${meus.length} tokens seus da cena?`)) return
      setSelecionados([])
      obj.excluirComoJogador(meus.map((o) => o.id))
    },
    [objetos, ehMeuToken, obj],
  )

  const copiar = useCallback((ids: string[]) => {
    copiados.current = objetos.filter((o) => ids.includes(o.id))
  }, [objetos])

  // Colar: as cópias entram em volta do ponto, mantendo a posição de uma em relação à outra.
  const colar = useCallback(
    (ponto: { x: number; y: number } | null) => {
      if (!cena || !copiados.current.length) return
      const base = copiados.current
      const minX = Math.min(...base.map((o) => o.x))
      const minY = Math.min(...base.map((o) => o.y))
      const destino = ponto ?? { x: minX + cena.grid_size, y: minY + cena.grid_size }
      const grupos = new Map<string, string>()
      const novos = base.map((o) => ({
        ...o,
        id: crypto.randomUUID(),
        scene_id: cena.id,
        x: Math.round(destino.x + (o.x - minX)),
        y: Math.round(destino.y + (o.y - minY)),
        group_id: o.group_id ? grupos.get(o.group_id) ?? grupos.set(o.group_id, crypto.randomUUID()).get(o.group_id)! : null,
        created_at: new Date().toISOString(),
      }))
      setSelecionados(novos.map((o) => o.id))
      fazer({ tipo: 'criar', objetos: novos })
    },
    [cena, fazer],
  )

  // Com a névoa ligada, quem anda olha pra onde foi (pedido da Millie, 28/12).
  const menorPasso = Math.min(celulaDaVisao.w, celulaDaVisao.h) * 0.3
  const olharesDoPasso = useCallback((ids: string[], dx: number, dy: number) => {
    const saida: Record<string, { lanterna_ajuste: AjusteLanterna }> = {}
    if (!nevoaSozinha) return saida
    for (const o of objetos) {
      if (!ids.includes(o.id) || o.layer !== 'token' || !o.character_id) continue
      const lanterna_ajuste = olharAndando(o, dx, dy, menorPasso)
      if (lanterna_ajuste) saida[o.id] = { lanterna_ajuste }
    }
    return saida
  }, [objetos, nevoaSozinha, menorPasso])

  const moverPor = useCallback(
    async (ids: string[], dx: number, dy: number) => {
      const todos = comGrupo(objetos, ids)
      const olhares = olharesDoPasso(todos, dx, dy)
      if (souMestre) {
        await alterar(Object.fromEntries(todos.map((id) => {
          const o = objetos.find((x) => x.id === id)!
          return [id, { x: Math.round(o.x + dx), y: Math.round(o.y + dy), ...olhares[id] }]
        })))
      } else {
        obj.alterarVarios(Object.fromEntries(todos.map((id) => {
          const o = objetos.find((x) => x.id === id)!
          return [id, { x: o.x + dx, y: o.y + dy, ...olhares[id] }]
        })), false)
        await obj.moverComoJogador(ids, dx, dy, olhares)
      }
    },
    [objetos, souMestre, alterar, obj, olharesDoPasso],
  )

  // ---- Teclado (12.8 e 12.13) ----

  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      if (e.target instanceof Element && e.target.closest('input, textarea, select, [contenteditable="true"]')) return
      if (desenho.aoTeclar(e) || som.aoTeclar(e) || escuro.aoTeclar(e) || paredes.aoTeclar(e) || moldes.aoTeclar(e)) {
        e.preventDefault()
        return
      }
      const ctrl = e.ctrlKey || e.metaKey
      if (souMestre && ctrl && e.key.toLowerCase() === 'z') {
        e.preventDefault()
        if (e.shiftKey) refazer()
        else desfazer()
        return
      }
      if (souMestre && ctrl && e.key.toLowerCase() === 'y') {
        e.preventDefault()
        refazer()
        return
      }
      if (souMestre && ctrl && e.key.toLowerCase() === 'v') {
        colar(null)
        return
      }
      // M marca/desmarca o alvo: o token embaixo do mouse, ou os selecionados.
      if (!ctrl && !e.altKey && e.key.toLowerCase() === 'm') {
        const ids = sobre.current && visiveis.some((o) => o.id === sobre.current) ? [sobre.current] : selecionados.length ? selecionados : focado ? [focado] : []
        if (ids.length) onAlternarAlvo(ids)
        return
      }
      if (e.key === 'Escape' && regua) {
        setRegua(null)
        obj.transmitirRegua({ userId, nome: nomeUsuario, pontos: null })
        return
      }
      if (e.key === 'Escape' && !selecionados.length) {
        onLimparAlvos()
        return
      }
      if (!selecionados.length) return
      if (e.key === 'Escape') setSelecionados([])
      if (souMestre && ctrl && e.key.toLowerCase() === 'c') copiar(selecionados)
      if (e.key === 'Delete' || e.key === 'Backspace') {
        if (souMestre) eliminar(selecionados)
        else excluirComoDono(selecionados)
      }
      const d = deslocamentoDaTecla(e.key, cena?.grid_size ?? 100)
      if (d) {
        e.preventDefault()
        const ids = selecionados.filter((id) => {
          const o = objetos.find((x) => x.id === id)
          return o && podeMover(o) && !o.locked
        })
        if (ids.length) moverPor(ids, d.dx, d.dy)
      }
    }
    window.addEventListener('keydown', tecla)
    return () => window.removeEventListener('keydown', tecla)
  }, [desenho, som, moldes, paredes, focado, regua, obj, userId, nomeUsuario, selecionados, souMestre, objetos, visiveis, cena?.grid_size, podeMover, moverPor, eliminar, excluirComoDono, copiar, colar, desfazer, refazer, onAlternarAlvo, onLimparAlvos])

  // Rodinha: zoom no ponto do mouse; com Shift ou Ctrl em cima de algo selecionado, gira (12.13).
  useEffect(() => {
    const palco = palcoRef.current
    if (!palco) return
    const roda = (e: WheelEvent) => {
      e.preventDefault()
      if (desenho.aoRodar(e)) return
      if ((e.shiftKey || e.ctrlKey) && selecionados.length) {
        const passo = e.deltaY < 0 ? -15 : 15
        if (!souMestre) {
          for (const id of selecionados) {
            const o = objetos.find((x) => x.id === id)
            if (o && podeMover(o)) {
              const rotation = (((o.rotation + passo) % 360) + 360) % 360
              obj.alterarVarios({ [id]: { rotation } }, false)
              obj.transformarComoJogador({ ...o, rotation })
            }
          }
          return
        }
        alterar(Object.fromEntries(selecionados.map((id) => {
          const o = objetos.find((x) => x.id === id)
          return [id, { rotation: (((o?.rotation ?? 0) + passo) % 360 + 360) % 360 }]
        })))
        return
      }
      const r = palco.getBoundingClientRect()
      setVista((v) => zoomEm(v, e.deltaY < 0 ? 1.12 : 1 / 1.12, e.clientX - r.left, e.clientY - r.top))
    }
    palco.addEventListener('wheel', roda, { passive: false })
    return () => palco.removeEventListener('wheel', roda)
  }, [souMestre, selecionados, objetos, alterar, desenho])

  // ---- Mouse ----

  function comecarNoMapa(e: React.PointerEvent<HTMLDivElement>) {
    if (e.button !== 0 && e.button !== 2) return
    panouComDireito.current = false
    if (!(e.target as Element).closest?.('.mesa-objeto')) tocado.current = null
    // Configurar Lanterna: o arraste desenha a seta (da lanterna na direção da luz).
    if (configLanterna && e.button === 0) {
      const p = pontoNoMapa(e.clientX, e.clientY)
      setSeta({ a: p, b: p })
      palcoRef.current?.setPointerCapture(e.pointerId)
      return
    }
    if (desenho.aoApertar(e) || som.aoApertar(e) || escuro.aoApertar(e) || paredes.aoApertar(e) || nevoa.aoApertar(e) || moldes.aoApertar(e)) return
    if (e.button === 0 && ferramenta === 'medir') {
      if (!cena) return
      const p = noCentro(pontoNoMapa(e.clientX, e.clientY), gradeDaRegua())
      window.clearTimeout(apagarRegua.current)
      // Medindo com ponto no meio: o clique continua a mesma régua.
      setRegua((r) => (r?.aberta ? r : { pontos: [p], atual: p, aberta: true }))
      gesto.current = { tipo: 'regua' }
      e.currentTarget.setPointerCapture(e.pointerId)
      return
    }
    if (e.button === 0) {
      // Esquerdo no vazio: caixa de seleção (o fundo não se mexe).
      if (!e.shiftKey) setSelecionados([])
      setFocado(null)
      if (!cena) return
      gesto.current = { tipo: 'caixa', inicio: pontoNoMapa(e.clientX, e.clientY), somar: e.shiftKey }
    } else {
      gesto.current = { tipo: 'mapa', x: e.clientX, y: e.clientY, vx: vista.x, vy: vista.y, botao: e.button, andou: false }
    }
    e.currentTarget.setPointerCapture(e.pointerId)
  }

  function pegarObjeto(e: React.PointerEvent, o: ObjetoCena) {
    if (e.button === 0) tocado.current = o.id
    // Botão direito: segurar e arrastar move a câmera (mesmo em cima de imagem travada); clicar e
    // soltar abre o menu do objeto (pedido 27/10). Por isso o clique segue pro palco.
    if (e.button === 2) return
    // Configurando a lanterna: o clique vai pro palco (começa a seta em cima do token).
    if (configLanterna) return
    // Documento escondido (KAN-118): o jogador clica no papel e acha.
    if (e.button === 0 && o.documento_id && !souMestre && ferramenta !== 'alvos' && ferramenta !== 'medir' && ferramenta !== 'molde') {
      e.stopPropagation()
      onAcharDocumento?.(o)
      return
    }
    // Item interativo: o jogador clica e abre a interação (o mestre usa o duplo clique ou o menu).
    if (e.button === 0 && o.item_id && !souMestre && ferramenta !== 'alvos' && ferramenta !== 'medir' && ferramenta !== 'molde') {
      e.stopPropagation()
      onInteragir?.(o, celula)
      return
    }
    // Medindo: o token não pega o clique, a régua começa ali.
    if (e.button === 0 && (ferramenta === 'medir' || ferramenta === 'molde' || desenho.ativo || som.ativo || paredes.ativo || nevoa.ativo)) return
    // Ferramenta Selecionar Alvos: clicar no token mira nele (12.13).
    if (e.button === 0 && ferramenta === 'alvos') {
      e.stopPropagation()
      if (o.layer !== 'mapa') onAlternarAlvo([o.id])
      return
    }
    if (e.button === 0 && !podeMover(o)) {
      // Não dá pra mexer, mas dá pra focar (e mirar com M).
      if (o.layer === 'mapa') return
      e.stopPropagation()
      setFocado(o.id)
      setSelecionados([])
      return
    }
    if (e.button !== 0) return
    e.stopPropagation()
    setFocado(null)
    let sel = selecionados
    if (e.shiftKey) sel = sel.includes(o.id) ? sel.filter((id) => id !== o.id) : [...sel, o.id]
    else if (!sel.includes(o.id)) sel = [o.id]
    setSelecionados(sel)
    const ids = comGrupo(objetos, sel).filter((id) => {
      const x = objetos.find((y) => y.id === id)
      return x && podeMover(x) && !x.locked
    })
    if (!ids.length) return
    gesto.current = {
      tipo: 'mover', x: e.clientX, y: e.clientY, ids, dx: 0, dy: 0,
      inicio: Object.fromEntries(ids.map((id) => {
        const x = objetos.find((y) => y.id === id)!
        return [id, { x: x.x, y: x.y }]
      })),
    }
    palcoRef.current?.setPointerCapture(e.pointerId)
  }

  function pegarAlca(e: React.PointerEvent, o: ObjetoCena, alca: Alca) {
    if (e.button !== 0) return
    e.stopPropagation()
    gesto.current = { tipo: 'tamanho', x: e.clientX, y: e.clientY, alca, o }
    palcoRef.current?.setPointerCapture(e.pointerId)
  }

  function pegarGiro(e: React.PointerEvent, o: ObjetoCena) {
    if (e.button !== 0) return
    e.stopPropagation()
    gesto.current = { tipo: 'girar', o }
    palcoRef.current?.setPointerCapture(e.pointerId)
  }

  function pegarOlhar(e: React.PointerEvent, o: ObjetoCena) {
    if (e.button !== 0) return
    e.stopPropagation()
    gesto.current = { tipo: 'olhar', o }
    palcoRef.current?.setPointerCapture(e.pointerId)
  }

  function pegarAlcaDoGrupo(e: React.PointerEvent, os: ObjetoCena[], alca: Alca) {
    if (e.button !== 0) return
    e.stopPropagation()
    gesto.current = { tipo: 'tamanhoGrupo', x: e.clientX, y: e.clientY, alca, caixa: caixaDoGrupo(os), os }
    palcoRef.current?.setPointerCapture(e.pointerId)
  }

  function pegarGiroDoGrupo(e: React.PointerEvent, os: ObjetoCena[]) {
    if (e.button !== 0) return
    e.stopPropagation()
    const c = caixaDoGrupo(os)
    const p = pontoNoMapa(e.clientX, e.clientY)
    gesto.current = { tipo: 'girarGrupo', os, centro: { x: c.x + c.width / 2, y: c.y + c.height / 2 }, inicio: anguloAte(c, p.x, p.y) }
    palcoRef.current?.setPointerCapture(e.pointerId)
  }

  function mover(e: React.PointerEvent<HTMLDivElement>) {
    if (seta) setSeta({ ...seta, b: pontaDaSeta(seta.a, pontoNoMapa(e.clientX, e.clientY)) })
    desenho.aoMover(e)
    som.aoMover(e)
    escuro.aoMover(e)
    paredes.aoMover(e)
    nevoa.aoMover(e)
    moldes.aoMover(e)
    if (regua?.aberta && cena) {
      const atual = noCentro(pontoNoMapa(e.clientX, e.clientY), gradeDaRegua())
      if (atual.x !== regua.atual.x || atual.y !== regua.atual.y) {
        setRegua({ ...regua, atual })
        obj.transmitirRegua({ userId, nome: nomeUsuario, pontos: [...regua.pontos, atual] })
      }
    }
    const g = gesto.current
    if (!g || g.tipo === 'regua') return
    if (g.tipo === 'caixa') {
      setCaixa({ a: g.inicio, b: pontoNoMapa(e.clientX, e.clientY) })
      return
    }
    if (g.tipo === 'mapa') {
      if (Math.abs(e.clientX - g.x) + Math.abs(e.clientY - g.y) > 4) {
        g.andou = true
        if (g.botao === 2) panouComDireito.current = true
      }
      setVista((v) => ({ ...v, x: g.vx + e.clientX - g.x, y: g.vy + e.clientY - g.y }))
    } else if (g.tipo === 'mover') {
      g.dx = Math.round((e.clientX - g.x) / vista.escala)
      g.dy = Math.round((e.clientY - g.y) / vista.escala)
      const posicoes = Object.fromEntries(g.ids.map((id) => [id, { x: g.inicio[id].x + g.dx, y: g.inicio[id].y + g.dy }]))
      obj.alterarVarios(posicoes, false)
      // Todo mundo vê o arrasto ao vivo, uns 20 quadros por segundo.
      if (performance.now() - ultimoEnvio.current > 50) {
        ultimoEnvio.current = performance.now()
        obj.transmitirArrasto(posicoes)
      }
    } else if (g.tipo === 'tamanhoGrupo') {
      const depois = redimensionarPorAlca(g.caixa, g.alca, (e.clientX - g.x) / vista.escala, (e.clientY - g.y) / vista.escala)
      g.ultimo = escalarGrupo(g.os, g.caixa, depois)
      obj.alterarVarios(g.ultimo, false)
    } else if (g.tipo === 'girarGrupo') {
      const p = pontoNoMapa(e.clientX, e.clientY)
      const c = { x: g.centro.x - 1, y: g.centro.y - 1, width: 2, height: 2 }
      let graus = anguloAte(c, p.x, p.y) - g.inicio
      if (e.shiftKey) graus = Math.round(graus / 15) * 15
      g.ultimo = girarGrupo(g.os, g.centro, graus)
      obj.alterarVarios(g.ultimo, false)
    } else if (g.tipo === 'tamanho') {
      const dx = (e.clientX - g.x) / vista.escala
      const dy = (e.clientY - g.y) / vista.escala
      g.ultimo = redimensionarPorAlca(g.o, g.alca, dx, dy)
      obj.alterarVarios({ [g.o.id]: g.ultimo }, false)
    } else if (g.tipo === 'olhar') {
      g.ultimo = olharPara(g.o, pontoNoMapa(e.clientX, e.clientY), e.shiftKey)
      obj.alterarVarios({ [g.o.id]: { lanterna_ajuste: g.ultimo } }, false)
    } else {
      const p = pontoNoMapa(e.clientX, e.clientY)
      g.ultimo = anguloAte(g.o, p.x, p.y, e.shiftKey)
      obj.alterarVarios({ [g.o.id]: { rotation: g.ultimo } }, false)
    }
  }

  // A ponta da seta da lanterna encaixa pra luz alcançar um número inteiro de quadrados (27/10).
  function pontaDaSeta(a: Ponto, p: Ponto): Ponto {
    const o = objetos.find((x) => x.id === configLanterna)
    if (!o || Math.hypot(p.x - a.x, p.y - a.y) < 5) return p
    return setaNoAlcance(a, p, o.lanterna ?? 'comum', celula, cena?.grid_distance || 1.5).b
  }

  async function terminar(e?: React.PointerEvent) {
    if (seta && configLanterna) {
      const o = objetos.find((x) => x.id === configLanterna)
      setSeta(null)
      const fim = e ? pontaDaSeta(seta.a, pontoNoMapa(e.clientX, e.clientY)) : seta.b
      if (o && Math.hypot(fim.x - seta.a.x, fim.y - seta.a.y) > 5) {
        salvarAjusteDaLanterna(o, ajusteDaSeta(o, seta.a, fim))
        setConfigLanterna(null)
      }
      return
    }
    if (desenho.aoSoltar(e) || som.aoSoltar(e) || escuro.aoSoltar(e) || paredes.aoSoltar(e) || nevoa.aoSoltar(e) || moldes.aoSoltar()) return
    const g = gesto.current
    gesto.current = null
    if (!g) return
    if (g.tipo === 'regua') {
      if (!regua) return
      // Ctrl ao soltar: fica um ponto no caminho e a régua continua seguindo o mouse.
      if (e?.ctrlKey || e?.metaKey) {
        setRegua({ ...regua, pontos: [...regua.pontos, regua.atual] })
        return
      }
      setRegua({ ...regua, aberta: false })
      apagarRegua.current = window.setTimeout(() => {
        setRegua(null)
        obj.transmitirRegua({ userId, nome: nomeUsuario, pontos: null })
      }, 3000)
      return
    }
    if (g.tipo === 'mapa') return
    if (g.tipo === 'caixa') {
      const c = caixa
      setCaixa(null)
      if (!c) return
      const pegos = visiveis.filter((o) => podeMover(o) && tocaNaCaixa(o, c.a, c.b)).map((o) => o.id)
      setSelecionados((atual) => (g.somar ? [...new Set([...atual, ...pegos])] : pegos))
      return
    }
    if (g.tipo === 'mover') {
      // Arrastou pra aba Posicionáveis (12.6): guarda uma cópia lá e o objeto volta pro lugar.
      if (souMestre && onGuardarPosicionaveis && soltouNosPosicionaveis(e)) {
        obj.alterarVarios(Object.fromEntries(g.ids.map((id) => [id, g.inicio[id]])), false)
        onGuardarPosicionaveis(objetos.filter((o) => g.ids.includes(o.id)).map(guardarObjeto))
        return
      }
      if (!g.dx && !g.dy) return
      if (turnoDoCombate && g.ids.length === 1 && cena) {
        const id = g.ids[0]
        const o = objetos.find((x) => x.id === id)
        if (o) andadoNoTurno.current[id] = (andadoNoTurno.current[id] ?? 0) + medir([{ x: g.inicio[id].x + o.width / 2, y: g.inicio[id].y + o.height / 2 }, { x: g.inicio[id].x + g.dx + o.width / 2, y: g.inicio[id].y + g.dy + o.height / 2 }], gradeDaRegua()).total
      }
      const olhares = olharesDoPasso(g.ids, g.dx, g.dy)
      const antes = Object.fromEntries(g.ids.map((id) => [id, { ...g.inicio[id], ...(olhares[id] ? { lanterna_ajuste: objetos.find((o) => o.id === id)?.lanterna_ajuste ?? null } : {}) }]))
      const depois = Object.fromEntries(g.ids.map((id) => [id, { x: g.inicio[id].x + g.dx, y: g.inicio[id].y + g.dy, ...olhares[id] }]))
      if (souMestre) {
        // volta pro início e grava pelo histórico (desfazer devolve pra cá)
        historico.current = registrar(historico.current, {
          tipo: 'alterar',
          antes,
          depois,
        })
        setVersaoHistorico((v) => v + 1)
        await obj.alterarVarios(depois)
      } else {
        obj.alterarVarios(depois, false)
        if (!(await obj.moverComoJogador(g.ids, g.dx, g.dy, olhares))) obj.alterarVarios(antes, false)
      }
      return
    }
    if (g.tipo === 'tamanhoGrupo' || g.tipo === 'girarGrupo') {
      if (!g.ultimo) return
      const depois = g.ultimo
      if (!souMestre) {
        // Jogador: cada token dele passa pela função do banco (só caixa e giro).
        for (const o of g.os) {
          const ok = await obj.transformarComoJogador({ ...o, ...depois[o.id] } as ObjetoCena)
          if (!ok) obj.alterarVarios({ [o.id]: { x: o.x, y: o.y, width: o.width, height: o.height, rotation: o.rotation } }, false)
        }
        return
      }
      historico.current = registrar(historico.current, { tipo: 'alterar', antes: Object.fromEntries(g.os.map((o) => [o.id, camposAtuais(o, depois[o.id])])), depois })
      setVersaoHistorico((v) => v + 1)
      await obj.alterarVarios(depois)
      return
    }
    if (g.tipo === 'olhar') {
      if (!g.ultimo) return
      const antes = { [g.o.id]: { lanterna_ajuste: g.o.lanterna_ajuste ?? null } }
      const depois = { [g.o.id]: { lanterna_ajuste: g.ultimo } }
      obj.alterarVarios(depois, souMestre)
      if (souMestre) {
        historico.current = registrar(historico.current, { tipo: 'alterar', antes, depois })
        setVersaoHistorico((v) => v + 1)
      } else if (!(await obj.olharComoJogador(g.o.id, g.ultimo.angulo))) obj.alterarVarios(antes, false)
      return
    }
    // Jogador (dono do token): grava pela função do banco, que só mexe na caixa e no giro.
    if (!souMestre && (g.tipo === 'tamanho' || g.tipo === 'girar')) {
      const atual = objetos.find((x) => x.id === g.o.id)
      if (atual && !(await obj.transformarComoJogador(atual))) obj.alterarVarios({ [g.o.id]: { x: g.o.x, y: g.o.y, width: g.o.width, height: g.o.height, rotation: g.o.rotation } }, false)
      return
    }
    if (g.tipo === 'tamanho' && g.ultimo) {
      historico.current = registrar(historico.current, { tipo: 'alterar', antes: { [g.o.id]: camposAtuais(g.o, g.ultimo) }, depois: { [g.o.id]: g.ultimo } })
      setVersaoHistorico((v) => v + 1)
      await obj.alterarVarios({ [g.o.id]: g.ultimo })
    }
    if (g.tipo === 'girar' && g.ultimo !== undefined) {
      historico.current = registrar(historico.current, { tipo: 'alterar', antes: { [g.o.id]: { rotation: g.o.rotation } }, depois: { [g.o.id]: { rotation: g.ultimo } } })
      setVersaoHistorico((v) => v + 1)
      await obj.alterarVarios({ [g.o.id]: { rotation: g.ultimo } })
    }
  }

  // Lanterna (pedido da Millie, 05/10): desligada, comum ou UV.
  // Antes de configurar, só "Configurar Lanterna"; depois, editar e escolher a luz.
  function menuLanterna(o: ObjetoCena, aplicar: (l: Lanterna | null) => void): ItemMenu {
    const configurar = () => {
      setSelecionados([])
      setConfigLanterna(o.id)
    }
    const escolher: ItemMenu[] = [
      { rotulo: `${!o.lanterna ? '✓ ' : ''}Desligada`, onClick: () => aplicar(null) },
      ...LANTERNAS.map((l) => ({ rotulo: `${o.lanterna === l.id ? '✓ ' : ''}${l.rotulo}`, onClick: () => aplicar(l.id) })),
    ]
    // Bateria (KAN-114): o mestre faz falhar, acaba com ela (pisca um pouco e apaga) ou troca.
    const estado = o.lanterna_estado ?? null
    const bateria: ItemMenu[] = !o.lanterna ? [] : souMestre
      ? [
          { tipo: 'linha' },
          estado
            ? { rotulo: estado === 'sem_bateria' ? 'Trocar a bateria' : 'Parar de falhar', onClick: () => mudarBateria(o, null) }
            : { rotulo: 'Fazer falhar (piscar)', onClick: () => mudarBateria(o, 'falhando') },
          ...(estado !== 'sem_bateria' ? [{ rotulo: 'Acabar a bateria', onClick: () => acabarBateria(o) }] : []),
        ]
      : estado === 'sem_bateria' ? [{ tipo: 'linha' }, { rotulo: 'Sem bateria', desativado: true, onClick: () => {} }] : []
    return {
      tipo: 'sub', rotulo: 'Lanterna', icone: faLightbulb,
      itens: o.lanterna_ajuste
        ? [{ rotulo: 'Editar Lanterna', onClick: configurar }, { tipo: 'linha' }, ...escolher, ...bateria]
        : [{ rotulo: 'Configurar Lanterna', onClick: configurar }, ...(o.lanterna ? [{ tipo: 'linha' } as ItemMenu, escolher[0]] : []), ...bateria],
    }
  }

  function mudarBateria(o: ObjetoCena, estado: ObjetoCena['lanterna_estado']) {
    obj.alterarVarios({ [o.id]: { lanterna_estado: estado } })
  }

  // Acabar a bateria: falha por uns segundos e apaga, pra mesa toda ver a luz morrendo.
  function acabarBateria(o: ObjetoCena) {
    mudarBateria(o, 'falhando')
    window.setTimeout(() => mudarBateria(o, 'sem_bateria'), 2500)
  }

  // Guarda a seta; se a lanterna estava desligada, já liga a comum.
  async function salvarAjusteDaLanterna(o: ObjetoCena, ajuste: AjusteLanterna) {
    const lanterna = o.lanterna ?? 'comum'
    obj.alterarVarios({ [o.id]: { lanterna_ajuste: ajuste, lanterna } }, souMestre)
    if (souMestre) return
    if (!(await obj.ajustarLanternaComoJogador(o.id, ajuste, lanterna))) {
      obj.alterarVarios({ [o.id]: { lanterna_ajuste: o.lanterna_ajuste ?? null, lanterna: o.lanterna ?? null } }, false)
    }
  }

  async function lanternaComoDono(o: ObjetoCena, l: Lanterna | null) {
    obj.alterarVarios({ [o.id]: { lanterna: l } }, false)
    if (!(await obj.lanternaComoJogador(o.id, l))) obj.alterarVarios({ [o.id]: { lanterna: o.lanterna ?? null } }, false)
  }

  async function virarComoDono(o: ObjetoCena, flipH: boolean, flipV: boolean) {
    obj.alterarVarios({ [o.id]: { flip_h: flipH, flip_v: flipV } }, false)
    if (!(await obj.virarComoJogador(o.id, flipH, flipV))) obj.alterarVarios({ [o.id]: { flip_h: o.flip_h, flip_v: o.flip_v } }, false)
  }

  function abrirMenu(clientX: number, clientY: number, objeto: ObjetoCena | null) {
    setMenu({ x: clientX, y: clientY, mapa: pontoNoMapa(clientX, clientY), objeto })
  }

  function menuDoObjeto(e: React.MouseEvent, o: ObjetoCena) {
    e.preventDefault()
    e.stopPropagation()
    if (panouComDireito.current) return
    if (!selecionados.includes(o.id) && podeMover(o)) setSelecionados([o.id])
    abrirMenu(e.clientX, e.clientY, o)
  }

  function soltar(e: React.DragEvent<HTMLDivElement>) {
    setSoltando(false)
    // Personagem arrastado da aba Personagens (12.8).
    // Item arrastado da aba Itens (KAN-53): entra na mesa como item interativo.
    const itemArrastado = e.dataTransfer.getData(TIPO_ARRASTO_ITEM)
    if (itemArrastado) {
      e.preventDefault()
      if (cena && souMestre) onColocarItem?.(itemArrastado, pontoNoMapa(e.clientX, e.clientY))
      return
    }
    // Coisa arrastada dos Posicionáveis (12.6): entra uma cópia onde soltou.
    const posicionavel = e.dataTransfer.getData(TIPO_ARRASTO_POSICIONAVEL)
    if (posicionavel) {
      e.preventDefault()
      if (cena && souMestre) onColocarPosicionavel?.(posicionavel, pontoNoMapa(e.clientX, e.clientY))
      return
    }
    const daBiblioteca = e.dataTransfer.getData(TIPO_ARRASTO_BIBLIOTECA)
    if (daBiblioteca) {
      e.preventDefault()
      if (cena && souMestre) onColocarDaBiblioteca?.(JSON.parse(daBiblioteca), pontoNoMapa(e.clientX, e.clientY))
      return
    }
    const ator = e.dataTransfer.getData(TIPO_ARRASTO_ATOR)
    if (ator) {
      e.preventDefault()
      if (cena) onColocarAtor(ator, pontoNoMapa(e.clientX, e.clientY))
      return
    }
    if (!souMestre || e.dataTransfer.types.includes(TIPO_INTERNO) || (arrastoInterno.current && !e.dataTransfer.types.includes('Files'))) return
    e.preventDefault()
    const origem = imagemDoArrasto({
      arquivos: Array.from(e.dataTransfer.files),
      html: e.dataTransfer.getData('text/html'),
      uris: e.dataTransfer.getData('text/uri-list'),
    })
    onSoltarImagem(origem ?? '', pontoNoMapa(e.clientX, e.clientY), mapa)
  }

  // ---- Menu do botão direito (12.8) ----

  const podeEditar = (o: ObjetoCena | null) => !!o?.item_id && !!onEditarItem && (souMestre || !!podeEditarItem?.(o.item_id))
  function editarItem(o: ObjetoCena): ItemMenu {
    const cat = itensDaCampanha.find((i) => i.id === o.item_id)?.categoria
    const rotulo = cat === 'loja' ? 'Editar Loja' : cat === 'conteiner' ? 'Editar Contêiner' : cat === 'documento' ? 'Editar Documento' : 'Editar Item'
    return { rotulo, icone: faPenToSquare, onClick: () => onEditarItem?.(o.item_id!) }
  }

  // Duplo clique abre a configuração do que é: item (loja, documento…) → ficha do item; personagem →
  // ficha; o resto (mestre) → Configurar Propriedade. Jogador sem ser dono do item: interage.
  // Anotação do mestre (KAN-123): bilhete na camada do mestre, 3×2 quadrados, já abre pra escrever.
  async function criarNota(p: Ponto) {
    if (!cena) return
    const w = Math.round(celula.w * 3)
    const h = Math.round(celula.h * 2)
    const novo = await obj.criar({ scene_id: cena.id, campaign_id: cena.campaign_id, image_url: IMAGEM_NOTA, name: 'Anotação', nota: '', layer: 'mestre', x: Math.round(p.x - w / 2), y: Math.round(p.y - h / 2), width: w, height: h })
    if (novo) setNotaEditando(novo.id)
  }

  function duploClique(o: ObjetoCena) {
    if (o.documento_id) return onAbrirDocumento?.(o.documento_id)
    if (souMestre && o.nota != null) return setNotaEditando(o.id)
    if (o.item_id && podeEditar(o)) onEditarItem?.(o.item_id)
    else if (o.item_id) onInteragir?.(o, celula)
    else if (o.actor_id) onAbrirFicha(o.actor_id)
    else if (souMestre && o.efeito && (o.image_url === IMAGEM_EFEITO || !(o.luz || o.luz_ajuste))) setConfigEfeito(o.id)
    else if (souMestre && (o.luz || o.luz_ajuste)) setConfigLuz(o.id)
    else if (souMestre) setPropriedade(o)
  }

  function itensDoMenu(): ItemMenu[] {
    if (!menu) return []
    const ping = (foco: boolean) => obj.pingar({ id: crypto.randomUUID(), x: menu.mapa.x, y: menu.mapa.y, foco, nome: nomeUsuario, userId })
    const pingItens: ItemMenu[] = [
      ...(podePingar ? [{ rotulo: 'Ping Todos', icone: faTowerBroadcast, onClick: () => ping(false) } as ItemMenu] : []),
      ...(souMestre ? [{ rotulo: 'Ping de Foco', icone: faCrosshairs, onClick: () => ping(true) } as ItemMenu] : []),
    ]
    const historicoItens: ItemMenu[] = souMestre
      ? [
          { rotulo: 'Desfazer', icone: faRotateLeft, desativado: historico.current.posicao === 0, onClick: desfazer },
          { rotulo: 'Refazer', icone: faRotateRight, desativado: historico.current.posicao >= historico.current.passos.length, onClick: refazer },
        ]
      : []
    const o = menu.objeto
    // Token de personagem: abrir a ficha e trocar a aparência (12.8).
    const doPersonagem: ItemMenu[] = o?.actor_id
      ? [
          { tipo: 'linha' },
          { rotulo: 'Ficha de Personagem', icone: faIdCard, onClick: () => onAbrirFicha(o.actor_id!) },
          // Abre o painel lateral com as imagens (12.8), que rola e fica aberto pra trocar rápido.
          ...(podeMover(o) && variacoesDe(o.actor_id).length > 1
            ? [{ rotulo: 'Variação de Token', icone: faImages, onClick: () => onAbrirVariacoes(o.id) } as ItemMenu]
            : []),
          ...(onTransformar && o.actor_id && ehAmeaca?.(o.actor_id) ? [{ rotulo: 'Transformar', icone: faBolt, onClick: () => onTransformar(o.actor_id!) } as ItemMenu] : []),
          // Quem está na cena entra no combate (o de jogador entra sozinho no Iniciar; aqui ele volta se foi tirado).
          ...(souMestre && onAdicionarAoCombate && combates.length && entraEmCombate?.(o.actor_id)
            ? [{
                tipo: 'sub', rotulo: 'Adicionar ao Combate', icone: faShieldHalved,
                itens: combates.map((c) => ({
                  rotulo: `${jaNoCombate?.(c, o.actor_id!) ? '✓ ' : ''}${c.name}${c.ativo ? ' (rodando)' : ''}`,
                  desativado: jaNoCombate?.(c, o.actor_id!),
                  onClick: () => onAdicionarAoCombate(c.id, o.actor_id!),
                })),
              } as ItemMenu]
            : []),
        ]
      : []
    if (!o || !souMestre) {
      return [
        ...pingItens,
        ...(o?.item_id
          ? [
              { rotulo: 'Interagir', icone: faHandPointer, onClick: () => onInteragir?.(o, celula) } as ItemMenu,
              { rotulo: 'Coletar Item', icone: faHandHolding, onClick: () => onInteragir?.(o, celula, true) } as ItemMenu,
            ]
          : []),
        ...(o && podeEditar(o) ? [editarItem(o)] : []),
        ...doPersonagem,
        ...(o ? itensDeImagem(imagem, o.image_url, o.name) : []),
        // Dono do token (jogador): também vira na horizontal/vertical (12.8).
        ...(o && !souMestre && podeMover(o)
          ? [
              { tipo: 'linha' } as ItemMenu,
              {
                tipo: 'sub', rotulo: 'Transformação Avançada', icone: faSlidersH,
                itens: [
                  { rotulo: 'Virar Horizontalmente', icone: faLeftRight, onClick: () => virarComoDono(o, !o.flip_h, o.flip_v) },
                  { rotulo: 'Virar Verticalmente', icone: faUpDown, onClick: () => virarComoDono(o, o.flip_h, !o.flip_v) },
                ],
              } as ItemMenu,
              ...(o.layer !== 'mapa' ? [menuLanterna(o, (l) => lanternaComoDono(o, l))] : []),
            ]
          : []),
        ...(o && !souMestre && ehMeuToken?.(o)
          ? [
              { tipo: 'linha' } as ItemMenu,
              { rotulo: 'Excluir Token', icone: faTrash, perigo: true, onClick: () => excluirComoDono([o.id]) } as ItemMenu,
            ]
          : []),
        ...(souMestre
          ? [
              { tipo: 'linha' } as ItemMenu,
              ...(!o ? [{ rotulo: 'Adicionar Anotação', icone: faNoteSticky, onClick: () => criarNota(menu.mapa) } as ItemMenu] : []),
              ...(!o && onEsconderDocumento
                ? [documentos.length
                    ? ({ tipo: 'sub', rotulo: 'Esconder Documento', icone: faFileLines, itens: documentos.map((d) => ({ rotulo: d.titulo || 'Sem título', onClick: () => onEsconderDocumento(d.id, menu.mapa) })) } as ItemMenu)
                    : ({ rotulo: 'Esconder Documento (crie um em Documentos)', icone: faFileLines, desativado: true, onClick: () => {} } as ItemMenu)]
                : []),
              { rotulo: 'Colar', icone: faPaste, desativado: !copiados.current.length, onClick: () => colar(menu.mapa) } as ItemMenu,
              ...historicoItens,
            ]
          : []),
      ]
    }
    const ids = selecionados.includes(o.id) ? selecionados : [o.id]
    const todosTravados = ids.every((id) => objetos.find((x) => x.id === id)?.locked)
    const agrupados = ids.some((id) => objetos.find((x) => x.id === id)?.group_id)
    const cada = (f: (x: ObjetoCena) => CamposObjeto) =>
      Object.fromEntries(ids.flatMap((id) => {
        const x = objetos.find((y) => y.id === id)
        return x ? [[id, f(x)]] : []
      }))
    return [
      ...pingItens,
      { tipo: 'linha' },
      { rotulo: 'Copiar', icone: faCopy, onClick: () => copiar(ids) },
      { rotulo: 'Colar', icone: faPaste, desativado: !copiados.current.length, onClick: () => colar(menu.mapa) },
      ...historicoItens,
      ...doPersonagem,
      ...itensDeImagem(imagem, o.image_url, o.name),
      { tipo: 'linha' },
      ...(o.item_id ? [editarItem(o), { rotulo: 'Interagir', icone: faHandPointer, onClick: () => onInteragir?.(o, celula) } as ItemMenu] : []),
      { rotulo: 'Configurar Propriedade', icone: faUserGear, onClick: () => setPropriedade(o) },
      ...(!o.item_id && !o.actor_id && !o.character_id && onCriarItemDoObjeto
        ? [{ rotulo: 'Criar Item', icone: faSquarePlus, onClick: () => onCriarItemDoObjeto(o) } as ItemMenu]
        : []),
      {
        tipo: 'sub', rotulo: 'Vincular Item', icone: faBriefcase,
        itens: [
          { rotulo: `${!o.item_id ? '✓ ' : ''}Nenhum`, onClick: () => alterar(cada(() => ({ item_id: null }))) },
          ...itensDaCampanha.map((i) => ({ rotulo: `${o.item_id === i.id ? '✓ ' : ''}${i.name}`, onClick: () => alterar(cada(() => ({ item_id: i.id }))) })),
        ],
      },
      ...(o.layer !== 'mapa' ? [menuLanterna(o, (l) => alterar(cada(() => ({ lanterna: l }))))] : []),
      {
        tipo: 'sub', rotulo: 'Luz Ambiente', icone: faSun,
        itens: [
          { rotulo: 'Configurar Luz', onClick: () => setConfigLuz(o.id) },
          { tipo: 'linha' },
          {
            rotulo: temLuzAmbiente(o) ? 'Apagar Luz' : 'Acender Luz',
            onClick: () => alterar(cada((x) => {
              const atual = luzCompleta(x.luz_ajuste ?? (x.luz ? null : { raio: 4 }))
              return { luz_ajuste: { ...atual, ligada: !temLuzAmbiente(o) } }
            })),
          },
        ],
      },
      {
        tipo: 'sub', rotulo: 'Efeito Animado', icone: faFire,
        itens: [
          { rotulo: o.efeito ? 'Configurar Efeito' : 'Criar Efeito', onClick: () => setConfigEfeito(o.id) },
          ...(o.efeito ? [{ tipo: 'linha' } as ItemMenu, { rotulo: 'Tirar Efeito', onClick: () => alterar(cada(() => ({ efeito: null }))) } as ItemMenu] : []),
        ],
      },
      { rotulo: `${o.so_uv ? '✓ ' : ''}Só Aparece na Luz UV`, icone: faEye, onClick: () => alterar(cada(() => ({ so_uv: !o.so_uv }))) },
      {
        tipo: 'sub', rotulo: 'Alterar Camada', icone: faLayerGroup,
        itens: CAMADAS.map((c) => ({ rotulo: `${o.layer === c.id ? '✓ ' : ''}${c.rotulo}`, onClick: () => alterar(cada(() => ({ layer: c.id }))) })),
      },
      { tipo: 'linha' },
      { rotulo: 'Trazer para a Frente', icone: faArrowUpWideShort, onClick: () => alterar(Object.fromEntries(Object.entries(ordemParaFrente(objetos, ids)).map(([id, sort]) => [id, { sort }]))) },
      { rotulo: 'Enviar para Trás', icone: faArrowDownWideShort, onClick: () => alterar(Object.fromEntries(Object.entries(ordemParaTras(objetos, ids)).map(([id, sort]) => [id, { sort }]))) },
      {
        rotulo: todosTravados ? 'Desbloquear Posição' : 'Travar Posição', icone: todosTravados ? faLockOpen : faLock,
        onClick: () => alterar(cada(() => ({ locked: !todosTravados }))),
      },
      { tipo: 'linha' },
      {
        tipo: 'sub', rotulo: 'Transformação Avançada', icone: faSlidersH,
        itens: [
          { rotulo: 'Agrupar', icone: faObjectGroup, desativado: ids.length < 2, onClick: () => { const g = crypto.randomUUID(); alterar(cada(() => ({ group_id: g }))) } },
          { rotulo: 'Desagrupar', icone: faObjectUngroup, desativado: !agrupados, onClick: () => alterar(cada(() => ({ group_id: null }))) },
          { tipo: 'linha' },
          { rotulo: 'Virar Horizontalmente', icone: faLeftRight, onClick: () => alterar(cada((x) => ({ flip_h: !x.flip_h }))) },
          { rotulo: 'Virar Verticalmente', icone: faUpDown, onClick: () => alterar(cada((x) => ({ flip_v: !x.flip_v }))) },
        ],
      },
      { tipo: 'linha' },
      { rotulo: 'Eliminar', icone: faTrash, perigo: true, onClick: () => eliminar(ids) },
    ]
  }

  const grade = cena && cena.grid_type !== 'sem' ? cena : null
  const celula = cena ? celulaDaGrade(cena, mapa) : { w: 100, h: 100 }
  const hex = grade?.grid_type === 'hexagono' ? ladrilhoHex(celula.w) : null
  // Lanternas ligadas dos tokens que essa pessoa vê.
  const cones = conesComParedes([...luzesDoAmbiente(objetos, celula, veTudo), ...conesDosTokens(objetos, celula, veTudo)], segs)
  const caminhoUv = caminhoDaLuzUv(cones)
  const traco = grade ? tracoDaGrade(grade.grid_style, grade.grid_thickness) : undefined
  // Alças e giro: o mestre e o dono do token (12.8).
  const selecionadoUnico = selecionados.length === 1 ? objetos.find((o) => o.id === selecionados[0]) ?? null : null
  const unico = selecionadoUnico && podeMover(selecionadoUnico) ? selecionadoUnico : null
  const alcaPx = 7 / vista.escala
  // Vários selecionados: alças e giro em volta do grupo inteiro (só os que essa pessoa pode mexer).
  const grupoSelecionado = selecionados.length > 1 ? objetos.filter((o) => selecionados.includes(o.id) && podeMover(o) && !o.locked) : []
  const caixaGrupo = grupoSelecionado.length > 1 ? caixaDoGrupo(grupoSelecionado) : null

  return (
    <div
      ref={palcoRef}
      className={`mesa-palco${soltando ? ' soltando' : ''}${configLanterna ? ' configurando-lanterna' : ''}`}
      aria-label="Cena"
      style={{ background: cena?.background_color ?? undefined }}
      onPointerDown={comecarNoMapa}
      onPointerMove={mover}
      onPointerUp={(e) => terminar(e)}
      onDoubleClick={() => {
        if (desenho.aoDuploClique() || som.aoDuploClique() || configLanterna) return
        // Clicar no objeto prende o ponteiro no palco, então o duplo clique chega aqui: vale o
        // objeto que foi apertado (anotação, ficha, luz…).
        const o = tocado.current ? objetos.find((x) => x.id === tocado.current) : undefined
        if (o) duploClique(o)
      }}
      onPointerCancel={() => (gesto.current = null)}
      // Perdeu o mouse no meio de arrastar o mapa (janela, menu…): o arraste acaba, não fica preso.
      onLostPointerCapture={() => {
        if (gesto.current?.tipo === 'mapa') gesto.current = null
      }}
      onContextMenu={(e) => {
        e.preventDefault()
        if (desenho.aoMenu(e) || som.aoMenu(e)) return
        if (!panouComDireito.current) abrirMenu(e.clientX, e.clientY, null)
      }}
      onDragStart={(e) => e.preventDefault()}
      onDragOver={(e) => {
        if (e.dataTransfer.types.includes(TIPO_ARRASTO_ATOR) || e.dataTransfer.types.includes(TIPO_ARRASTO_POSICIONAVEL) || e.dataTransfer.types.includes(TIPO_ARRASTO_ITEM) || e.dataTransfer.types.includes(TIPO_ARRASTO_BIBLIOTECA)) {
          e.preventDefault()
          return
        }
        if (!souMestre || e.dataTransfer.types.includes(TIPO_INTERNO) || (arrastoInterno.current && !e.dataTransfer.types.includes('Files'))) return
        e.preventDefault()
        setSoltando(true)
      }}
      onDragLeave={() => setSoltando(false)}
      onDrop={soltar}
    >
      {cena ? (
        <div className="mesa-loucura" style={filtroVisao ? { filter: filtroVisao } : undefined}>
        <div
          className="mesa-mundo"
          style={{
            width: mapa.w,
            height: mapa.h,
            transform: `translate(${vista.x}px, ${vista.y}px) scale(${vista.escala})`,
            filter: filtroAmbiente(cena.luminosity, cena.saturation, cena.shadows),
          }}
        >
          {cena.background_url && <img className="mesa-mundo-fundo" src={cena.background_url} alt="" draggable={false} />}
          {grade && (
            <svg className="mesa-grade" width={mapa.w} height={mapa.h} aria-hidden>
              <defs>
                <pattern id={`grade-${grade.id}`} width={hex ? hex.largura : celula.w} height={hex ? hex.altura : celula.h} patternUnits="userSpaceOnUse">
                  <path d={hex ? hex.caminho : `M${celula.w} 0H0V${celula.h}`} fill="none" stroke={grade.grid_color} strokeWidth={grade.grid_thickness} strokeDasharray={traco} />
                </pattern>
              </defs>
              <rect width="100%" height="100%" fill={`url(#grade-${grade.id})`} opacity={grade.grid_opacity} />
              {/* A borda de fora fecha a última coluna e a última linha (o padrão só desenha em cima e à esquerda). */}
              {!hex && (
                <rect
                  x={grade.grid_thickness / 2} y={grade.grid_thickness / 2}
                  width={Math.max(0, mapa.w - grade.grid_thickness)} height={Math.max(0, mapa.h - grade.grid_thickness)}
                  fill="none" stroke={grade.grid_color} strokeWidth={grade.grid_thickness} strokeDasharray={traco} opacity={grade.grid_opacity}
                />
              )}
            </svg>
          )}

          {/* Escuridão (a da cena + as áreas pintadas) recortada pelas lanternas. O mestre vê os tokens
              por cima dela; o jogador não (vai depois dos tokens, mais abaixo). */}
          {veTudo && <LuzesNoPalco mapa={mapa} souMestre nivel={cena.darkness} areas={esc.areas} cones={cones} celula={celula} />}

          {/* Só na luz UV: pros jogadores, aparece só onde a luz UV bate. */}
          {!veTudo && caminhoUv && (
            <div className="mesa-uv" style={{ width: mapa.w, height: mapa.h, clipPath: `path('${caminhoUv}')` }} aria-hidden>
              {objetos.filter((o) => o.so_uv && o.layer !== 'mestre').map((o) => (
                <div key={o.id} className="mesa-objeto" style={{ left: o.x, top: o.y, width: o.width, height: o.height, transform: `rotate(${o.rotation}deg)` }}>
                  <img src={o.image_url} alt="" draggable={false} style={{ transform: `scale(${o.flip_h ? -1 : 1}, ${o.flip_v ? -1 : 1})` }} />
                </div>
              ))}
            </div>
          )}

          {[...visiveis]
            .sort((a, b) => ORDEM_CAMADA[a.layer] - ORDEM_CAMADA[b.layer] || a.sort - b.sort)
            .map((o) => (
              <div
                key={o.id}
                className={`mesa-objeto${selecionados.includes(o.id) ? ' selecionado' : ''}${focado === o.id ? ' focado' : ''}${o.layer !== 'mapa' ? ' token' : ''}${o.layer === 'mestre' ? ' camada-mestre' : ''}${!veTudo && o.layer !== 'mapa' && o.character_id !== null && personagensDaVisao.includes(o.character_id) ? ' meu' : ''}${podeMover(o) && !o.locked ? ' mexivel' : ''}${o.luz ? ' luz' : ''}${o.so_uv ? ' so-uv' : ''}${o.item_id ? ' interativo' : ''}${obj.transformando.includes(o.id) ? ' transformando' : ''}`}
                style={{ left: o.x, top: o.y, width: o.width, height: o.height, transform: `rotate(${o.rotation}deg)`, ['--borda' as string]: `${2 / vista.escala}px`, ['--px' as string]: `${1 / vista.escala}px` }}
                onPointerDown={(e) => pegarObjeto(e, o)}
                onPointerEnter={() => (sobre.current = o.id)}
                onPointerLeave={() => sobre.current === o.id && (sobre.current = null)}
                onContextMenu={(e) => menuDoObjeto(e, o)}
                onDoubleClick={(e) => {
                  // Com Desenho/Som ligados, o duplo clique é da ferramenta (fechar polígono, editar).
                  if (desenho.ativo || som.ativo || configLanterna) return
                  e.stopPropagation()
                  duploClique(o)
                }}
              >
                {o.nota != null ? (
                  // Anotação do mestre (KAN-123): o bilhete no lugar da imagem; duplo clique escreve.
                  notaEditando === o.id ? (
                    <textarea
                      className="mesa-nota editando"
                      autoFocus
                      defaultValue={o.nota}
                      onFocus={(e) => e.target.setSelectionRange(e.target.value.length, e.target.value.length)}
                      placeholder="Escreva a anotação…"
                      style={{ fontSize: Math.max(14, celula.h * 0.32) }}
                      onPointerDown={(e) => e.stopPropagation()}
                      onKeyDown={(e) => { e.stopPropagation(); if (e.key === 'Escape') (e.target as HTMLTextAreaElement).blur() }}
                      onBlur={(e) => { setNotaEditando(null); if (e.target.value !== o.nota) obj.alterarVarios({ [o.id]: { nota: e.target.value } }) }}
                    />
                  ) : (
                    <div className="mesa-nota" style={{ fontSize: Math.max(14, celula.h * 0.32) }}>{o.nota || 'Anotação vazia (duplo clique pra escrever)'}</div>
                  )
                ) : (
                  <img src={o.image_url} alt={o.name ?? ''} draggable={false} style={{ transform: `scale(${o.flip_h ? -1 : 1}, ${o.flip_v ? -1 : 1})` }} />
                )}
                {obj.transformando.includes(o.id) && <span className="token-transformacao" aria-hidden />}
                {o.locked && selecionados.includes(o.id) && <FontAwesomeIcon icon={faLock} className="mesa-objeto-trava" style={{ fontSize: 16 / vista.escala }} />}
                {(() => {
                  // Mira em cima do token marcado: uma por pessoa, na cor dela; a minha mais forte.
                  const meu = meusAlvos.includes(o.id)
                  const quemMais = Object.entries(outrosAlvos).filter(([, m]) => m.alvos.includes(o.id))
                  const deQuem = quemMais.map(([, m]) => m.nome)
                  if (!meu && !deQuem.length) return null
                  return (
                    <span className={`mesa-mira${meu ? ' minha' : ''}`} title={[meu ? 'Seu alvo' : '', ...deQuem.map((n) => `Alvo de ${n}`)].filter(Boolean).join(' · ')}>
                      {meu && <FontAwesomeIcon icon={faCrosshairs} style={{ color: corDe(userId) }} />}
                      {quemMais.map(([id]) => <FontAwesomeIcon key={id} icon={faCrosshairs} className="de-outro" style={{ color: corDe(id) }} />)}
                    </span>
                  )
                })()}
              </div>
            ))}

          {/* Efeitos 3D das ações: por cima dos tokens, embaixo da escuridão e da névoa. */}
          <AcoesNoPalco
            mensagens={mensagens}
            objetos={objetos}
            vista={vista}
            metro={celula.w / (cena.grid_distance || 1.5)}
            tamanho={() => { const p = palcoRef.current; return p ? { w: p.clientWidth, h: p.clientHeight } : null }}
          />

          {/* Jogador (ou o mestre vendo como jogador): a escuridão cobre também os tokens, então só
              aparece o que a luz pega; os tokens do próprio jogador ficam por cima (bug 26/10). */}
          {!veTudo && !veNoEscuro && <LuzesNoPalco mapa={mapa} souMestre={false} nivel={cena.darkness} areas={esc.areas} cones={cones} celula={celula} sobreTokens />}

          {/* Névoa de guerra: por cima dos tokens, das luzes e dos efeitos. */}
          {ligada && (
            <NevoaViva
              mapa={mapa} areas={nev.areas} olhos={olhos} meus={meusNaCena} celula={celula} mestre={veTudo}
              reserva={<NevoaDeGuerra mapa={mapa} areas={nev.areas} olhos={olhos} meus={meusNaCena} celula={celula} mestre={veTudo} />}
            />
          )}

          {/* O olho na frente do token: arrastar vira o olhar e a lanterna. */}
          {unico && !unico.locked && unico.layer === 'token' && ((nevoaSozinha && !!unico.character_id) || !!unico.lanterna) && (() => {
            const a = lanternaNoMapa(unico).angulo
            const d = Math.max(unico.width, unico.height) / 2 + 30 / vista.escala
            return (
              <span
                className="mesa-olhar"
                role="button"
                aria-label="Virar o olhar"
                title="Arraste pra virar o olhar (a lanterna vai junto). Shift: de 45 em 45 graus"
                style={{ left: unico.x + unico.width / 2 + Math.cos(a) * d, top: unico.y + unico.height / 2 + Math.sin(a) * d, transform: `translate(-50%, -50%) scale(${1 / vista.escala})` }}
                onPointerDown={(e) => pegarOlhar(e, unico)}
              >
                <FontAwesomeIcon icon={faEye} />
              </span>
            )
          })()}

          {/* Alças de tamanho e a bolinha de girar, por cima de tudo (12.8) */}
          {unico && !unico.locked && (
            <div
              className="mesa-selecao"
              style={{ left: unico.x, top: unico.y, width: unico.width, height: unico.height, transform: `rotate(${unico.rotation}deg)`, ['--borda' as string]: `${2 / vista.escala}px` }}
            >
              {ALCAS.map((a) => (
                <span
                  key={`${a.hx}${a.hy}`}
                  className="mesa-alca"
                  style={{ width: alcaPx, height: alcaPx, left: `${(a.hx + 1) * 50}%`, top: `${(a.hy + 1) * 50}%`, cursor: a.hx === 0 ? 'ns-resize' : a.hy === 0 ? 'ew-resize' : a.hx === a.hy ? 'nwse-resize' : 'nesw-resize' }}
                  onPointerDown={(e) => pegarAlca(e, unico, a)}
                />
              ))}
              <span className="mesa-giro" style={{ width: alcaPx * 1.4, height: alcaPx * 1.4, top: -alcaPx * 2.6, right: -alcaPx * 2.6 }} onPointerDown={(e) => pegarGiro(e, unico)} title="Girar" />
            </div>
          )}

          {caixaGrupo && (
            <div
              className="mesa-selecao mesa-selecao-grupo"
              style={{ left: caixaGrupo.x, top: caixaGrupo.y, width: caixaGrupo.width, height: caixaGrupo.height, ['--borda' as string]: `${2 / vista.escala}px` }}
            >
              {ALCAS.map((a) => (
                <span
                  key={`${a.hx}${a.hy}`}
                  className="mesa-alca"
                  style={{ width: alcaPx, height: alcaPx, left: `${(a.hx + 1) * 50}%`, top: `${(a.hy + 1) * 50}%`, cursor: a.hx === 0 ? 'ns-resize' : a.hy === 0 ? 'ew-resize' : a.hx === a.hy ? 'nwse-resize' : 'nesw-resize' }}
                  onPointerDown={(e) => pegarAlcaDoGrupo(e, grupoSelecionado, a)}
                />
              ))}
              <span className="mesa-giro" style={{ width: alcaPx * 1.4, height: alcaPx * 1.4, top: -alcaPx * 2.6, right: -alcaPx * 2.6 }} onPointerDown={(e) => pegarGiroDoGrupo(e, grupoSelecionado)} title="Girar todos" />
            </div>
          )}

          {caixa && (
            <div
              className="mesa-caixa-selecao"
              style={{
                left: Math.min(caixa.a.x, caixa.b.x),
                top: Math.min(caixa.a.y, caixa.b.y),
                width: Math.abs(caixa.b.x - caixa.a.x),
                height: Math.abs(caixa.b.y - caixa.a.y),
                ['--borda' as string]: `${1.5 / vista.escala}px`,
              }}
            />
          )}

          {/* Desenhos (12.13): por cima do mapa e da grade, embaixo dos tokens só quando não se está desenhando. */}
          {desenho.camada}
          {/* Brilho das lanternas por cima dos tokens e desenhos (a UV pinta de roxo). */}
          <BrilhoDasLanternas mapa={mapa} cones={cones} celula={celula} />
          {/* Efeitos animados (fogo, água, nuvem…), por cima da escuridão. */}
          <EfeitosNoPalco objetos={visiveis.filter((o) => o.efeito)} celula={celula} />
          {som.camada}
          {escuro.camada}
          {nevoa.camada}
          {paredes.camada}
          {moldes.camada}

          {/* Alcance visível (KAN-115): com a ferramenta de alvos, os círculos de curto/médio/longo/
              extremo em volta de quem ataca (o token selecionado; o jogador, o dele) e a distância
              até cada alvo marcado. */}
          {cena && ferramenta === 'alvos' && (() => {
            const daMesa = (o: ObjetoCena) => o.layer !== 'mapa'
            const meus = objetos.filter((o) => daMesa(o) && o.character_id && meusPersonagens.includes(o.character_id))
            const sel = objetos.find((o) => daMesa(o) && selecionados.includes(o.id) && (souMestre || meus.includes(o)))
            const de = sel ?? (souMestre ? null : meus[0] ?? null)
            if (!de) return null
            const mpq = cena.grid_distance || 1.5
            const px = 1 / vista.escala
            const cx = de.x + de.width / 2
            const cy = de.y + de.height / 2
            return (
              <svg className="mesa-regua mesa-alcance" width={mapa.w} height={mapa.h} aria-hidden>
                {faixasDoAlcance(alcances).map((f) => {
                  const r = raioDaFaixa(de, f.metros, celula, mpq)
                  return (
                    <g key={f.id}>
                      <circle cx={cx} cy={cy} r={r} fill="none" stroke="#000" strokeWidth={4 * px} opacity={0.45} />
                      <circle cx={cx} cy={cy} r={r} fill="none" stroke="#e8e8ec" strokeWidth={1.5 * px} strokeDasharray={`${8 * px} ${6 * px}`} />
                      <text x={cx} y={cy - r - 6 * px} fontSize={13 * px} className="mesa-regua-trecho">{f.rotulo} · {textoDaDistancia(f.metros, cena)}</text>
                    </g>
                  )
                })}
                {meusAlvos.map((id) => {
                  const t = objetos.find((o) => o.id === id)
                  if (!t || t.id === de.id) return null
                  const m = distanciaEmMetros(de, t, celula, mpq)
                  return (
                    <g key={id}>
                      <line x1={cx} y1={cy} x2={t.x + t.width / 2} y2={t.y + t.height / 2} stroke="#e8e8ec" strokeWidth={1.5 * px} opacity={0.7} />
                      <text x={t.x + t.width / 2} y={t.y + t.height + 18 * px} fontSize={15 * px} className="mesa-regua-trecho">
                        {textoDaDistancia(m, cena)} · {faixaDaDistancia(m, alcances)}
                      </text>
                    </g>
                  )
                })}
              </svg>
            )
          })()}

          {/* Movimento contado (KAN-120): arrastando um token, a linha de onde saiu e os metros; no
              combate, o total do turno contra o deslocamento (vermelho quando passa). */}
          {cena && (() => {
            const g = gesto.current
            if (g?.tipo !== 'mover' || g.ids.length !== 1 || (!g.dx && !g.dy)) return null
            const o = objetos.find((x) => x.id === g.ids[0])
            if (!o || o.layer === 'mapa') return null
            const de = { x: g.inicio[o.id].x + o.width / 2, y: g.inicio[o.id].y + o.height / 2 }
            const ate = { x: o.x + o.width / 2, y: o.y + o.height / 2 }
            const agora = medir([de, ate], gradeDaRegua()).total
            const desloc = deslocamentoDe?.(o) ?? null
            const total = turnoDoCombate ? Math.round(((andadoNoTurno.current[o.id] ?? 0) + agora) * 10) / 10 : null
            const passou = total !== null && passouDoDeslocamento(total, desloc)
            const px = 1 / vista.escala
            return (
              <svg className={`mesa-regua mesa-movimento${passou ? ' passou' : ''}`} width={mapa.w} height={mapa.h} aria-hidden>
                <line x1={de.x} y1={de.y} x2={ate.x} y2={ate.y} stroke="#000" strokeWidth={7 * px} opacity={0.55} />
                <line x1={de.x} y1={de.y} x2={ate.x} y2={ate.y} stroke={passou ? '#ff6b6b' : '#e8e8ec'} strokeWidth={3 * px} strokeDasharray={`${8 * px} ${5 * px}`} />
                <circle cx={de.x} cy={de.y} r={5 * px} fill="#e8e8ec" stroke="#000" strokeWidth={1.5 * px} />
                <text x={ate.x + o.width / 2 + 10 * px} y={ate.y} fontSize={17 * px} className="mesa-regua-total">
                  {textoDaDistancia(agora, cena)}
                  {total !== null && total !== agora ? ` · ${textoDaDistancia(total, cena)} no turno` : ''}
                  {total !== null && desloc !== null ? ` / ${textoDaDistancia(desloc, cena)}` : ''}
                </text>
              </svg>
            )
          })()}

          {/* Réguas: a minha e a de quem mais estiver medindo (12.13). */}
          {cena && (() => {
            const todas = [
              ...(regua ? [{ chave: 'eu', nome: '', cor: corDe(userId), pontos: [...regua.pontos, regua.atual] }] : []),
              ...Object.values(obj.reguas).filter((r) => r.userId !== userId && r.pontos).map((r) => ({ chave: r.userId, nome: r.nome, cor: corDe(r.userId), pontos: r.pontos! })),
            ].filter((r) => r.pontos.length > 1)
            if (!todas.length) return null
            const px = 1 / vista.escala
            return (
              <svg className="mesa-regua" width={mapa.w} height={mapa.h} aria-hidden>
                {todas.map((r) => {
                  const m = medir(r.pontos, gradeDaRegua())
                  const fim = r.pontos[r.pontos.length - 1]
                  return (
                    <g key={r.chave}>
                      <polyline points={r.pontos.map((p) => `${p.x},${p.y}`).join(' ')} fill="none" stroke="#000" strokeWidth={7 * px} strokeLinejoin="round" opacity={0.55} />
                      <polyline points={r.pontos.map((p) => `${p.x},${p.y}`).join(' ')} fill="none" stroke={r.cor} strokeWidth={3 * px} strokeLinejoin="round" />
                      {r.pontos.map((p, i) => <circle key={i} cx={p.x} cy={p.y} r={5 * px} fill={r.cor} stroke="#000" strokeWidth={1.5 * px} />)}
                      {r.pontos.length > 2 && m.trechos.map((t, i) => (
                        <text key={i} x={(r.pontos[i].x + r.pontos[i + 1].x) / 2} y={(r.pontos[i].y + r.pontos[i + 1].y) / 2 - 8 * px} fontSize={13 * px} className="mesa-regua-trecho">
                          {textoDaDistancia(t, cena)}
                        </text>
                      ))}
                      <text x={fim.x + 12 * px} y={fim.y - 12 * px} fontSize={17 * px} className="mesa-regua-total">
                        {textoDaDistancia(m.total, cena)}{r.nome ? ` · ${r.nome}` : ''}
                      </text>
                    </g>
                  )
                })}
              </svg>
            )
          })()}

          {/* Configurar Lanterna: a seta que está sendo desenhada. */}
          {seta && (
            <svg className="mesa-seta-lanterna" width={mapa.w} height={mapa.h} aria-hidden>
              <defs>
                <marker id="seta-lanterna-ponta" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse">
                  <path d="M0 0L10 5L0 10z" fill="#ffe9b8" />
                </marker>
              </defs>
              {/* Prévia da luz: a seta decide a direção e até onde ela vai. */}
              {(() => {
                const o = objetos.find((x) => x.id === configLanterna)
                if (!o || Math.hypot(seta.b.x - seta.a.x, seta.b.y - seta.a.y) < 5) return null
                const c = coneDaLanterna({ ...o, lanterna_ajuste: ajusteDaSeta(o, seta.a, seta.b) }, o.lanterna ?? 'comum', celula)
                const m = setaNoAlcance(seta.a, seta.b, o.lanterna ?? 'comum', celula, cena?.grid_distance || 1.5)
                const px = 1 / vista.escala
                return (
                  <>
                    <path d={caminhoDoCone(c)} fill="rgba(255,233,184,0.12)" stroke="#ffe9b8" strokeWidth={1.5 * px} strokeDasharray={`${6 * px} ${4 * px}`} />
                    {/* Até onde a luz vai, em metros (pela grade da cena). */}
                    <text x={seta.b.x + 12 * px} y={seta.b.y - 12 * px} fontSize={17 * px} className="mesa-regua-total">
                      {cena ? textoDaDistancia(m.metros, cena) : ''} · {m.quadrados} {m.quadrados === 1 ? 'quadrado' : 'quadrados'}
                    </text>
                  </>
                )
              })()}
              <line x1={seta.a.x} y1={seta.a.y} x2={seta.b.x} y2={seta.b.y} stroke="#ffe9b8" strokeWidth={3 / vista.escala} markerEnd="url(#seta-lanterna-ponta)" />
              <circle cx={seta.a.x} cy={seta.a.y} r={5 / vista.escala} fill="#ffe9b8" />
            </svg>
          )}

          {obj.sorteio && <SetaDoSorteio key={obj.sorteio.id} sorteio={obj.sorteio} tokens={objetos} escala={vista.escala} onFim={obj.limparSorteio} />}
          {pings.map((p) => (
            <span key={p.id} className="mesa-ping" style={{ left: p.x, top: p.y, ['--escala' as string]: String(1 / vista.escala), ['--cor' as string]: p.userId ? corDe(p.userId) : undefined }}>
              <span className="mesa-ping-nome">{p.nome}</span>
            </span>
          ))}
        </div>
        </div>
      ) : (
        <p className="mesa-palco-vazio">{souMestre ? 'Nenhuma cena ativa. Crie uma na aba Cenas ou arraste uma imagem pra cá.' : 'Nenhuma cena ativa'}</p>
      )}
      {/* Filtro de iluminação: uma luz colorida por cima do mapa inteiro (lua de sangue, luz verde…). */}
      {cena?.filtro_cor && <div className="mesa-filtro-luz" style={{ background: cena.filtro_cor, opacity: cena.filtro_intensidade }} aria-hidden />}
      {cena?.weather === 'nevoa' && <NevoaNaTela cor={cena.weather_cor} />}
      {cena?.weather && cena.weather !== 'nevoa' && <EfeitoClimatico key={cena.weather} clima={cena.weather} cor={cena.weather_cor} />}
      {cena && efeitoDoOculto && <VisaoDoOcultoNaTela />}
      {cena && loucura.intensidade > 0 && <LoucuraNaTela loucura={loucura} />}
      {cena && ferimento.intensidade > 0 && <FerimentoNaTela ferimento={ferimento} />}
      {soltando && <div className="mesa-soltar">{cena?.background_url ? 'Solte pra colocar a imagem na cena' : 'Solte pra usar como fundo da cena'}</div>}
      {aviso && !soltando && <div className="mesa-soltar" role="status">{aviso}</div>}
      {souMestre && cena && (
        comoJogador ? (
          <div className="mesa-visao-jogador" role="status" onPointerDown={(e) => e.stopPropagation()}>
            <FontAwesomeIcon icon={faEye} /> Vendo como {comoJogador.nome ?? 'jogador'}
            <button type="button" onClick={() => setComoJogador(null)}>Voltar à visão do mestre</button>
          </div>
        ) : (
          <button
            type="button"
            className="mesa-visao-botao"
            onPointerDown={(e) => e.stopPropagation()}
            title="Ver a mesa como um jogador vê. Com o token de um personagem selecionado, como aquele personagem."
            onClick={() => {
              const o = objetos.find((x) => selecionados.includes(x.id) && x.character_id)
              setComoJogador(o ? { personagens: [o.character_id!], nome: o.name || null } : { personagens: [], nome: null })
            }}
          >
            <FontAwesomeIcon icon={faEye} /> Ver como jogador
          </button>
        )
      )}
      {configLanterna && (
        <p className="mesa-desenho-aviso" role="status">
          Configurar Lanterna: <kbd>Clique + Arraste</kbd> partindo da lanterna do token, na direção da luz; o tamanho da seta é até onde a luz vai (anda de quadrado em quadrado e mostra os metros) · <kbd>Esc</kbd> cancela
        </p>
      )}

      {/* O menu não pode deixar o clique cair no mapa (o palco captura o ponteiro). */}
      {menu && (
        <div onPointerDown={(e) => e.stopPropagation()} onPointerUp={(e) => e.stopPropagation()} onContextMenu={(e) => e.stopPropagation()}>
          <MenuContexto x={menu.x} y={menu.y} itens={itensDoMenu()} onFechar={() => setMenu(null)} />
        </div>
      )}

      <div onPointerDown={(e) => e.stopPropagation()} onPointerUp={(e) => e.stopPropagation()} onContextMenu={(e) => e.stopPropagation()} onDoubleClick={(e) => e.stopPropagation()}>
        {desenho.janelas}
        {som.janelas}
        {escuro.janelas}
        {nevoa.janelas}
        {paredes.janelas}
        {moldes.barra}
      </div>

      {(() => {
        const o = configLuz ? objetos.find((x) => x.id === configLuz.id) : null
        if (!o || !configLuz) return null
        const original = configLuz.original ?? null
        return (
          <ConfigurarLuz
            key={o.id}
            objeto={o}
            onPrevia={(l: LuzAmbiente) => obj.alterarVarios({ [o.id]: { luz_ajuste: l } }, false)}
            onSalvar={(l) => {
              // Desfazer volta pra como estava antes de abrir a janela (não pra última prévia).
              fazer({ tipo: 'alterar', antes: { [o.id]: { luz_ajuste: original } }, depois: { [o.id]: { luz_ajuste: l } } })
              setConfigLuz(null)
            }}
            onFechar={() => {
              obj.alterarVarios({ [o.id]: { luz_ajuste: original } }, false)
              setConfigLuz(null)
            }}
          />
        )
      })()}

      {(() => {
        const o = configEfeito ? objetos.find((x) => x.id === configEfeito.id) : null
        if (!o || !configEfeito) return null
        const original = configEfeito.original ?? null
        return (
          <ConfigurarEfeito
            key={o.id}
            objeto={o.efeito ? o : { ...o, efeito: efeitoPadrao('fogo') }}
            onPrevia={(e: Efeito) => obj.alterarVarios({ [o.id]: { efeito: e } }, false)}
            onSalvar={(e) => {
              fazer({ tipo: 'alterar', antes: { [o.id]: { efeito: original } }, depois: { [o.id]: { efeito: e } } })
              setConfigEfeito(null)
            }}
            onFechar={() => {
              obj.alterarVarios({ [o.id]: { efeito: original } }, false)
              setConfigEfeito(null)
            }}
          />
        )
      })()}

      {propriedade && (
        <ConfigurarPropriedade
          objeto={propriedade}
          jogadores={jogadores}
          onSalvar={(campos) => { alterar({ [propriedade.id]: campos }); setPropriedade(null) }}
          onFechar={() => setPropriedade(null)}
        />
      )}
    </div>
  )
}

// Configurar Propriedade do token (12.8): quem, além do dono e do mestre, pode movê-lo.
function ConfigurarPropriedade({ objeto, jogadores, onSalvar, onFechar }: {
  objeto: ObjetoCena
  jogadores: { userId: string; rotulo: string }[]
  onSalvar: (campos: CamposObjeto) => void
  onFechar: () => void
}) {
  const inicial = objeto.move_permission === 'jogadores' ? objeto.movable_by[0] ?? 'dono' : objeto.move_permission
  const [quem, setQuem] = useState(inicial)
  return (
    <div onPointerDown={(e) => e.stopPropagation()} onPointerUp={(e) => e.stopPropagation()} onContextMenu={(e) => e.stopPropagation()}>
      <Janela titulo={`Configurar Propriedade: ${objeto.name || 'Token'}`} icone={faBullseye} largura={420} onFechar={onFechar}>
        <form
          className="janela-form"
          onSubmit={(e) => {
            e.preventDefault()
            if (quem === 'dono' || quem === 'todos') onSalvar({ move_permission: quem, movable_by: [] })
            else onSalvar({ move_permission: 'jogadores', movable_by: [quem] })
          }}
        >
          <Campo rotulo="Quem pode mover" dica="O mestre sempre pode mover. O dono do personagem também.">
            <select value={quem} aria-label="Quem pode mover" onChange={(e) => setQuem(e.target.value)}>
              <option value="dono">Somente Eu</option>
              <option value="todos">Todos os Jogadores</option>
              {jogadores.map((j) => <option key={j.userId} value={j.userId}>{j.rotulo}</option>)}
            </select>
          </Campo>
          <button type="submit" className="janela-botao">Salvar Alterações</button>
        </form>
      </Janela>
    </div>
  )
}
