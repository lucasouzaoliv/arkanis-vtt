import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { createPortal } from 'react-dom'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faBackwardStep, faForwardStep, faPause, faPlay, faRotateLeft, faVolumeHigh, faVolumeXmark, faXmark } from '@fortawesome/free-solid-svg-icons'
import { duracaoDoQuadro, palavras, type Quadro, type QuadroHistoria, type QuadroNumeros, type QuadroPremio, type Resumo } from './resumo'
import { lerVolumes } from './volumesDoUsuario'
import { criarTocadorYoutube, idDoYoutube, type TocadorYoutube } from './youtube'

type Cena = { tipo: 'abertura' } | { tipo: 'fim' } | Quadro

const duracao = (c: Cena) => (c.tipo === 'abertura' ? 5.5 : c.tipo === 'fim' ? 6 : duracaoDoQuadro(c))
const semMovimento = () => typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches

// Número que sobe até o valor, desacelerando no fim.
function Contador({ valor, atraso = 0.9 }: { valor: number; atraso?: number }) {
  const [n, setN] = useState(() => (semMovimento() ? valor : 0))
  useEffect(() => {
    if (semMovimento()) return
    let quadro = 0
    const inicio = performance.now() + atraso * 1000
    const andar = (t: number) => {
      const k = Math.min(1, Math.max(0, (t - inicio) / 1300))
      setN(Math.round(valor * (1 - (1 - k) ** 3)))
      if (k < 1) quadro = requestAnimationFrame(andar)
    }
    quadro = requestAnimationFrame(andar)
    return () => cancelAnimationFrame(quadro)
  }, [valor, atraso])
  return <>{n}</>
}

// O texto aparece palavra por palavra, no ritmo de quem conta.
function Narrado({ texto, segundos }: { texto: string; segundos: number }) {
  const passo = Math.min(0.16, (segundos * 0.62) / Math.max(1, palavras(texto)))
  let i = 0
  return (
    <>
      {texto.split('\n').map((linha, l) => (
        <p key={l}>
          {linha.split(/\s+/).filter(Boolean).map((p, n) => (
            <span key={n} style={{ animationDelay: `${(0.7 + passo * i++).toFixed(2)}s` }}>{p} </span>
          ))}
        </p>
      ))}
    </>
  )
}

function CenaHistoria({ q, par }: { q: QuadroHistoria; par: boolean }) {
  const [emPe, setEmPe] = useState(false)
  const segundos = duracaoDoQuadro(q)
  const lado = !!q.imagem && (q.enquadre === 'lado' || (q.enquadre === 'auto' && emPe))
  const n = palavras(q.texto)
  return (
    <div className={`filme-historia${q.imagem ? (lado ? ' lado' : ' cheia') : ' so-texto'}${par ? ' par' : ''}${n > 90 ? ' longo' : n > 40 ? ' medio' : ''}`} style={{ ['--tempo' as string]: `${segundos + 1.5}s` }}>
      {q.imagem && lado && <div className="filme-fundo" style={{ backgroundImage: `url(${JSON.stringify(q.imagem)})` }} aria-hidden />}
      {q.imagem && (
        <div className="filme-imagem">
          <img src={q.imagem} alt="" draggable={false} onLoad={(e) => setEmPe(e.currentTarget.naturalHeight >= e.currentTarget.naturalWidth)} />
        </div>
      )}
      {q.texto.trim() && <div className="filme-texto"><Narrado texto={q.texto} segundos={segundos} /></div>}
    </div>
  )
}

function Dado() {
  return (
    <svg className="filme-dado" viewBox="0 0 200 220" aria-hidden>
      <path d="M100 6 190 58v104l-90 52-90-52V58z" />
      <path d="M100 6 46 72h108zM46 72l54 92 54-92M46 72 10 58M154 72l36-14M46 72 10 162l90 2 90-2-36-90M100 164v50" />
    </svg>
  )
}

function CenaPremio({ q }: { q: QuadroPremio }) {
  const doDado = ['melhor', 'pior', 'criticos', 'azar'].includes(q.premio)
  return (
    <div className={`filme-premio${q.ruim ? ' ruim' : ''}`}>
      {q.foto && <div className="filme-fundo" style={{ backgroundImage: `url(${JSON.stringify(q.foto)})` }} aria-hidden />}
      <div className="filme-retrato">{q.foto ? <img src={q.foto} alt="" draggable={false} /> : <span aria-hidden>{q.nome.slice(0, 1)}</span>}</div>
      <div className="filme-premio-dados">
        <h3>{q.titulo}</h3>
        <strong>{q.nome}</strong>
        <div className="filme-valor">
          <span className="filme-numero">{doDado && <Dado />}<b><Contador valor={q.valor} /></b></span>
          <span className="filme-unidade">{q.unidade}</span>
        </div>
        {q.detalhe && <p>{q.detalhe}</p>}
      </div>
    </div>
  )
}

function CenaNumeros({ q }: { q: QuadroNumeros }) {
  return (
    <div className="filme-numeros">
      <h3>{q.titulo}</h3>
      <dl>
        {q.itens.map((i, n) => (
          <div key={i.rotulo} style={{ animationDelay: `${0.5 + n * 0.3}s` }}>
            <dd><Contador valor={i.valor} atraso={0.6 + n * 0.3} /></dd>
            <dt>{i.rotulo}</dt>
          </div>
        ))}
      </dl>
    </div>
  )
}

// O resumo passando em tela cheia, como a abertura de um episódio. Espaço pausa, as setas trocam de
// cena e Esc fecha. No fim ele espera: quem assiste decide fechar ou ver de novo.
export default function ReprodutorResumo({ resumo, campanha, cor, onFechar }: { resumo: Resumo; campanha: string; cor?: string | null; onFechar: () => void }) {
  const cenas = useMemo<Cena[]>(() => [{ tipo: 'abertura' }, ...resumo.quadros.filter((q) => q.tipo !== 'historia' || q.texto.trim() || q.imagem), { tipo: 'fim' }], [resumo])
  const [indice, setIndice] = useState(0)
  const [volta, setVolta] = useState(0)
  const [pausado, setPausado] = useState(false)
  const [mudo, setMudo] = useState(false)
  const barra = useRef<HTMLElement>(null)
  const audio = useRef<HTMLAudioElement | null>(null)
  const youtube = useRef<TocadorYoutube | null>(null)
  const caixa = useRef<HTMLDivElement>(null)
  const passado = useRef(0)
  const cena = cenas[Math.min(indice, cenas.length - 1)]
  const ultimo = cenas.length - 1

  const ir = (n: number) => {
    setIndice(Math.max(0, Math.min(ultimo, n)))
    setVolta((v) => v + 1)
  }
  const irRef = useRef(ir)
  irRef.current = ir
  const indiceRef = useRef(indice)
  indiceRef.current = indice

  useEffect(() => { passado.current = 0 }, [indice, volta])

  // Relógio da cena: para quando pausa e quando a aba do navegador some.
  useEffect(() => {
    if (pausado) return
    const total = duracao(cena)
    let antes = performance.now()
    let quadro = 0
    const andar = (t: number) => {
      passado.current += Math.min(0.25, (t - antes) / 1000)
      antes = t
      const k = Math.min(1, passado.current / total)
      if (barra.current) barra.current.style.transform = `scaleX(${k})`
      if (k >= 1) {
        if (indiceRef.current < ultimo) irRef.current(indiceRef.current + 1)
        return
      }
      quadro = requestAnimationFrame(andar)
    }
    quadro = requestAnimationFrame(andar)
    return () => cancelAnimationFrame(quadro)
  }, [cena, volta, pausado, ultimo])

  // A próxima imagem já vem carregando.
  useEffect(() => {
    const p = cenas[indice + 1]
    const url = p?.tipo === 'historia' ? p.imagem : p?.tipo === 'premio' ? p.foto : null
    if (url) new Image().src = url
  }, [cenas, indice])

  const musica = resumo.musica?.url
  useEffect(() => {
    if (!musica) return
    const yt = idDoYoutube(musica)
    if (yt) {
      const t = criarTocadorYoutube(yt, () => {})
      youtube.current = t
      return () => {
        t.parar()
        youtube.current = null
      }
    }
    const a = new Audio(musica)
    a.loop = true
    a.volume = 0
    audio.current = a
    const alvo = Math.min(1, lerVolumes().musica * 0.6)
    const sobe = window.setInterval(() => {
      a.volume = Math.min(alvo, a.volume + alvo / 20)
      if (a.volume >= alvo) window.clearInterval(sobe)
    }, 100)
    return () => {
      window.clearInterval(sobe)
      a.pause()
      a.src = ''
      audio.current = null
    }
  }, [musica])
  useEffect(() => {
    // Volume zero pausa o vídeo sozinho.
    youtube.current?.definirVolume(mudo || pausado ? 0 : Math.min(1, lerVolumes().musica * 0.6))
    const a = audio.current
    if (!a) return
    a.muted = mudo
    // O navegador pode segurar o som até a pessoa clicar em algo: o filme segue mudo.
    if (pausado) a.pause()
    else a.play().catch(() => {})
  }, [musica, pausado, mudo])

  // As teclas são do filme: não podem mover um token por trás dele.
  const fecharRef = useRef(onFechar)
  fecharRef.current = onFechar
  useEffect(() => {
    const antes = document.activeElement as HTMLElement | null
    caixa.current?.focus()
    const tecla = (e: KeyboardEvent) => {
      e.stopImmediatePropagation()
      if (e.key === 'Escape') fecharRef.current()
      else if (e.key === 'ArrowRight') irRef.current(indiceRef.current + 1)
      else if (e.key === 'ArrowLeft') irRef.current(indiceRef.current - 1)
      else if (e.key === ' ') setPausado((p) => !p)
      else return
      e.preventDefault()
    }
    window.addEventListener('keydown', tecla, true)
    return () => {
      window.removeEventListener('keydown', tecla, true)
      antes?.focus?.()
    }
  }, [])

  const estilo = cor ? ({ '--filme-cor': cor } as CSSProperties) : undefined
  return createPortal(
    <div ref={caixa} className={`filme${pausado ? ' pausado' : ''}`} style={estilo} role="dialog" aria-modal="true" aria-label={`Resumo: ${resumo.titulo}`} tabIndex={-1}>
      <div className="filme-cena" key={`${indice}:${volta}`}>
        {cena.tipo === 'abertura' && (
          <div className="filme-abertura">
            <p>Anteriormente em</p>
            <h1>{campanha}</h1>
            <i aria-hidden />
            <h2>{resumo.titulo}</h2>
          </div>
        )}
        {cena.tipo === 'historia' && <CenaHistoria q={cena} par={indice % 2 === 0} />}
        {cena.tipo === 'premio' && <CenaPremio q={cena} />}
        {cena.tipo === 'numeros' && <CenaNumeros q={cena} />}
        {cena.tipo === 'fim' && (
          <div className="filme-abertura filme-fim">
            <h1>Continua…</h1>
            <i aria-hidden />
            <div className="filme-fim-botoes">
              <button type="button" onClick={() => ir(0)}><FontAwesomeIcon icon={faRotateLeft} /> Ver de novo</button>
              <button type="button" onClick={onFechar}><FontAwesomeIcon icon={faXmark} /> Fechar</button>
            </div>
          </div>
        )}
      </div>
      <div className="filme-grao" aria-hidden />
      <div className="filme-topo">
        <div className="filme-progresso" aria-hidden>
          {cenas.map((_, i) => <span key={i}><i ref={i === indice ? (barra as React.RefObject<HTMLElement>) : undefined} key={i === indice ? `a${volta}` : 'p'} style={{ transform: `scaleX(${i < indice ? 1 : 0})` }} /></span>)}
        </div>
      </div>
      <div className="filme-controles">
        <button type="button" aria-label="Cena anterior" title="Cena anterior (←)" disabled={indice === 0} onClick={() => ir(indice - 1)}><FontAwesomeIcon icon={faBackwardStep} /></button>
        <button type="button" aria-label={pausado ? 'Continuar' : 'Pausar'} title={`${pausado ? 'Continuar' : 'Pausar'} (espaço)`} onClick={() => setPausado((p) => !p)}><FontAwesomeIcon icon={pausado ? faPlay : faPause} /></button>
        <button type="button" aria-label="Próxima cena" title="Próxima cena (→)" disabled={indice === ultimo} onClick={() => ir(indice + 1)}><FontAwesomeIcon icon={faForwardStep} /></button>
        {musica && <button type="button" aria-label={mudo ? 'Ligar o som' : 'Tirar o som'} title={mudo ? 'Ligar o som' : 'Tirar o som'} onClick={() => setMudo((m) => !m)}><FontAwesomeIcon icon={mudo ? faVolumeXmark : faVolumeHigh} /></button>}
        <button type="button" aria-label="Fechar o resumo" title="Fechar (Esc)" onClick={onFechar}><FontAwesomeIcon icon={faXmark} /></button>
      </div>
    </div>,
    document.body,
  )
}
