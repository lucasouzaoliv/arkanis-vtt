import { useEffect, useRef } from 'react'
import { miniaturaDe, subirArquivo } from '../../lib/arquivos'
import type { Cena } from './cenas'

// Cria a imagem pequena das cenas que ainda não têm, uma por vez, com a aba Cenas aberta (só o
// mestre). Depois disso o painel nunca mais baixa os mapas inteiros.
export function useMiniaturas(ligado: boolean, userId: string | null | undefined, cenas: Cena[], salvar: (id: string, c: { miniatura_url: string }) => Promise<boolean>) {
  const tentadas = useRef(new Set<string>())
  const ocupado = useRef(false)
  useEffect(() => {
    if (!ligado || !userId || ocupado.current) return
    const c = cenas.find((x) => x.background_url && !x.miniatura_url && !tentadas.current.has(x.background_url))
    if (!c?.background_url) return
    const fundo = c.background_url
    tentadas.current.add(fundo)
    ocupado.current = true
    ;(async () => {
      const mini = await miniaturaDe(fundo)
      const r = mini ? await subirArquivo('scene_images', `${userId}/${Date.now()}-mini.webp`, mini) : null
      ocupado.current = false
      // Salvar muda a lista de cenas, e a próxima começa. Sem salvar, a próxima espera a lista mudar.
      if (r?.url) await salvar(c.id, { miniatura_url: r.url })
    })()
  }, [ligado, userId, cenas, salvar])
}
