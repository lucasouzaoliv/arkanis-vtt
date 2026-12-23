import { supabase } from './supabase'

const PAGINA = 500

// Backup da campanha (pedido da Millie, 23/12): tudo o que está no banco (fichas, cenas, diário,
// pistas, chat…) num arquivo só. As imagens não vão junto, só o endereço delas.
export async function juntarBackup(
  buscar: (tabela: string, desde: number) => Promise<unknown[]>,
  tabelas: string[],
  onProgresso: (feitas: number, total: number) => void,
): Promise<Record<string, unknown[]>> {
  const dados: Record<string, unknown[]> = {}
  for (const [i, t] of tabelas.entries()) {
    onProgresso(i, tabelas.length)
    const linhas: unknown[] = []
    for (;;) {
      const p = await buscar(t, linhas.length)
      linhas.push(...p)
      if (p.length < PAGINA) break
    }
    if (linhas.length) dados[t] = linhas
  }
  return dados
}

export async function baixarBackup(campanhaId: string, nome: string, onProgresso: (feitas: number, total: number) => void): Promise<string | null> {
  try {
    const { data: tabelas, error } = await supabase.rpc('tabelas_do_backup', { p_campaign_id: campanhaId })
    if (error) throw error
    const dados = await juntarBackup(
      async (t, desde) => {
        const r = await supabase.rpc('backup_da_tabela', { p_campaign_id: campanhaId, p_tabela: t, p_desde: desde, p_quantos: PAGINA })
        // Backup pela metade engana: qualquer erro para tudo.
        if (r.error) throw r.error
        return r.data as unknown[]
      },
      tabelas as string[],
      onProgresso,
    )
    const agora = new Date()
    const blob = new Blob([JSON.stringify({ arkanis_backup: 1, campanha: nome, feito_em: agora.toISOString(), dados })], { type: 'application/json' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = `${nome.replace(/[\\/:*?"<>|]/g, '').trim() || 'campanha'} - backup ${agora.toLocaleDateString('sv')}.json`
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 10000)
    return null
  } catch (e) {
    return (e as { message?: string }).message ?? 'erro desconhecido'
  }
}
