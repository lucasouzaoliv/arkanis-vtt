import { supabase } from '../../lib/supabase'

// Biblioteca que mora no Supabase (pedido da Millie, 28/12): mapas, sons e tokens dos Arquivos
// Secretos. Fica fora do site e do repositório; só quem foi aprovado consegue ler a lista.

export type TipoDaBiblioteca = 'token' | 'mapa' | 'som'
export type LinhaDaBiblioteca = { tipo: TipoDaBiblioteca; id: string; ordem: number; arquivo: string; mini: string | null; dados: Record<string, unknown> }

export type MapaBiblioteca = {
  id: string
  nome: string
  colecao: string
  tipo: 'mapa' | 'cenario'
  w: number
  h: number
  // Quadrados da grade do mapa; sem eles (cenário), a cena entra sem grade.
  colunas: number | null
  linhas: number | null
  // O mesmo mapa em outro clima ou horário (as estradas).
  serie?: string
  versao?: string
  url: string
  mini: string
}

export type TipoDeSom = 'ambiente' | 'tensao' | 'combate' | 'efeito'
export type SomBiblioteca = { id: string; nome: string; colecao: string; tipo: TipoDeSom; segundos: number; url: string }

export const TIPOS_DE_SOM: { id: TipoDeSom; rotulo: string }[] = [
  { id: 'ambiente', rotulo: 'Ambiente' },
  { id: 'tensao', rotulo: 'Tensão' },
  { id: 'combate', rotulo: 'Combate' },
  { id: 'efeito', rotulo: 'Áudios de cena' },
]

export const enderecoDaBiblioteca = (caminho: string) => supabase.storage.from('biblioteca').getPublicUrl(caminho).data.publicUrl

const cache = new Map<TipoDaBiblioteca, Promise<LinhaDaBiblioteca[]>>()

async function buscar(tipo: TipoDaBiblioteca): Promise<LinhaDaBiblioteca[]> {
  const tudo: LinhaDaBiblioteca[] = []
  // O Supabase devolve no máximo 1000 por vez.
  for (;;) {
    const { data, error } = await supabase.from('biblioteca_itens').select('tipo, id, ordem, arquivo, mini, dados').eq('tipo', tipo).order('ordem').order('id').range(tudo.length, tudo.length + 999)
    if (error) throw new Error(error.message)
    tudo.push(...((data ?? []) as LinhaDaBiblioteca[]))
    if (!data || data.length < 1000) return tudo
  }
}

export function linhasDaBiblioteca(tipo: TipoDaBiblioteca): Promise<LinhaDaBiblioteca[]> {
  let p = cache.get(tipo)
  if (!p) {
    p = buscar(tipo)
    cache.set(tipo, p)
    // Deu erro: a próxima abertura tenta de novo.
    p.catch(() => cache.delete(tipo))
  }
  return p
}

export const esquecerBiblioteca = () => cache.clear()

export async function carregarMapas(): Promise<MapaBiblioteca[]> {
  return (await linhasDaBiblioteca('mapa')).map((l) => {
    const url = enderecoDaBiblioteca(l.arquivo)
    return { ...(l.dados as Omit<MapaBiblioteca, 'id' | 'url' | 'mini'>), id: l.id, url, mini: l.mini ? enderecoDaBiblioteca(l.mini) : url }
  })
}

export async function carregarSons(): Promise<SomBiblioteca[]> {
  return (await linhasDaBiblioteca('som')).map((l) => ({ ...(l.dados as Omit<SomBiblioteca, 'id' | 'url'>), id: l.id, url: enderecoDaBiblioteca(l.arquivo) }))
}

const normal = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

// Cada palavra procurada tem que aparecer no nome, na coleção ou nas palavras extras.
export function filtrarPorTexto<T extends { nome: string; colecao: string }>(lista: T[], busca: string, extra: (x: T) => string = () => ''): T[] {
  const termos = normal(busca).split(/\s+/).filter(Boolean)
  return lista.filter((x) => {
    const texto = normal(`${x.nome} ${x.colecao} ${extra(x)}`)
    return termos.every((t) => texto.includes(t))
  })
}

// O que muda na cena quando o mapa entra: a grade já vem certa.
export function cenaDoMapa(m: MapaBiblioteca) {
  if (!m.colunas || !m.linhas) return { background_url: m.url, grid_type: 'sem' as const, grid_colunas: null, grid_linhas: null }
  return { background_url: m.url, grid_type: 'quadrado' as const, grid_colunas: m.colunas, grid_linhas: m.linhas, grid_size: Math.max(1, Math.round(m.w / m.colunas)) }
}

// As outras versões (clima, horário) do mapa que está na cena.
export function versoesDoMapa(mapas: MapaBiblioteca[], url: string | null): MapaBiblioteca[] {
  const atual = url ? mapas.find((m) => m.url === url) : undefined
  return atual?.serie ? mapas.filter((m) => m.serie === atual.serie) : []
}

export const duracao = (segundos: number) => `${Math.floor(segundos / 60)}:${String(Math.round(segundos % 60)).padStart(2, '0')}`
