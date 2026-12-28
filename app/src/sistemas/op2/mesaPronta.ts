import { IMAGEM_DOCUMENTO } from '../../pages/Mesa/documentos'
import { IMAGEM_NOTA } from '../../pages/Mesa/luz'

// Mesa pronta: o roteiro vem com ids de mentira ("@cena-praca") e aqui cada um vira um id de
// verdade, novo a cada montagem (dá pra montar a mesma mesa quantas vezes quiser).
export type Roteiro = { nome: string; descricao: string; capa: string; tabelas: Record<string, Record<string, unknown>[]>; cena_inicial: string }

export type MesaMontada = Record<string, unknown> & { cena_inicial: string }

export function prepararMesa(r: Roteiro, usuario: string, homebrew: string, novoId: () => string = () => crypto.randomUUID()): MesaMontada {
  const ids = new Map<string, string>([['@user', usuario], ['@homebrew', homebrew], ['@IMAGEM_NOTA', IMAGEM_NOTA], ['@IMAGEM_DOCUMENTO', IMAGEM_DOCUMENTO]])
  const trocar = (v: unknown): unknown => {
    if (typeof v === 'string') {
      if (!/^@[\w-]+$/.test(v)) return v
      if (!ids.has(v)) ids.set(v, novoId())
      return ids.get(v)
    }
    if (Array.isArray(v)) return v.map(trocar)
    if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, trocar(x)]))
    return v
  }
  return trocar({ ...r.tabelas, cena_inicial: r.cena_inicial }) as MesaMontada
}
