import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faClapperboard, faEye, faEyeSlash, faPenToSquare, faPlay, faPlus, faTowerBroadcast, faTrash } from '@fortawesome/free-solid-svg-icons'
import { capaDoResumo, rotuloDaSessao, type Resumo } from './resumo'

// Aba Resumo (pedido da Millie, 28/12): os episódios da campanha. Clicar na capa passa o resumo.
export default function PainelResumo({ souMestre, resumos, onAssistir, onPassar, onNovo, onEditar, onPublicar, onExcluir }: {
  souMestre: boolean
  resumos: Resumo[] | null
  onAssistir: (r: Resumo) => void
  onPassar: (r: Resumo) => void
  onNovo: () => void
  onEditar: (r: Resumo) => void
  onPublicar: (r: Resumo, v: boolean) => void
  onExcluir: (r: Resumo) => void
}) {
  return (
    <div className="resumo-painel">
      {souMestre && (
        <button type="button" className="mesa-botao" onClick={onNovo}><FontAwesomeIcon icon={faPlus} /> Novo resumo</button>
      )}
      {!resumos && <p className="mesa-painel-vazio">Carregando…</p>}
      {resumos && !resumos.length && (
        <p className="mesa-painel-vazio">{souMestre ? 'Nenhum resumo ainda. Crie um depois da sessão: os destaques dos dados entram sozinhos e você escreve a história.' : 'Nenhum resumo ainda. Quando o mestre publicar um, ele aparece aqui.'}</p>
      )}
      <ul className="resumo-lista">
        {[...(resumos ?? [])].reverse().map((r) => {
          const capa = capaDoResumo(r)
          return (
            <li key={r.id}>
              <button type="button" className="resumo-capa" aria-label={`Assistir ${r.titulo}`} onClick={() => onAssistir(r)}>
                {capa ? <img src={capa} alt="" loading="lazy" draggable={false} /> : <FontAwesomeIcon className="resumo-capa-vazia" icon={faClapperboard} />}
                <span className="resumo-play" aria-hidden><FontAwesomeIcon icon={faPlay} /></span>
                <span className="resumo-capa-texto">
                  <strong>{r.titulo}</strong>
                  {r.sessao_inicio && <small>{rotuloDaSessao({ inicio: r.sessao_inicio, fim: r.sessao_fim ?? r.sessao_inicio }).split(',')[0]}</small>}
                </span>
              </button>
              {souMestre && (
                <div className="resumo-acoes">
                  <button type="button" className="mesa-botao" onClick={() => onPassar(r)} title="Abre o resumo na tela de todo mundo que está na mesa"><FontAwesomeIcon icon={faTowerBroadcast} /> Passar pra todos</button>
                  <button type="button" className="combate-icone" aria-label={`Editar ${r.titulo}`} title="Editar" onClick={() => onEditar(r)}><FontAwesomeIcon icon={faPenToSquare} /></button>
                  <button type="button" className="combate-icone" aria-pressed={r.publicado} aria-label={r.publicado ? `Esconder ${r.titulo} dos jogadores` : `Publicar ${r.titulo}`} title={r.publicado ? 'Publicado: os jogadores veem. Clique pra esconder' : 'Só você vê. Clique pra publicar'} onClick={() => onPublicar(r, !r.publicado)}><FontAwesomeIcon icon={r.publicado ? faEye : faEyeSlash} /></button>
                  <button type="button" className="combate-icone" aria-label={`Excluir ${r.titulo}`} title="Excluir" onClick={() => onExcluir(r)}><FontAwesomeIcon icon={faTrash} /></button>
                </div>
              )}
            </li>
          )
        })}
      </ul>
    </div>
  )
}
