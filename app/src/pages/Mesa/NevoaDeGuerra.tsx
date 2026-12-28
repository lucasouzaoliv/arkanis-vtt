import { useEffect, useMemo, useRef, useState } from 'react'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faEye, faEyeSlash, faSmog } from '@fortawesome/free-solid-svg-icons'
import Janela, { Campo, CampoNumero } from './Janela'
import type { Cena } from './cenas'
import { caixaDoArrasto } from './desenhos'
import { camadasDaNevoa, caminho, pontosDaCaixa, type AreaNevoa, type Trecho } from './nevoa'
import type { useNevoa } from './useCamadaDaCena'
import { distanciaEmUnidades } from './cenas'
import type { Ponto } from './visao'

const TIPO_DA_FERRAMENTA: Record<string, 'revelar' | 'escurecer' | 'cobrir'> = {
  'nevoa-revelar': 'revelar', 'nevoa-escurecer': 'escurecer', 'nevoa-cobrir': 'cobrir',
}

export type ConfigNevoa = Pick<Cena, 'nevoa' | 'nevoa_auto' | 'nevoa_alcance' | 'nevoa_abertura'>

// Ferramentas do mestre: arrastar revela, escurece ou cobre um pedaço do mapa.
export function useNevoaNoPalco({ cena, mapa, ferramenta, souMestre, nev, pontoNoMapa, escala, pedidoConfig, onConfigurar }: {
  cena: Cena | null
  mapa: { w: number; h: number }
  ferramenta: string
  souMestre: boolean
  nev: ReturnType<typeof useNevoa>
  pontoNoMapa: (x: number, y: number) => Ponto
  escala: number
  pedidoConfig: number
  onConfigurar?: (c: Partial<ConfigNevoa>) => void
}) {
  const [caixa, setCaixa] = useState<{ x: number; y: number; width: number; height: number } | null>(null)
  const [config, setConfig] = useState(false)
  const inicio = useRef<Ponto | null>(null)
  const tipo = TIPO_DA_FERRAMENTA[ferramenta]
  const ativo = souMestre && !!tipo

  useEffect(() => { if (pedidoConfig && souMestre) setConfig(true) }, [pedidoConfig, souMestre])

  function aoApertar(e: React.PointerEvent<HTMLDivElement>): boolean {
    if (!ativo || e.button !== 0 || !cena) return false
    // Névoa desligada nesta cena: primeiro liga.
    if (!cena.nevoa) {
      setConfig(true)
      return true
    }
    inicio.current = pontoNoMapa(e.clientX, e.clientY)
    e.currentTarget.setPointerCapture(e.pointerId)
    return true
  }

  function aoMover(e: React.PointerEvent) {
    if (inicio.current) setCaixa(caixaDoArrasto(inicio.current, pontoNoMapa(e.clientX, e.clientY)))
  }

  function aoSoltar(e?: React.PointerEvent): boolean {
    const a = inicio.current
    inicio.current = null
    if (!a) return false
    setCaixa(null)
    if (e && cena && tipo) {
      const c = caixaDoArrasto(a, pontoNoMapa(e.clientX, e.clientY))
      if (c.width > 5 && c.height > 5) nev.marcar(cena.campaign_id, tipo, pontosDaCaixa(c))
    }
    return true
  }

  const camada = caixa ? (
    <svg className="mesa-paredes" aria-hidden><rect className={`mesa-nevoa-previa ${tipo ?? ''}`} {...caixa} strokeWidth={2 / escala} /></svg>
  ) : null

  const janelas = config && cena ? (
    <Janela titulo="Névoa de Guerra" icone={faSmog} largura={440} onFechar={() => setConfig(false)}>
      <div className="janela-form">
        <label className="janela-check">
          <input type="checkbox" checked={cena.nevoa} onChange={(e) => onConfigurar?.({ nevoa: e.target.checked })} /> Névoa ligada nesta cena
        </label>
        <p className="janela-dica">Os jogadores veem preto o que ninguém descobriu ainda. Você continua vendo tudo.</p>
        <label className="janela-check">
          <input type="checkbox" checked={cena.nevoa_auto} disabled={!cena.nevoa} onChange={(e) => onConfigurar?.({ nevoa_auto: e.target.checked })} /> Os personagens revelam o mapa andando
        </label>
        <p className="janela-dica">Cada jogador vê o que o personagem dele enxerga; as paredes e as portas fechadas tampam. Desligado, só você revela.</p>
        {cena.nevoa_auto && (
          <Campo rotulo="Até onde enxergam" dica={`Em quadrados (${distanciaEmUnidades(Number(cena.nevoa_alcance), cena)}).`}>
            <CampoNumero valor={Number(cena.nevoa_alcance)} min={1} max={200} rotulo="Até onde enxergam, em quadrados" onMudar={(v) => onConfigurar?.({ nevoa_alcance: v })} />
          </Campo>
        )}
        {cena.nevoa_auto && (
          <Campo rotulo="Abertura da visão" dica="Em graus, pra frente do personagem. 360 = vê em volta toda.">
            <CampoNumero valor={Number(cena.nevoa_abertura)} min={20} max={360} rotulo="Abertura da visão, em graus" onMudar={(v) => onConfigurar?.({ nevoa_abertura: v })} />
          </Campo>
        )}
        <p className="janela-dica">O token olha pra onde anda. Pra virar parado, selecione e arraste o olho que aparece na frente dele. A lanterna vira junto.</p>
        <div className="janela-sim-nao">
          <button type="button" className="janela-botao" disabled={!cena.nevoa} onClick={() => nev.marcar(cena.campaign_id, 'revelar', pontosDaCaixa({ x: -mapa.w, y: -mapa.h, width: mapa.w * 3, height: mapa.h * 3 }))}>
            <FontAwesomeIcon icon={faEye} /> Revelar tudo
          </button>
          <button type="button" className="janela-botao" disabled={!cena.nevoa} title="Esquece tudo o que já foi descoberto nesta cena" onClick={() => { if (window.confirm('Cobrir o mapa inteiro de novo? O que os personagens já descobriram nesta cena é esquecido.')) nev.zerar() }}>
            <FontAwesomeIcon icon={faEyeSlash} /> Cobrir tudo
          </button>
        </div>
      </div>
    </Janela>
  ) : null

  return { ativo, camada, janelas, aoApertar, aoMover, aoSoltar }
}

export type Olho = { id: string; cx: number; cy: number; raio: number; pontos: Ponto[] }

const pintar = (lista: Trecho[]) => lista.map((t, i) => <path key={i} d={t.d} fill={t.abre ? '#000' : '#fff'} />)

// Névoa parada: só pra quem não tem WebGL (a de verdade é a NevoaViva).
// A névoa em si: o preto (nunca visto) e a sombra (já visto, mas não agora). Fica por cima dos
// tokens, das luzes e dos efeitos. O mestre vê fraquinha, só pra saber o que está coberto.
export function NevoaDeGuerra({ mapa, areas, olhos, meus, celula, mestre }: {
  mapa: { w: number; h: number }
  areas: AreaNevoa[]
  olhos: Olho[]
  meus: { x: number; y: number; width: number; height: number }[]
  celula: { w: number; h: number }
  mestre: boolean
}) {
  const camadas = useMemo(() => camadasDaNevoa(areas), [areas])
  const fora = { x: -mapa.w, y: -mapa.h, width: mapa.w * 3, height: mapa.h * 3 }
  const borrar = Math.max(celula.w, celula.h) * 0.07
  // O próprio token nunca some, mesmo num pedaço coberto.
  const proprios = meus.map((o, i) => <rect key={`t${i}`} x={o.x} y={o.y} width={o.width} height={o.height} rx={Math.min(o.width, o.height) * 0.2} fill="#000" />)
  return (
    <svg className={`mesa-nevoa-guerra${mestre ? ' do-mestre' : ''}`} width={mapa.w} height={mapa.h} aria-hidden>
      <defs>
        <filter id="nevoa-borda" filterUnits="userSpaceOnUse" {...fora}><feGaussianBlur stdDeviation={borrar} /></filter>
        {olhos.map((o) => (
          <radialGradient key={o.id} id={`nevoa-olho-${o.id}`} gradientUnits="userSpaceOnUse" cx={o.cx} cy={o.cy} r={o.raio}>
            <stop offset="0.8" stopColor="#000" />
            <stop offset="1" stopColor="#000" stopOpacity="0" />
          </radialGradient>
        ))}
        <mask id="nevoa-preto" maskUnits="userSpaceOnUse" {...fora}>
          <rect {...fora} fill="#fff" />
          <g filter="url(#nevoa-borda)">
            {pintar(camadas.preto)}
            {olhos.map((o) => <path key={o.id} d={caminho(o.pontos)} fill="#000" />)}
            {proprios}
          </g>
        </mask>
        <mask id="nevoa-sombra" maskUnits="userSpaceOnUse" {...fora}>
          <rect {...fora} fill="#fff" />
          <g filter="url(#nevoa-borda)">
            {pintar(camadas.sombra)}
            {olhos.map((o) => <path key={o.id} d={caminho(o.pontos)} fill={`url(#nevoa-olho-${o.id})`} />)}
            {proprios}
          </g>
        </mask>
      </defs>
      <rect {...fora} fill="#000" opacity={0.6} mask="url(#nevoa-sombra)" />
      <rect {...fora} fill="#000" mask="url(#nevoa-preto)" />
    </svg>
  )
}
