import { useEffect, useRef, useState } from 'react'
import type { Mensagem } from '../chat'
import type { ObjetoCena } from '../cenas'
import { lanternaNoMapa } from '../luz'
import { lerInterface } from '../configuracoes'
import { tocarSomDeArma } from '../../../lib/sons'
import { acoesDaMensagem, type AcaoNaMesa } from './catalogo'
import { reservarSomDaArma } from './somReservado'
import type { Motor } from './motor'

type Ferramentas = { motor: Motor; encenar: (a: AcaoNaMesa) => void }

// Efeitos 3D das ações (pedido da Millie, 28/12): cada ataque, item e ritual que chega no chat
// acontece no mapa, saindo do token de quem fez até o alvo marcado. Todo mundo vê. Fica dentro do
// mapa (embaixo da névoa e da escuridão), mas desenhado do tamanho da tela, pra não borrar no zoom.
export default function AcoesNoPalco({ mensagens, objetos, vista, tamanho, metro }: {
  mensagens: Mensagem[] | null
  objetos: ObjetoCena[]
  vista: { x: number; y: number; escala: number }
  tamanho: () => { w: number; h: number } | null
  metro: number // quantos pixels do mapa tem um metro
}) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const [acesa, setAcesa] = useState(false)
  const vistos = useRef<Set<string> | null>(null)
  const carregando = useRef<Promise<Ferramentas | null> | null>(null)
  const ferramentas = useRef<Ferramentas | null>(null)
  const atual = useRef({ objetos, vista, tamanho, metro })
  useEffect(() => {
    atual.current = { objetos, vista, tamanho, metro }
    if (ferramentas.current) enquadrar(ferramentas.current.motor)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  })

  function enquadrar(m: Motor) {
    const t = atual.current.tamanho()
    if (t && t.w > 0 && t.h > 0) m.vista(t.w, t.h, atual.current.vista.x, atual.current.vista.y, atual.current.vista.escala)
  }

  function carregar(): Promise<Ferramentas | null> {
    carregando.current ??= (async () => {
      try {
        const [{ Motor, v3 }, { Palco }, { encenar }] = await Promise.all([import('./motor'), import('./palco'), import('./receitas')])
        if (!canvas.current) return null
        const motor = new Motor(canvas.current)
        motor.onParar = () => setAcesa(false)
        motor.onTremer = (f) => {
          const mundo = canvas.current?.parentElement
          if (!mundo) return
          const p = Math.min(14, 7 * f)
          mundo.animate(Array.from({ length: 9 }, (_, i) => ({ translate: i === 8 ? '0px 0px' : `${(Math.random() - 0.5) * p * (1 - i / 9) * 2}px ${(Math.random() - 0.5) * p * (1 - i / 9) * 2}px` })), { duration: 380 })
        }
        const pronto: Ferramentas = {
          motor,
          encenar: (a) => {
            const { objetos: todos, metro: mt } = atual.current
            const de = quemFez(a, todos)
            const ponto = (o: ObjetoCena, errou = false) => ({ p: v3(o.x + o.width / 2, -(o.y + o.height / 2)), u: Math.min(o.width, o.height), errou })
            const erros = a.disparo.tipo === 'arma' ? a.disparo.erros : []
            const quais = a.disparo.tipo === 'dano' ? a.disparo.atingidos : a.alvos
            const alvos = quais.flatMap((id) => { const o = todos.find((x) => x.id === id); return o ? [ponto(o, erros.includes(id))] : [] })
            // Quem fez não está nesta cena: o efeito acontece em cima do alvo.
            const origem = de ? ponto(de) : alvos[0] ? { ...alvos[0], errou: false } : null
            if (!origem) return
            enquadrar(motor)
            setAcesa(true)
            encenar(new Palco(motor, origem, alvos, mt, de ? -lanternaNoMapa(de).angulo : 0), a.disparo)
          },
        }
        ferramentas.current = pronto
        return pronto
      } catch {
        return null // sem WebGL: a mesa segue sem os efeitos
      }
    })()
    return carregando.current
  }

  useEffect(() => {
    if (!mensagens) return
    // Ao abrir a mesa, o que já estava no chat não acontece de novo.
    if (!vistos.current) {
      vistos.current = new Set(mensagens.flatMap((m) => acoesDaMensagem(m).map((a) => a.chave)))
      return
    }
    for (const m of mensagens) {
      // Mensagem antiga carregada depois (rolar o chat pra cima) também não.
      const velha = !m.acao && Date.now() - new Date(m.created_at).getTime() > 120000
      for (const a of acoesDaMensagem(m)) {
        if (vistos.current.has(a.chave)) continue
        vistos.current.add(a.chave)
        if (velha) continue
        const naCena = !!quemFez(a, atual.current.objetos) || a.alvos.some((id) => atual.current.objetos.some((o) => o.id === id))
        if (!naCena || !lerInterface().efeitos || document.hidden) continue
        // O tiro e o som saem juntos: quem toca o som da arma é o efeito.
        const som = a.disparo.tipo === 'arma' ? a.disparo.som : null
        if (som) reservarSomDaArma(m.id)
        void carregar().then((f) => {
          if (som) tocarSomDeArma(som.nome, som.dano, som.som)
          f?.encenar(a)
        })
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mensagens])

  useEffect(() => {
    return () => {
      ferramentas.current?.motor.destruir()
      ferramentas.current = null
      carregando.current = null
    }
  }, [])

  const e = 1 / vista.escala
  return (
    <canvas
      ref={canvas}
      className={`mesa-efeitos3d${acesa ? ' aceso' : ''}`}
      style={{ transform: `translate(${-vista.x * e}px, ${-vista.y * e}px) scale(${e})` }}
      aria-hidden
    />
  )
}

// O token de quem fez: pelo ator da mesa ou pela ficha.
function quemFez(a: AcaoNaMesa, objetos: ObjetoCena[]): ObjetoCena | undefined {
  const { actor_id, character_id } = a.origem
  return (actor_id ? objetos.find((o) => o.actor_id === actor_id && o.layer !== 'mapa') : undefined)
    ?? (character_id ? objetos.find((o) => o.character_id === character_id && o.layer !== 'mapa') : undefined)
}
