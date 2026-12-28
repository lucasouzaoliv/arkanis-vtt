import { useEffect, useRef, useState } from 'react'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faArrowDown, faArrowUp, faClapperboard, faDiceD20, faImage, faPlay, faPlus, faScissors, faTrash, faUpload } from '@fortawesome/free-solid-svg-icons'
import Janela, { Campo } from './Janela'
import { BuscaBiblioteca } from './JanelaBiblioteca'
import { carregarMapas, carregarSons, filtrarPorTexto, type MapaBiblioteca, type SomBiblioteca } from './bibliotecaExtra'
import { cenasDoTexto, comDestaques, destaquesDaSessao, quadroDeHistoria, rotuloDaSessao, sessoesDoChat, type Enquadre, type PessoaDoResumo, type Quadro, type Resumo, type Sessao } from './resumo'
import { datasDoChat, mensagensDaSessao } from './useResumos'

export type ImagemDaMesa = { nome: string; url: string; mini?: string | null }

type Fonte = 'cenas' | 'personagens' | 'mapas' | 'tokens'
const FONTES_DE_IMAGEM: [Fonte, string][] = [['cenas', 'Cenas da campanha'], ['personagens', 'Personagens'], ['mapas', 'Biblioteca de Mapas'], ['tokens', 'Biblioteca de Tokens']]

// De onde vem a imagem da cena: o que já está na mesa, as bibliotecas ou um arquivo.
function EscolherImagem({ cenas, personagens, onEnviar, onEscolher, onFechar }: {
  cenas: ImagemDaMesa[]
  personagens: ImagemDaMesa[]
  onEnviar: (f: File) => Promise<string | null>
  onEscolher: (url: string) => void
  onFechar: () => void
}) {
  const [fonte, setFonte] = useState<Fonte>(cenas.length ? 'cenas' : personagens.length ? 'personagens' : 'mapas')
  const [mapas, setMapas] = useState<MapaBiblioteca[] | null>(null)
  const [busca, setBusca] = useState('')
  const [aviso, setAviso] = useState<string | null>(null)
  useEffect(() => {
    if (fonte === 'mapas') carregarMapas().then(setMapas, () => setAviso('Não deu pra abrir a biblioteca. Feche e tente de novo.'))
  }, [fonte])
  const base = fonte === 'cenas' ? cenas : fonte === 'personagens' ? personagens : (mapas ?? [])
  const lista = filtrarPorTexto((base as (ImagemDaMesa & { colecao?: string })[]).map((x) => ({ ...x, colecao: x.colecao ?? '' })), busca)

  return (
    <Janela titulo="Escolher imagem" icone={faImage} largura={720} altura={620} onFechar={onFechar}>
      <div className="biblioteca">
        <nav className="janela-abas" role="tablist">
          {FONTES_DE_IMAGEM.map(([id, rotulo]) => (
            <button key={id} type="button" role="tab" aria-selected={fonte === id} className={fonte === id ? 'ativa' : undefined} onClick={() => { setFonte(id); setBusca('') }}>{rotulo}</button>
          ))}
        </nav>
        <div className="janela-linha">
          <label className="mesa-botao resumo-enviar">
            <FontAwesomeIcon icon={faUpload} /> Enviar do computador
            <input
              type="file"
              accept="image/*"
              hidden
              onChange={async (e) => {
                const f = e.target.files?.[0]
                e.target.value = ''
                if (!f) return
                setAviso('Enviando…')
                const url = await onEnviar(f)
                if (url) onEscolher(url)
                else setAviso('Não deu pra enviar a imagem.')
              }}
            />
          </label>
          {aviso && <span className="janela-dica" role="status">{aviso}</span>}
        </div>
        {fonte === 'tokens' ? (
          <BuscaBiblioteca dica="Clique pra usar." arrastavel={false} onEscolher={(_, url) => onEscolher(url)} />
        ) : (
          <>
            <div className="biblioteca-filtro"><input value={busca} placeholder="Procurar pelo nome" aria-label="Procurar imagem" onChange={(e) => setBusca(e.target.value)} /></div>
            <div className="janela-rolagem biblioteca-mapas-grade">
              {fonte === 'mapas' && !mapas && !aviso && <p className="janela-dica">Carregando…</p>}
              {(fonte !== 'mapas' || mapas) && !lista.length && <p className="janela-dica">Nada encontrado.</p>}
              {lista.map((m, i) => (
                <button key={`${m.url}${i}`} type="button" className={`biblioteca-mapa${fonte === 'personagens' ? ' retrato' : ''}`} onClick={() => onEscolher(m.url)}>
                  <img src={m.mini || m.url} alt="" loading="lazy" draggable={false} />
                  <span>{m.nome}</span>
                </button>
              ))}
            </div>
          </>
        )}
      </div>
    </Janela>
  )
}

const ENQUADRES: [Enquadre, string][] = [['auto', 'Automático'], ['cheia', 'Tela cheia'], ['lado', 'Ao lado do texto']]

// Montar o resumo: a sessão (de onde saem os destaques), a música e as cenas, na ordem em que passam.
// Tudo salva sozinho.
export default function EditorResumo({ resumo, campanhaId, mestreId, pessoas, cenas, personagens, musicas, onSalvar, onEnviarImagem, onAssistir, onFechar }: {
  resumo: Resumo
  campanhaId: string
  mestreId: string
  pessoas: PessoaDoResumo[]
  cenas: ImagemDaMesa[]
  personagens: ImagemDaMesa[]
  // As músicas da Lista de Reprodução da campanha.
  musicas: { nome: string; url: string }[]
  onSalvar: (campos: Partial<Resumo>) => Promise<boolean>
  onEnviarImagem: (f: File) => Promise<string | null>
  onAssistir: (r: Resumo) => void
  onFechar: () => void
}) {
  const [r, setR] = useState(resumo)
  const [salvo, setSalvo] = useState<'salvo' | 'salvando' | 'erro'>('salvo')
  const [sessoes, setSessoes] = useState<Sessao[] | null>(null)
  const [sons, setSons] = useState<SomBiblioteca[]>([])
  const [texto, setTexto] = useState('')
  const [aviso, setAviso] = useState<string | null>(null)
  const [puxando, setPuxando] = useState(false)
  const [imagemDe, setImagemDe] = useState<string | null>(null)
  const pendente = useRef<Partial<Resumo>>({})
  const relogio = useRef<number | undefined>(undefined)
  const salvarRef = useRef(onSalvar)
  salvarRef.current = onSalvar

  async function gravar() {
    window.clearTimeout(relogio.current)
    const campos = pendente.current
    if (!Object.keys(campos).length) return
    pendente.current = {}
    const ok = await salvarRef.current(campos)
    // Não gravou: volta pra fila, e a próxima mudança tenta de novo.
    if (!ok) pendente.current = { ...campos, ...pendente.current }
    setSalvo(ok ? (Object.keys(pendente.current).length ? 'salvando' : 'salvo') : 'erro')
  }
  const gravarRef = useRef(gravar)
  gravarRef.current = gravar
  function mudar(campos: Partial<Resumo>) {
    setR((x) => ({ ...x, ...campos }))
    pendente.current = { ...pendente.current, ...campos }
    setSalvo('salvando')
    window.clearTimeout(relogio.current)
    relogio.current = window.setTimeout(() => void gravarRef.current(), 700)
  }
  // Fechou antes de salvar: grava o que faltava.
  useEffect(() => () => void gravarRef.current(), [])

  const quadros = r.quadros
  const mudarQuadro = (id: string, campos: Record<string, unknown>) => mudar({ quadros: quadros.map((q) => (q.id === id ? ({ ...q, ...campos } as Quadro) : q)) })
  const mover = (i: number, d: -1 | 1) => {
    const l = [...quadros]
    ;[l[i], l[i + d]] = [l[i + d], l[i]]
    mudar({ quadros: l })
  }

  async function puxar(s: Sessao, quadrosAgora: Quadro[]) {
    setPuxando(true)
    setAviso(null)
    try {
      const novos = destaquesDaSessao(await mensagensDaSessao(campanhaId, s.inicio, s.fim), mestreId, pessoas)
      mudar({ sessao_inicio: s.inicio, sessao_fim: s.fim, ...(novos.length ? { quadros: comDestaques(quadrosAgora, novos) } : {}) })
      setAviso(novos.length ? `${novos.length} destaques no resumo.` : 'Essa sessão não tem rolagem à vista de todos no chat.')
    } catch {
      setAviso('Não deu pra ler o chat dessa sessão. Tente de novo.')
    }
    setPuxando(false)
  }

  useEffect(() => {
    let vivo = true
    carregarSons().then((l) => vivo && setSons(l.filter((s) => s.tipo !== 'efeito')), () => {})
    datasDoChat(campanhaId).then((d) => {
      if (!vivo) return
      const l = sessoesDoChat(d)
      setSessoes(l)
      // Resumo novo: já entra com os destaques da última sessão.
      if (!resumo.sessao_inicio && !resumo.quadros.length && l[0]) void puxar(l[0], [])
    }, () => vivo && setSessoes([]))
    return () => { vivo = false }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [campanhaId])

  const escolhida = sessoes?.find((s) => r.sessao_inicio && Date.parse(s.inicio) === Date.parse(r.sessao_inicio))
  const musicaFora = r.musica && !musicas.some((m) => m.url === r.musica!.url) && !sons.some((s) => s.url === r.musica!.url)

  return (
    <Janela
      titulo="Resumo da sessão"
      icone={faClapperboard}
      largura={820}
      altura={760}
      onFechar={onFechar}
    >
      <div className="janela-form resumo-editor">
        <div className="janela-rolagem">
          <Campo rotulo="Título"><input value={r.titulo} aria-label="Título" onChange={(e) => mudar({ titulo: e.target.value })} /></Campo>
          <Campo rotulo="Sessão" dica="Os destaques saem das rolagens que todo mundo viu no chat. Se você limpar o chat, puxe antes.">
            <div className="janela-linha">
              <select
                value={escolhida?.inicio ?? ''}
                aria-label="Sessão"
                disabled={puxando || !sessoes?.length}
                onChange={(e) => { const s = sessoes?.find((x) => x.inicio === e.target.value); if (s) void puxar(s, quadros) }}
              >
                {!escolhida && <option value="">{!sessoes ? 'Carregando…' : sessoes.length ? 'Escolha a sessão' : 'Nenhuma mensagem no chat'}</option>}
                {sessoes?.map((s) => <option key={s.inicio} value={s.inicio}>{rotuloDaSessao(s)} ({s.mensagens} {s.mensagens === 1 ? 'mensagem' : 'mensagens'})</option>)}
              </select>
              <button type="button" className="mesa-botao" disabled={puxando || !escolhida} onClick={() => escolhida && puxar(escolhida, quadros)}><FontAwesomeIcon icon={faDiceD20} /> {puxando ? 'Puxando…' : 'Puxar destaques de novo'}</button>
            </div>
          </Campo>
          <Campo rotulo="Música">
            <select
              value={r.musica?.url ?? ''}
              aria-label="Música"
              onChange={(e) => {
                const url = e.target.value
                const nome = [...musicas, ...sons].find((x) => x.url === url)?.nome ?? ''
                mudar({ musica: url ? { url, nome } : null })
              }}
            >
              <option value="">Sem música</option>
              {musicaFora && <option value={r.musica!.url}>{r.musica!.nome}</option>}
              {musicas.length > 0 && <optgroup label="Lista de Reprodução">{musicas.map((m, i) => <option key={`${m.url}${i}`} value={m.url}>{m.nome}</option>)}</optgroup>}
              {sons.length > 0 && <optgroup label="Biblioteca de Sons">{sons.map((s) => <option key={s.id} value={s.url}>{s.nome}</option>)}</optgroup>}
            </select>
          </Campo>
          {aviso && <p className="janela-dica" role="status">{aviso}</p>}

          <div className="resumo-escrever">
            <label htmlFor="resumo-historia">Escreva o que aconteceu</label>
            <textarea id="resumo-historia" rows={4} value={texto} placeholder={'O grupo chegou à cidade de madrugada…\n\nPule uma linha pra começar outra cena.'} onChange={(e) => setTexto(e.target.value)} />
            <div className="janela-linha">
              <button
                type="button"
                className="mesa-botao"
                disabled={!texto.trim()}
                onClick={() => {
                  // Depois da última cena da história, antes dos destaques.
                  const lugar = quadros.reduce((n, q, i) => (q.tipo === 'historia' ? i + 1 : n), 0)
                  mudar({ quadros: [...quadros.slice(0, lugar), ...cenasDoTexto(texto), ...quadros.slice(lugar)] })
                  setTexto('')
                }}
              >
                <FontAwesomeIcon icon={faScissors} /> Virar cenas
              </button>
              <button type="button" className="mesa-botao" onClick={() => mudar({ quadros: [quadroDeHistoria(), ...quadros] })}><FontAwesomeIcon icon={faPlus} /> Cena vazia no começo</button>
            </div>
          </div>

          <ol className="resumo-quadros">
            {quadros.map((q, i) => (
              <li key={q.id} className={`resumo-quadro ${q.tipo}`}>
                {q.tipo === 'historia' ? (
                  <>
                    <button type="button" className="resumo-miniatura" aria-label={q.imagem ? 'Trocar a imagem' : 'Pôr uma imagem'} title={q.imagem ? 'Trocar a imagem' : 'Pôr uma imagem'} onClick={() => setImagemDe(q.id)}>
                      {q.imagem ? <img src={q.imagem} alt="" loading="lazy" draggable={false} /> : <><FontAwesomeIcon icon={faImage} /><small>Imagem</small></>}
                    </button>
                    <div className="resumo-quadro-corpo">
                      <textarea rows={3} value={q.texto} placeholder="O que aconteceu nesta cena" aria-label={`Texto da cena ${i + 1}`} onChange={(e) => mudarQuadro(q.id, { texto: e.target.value })} />
                      {q.imagem && (
                        <div className="janela-linha">
                          <select value={q.enquadre} aria-label="Como a imagem aparece" onChange={(e) => mudarQuadro(q.id, { enquadre: e.target.value })}>
                            {ENQUADRES.map(([id, rotulo]) => <option key={id} value={id}>Imagem: {rotulo.toLowerCase()}</option>)}
                          </select>
                          <button type="button" className="mesa-botao" onClick={() => mudarQuadro(q.id, { imagem: null })}>Tirar imagem</button>
                        </div>
                      )}
                    </div>
                  </>
                ) : q.tipo === 'premio' ? (
                  <>
                    <button type="button" className="resumo-miniatura" aria-label="Trocar a foto" title="Trocar a foto" onClick={() => setImagemDe(q.id)}>
                      {q.foto ? <img src={q.foto} alt="" loading="lazy" draggable={false} /> : <FontAwesomeIcon icon={faDiceD20} />}
                    </button>
                    <div className="resumo-quadro-corpo">
                      <input value={q.titulo} aria-label="Nome do destaque" onChange={(e) => mudarQuadro(q.id, { titulo: e.target.value })} />
                      <p><strong>{q.nome}</strong>, {q.valor} {q.unidade}</p>
                    </div>
                  </>
                ) : (
                  <>
                    <span className="resumo-miniatura"><FontAwesomeIcon icon={faDiceD20} /></span>
                    <div className="resumo-quadro-corpo">
                      <strong>{q.titulo}</strong>
                      <p>{q.itens.map((x) => `${x.valor} ${x.rotulo}`).join(', ')}</p>
                    </div>
                  </>
                )}
                <div className="resumo-quadro-acoes">
                  <button type="button" className="combate-icone" aria-label="Subir" title="Subir" disabled={i === 0} onClick={() => mover(i, -1)}><FontAwesomeIcon icon={faArrowUp} /></button>
                  <button type="button" className="combate-icone" aria-label="Descer" title="Descer" disabled={i === quadros.length - 1} onClick={() => mover(i, 1)}><FontAwesomeIcon icon={faArrowDown} /></button>
                  <button type="button" className="combate-icone" aria-label="Tirar do resumo" title="Tirar do resumo" onClick={() => mudar({ quadros: quadros.filter((x) => x.id !== q.id) })}><FontAwesomeIcon icon={faTrash} /></button>
                </div>
              </li>
            ))}
          </ol>
        </div>

        <div className="janela-linha resumo-rodape">
          <span className="janela-dica" role="status">{salvo === 'salvo' ? 'Tudo salvo.' : salvo === 'salvando' ? 'Salvando…' : 'Não salvou. Confira a internet e mude algo pra tentar de novo.'}</span>
          <button type="button" className="janela-botao" onClick={() => { void gravar(); onAssistir(r) }}><FontAwesomeIcon icon={faPlay} /> Assistir</button>
        </div>
      </div>

      {imagemDe && (
        <EscolherImagem
          cenas={cenas}
          personagens={personagens}
          onEnviar={onEnviarImagem}
          onEscolher={(url) => {
            const q = quadros.find((x) => x.id === imagemDe)
            mudarQuadro(imagemDe, q?.tipo === 'premio' ? { foto: url } : { imagem: url })
            setImagemDe(null)
          }}
          onFechar={() => setImagemDe(null)}
        />
      )}
    </Janela>
  )
}
