import { useCallback, useEffect, useRef, useState } from 'react'
import type { RealtimeChannel } from '@supabase/supabase-js'
import { supabase } from '../../lib/supabase'
import type { MensagemDoResumo, Resumo } from './resumo'

const trocar = (l: Resumo[], r: Resumo) => (l.some((x) => x.id === r.id) ? l.map((x) => (x.id === r.id ? r : x)) : [...l, r])

// Resumos das sessões, em tempo real. O banco só manda pro jogador os publicados.
// onPassar: o mestre apertou "Passar pra todos"; o resumo abre na tela de todo mundo.
export function useResumos(campanhaId: string | undefined, onPassar: (r: Resumo) => void) {
  const [resumos, setResumos] = useState<Resumo[] | null>(null)
  const canal = useRef<RealtimeChannel | null>(null)
  const passar = useRef(onPassar)
  passar.current = onPassar

  useEffect(() => {
    setResumos(null)
    if (!campanhaId) return
    let cancelado = false
    supabase.from('session_recaps').select('*').eq('campaign_id', campanhaId).order('created_at').then(({ data }) => !cancelado && setResumos((data ?? []) as Resumo[]))
    const filtro = `campaign_id=eq.${campanhaId}`
    const c = supabase
      .channel(`resumos:${campanhaId}`, { config: { broadcast: { self: false } } })
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'session_recaps', filter: filtro }, (p) => setResumos((l) => trocar(l ?? [], p.new as Resumo)))
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'session_recaps', filter: filtro }, (p) => setResumos((l) => trocar(l ?? [], p.new as Resumo)))
      .on('postgres_changes', { event: 'DELETE', schema: 'public', table: 'session_recaps' }, (p) => {
        const id = (p.old as { id?: string }).id
        if (id) setResumos((l) => (l ?? []).filter((x) => x.id !== id))
      })
      // Só o id vem pelo aviso; o conteúdo sai do banco, que confere quem pode ver.
      .on('broadcast', { event: 'passar' }, async ({ payload }) => {
        const { data } = await supabase.from('session_recaps').select('*').eq('id', String((payload as { id?: string }).id)).eq('campaign_id', campanhaId).maybeSingle()
        if (data && !cancelado) passar.current(data as Resumo)
      })
      .subscribe()
    canal.current = c
    return () => {
      cancelado = true
      canal.current = null
      supabase.removeChannel(c)
    }
  }, [campanhaId])

  const criar = useCallback(async (campos: Partial<Resumo>) => {
    if (!campanhaId) return null
    const { data } = await supabase.from('session_recaps').insert({ ...campos, campaign_id: campanhaId }).select('*').single()
    if (data) setResumos((l) => trocar(l ?? [], data as Resumo))
    return (data as Resumo | null) ?? null
  }, [campanhaId])

  const salvar = useCallback(async (id: string, campos: Partial<Resumo>) => {
    setResumos((l) => (l ?? []).map((r) => (r.id === id ? { ...r, ...campos } : r)))
    const { error } = await supabase.from('session_recaps').update(campos).eq('id', id)
    return !error
  }, [])

  const excluir = useCallback(async (id: string) => {
    const { error } = await supabase.from('session_recaps').delete().eq('id', id)
    if (!error) setResumos((l) => (l ?? []).filter((r) => r.id !== id))
    return !error
  }, [])

  // Passar pra todos: publica (senão o jogador não consegue ler) e avisa as outras telas.
  const passarParaTodos = useCallback(async (r: Resumo) => {
    if (!r.publicado && !(await salvar(r.id, { publicado: true }))) return false
    const resposta = await canal.current?.send({ type: 'broadcast', event: 'passar', payload: { id: r.id } })
    return resposta === 'ok'
  }, [salvar])

  return { resumos, criar, salvar, excluir, passarParaTodos }
}

const PAGINA = 1000

// O chat guarda tudo, mas a mesa só carrega as últimas 300: aqui vem o período inteiro.
export async function datasDoChat(campanhaId: string): Promise<string[]> {
  const datas: string[] = []
  // As mais novas primeiro; 5 páginas dão muitas sessões.
  for (let i = 0; i < 5; i++) {
    const { data, error } = await supabase.from('chat_messages').select('created_at').eq('campaign_id', campanhaId).order('created_at', { ascending: false }).order('id').range(i * PAGINA, (i + 1) * PAGINA - 1)
    if (error) throw new Error(error.message)
    datas.push(...(data ?? []).map((d) => d.created_at as string))
    if ((data ?? []).length < PAGINA) break
  }
  return datas
}

export async function mensagensDaSessao(campanhaId: string, inicio: string, fim: string): Promise<MensagemDoResumo[]> {
  const tudo: MensagemDoResumo[] = []
  for (;;) {
    const { data, error } = await supabase
      .from('chat_messages')
      .select('user_id, modo, autor_nome, autor_foto, conteudo, rolagem, acao, revelada')
      .eq('campaign_id', campanhaId).gte('created_at', inicio).lte('created_at', fim)
      .order('created_at').order('id').range(tudo.length, tudo.length + PAGINA - 1)
    if (error) throw new Error(error.message)
    tudo.push(...((data ?? []) as MensagemDoResumo[]))
    if ((data ?? []).length < PAGINA) return tudo
  }
}
