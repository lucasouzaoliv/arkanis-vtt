import { useEffect, useMemo, useState } from 'react'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faArrowRight, faBolt, faBookOpen, faSkull } from '@fortawesome/free-solid-svg-icons'
import { supabase } from '../../lib/supabase'
import Janela, { Campo } from './Janela'
import JanelaBiblioteca from './JanelaBiblioteca'
import type { Ator } from './atores'
import { alternarMonstruoso, FORMA_MONSTRUOSA, formasDaFamilia, temFormaMonstruosa, transformarEm, type CriaturaDaForma, type Vida } from './transformar'

const CAMPOS = 'id, name, vd, image_url, pv_maximo, token_variacoes, source_id'
type Criatura = CriaturaDaForma & { source_id: string | null }

function Rosto({ url, nome, vd }: { url: string | null; nome: string; vd?: number | null }) {
  return (
    <figure className="transformar-rosto">
      <span>{url ? <img src={url} alt="" draggable={false} /> : <FontAwesomeIcon icon={faSkull} />}</span>
      <figcaption>{nome}{vd != null && <small>VD {vd}</small>}</figcaption>
    </figure>
  )
}

// Transformar (pedido da Millie, 28/12): a ameaça troca de ficha e de token no meio da luta e
// continua no mesmo lugar do mapa e do combate. Dá pra voltar à forma anterior.
export default function JanelaTransformar({ ator, temToken, soltos, onTransformar, onFechar }: {
  ator: Ator
  // Já tem token dela nesta cena? Se não, uma das imagens soltas do mapa pode ser ela.
  temToken: boolean
  soltos: { id: string; nome: string }[]
  // Devolve o erro, se não deu.
  onTransformar: (campos: Partial<Ator>, avisarNoChat: boolean, ligar: string | null) => Promise<string | null>
  onFechar: () => void
}) {
  const [atual, setAtual] = useState<Criatura | null>(null)
  const [formas, setFormas] = useState<Criatura[]>([])
  const [achadas, setAchadas] = useState<Criatura[]>([])
  const [busca, setBusca] = useState('')
  const [alvo, setAlvo] = useState<Criatura | 'monstruoso' | null>(null)
  const [nome, setNome] = useState('')
  const [imagem, setImagem] = useState<string | null>(null)
  const [vida, setVida] = useState<Vida>('cheia')
  const [chat, setChat] = useState(true)
  const [ligar, setLigar] = useState(() => soltos.find((s) => s.nome.trim().toLowerCase() === ator.name.trim().toLowerCase())?.id ?? '')
  const [biblioteca, setBiblioteca] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  const [indo, setIndo] = useState(false)

  const guardadas = useMemo(() => ator.formas ?? [], [ator.formas])
  const guardada = (id: string) => guardadas.find((f) => f.chave === id)
  const ehMonstruoso = (ator.condicoes ?? []).includes(FORMA_MONSTRUOSA)

  function escolher(c: Criatura | 'monstruoso') {
    setErro(null)
    setAlvo(c)
    if (c === 'monstruoso') {
      const antes = guardadas.find((f) => f.chave === (ehMonstruoso ? ator.creature_id : `${ator.creature_id}:monstruoso`))
      setNome(ator.name)
      setImagem(antes?.token_url ?? null)
      return
    }
    const antes = guardada(c.id)
    setNome(antes?.name ?? c.name)
    setImagem(antes?.token_url ?? c.image_url)
    setVida(antes ? 'guardada' : 'cheia')
  }

  useEffect(() => {
    let vivo = true
    ;(async () => {
      const { data: c } = await supabase.from('creatures').select(CAMPOS).eq('id', ator.creature_id!).maybeSingle()
      if (!vivo || !c) return
      const eu = c as Criatura
      setAtual(eu)
      const nomes = formasDaFamilia(eu.name)
      const ids = (ator.formas ?? []).map((f) => f.creature_id).filter((id) => id !== eu.id)
      const [familia, usadas] = await Promise.all([
        nomes.length ? supabase.from('creatures').select(CAMPOS).in('name', nomes).eq('source_id', eu.source_id!).is('owner_id', null) : { data: [] },
        ids.length ? supabase.from('creatures').select(CAMPOS).in('id', ids) : { data: [] },
      ])
      if (!vivo) return
      const todas = [...((usadas.data ?? []) as Criatura[]), ...((familia.data ?? []) as Criatura[]).sort((a, b) => nomes.indexOf(a.name) - nomes.indexOf(b.name))]
      const unicas = todas.filter((x, i) => todas.findIndex((y) => y.id === x.id) === i)
      setFormas(unicas)
      if (temFormaMonstruosa(eu.name)) escolher('monstruoso')
      else if (unicas[0]) escolher(unicas[0])
    })()
    return () => { vivo = false }
    // Só ao abrir: escolher depende do personagem daquela hora.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ator.id])

  useEffect(() => {
    const termo = busca.trim()
    if (termo.length < 2) { setAchadas([]); return }
    let vivo = true
    const t = setTimeout(() => {
      supabase.from('creatures').select(CAMPOS).ilike('name', `%${termo.replace(/[%_\\]/g, '\\$&')}%`).neq('id', ator.creature_id!).order('name').limit(24).then(({ data }) => vivo && setAchadas((data ?? []) as Criatura[]))
    }, 250)
    return () => { vivo = false; clearTimeout(t) }
  }, [busca, ator.creature_id])

  const maximoAtual = ator.pv_maximo ?? atual?.pv_maximo ?? 0
  const criatura = alvo && alvo !== 'monstruoso' ? alvo : null
  const antes = criatura ? guardada(criatura.id) : undefined
  const campos = !alvo ? null : alvo === 'monstruoso' ? alternarMonstruoso(ator, { nome, imagem, maximoAtual }) : transformarEm(ator, alvo, { nome, imagem, vida, maximoAtual })
  const imagens = criatura ? [...new Set([antes?.token_url, criatura.image_url, ...(criatura.token_variacoes ?? []).map((v) => v.url), ator.token_url].filter((u): u is string => !!u))] : [...new Set([imagem, ator.token_url].filter((u): u is string => !!u))]

  async function transformar() {
    if (!campos) return
    setIndo(true)
    const e = await onTransformar(campos, chat, !temToken && ligar ? ligar : null)
    setIndo(false)
    if (e) setErro(e)
    else onFechar()
  }

  const botaoDaForma = (c: Criatura) => (
    <button key={c.id} type="button" className={`mesa-botao${criatura?.id === c.id ? ' ativo' : ''}`} aria-pressed={criatura?.id === c.id} onClick={() => escolher(c)}>
      {c.name}{guardada(c.id) ? ' (forma anterior)' : ''}
    </button>
  )

  return (
    <Janela titulo={`Transformar ${ator.name}`} icone={faBolt} largura={560} inicial={{ x: Math.min(500, Math.max(16, window.innerWidth - 580)), y: 60 }} onFechar={onFechar}>
      <div className="janela-form transformar">
        <div className="transformar-de-para">
          <Rosto url={ator.token_url} nome={ator.name} vd={atual?.vd} />
          <FontAwesomeIcon icon={faArrowRight} />
          <Rosto url={campos?.token_url ?? null} nome={alvo ? nome || criatura?.name || ator.name : 'Escolha a forma'} vd={criatura ? criatura.vd : alvo ? atual?.vd : null} />
        </div>

        <div className="transformar-formas" role="group" aria-label="Formas">
          {atual && temFormaMonstruosa(atual.name) && (
            <button type="button" className={`mesa-botao${alvo === 'monstruoso' ? ' ativo' : ''}`} aria-pressed={alvo === 'monstruoso'} onClick={() => escolher('monstruoso')}>{ehMonstruoso ? 'Voltar à forma normal' : 'Forma monstruosa'}</button>
          )}
          {formas.map(botaoDaForma)}
        </div>
        <input value={busca} placeholder="Virar outra ameaça: procure pelo nome" aria-label="Procurar outra ameaça" onChange={(e) => setBusca(e.target.value)} />
        {achadas.length > 0 && <div className="transformar-formas transformar-achadas">{achadas.filter((c) => !formas.some((f) => f.id === c.id)).map(botaoDaForma)}</div>}
        {busca.trim().length >= 2 && !achadas.length && <p className="janela-dica">Nenhuma ameaça com esse nome.</p>}

        {alvo && (
          <>
            <Campo rotulo="Nome na mesa"><input value={nome} aria-label="Nome na mesa" onChange={(e) => setNome(e.target.value)} /></Campo>
            <Campo rotulo="Token" dica={criatura && !criatura.image_url && !imagem ? 'Essa forma não tem imagem no bestiário: continua o token de agora, a não ser que você escolha outro.' : undefined}>
              <div className="transformar-imagens">
                {imagens.map((u) => (
                  <button key={u} type="button" className={campos?.token_url === u ? 'ativo' : undefined} aria-pressed={campos?.token_url === u} aria-label="Usar este token" onClick={() => setImagem(u)}><img src={u} alt="" draggable={false} /></button>
                ))}
                <button type="button" className="mesa-botao" onClick={() => setBiblioteca(true)}><FontAwesomeIcon icon={faBookOpen} /> Biblioteca</button>
              </div>
            </Campo>
            {criatura && (
              <Campo rotulo="Vida">
                <select value={vida} aria-label="Vida" onChange={(e) => setVida(e.target.value as Vida)}>
                  {antes && <option value="guardada">A que tinha nessa forma ({antes.pv_atual ?? '—'})</option>}
                  <option value="cheia">Cheia ({antes?.pv_maximo ?? criatura.pv_maximo ?? '—'})</option>
                  <option value="ferida">Leva junto o dano que já sofreu</option>
                </select>
              </Campo>
            )}
            {alvo === 'monstruoso' && <p className="janela-dica">{ehMonstruoso ? 'Tira os bônus da forma monstruosa.' : '+10 PV, +2 na Defesa e +5 nos testes entram sozinhos. O +5 no dano e o +2 na DT você soma na hora.'}</p>}
            {!temToken && (
              <Campo rotulo="No mapa" dica={ligar ? 'Essa imagem passa a ser o token dela e troca de forma junto.' : 'Ela não tem token nesta cena, então nada muda no mapa. Se ela já está lá como imagem solta, escolha qual é.'}>
                <select value={ligar} aria-label="Imagem dela no mapa" onChange={(e) => setLigar(e.target.value)}>
                  <option value="">Sem token nesta cena</option>
                  {soltos.map((s) => <option key={s.id} value={s.id}>{s.nome}</option>)}
                </select>
              </Campo>
            )}
            <label className="janela-linha transformar-chat"><input type="checkbox" checked={chat} onChange={(e) => setChat(e.target.checked)} /> Avisar no chat</label>
          </>
        )}
        {erro && <p className="janela-aviso" role="alert">{erro}</p>}
        <button type="button" className="janela-botao" disabled={!campos || indo} onClick={transformar}><FontAwesomeIcon icon={faBolt} /> {indo ? 'Transformando…' : 'Transformar'}</button>
      </div>
      {biblioteca && <JanelaBiblioteca dica="Clique no token da nova forma." onEscolher={(_, url) => { setImagem(url); setBiblioteca(false) }} onFechar={() => setBiblioteca(false)} />}
    </Janela>
  )
}
