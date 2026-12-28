import { useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { camadasDaNevoa, caminho, reveladoNoPonto, type AreaNevoa, type Trecho } from './nevoa'
import type { Olho } from './NevoaDeGuerra'

type Medida = { w: number; h: number }
type Cena = { mapa: Medida; areas: AreaNevoa[]; olhos: Olho[]; meus: { x: number; y: number; width: number; height: number }[]; celula: Medida }

const LADO_MAX = 1024
const QUADRO_MS = 1000 / 30

const VERTICE = `attribute vec2 p; varying vec2 uv; void main() { uv = p * .5 + .5; gl_Position = vec4(p, 0., 1.); }`

// Duas máscaras borradas: "visto" (já descobriu) e "vendo" (está vendo agora). O ruído come a borda
// delas por dentro. Fora do limite de verdade (máscara < 0,5) nunca abre: a fumaça não mostra nada
// que não devia.
const FRAGMENTO = `precision highp float;
varying vec2 uv;
uniform sampler2D visto, vendo;
uniform vec2 quadrados;
uniform float t;
float h(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float r(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(h(i), h(i + vec2(1., 0.)), f.x), mix(h(i + vec2(0., 1.)), h(i + vec2(1., 1.)), f.x), f.y);
}
float nuvem(vec2 p) {
  float s = 0., a = .5;
  for (int i = 0; i < 4; i++) { s += a * r(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p; a *= .5; }
  return s / .9375;
}
void main() {
  vec2 p = uv * quadrados;
  vec2 dobra = vec2(nuvem(p * .7 + vec2(t * .13, -t * .09)), nuvem(p * .7 + vec2(7. - t * .1, 3. + t * .12)));
  float n = smoothstep(.25, .75, nuvem(p * 1.1 + dobra * 2.4 + vec2(-t * .06, t * .08)));
  float conhece = smoothstep(.5 + .22 * n, .66 + .3 * n, texture2D(visto, uv).r);
  float ve = smoothstep(.5 + .28 * n, .72 + .28 * n, texture2D(vendo, uv).r);
  float a = mix(1., (.56 + .26 * n) * (1. - ve), conhece);
  // Some perto da beira do mapa, pra não marcar onde ele acaba.
  vec2 beira = min(p, quadrados - p);
  gl_FragColor = vec4(vec3(.05, .05, .058) * n * n * a * smoothstep(0., 2.5, min(beira.x, beira.y)), a);
}`

function montar(gl: WebGLRenderingContext): WebGLProgram | null {
  const prog = gl.createProgram()
  if (!prog) return null
  for (const [tipo, fonte] of [[gl.VERTEX_SHADER, VERTICE], [gl.FRAGMENT_SHADER, FRAGMENTO]] as const) {
    const s = gl.createShader(tipo)
    if (!s) return null
    gl.shaderSource(s, fonte)
    gl.compileShader(s)
    gl.attachShader(prog, s)
  }
  gl.linkProgram(prog)
  return gl.getProgramParameter(prog, gl.LINK_STATUS) ? prog : null
}

function tela(w: number, h: number): CanvasRenderingContext2D {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const ctx = c.getContext('2d')!
  ctx.fillRect(0, 0, w, h)
  return ctx
}

// A escuridão viva: a borda da visão ondula feito fumaça, e o que já foi visto fica numa sombra que
// se mexe. Sem placa de vídeo (WebGL), mostra a névoa parada (reserva).
export default function NevoaViva({ mapa, areas, olhos, meus, celula, mestre, reserva }: Cena & { mestre: boolean; reserva: ReactNode }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const [falhou, setFalhou] = useState(false)
  const camadas = useMemo(() => camadasDaNevoa(areas), [areas])
  const k = Math.min(1, LADO_MAX / Math.max(mapa.w, mapa.h))
  const w = Math.max(1, Math.round(mapa.w * k))
  const h = Math.max(1, Math.round(mapa.h * k))
  const desenho = useRef({ camadas, olhos, meus, celula, k })
  const mudou = useRef(true)
  // O que muda o desenho das máscaras (o palco redesenha por muitos outros motivos).
  const assinatura = JSON.stringify([olhos.map((o) => [o.cx, o.cy, o.raio, o.pontos]), meus.map((o) => [o.x, o.y, o.width, o.height]), celula])
  useLayoutEffect(() => { desenho.current = { camadas, olhos, meus, celula, k } })
  useLayoutEffect(() => { mudou.current = true }, [assinatura, camadas, k])

  useLayoutEffect(() => {
    const c = canvas.current
    const gl = c?.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false, preserveDrawingBuffer: false })
    const prog = gl && montar(gl)
    if (!c || !gl || !prog) {
      setFalhou(true)
      return
    }
    gl.useProgram(prog)
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
    const lugar = gl.getAttribLocation(prog, 'p')
    gl.enableVertexAttribArray(lugar)
    gl.vertexAttribPointer(lugar, 2, gl.FLOAT, false, 0, 0)
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true)
    const texturas = ['visto', 'vendo'].map((nome, i) => {
      gl.activeTexture(gl.TEXTURE0 + i)
      const tx = gl.createTexture()
      gl.bindTexture(gl.TEXTURE_2D, tx)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
      gl.uniform1i(gl.getUniformLocation(prog, nome), i)
      return tx
    })
    const uQuadrados = gl.getUniformLocation(prog, 'quadrados')
    const uTempo = gl.getUniformLocation(prog, 't')
    // alvo = como tem que ficar; agora = o que está na tela, chegando lá aos poucos.
    const alvo = [tela(w, h), tela(w, h)]
    const agora = [tela(w, h), tela(w, h)]
    const parado = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    let faltam = 0
    let primeira = true

    const pintarMascaras = () => {
      const d = desenho.current
      const lado = Math.max(d.celula.w, d.celula.h)
      const [visto, vendo] = alvo
      const comecar = (ctx: CanvasRenderingContext2D, trechos: Trecho[], borrar: number) => {
        ctx.setTransform(1, 0, 0, 1, 0, 0)
        ctx.filter = 'none'
        ctx.fillStyle = '#000'
        ctx.fillRect(0, 0, w, h)
        ctx.setTransform(d.k, 0, 0, d.k, 0, 0)
        ctx.filter = `blur(${Math.max(0.5, lado * borrar * d.k)}px)`
        for (const t of trechos) {
          ctx.fillStyle = t.abre ? '#fff' : '#000'
          ctx.fill(new Path2D(t.d))
        }
      }
      comecar(visto, d.camadas.preto, 0.24)
      comecar(vendo, d.camadas.sombra, 0.26)
      for (const o of d.olhos) {
        const forma = new Path2D(caminho(o.pontos))
        visto.fillStyle = '#fff'
        visto.fill(forma)
        const g = vendo.createRadialGradient(o.cx, o.cy, 0, o.cx, o.cy, o.raio)
        g.addColorStop(0.7, '#fff')
        g.addColorStop(1, 'rgba(255,255,255,0)')
        vendo.fillStyle = g
        vendo.fill(forma)
      }
      // Em volta do próprio token: ele nunca some, nem com a escuridão nas costas.
      for (const ctx of alvo) {
        ctx.fillStyle = '#fff'
        for (const o of d.meus) {
          ctx.beginPath()
          ctx.ellipse(o.x + o.width / 2, o.y + o.height / 2, o.width / 2 + lado * 0.45, o.height / 2 + lado * 0.45, 0, 0, Math.PI * 2)
          ctx.fill()
        }
      }
    }

    const desenhar = (ms: number) => {
      if (mudou.current) {
        mudou.current = false
        pintarMascaras()
        faltam = primeira || parado ? 1 : 12
        primeira = false
      }
      if (faltam > 0) {
        faltam--
        agora.forEach((ctx, i) => {
          ctx.globalAlpha = faltam ? 0.28 : 1
          ctx.drawImage(alvo[i].canvas, 0, 0)
          gl.activeTexture(gl.TEXTURE0 + i)
          gl.bindTexture(gl.TEXTURE_2D, texturas[i])
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, ctx.canvas)
        })
      }
      const { celula: cel, k: esc } = desenho.current
      gl.viewport(0, 0, w, h)
      gl.uniform2f(uQuadrados, w / esc / cel.w, h / esc / cel.h)
      gl.uniform1f(uTempo, parado ? 0 : (ms / 1000) % 3600)
      gl.drawArrays(gl.TRIANGLES, 0, 3)
    }

    mudou.current = true
    desenhar(performance.now())
    let quadro = 0
    let antes = 0
    const passo = (ms: number) => {
      quadro = requestAnimationFrame(passo)
      if (ms - antes < QUADRO_MS - 2 || (parado && !mudou.current && !faltam)) return
      antes = ms
      desenhar(ms)
    }
    quadro = requestAnimationFrame(passo)
    const perdeu = () => setFalhou(true)
    c.addEventListener('webglcontextlost', perdeu)
    return () => {
      cancelAnimationFrame(quadro)
      c.removeEventListener('webglcontextlost', perdeu)
    }
  }, [w, h])

  if (falhou) return <>{reserva}</>
  // Fora do mapa também fica coberto (menos no "Revelar tudo").
  const foraAberto = reveladoNoPonto({ x: -5, y: -5 }, areas)
  return (
    <>
      {!foraAberto && (
        <svg className={`mesa-nevoa-guerra${mestre ? ' do-mestre' : ''}`} width={mapa.w} height={mapa.h} aria-hidden>
          <path fillRule="evenodd" d={`M${-mapa.w} ${-mapa.h}H${mapa.w * 2}V${mapa.h * 2}H${-mapa.w}ZM2 2V${mapa.h - 2}H${mapa.w - 2}V2Z`} />
        </svg>
      )}
      <canvas ref={canvas} className={`mesa-nevoa-guerra${mestre ? ' do-mestre' : ''}`} width={w} height={h} style={{ width: mapa.w, height: mapa.h }} aria-hidden />
    </>
  )
}
