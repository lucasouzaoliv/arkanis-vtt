import { useEffect, useRef, useState } from 'react'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faCheck, faMusic, faPause, faPlay, faPlus } from '@fortawesome/free-solid-svg-icons'
import Janela from './Janela'
import { carregarSons, duracao, filtrarPorTexto, TIPOS_DE_SOM, type SomBiblioteca, type TipoDeSom } from './bibliotecaExtra'

const rotuloDoTipo = (t: TipoDeSom) => TIPOS_DE_SOM.find((x) => x.id === t)?.rotulo ?? ''

// Biblioteca de Sons (pedido da Millie, 28/12): ouve antes (só quem está escolhendo) e usa.
export default function JanelaSons({ dica, rotuloUsar = 'Usar', escolhidos = [], onEscolher, onFechar }: {
  dica: string
  rotuloUsar?: string
  escolhidos?: string[]
  onEscolher: (s: SomBiblioteca) => void
  onFechar: () => void
}) {
  const [sons, setSons] = useState<SomBiblioteca[] | null>(null)
  const [erro, setErro] = useState(false)
  const [busca, setBusca] = useState('')
  const [tipo, setTipo] = useState<TipoDeSom | ''>('')
  const [ouvindo, setOuvindo] = useState<string | null>(null)
  const audio = useRef<HTMLAudioElement>(null)

  useEffect(() => {
    carregarSons().then(setSons, () => setErro(true))
  }, [])

  function ouvir(s: SomBiblioteca) {
    const a = audio.current
    if (!a) return
    if (ouvindo === s.id) {
      a.pause()
      setOuvindo(null)
      return
    }
    a.src = s.url
    a.volume = 0.5
    setOuvindo(s.id)
    // Trocar de música no meio cancela a anterior; só interessa o erro da atual.
    a.play().catch((e: Error) => { if (e.name !== 'AbortError') setOuvindo(null) })
  }

  const achados = filtrarPorTexto((sons ?? []).filter((s) => !tipo || s.tipo === tipo), busca, (s) => rotuloDoTipo(s.tipo))

  return (
    <Janela titulo="Biblioteca de Sons" icone={faMusic} largura={560} altura={560} onFechar={onFechar}>
      <audio ref={audio} onEnded={() => setOuvindo(null)} />
      <div className="biblioteca">
        <div className="biblioteca-filtro">
          <input autoFocus value={busca} placeholder="vampiros, estrada, combate…" aria-label="Procurar som" onChange={(e) => setBusca(e.target.value)} />
          <select value={tipo} aria-label="Tipo de som" onChange={(e) => setTipo(e.target.value as TipoDeSom | '')}>
            <option value="">Todos os tipos</option>
            {TIPOS_DE_SOM.map((t) => <option key={t.id} value={t.id}>{t.rotulo}</option>)}
          </select>
        </div>
        <p className="janela-dica">{dica}</p>
        <ul className="janela-rolagem biblioteca-sons">
          {erro && <li className="janela-dica">Não deu pra abrir a biblioteca. Feche e tente de novo.</li>}
          {!sons && !erro && <li className="janela-dica">Carregando…</li>}
          {sons && !achados.length && <li className="janela-dica">Nada encontrado.</li>}
          {achados.map((s) => {
            const tem = escolhidos.includes(s.url)
            return (
              <li key={s.id} className={`biblioteca-som${ouvindo === s.id ? ' ouvindo' : ''}`}>
                <button type="button" className="combate-icone" title={ouvindo === s.id ? 'Parar' : 'Ouvir (só você ouve)'} aria-label={`${ouvindo === s.id ? 'Parar' : 'Ouvir'} ${s.nome}`} onClick={() => ouvir(s)}>
                  <FontAwesomeIcon icon={ouvindo === s.id ? faPause : faPlay} />
                </button>
                <span className="biblioteca-som-nome"><strong>{s.nome}</strong><small>{rotuloDoTipo(s.tipo)} · {duracao(s.segundos)} · {s.colecao}</small></span>
                <button type="button" className="mesa-botao" disabled={tem} aria-label={`${rotuloUsar} ${s.nome}`} onClick={() => onEscolher(s)}>
                  <FontAwesomeIcon icon={tem ? faCheck : faPlus} /> {tem ? 'Já está' : rotuloUsar}
                </button>
              </li>
            )
          })}
        </ul>
      </div>
    </Janela>
  )
}
