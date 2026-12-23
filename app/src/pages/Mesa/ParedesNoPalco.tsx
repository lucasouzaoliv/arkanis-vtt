import { useEffect, useRef, useState } from 'react'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faCheck, faDoorClosed, faDoorOpen, faTrash, faXmark } from '@fortawesome/free-solid-svg-icons'
import Janela from './Janela'
import type { Cena } from './cenas'
import { caixaDoArrasto } from './desenhos'
import type { useParedes } from './useCamadaDaCena'
import { abrirVao, encaixarNaPonta, paredesDaSala, pontaReta, type Parede, type Ponto, type Segmento } from './visao'

export const FERRAMENTAS_PAREDE = ['parede-desenhar', 'parede-sala', 'parede-porta', 'parede-selecionar']

type Gesto =
  | { tipo: 'linha'; a: Ponto }
  | { tipo: 'sala'; a: Ponto }
  | { tipo: 'caixa'; a: Ponto; somar: boolean }
  | { tipo: 'mover'; a: Ponto; origem: Parede[]; dx: number; dy: number }

const meio = (s: Segmento) => ({ x: (s.x1 + s.x2) / 2, y: (s.y1 + s.y2) / 2 })

// Paredes e portas (pedido da Millie, 23/12): o mestre desenha por cima do mapa; elas seguram a visão
// e a luz. A porta tem um botão no meio, que abre e fecha com um clique, com qualquer ferramenta.
export function useParedesNoPalco({ cena, ferramenta, souMestre, par, pontoNoMapa, escala, pedidoLimpar }: {
  cena: Cena | null
  ferramenta: string
  souMestre: boolean
  par: ReturnType<typeof useParedes>
  pontoNoMapa: (x: number, y: number) => Ponto
  escala: number
  pedidoLimpar: number
}) {
  const [selecionadas, setSelecionadas] = useState<string[]>([])
  const [linha, setLinha] = useState<{ a: Ponto; b: Ponto } | null>(null)
  const [caixa, setCaixa] = useState<{ x: number; y: number; width: number; height: number } | null>(null)
  const [limpando, setLimpando] = useState(false)
  const gesto = useRef<Gesto | null>(null)

  const ativo = souMestre && FERRAMENTAS_PAREDE.includes(ferramenta)
  const px = 1 / escala
  const perto = 12 * px

  useEffect(() => { if (pedidoLimpar && souMestre) setLimpando(true) }, [pedidoLimpar, souMestre])
  useEffect(() => setSelecionadas([]), [cena?.id, ferramenta])

  const ponta = (e: { clientX: number; clientY: number; shiftKey: boolean }, a?: Ponto) => {
    const p = pontoNoMapa(e.clientX, e.clientY)
    const presa = encaixarNaPonta(p, par.paredes, perto)
    return presa === p && a && e.shiftKey ? pontaReta(a, p) : presa
  }

  function aoApertar(e: React.PointerEvent<HTMLDivElement>): boolean {
    if (!ativo || e.button !== 0 || !cena) return false
    const p = pontoNoMapa(e.clientX, e.clientY)
    if (ferramenta === 'parede-sala') gesto.current = { tipo: 'sala', a: p }
    else if (ferramenta === 'parede-selecionar') {
      if (!e.shiftKey) setSelecionadas([])
      gesto.current = { tipo: 'caixa', a: p, somar: e.shiftKey }
    } else gesto.current = { tipo: 'linha', a: ferramenta === 'parede-porta' ? p : ponta({ clientX: e.clientX, clientY: e.clientY, shiftKey: false }) }
    e.currentTarget.setPointerCapture(e.pointerId)
    return true
  }

  function aoMover(e: React.PointerEvent) {
    const g = gesto.current
    if (!ativo || !g) return
    const p = pontoNoMapa(e.clientX, e.clientY)
    if (g.tipo === 'linha') setLinha({ a: g.a, b: ponta(e, g.a) })
    else if (g.tipo === 'mover') {
      g.dx = p.x - g.a.x
      g.dy = p.y - g.a.y
      par.alterar(movidas(g), false)
    } else setCaixa(caixaDoArrasto(g.a, p))
  }

  const movidas = (g: Extract<Gesto, { tipo: 'mover' }>) =>
    Object.fromEntries(g.origem.map((w) => [w.id, { x1: w.x1 + g.dx, y1: w.y1 + g.dy, x2: w.x2 + g.dx, y2: w.y2 + g.dy }]))

  function aoSoltar(e?: React.PointerEvent): boolean {
    const g = gesto.current
    gesto.current = null
    if (!g) return false
    setLinha(null)
    setCaixa(null)
    if (g.tipo === 'mover') {
      if (g.dx || g.dy) par.alterar(movidas(g))
      return true
    }
    if (!e || !cena) return true
    const base = { scene_id: cena.id, campaign_id: cena.campaign_id, aberta: false }
    const p = pontoNoMapa(e.clientX, e.clientY)
    if (g.tipo === 'linha') {
      const b = ponta(e, g.a)
      if (Math.hypot(b.x - g.a.x, b.y - g.a.y) < 8 * px) return true
      if (ferramenta === 'parede-porta') {
        const v = abrirVao(par.paredes, g.a, b, 18 * px)
        // Primeiro cria, depois tira a parede velha: nunca fica um buraco por onde dê pra ver.
        par.criar([{ ...base, ...v.porta, tipo: 'porta' }, ...v.criar.map((s) => ({ ...base, ...s, tipo: 'parede' as const }))]).then(() => par.excluir(v.tirar))
      } else par.criar([{ ...base, x1: g.a.x, y1: g.a.y, x2: b.x, y2: b.y, tipo: 'parede' }])
      return true
    }
    const c = caixaDoArrasto(g.a, p)
    if (g.tipo === 'sala') {
      if (c.width > 8 * px && c.height > 8 * px) par.criar(paredesDaSala(c).map((s) => ({ ...base, ...s, tipo: 'parede' as const })))
    } else if (c.width + c.height > 4 * px) {
      const dentro = (x: number, y: number) => x >= c.x && x <= c.x + c.width && y >= c.y && y <= c.y + c.height
      const pegas = par.paredes.filter((w) => dentro(w.x1, w.y1) || dentro(w.x2, w.y2) || dentro(meio(w).x, meio(w).y)).map((w) => w.id)
      setSelecionadas((l) => (g.somar ? [...new Set([...l, ...pegas])] : pegas))
    }
    return true
  }

  function pegar(e: React.PointerEvent, w: Parede) {
    if (ferramenta !== 'parede-selecionar' || e.button !== 0) return
    e.stopPropagation()
    let sel = selecionadas
    if (e.shiftKey) sel = sel.includes(w.id) ? sel.filter((x) => x !== w.id) : [...sel, w.id]
    else if (!sel.includes(w.id)) sel = [w.id]
    setSelecionadas(sel)
    gesto.current = { tipo: 'mover', a: pontoNoMapa(e.clientX, e.clientY), dx: 0, dy: 0, origem: par.paredes.filter((x) => sel.includes(x.id)) }
    ;(e.currentTarget as Element).closest('.mesa-palco')?.setPointerCapture(e.pointerId)
  }

  function aoTeclar(e: KeyboardEvent): boolean {
    if (!ativo || !selecionadas.length) return false
    if (e.key === 'Delete' || e.key === 'Backspace') par.excluir(selecionadas)
    else if (e.key !== 'Escape') return false
    setSelecionadas([])
    return true
  }

  const mostrar = souMestre && ferramenta.startsWith('parede')
  const camada = souMestre && cena ? (
    <>
      {mostrar && (
        <svg className={`mesa-paredes${ferramenta === 'parede-selecionar' ? ' selecionando' : ''}`} aria-hidden>
          {par.paredes.map((w) => (
            <g key={w.id} className={`mesa-parede ${w.tipo}${w.aberta ? ' aberta' : ''}${selecionadas.includes(w.id) ? ' selecionada' : ''}`} onPointerDown={(e) => pegar(e, w)}>
              <line className="pega" x1={w.x1} y1={w.y1} x2={w.x2} y2={w.y2} strokeWidth={14 * px} />
              <line className="fundo" x1={w.x1} y1={w.y1} x2={w.x2} y2={w.y2} strokeWidth={7 * px} />
              <line className="traco" x1={w.x1} y1={w.y1} x2={w.x2} y2={w.y2} strokeWidth={3.5 * px} strokeDasharray={w.aberta ? `${7 * px} ${6 * px}` : undefined} />
              {[[w.x1, w.y1], [w.x2, w.y2]].map(([x, y], i) => <circle key={i} className="ponta" cx={x} cy={y} r={4 * px} strokeWidth={1.5 * px} />)}
            </g>
          ))}
          {linha && <line className="mesa-parede-previa" x1={linha.a.x} y1={linha.a.y} x2={linha.b.x} y2={linha.b.y} strokeWidth={3.5 * px} />}
          {caixa && <rect className={ferramenta === 'parede-sala' ? 'mesa-parede-previa' : 'mesa-parede-caixa'} {...caixa} strokeWidth={(ferramenta === 'parede-sala' ? 3.5 : 1.5) * px} />}
        </svg>
      )}
      {par.paredes.filter((w) => w.tipo === 'porta').map((w) => (
        <button
          key={w.id}
          type="button"
          className={`mesa-porta${w.aberta ? ' aberta' : ''}`}
          style={{ left: meio(w).x, top: meio(w).y, transform: `translate(-50%, -50%) scale(${px})` }}
          aria-label={w.aberta ? 'Fechar porta' : 'Abrir porta'}
          title={w.aberta ? 'Porta aberta (clique fecha)' : 'Porta fechada (clique abre)'}
          onPointerDown={(e) => { if (e.button === 0) e.stopPropagation() }}
          onDoubleClick={(e) => e.stopPropagation()}
          onClick={() => par.alterar({ [w.id]: { aberta: !w.aberta } })}
        >
          <FontAwesomeIcon icon={w.aberta ? faDoorOpen : faDoorClosed} />
        </button>
      ))}
    </>
  ) : null

  const janelas = limpando ? (
    <Janela titulo="Limpar Paredes e Portas" icone={faTrash} largura={400} onFechar={() => setLimpando(false)}>
      <p className="janela-pergunta">Excluir permanentemente todas as paredes e portas desta cena?</p>
      <div className="janela-sim-nao">
        <button type="button" className="janela-botao" onClick={() => { par.excluir(par.paredes.map((w) => w.id)); setSelecionadas([]); setLimpando(false) }}>
          <FontAwesomeIcon icon={faCheck} /> Sim
        </button>
        <button type="button" className="janela-botao janela-botao-destaque" onClick={() => setLimpando(false)}>
          <FontAwesomeIcon icon={faXmark} /> Não
        </button>
      </div>
    </Janela>
  ) : null

  return { ativo, camada, janelas, aoApertar, aoMover, aoSoltar, aoTeclar }
}
