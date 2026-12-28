import { useEffect, useMemo, useState } from 'react'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faCheck, faMap } from '@fortawesome/free-solid-svg-icons'
import Janela from './Janela'
import { carregarMapas, filtrarPorTexto, type MapaBiblioteca } from './bibliotecaExtra'

// Biblioteca de Mapas (pedido da Millie, 28/12): mapas com a grade já certa e cenários
// (ilustrações pra mostrar aos jogadores). Clicar usa.
export default function JanelaMapas({ dica, escolhido, onEscolher, onFechar }: {
  dica: string
  escolhido?: string | null
  onEscolher: (m: MapaBiblioteca) => void
  onFechar: () => void
}) {
  const [mapas, setMapas] = useState<MapaBiblioteca[] | null>(null)
  const [erro, setErro] = useState(false)
  const [tipo, setTipo] = useState<MapaBiblioteca['tipo']>('mapa')
  const [busca, setBusca] = useState('')
  const [colecao, setColecao] = useState('')

  useEffect(() => {
    carregarMapas().then(setMapas, () => setErro(true))
  }, [])

  const doTipo = useMemo(() => (mapas ?? []).filter((m) => m.tipo === tipo), [mapas, tipo])
  const achados = filtrarPorTexto(colecao ? doTipo.filter((m) => m.colecao === colecao) : doTipo, busca)

  return (
    <Janela titulo="Biblioteca de Mapas" icone={faMap} largura={720} altura={640} onFechar={onFechar}>
      <div className="biblioteca">
        <nav className="janela-abas" role="tablist">
          {([['mapa', 'Mapas'], ['cenario', 'Cenários']] as const).map(([id, rotulo]) => (
            <button key={id} type="button" role="tab" aria-selected={tipo === id} className={tipo === id ? 'ativa' : undefined} onClick={() => { setTipo(id); setColecao('') }}>{rotulo}</button>
          ))}
        </nav>
        <div className="biblioteca-filtro">
          <input autoFocus value={busca} placeholder={tipo === 'mapa' ? 'igreja, estrada, noite, neve…' : 'necrotério, cidade, estante…'} aria-label="Procurar mapa" onChange={(e) => setBusca(e.target.value)} />
          <select value={colecao} aria-label="Coleção" onChange={(e) => setColecao(e.target.value)}>
            <option value="">Todas as coleções</option>
            {[...new Set(doTipo.map((m) => m.colecao))].map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </div>
        <p className="janela-dica">{dica}</p>
        <div className="janela-rolagem biblioteca-mapas-grade">
          {erro && <p className="janela-dica">Não deu pra abrir a biblioteca. Feche e tente de novo.</p>}
          {!mapas && !erro && <p className="janela-dica">Carregando…</p>}
          {mapas && !achados.length && <p className="janela-dica">Nada encontrado.</p>}
          {achados.map((m) => (
            <button key={m.id} type="button" className={`biblioteca-mapa${m.url === escolhido ? ' ativo' : ''}`} onClick={() => onEscolher(m)}>
              <img src={m.mini} alt="" loading="lazy" draggable={false} />
              <span>{m.nome}</span>
              <small>{m.colecao}{m.colunas ? ` · ${m.colunas} × ${m.linhas} quadrados` : ''}</small>
              {m.url === escolhido && <FontAwesomeIcon className="biblioteca-marca" icon={faCheck} />}
            </button>
          ))}
        </div>
      </div>
    </Janela>
  )
}
