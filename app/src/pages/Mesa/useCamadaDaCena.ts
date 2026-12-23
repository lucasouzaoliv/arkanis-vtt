import { useCallback, useEffect, useMemo, useState } from 'react'
import { supabase } from '../../lib/supabase'
import type { AreaNevoa, TipoNevoa } from './nevoa'
import { porData } from './nevoa'
import type { Parede, Ponto } from './visao'

type Linha = { id: string }

function trocar<T extends Linha>(lista: T[], item: T): T[] {
  return lista.some((x) => x.id === item.id) ? lista.map((x) => (x.id === item.id ? item : x)) : [...lista, item]
}

// Linhas de uma tabela da cena (paredes, névoa), em tempo real.
function useLinhas<T extends Linha>(tabela: string, cenaId: string | null, normal: (l: T) => T) {
  const [linhas, setLinhas] = useState<T[]>([])

  useEffect(() => {
    setLinhas([])
    if (!cenaId) return
    let cancelado = false
    const guardar = (novas: T[]) => { if (!cancelado) setLinhas((l) => novas.map(normal).reduce(trocar, l)) }
    ;(async () => {
      // O banco devolve no máximo mil por vez.
      for (let i = 0; !cancelado; i += 1000) {
        const { data } = await supabase.from(tabela).select('*').eq('scene_id', cenaId).order('created_at').order('id').range(i, i + 999)
        guardar((data ?? []) as T[])
        if (!data || data.length < 1000) break
      }
    })()
    const filtro = `scene_id=eq.${cenaId}`
    const canal = supabase
      .channel(`${tabela}:${cenaId}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: tabela, filter: filtro }, (p) => guardar([p.new as T]))
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: tabela, filter: filtro }, (p) => guardar([p.new as T]))
      .on('postgres_changes', { event: 'DELETE', schema: 'public', table: tabela }, (p) => {
        const id = (p.old as { id?: string }).id
        if (id) setLinhas((l) => l.filter((x) => x.id !== id))
      })
      .subscribe()
    return () => {
      cancelado = true
      supabase.removeChannel(canal)
    }
  }, [cenaId, tabela, normal])

  return [linhas, setLinhas] as const
}

const paredeNormal = (p: Parede): Parede => ({ ...p, x1: Number(p.x1), y1: Number(p.y1), x2: Number(p.x2), y2: Number(p.y2) })

export function useParedes(cenaId: string | null) {
  const [paredes, setParedes] = useLinhas<Parede>('scene_walls', cenaId, paredeNormal)

  const criar = useCallback(async (novas: Omit<Parede, 'id' | 'created_at'>[]) => {
    if (!novas.length) return
    const { data } = await supabase.from('scene_walls').insert(novas).select('*')
    if (data) setParedes((l) => (data as Parede[]).map(paredeNormal).reduce(trocar, l))
  }, [setParedes])

  const alterar = useCallback(async (mudancas: Record<string, Partial<Parede>>, salvar = true) => {
    setParedes((l) => l.map((p) => (mudancas[p.id] ? { ...p, ...mudancas[p.id] } : p)))
    if (salvar) await Promise.all(Object.entries(mudancas).map(([id, c]) => supabase.from('scene_walls').update(c).eq('id', id)))
  }, [setParedes])

  const excluir = useCallback(async (ids: string[]) => {
    if (!ids.length) return
    setParedes((l) => l.filter((p) => !ids.includes(p.id)))
    await supabase.from('scene_walls').delete().in('id', ids)
  }, [setParedes])

  return { paredes, criar, alterar, excluir }
}

const nevoaNormal = (a: AreaNevoa): AreaNevoa => a

export function useNevoa(cenaId: string | null) {
  const [linhas, setLinhas] = useLinhas<AreaNevoa>('scene_fog', cenaId, nevoaNormal)
  const areas = useMemo(() => [...linhas].sort(porData), [linhas])

  const marcar = useCallback(async (campanhaId: string, tipo: Exclude<TipoNevoa, 'explorado'>, pontos: Ponto[]) => {
    if (!cenaId) return
    const { data } = await supabase.from('scene_fog').insert({ scene_id: cenaId, campaign_id: campanhaId, tipo, pontos }).select('*').single()
    if (data) setLinhas((l) => trocar(l, data as AreaNevoa))
  }, [cenaId, setLinhas])

  // Pela função do banco: o jogador também guarda o que o personagem dele viu.
  const explorar = useCallback(async (chave: string, pontos: Ponto[]) => {
    if (!cenaId) return
    const { data } = await supabase.rpc('explorar_nevoa', { p_scene_id: cenaId, p_chave: chave, p_pontos: pontos })
    if (data) setLinhas((l) => trocar(l, data as AreaNevoa))
  }, [cenaId, setLinhas])

  // Volta tudo pro começo: mapa inteiro coberto.
  const zerar = useCallback(async () => {
    if (!cenaId) return
    setLinhas([])
    await supabase.from('scene_fog').delete().eq('scene_id', cenaId)
  }, [cenaId, setLinhas])

  return { areas, marcar, explorar, zerar }
}
