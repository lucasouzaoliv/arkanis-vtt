import { useEffect, useState } from 'react'
import { supabase } from './supabase'
import type { ItemDoArsenal } from '../sistemas/op2/arsenal'
import type { FichaGamma, HabilidadeDoPacote, OcupacaoGamma, PerfilGamma, VocacaoGamma } from '../sistemas/op2/criacao'
import type { Regra } from '../sistemas/op2/regras'

// Textos do Ordem 2 que a administradora enviou por pacote (o repositório é público).
export type ConteudoOP2 = {
  regra: Regra[]; ficha: FichaGamma[]; habilidade: HabilidadeDoPacote[]; equipamento: ItemDoArsenal[]
  vocacao: VocacaoGamma[]; ocupacao: OcupacaoGamma[]; perfil: PerfilGamma[]
}
export const SEM_CONTEUDO: ConteudoOP2 = { regra: [], ficha: [], habilidade: [], equipamento: [], vocacao: [], ocupacao: [], perfil: [] }

let guardado: Promise<ConteudoOP2> | null = null

async function buscar(): Promise<ConteudoOP2> {
  const { data, error } = await supabase.from('conteudo_op2').select('tipo, dados').neq('tipo', 'mesa').order('tipo').order('ordem')
  if (error) throw error
  const c: ConteudoOP2 = { regra: [], ficha: [], habilidade: [], equipamento: [], vocacao: [], ocupacao: [], perfil: [] }
  for (const l of data ?? []) (c[l.tipo as keyof ConteudoOP2] as unknown[] | undefined)?.push(l.dados)
  return c
}

export function esquecerConteudoOP2() {
  guardado = null
}

export function useConteudoOP2(): { conteudo: ConteudoOP2; estado: 'carregando' | 'pronto' | 'erro' } {
  const [r, setR] = useState<{ conteudo: ConteudoOP2; estado: 'carregando' | 'pronto' | 'erro' }>({ conteudo: SEM_CONTEUDO, estado: 'carregando' })
  useEffect(() => {
    let vivo = true
    guardado ??= buscar()
    guardado.then(
      (conteudo) => vivo && setR({ conteudo, estado: 'pronto' }),
      () => { guardado = null; if (vivo) setR({ conteudo: SEM_CONTEUDO, estado: 'erro' }) },
    )
    return () => { vivo = false }
  }, [])
  return r
}
