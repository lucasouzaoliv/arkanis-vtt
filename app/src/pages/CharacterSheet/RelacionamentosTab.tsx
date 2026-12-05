import { Fragment, useCallback, useEffect, useState, type ChangeEvent, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { supabase } from '../../lib/supabase'
import { useAuth } from '../../lib/AuthContext'
import { nomeSeguro } from '../../lib/nomeDeArquivo'
import { recortarImagem } from '../../components/RecortarImagem'
import { elementoPorChave } from './elementosParanormais'
import {
  ALIADOS, aliadoDe, ATRIBUTOS_DE_AFINIDADE, CAMPOS_DO_PERFIL, COMO_SUBIR, dtDaDica, efeitoDaMudanca, FAIXAS, faixaDoBonus, lerPerfil,
  limitarAfinidade, nivelDeAfinidade, type AcaoDeAfinidade, type PerfilRelacionamento, type Relacionamento,
} from './relacionamentos'

// Aba Relacionamentos (pedido da Millie, 05/12): os relacionamentos do personagem, com afinidade
// de 0 a 10 em corações, perfil da pessoa, tipo de aliado e atributo de afinidade (o mestre
// define), ações de afinidade (só o mestre vê; ele pode revelar uma como dica) e os bônus.

type Ficha = { id: string; name: string | null; avatar_url: string | null; campaign_id: string | null; perfil_relacionamento?: unknown }
type Outra = { id: string; nome: string | null; avatar_url: string | null; npc: boolean; perfil: unknown }

// **negrito** do texto das regras.
function Texto({ t }: { t: string }) {
  return <>{t.split(/(\*\*[^*]+\*\*)/g).filter(Boolean).map((p, i) => (p.startsWith('**') ? <strong key={i}>{p.slice(2, -2)}</strong> : <Fragment key={i}>{p}</Fragment>))}</>
}

function Coracoes({ valor, onMudar, grande }: { valor: number; onMudar?: (n: number) => void; grande?: boolean }) {
  return (
    <span className={`rel-coracoes${grande ? ' grande' : ''}`} role={onMudar ? 'group' : 'img'} aria-label={`Afinidade ${valor} de 10`}>
      {Array.from({ length: 10 }, (_, i) => {
        const cheio = i < valor
        const conteudo = <svg viewBox="0 0 24 22" aria-hidden><path d="M12 21.2 10.6 20C5.4 15.3 2 12.3 2 8.5 2 5.4 4.4 3 7.5 3c1.7 0 3.4.8 4.5 2.1C13.1 3.8 14.8 3 16.5 3 19.6 3 22 5.4 22 8.5c0 3.8-3.4 6.8-8.6 11.5z" /></svg>
        return onMudar ? (
          <button key={i} type="button" className={cheio ? 'cheio' : undefined} aria-label={`${i + 1} de 10`} onClick={(e) => { e.stopPropagation(); onMudar(valor === i + 1 ? i : i + 1) }}>{conteudo}</button>
        ) : <span key={i} className={cheio ? 'cheio' : undefined}>{conteudo}</span>
      })}
    </span>
  )
}

function Foto({ url, nome, className = 'rel-foto' }: { url: string | null; nome: string; className?: string }) {
  return url ? <span className={className} style={{ backgroundImage: `url(${url})` }} role="img" aria-label={nome} /> : <span className={`${className} vazia`}>{(nome || '?').slice(0, 1).toUpperCase()}</span>
}

// Campos do perfil: editáveis (relacionamento com NPC, ou o meu perfil) ou só leitura (outro jogador).
function CamposDoPerfil({ perfil, onMudar }: { perfil: PerfilRelacionamento; onMudar?: (p: PerfilRelacionamento) => void }) {
  return (
    <dl className="rel-perfil">
      {CAMPOS_DO_PERFIL.map((c) => (
        <div key={c.id} className={c.longo ? 'longo' : undefined}>
          <dt>{c.rotulo}</dt>
          <dd>
            {onMudar ? (
              c.longo
                ? <textarea defaultValue={perfil[c.id] ?? ''} rows={2} onBlur={(e) => e.target.value !== (perfil[c.id] ?? '') && onMudar({ ...perfil, [c.id]: e.target.value })} />
                : <input defaultValue={perfil[c.id] ?? ''} onBlur={(e) => e.target.value !== (perfil[c.id] ?? '') && onMudar({ ...perfil, [c.id]: e.target.value })} />
            ) : (perfil[c.id] || <span className="rel-vazio">—</span>)}
          </dd>
        </div>
      ))}
    </dl>
  )
}

function Bonus({ tipo, afinidade, todos }: { tipo: string | null; afinidade: number; todos?: boolean }) {
  const lista = todos ? ALIADOS : ALIADOS.filter((a) => a.id === tipo)
  const faixa = faixaDoBonus(afinidade)
  if (!lista.length) return <p className="rel-dica">O mestre ainda não definiu o tipo de aliado.</p>
  return (
    <div className="rel-bonus">
      {lista.map((a) => (
        <section key={a.id} className={`rel-aliado${a.id === tipo ? ' meu' : ''}`}>
          <h4>{a.nome}</h4>
          <p className="rel-dica">{a.descricao}</p>
          <ul>
            <li className={a.id === tipo && faixa === 0 ? 'atual' : undefined}>
              <span className="rel-faixa">{FAIXAS[0]}</span>
              {a.base.map((b) => <p key={b}><Texto t={b} /></p>)}
            </li>
            {a.faixas.map((f, i) => (
              <li key={i} className={a.id === tipo && faixa === i + 1 ? 'atual' : undefined}>
                <span className="rel-faixa">{FAIXAS[i + 1]}</span>
                <p>{f.charAt(0).toUpperCase() + f.slice(1)}</p>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  )
}

export default function RelacionamentosTab({ character, elemento }: { character: Ficha; elemento?: string | null }) {
  const { session } = useAuth()
  const [lista, setLista] = useState<Relacionamento[] | null>(null)
  const [acoes, setAcoes] = useState<AcaoDeAfinidade[]>([])
  const [outras, setOutras] = useState<Outra[]>([])
  const [podeEditar, setPodeEditar] = useState(false)
  const [mestre, setMestre] = useState(false)
  const [aberto, setAberto] = useState<string | null>(null)
  const [adicionando, setAdicionando] = useState(false)
  const [verBonus, setVerBonus] = useState(false)
  const [meuPerfil, setMeuPerfil] = useState(false)
  const [perfilProprio, setPerfilProprio] = useState<PerfilRelacionamento>(lerPerfil(character.perfil_relacionamento))
  const [nomeNovo, setNomeNovo] = useState('')
  const [enviando, setEnviando] = useState(false)

  const carregar = useCallback(async () => {
    const { data } = await supabase.from('character_relationships').select('*').eq('character_id', character.id).order('sort').order('created_at')
    const rels = ((data ?? []) as Relacionamento[]).map((r) => ({ ...r, perfil: lerPerfil(r.perfil) }))
    setLista(rels)
    if (rels.length) {
      const { data: a } = await supabase.from('relationship_affinity_actions').select('*').in('relationship_id', rels.map((r) => r.id)).order('ordem')
      setAcoes((a ?? []) as AcaoDeAfinidade[])
    } else setAcoes([])
  }, [character.id])

  useEffect(() => {
    void carregar()
    supabase.rpc('pode_editar_ficha', { p_character_id: character.id }).then(({ data }) => setPodeEditar(!!data))
    supabase.rpc('mestre_da_ficha', { p_character_id: character.id }).then(({ data }) => setMestre(!!data))
    supabase.rpc('fichas_para_relacionamento', { p_character_id: character.id }).then(({ data }) => setOutras((data ?? []) as Outra[]))
    const canal = supabase
      .channel(`relacionamentos:${character.id}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'character_relationships', filter: `character_id=eq.${character.id}` }, () => void carregar())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'relationship_affinity_actions' }, () => void carregar())
      .subscribe()
    return () => { supabase.removeChannel(canal) }
  }, [character.id, carregar])

  useEffect(() => setPerfilProprio(lerPerfil(character.perfil_relacionamento)), [character.perfil_relacionamento])

  const alterar = async (id: string, campos: Partial<Relacionamento>) => {
    setLista((l) => l?.map((r) => (r.id === id ? { ...r, ...campos } : r)) ?? l)
    await supabase.from('character_relationships').update(campos).eq('id', id)
  }

  async function adicionar(o?: Outra) {
    const nome = o ? o.nome ?? 'Sem nome' : nomeNovo.trim()
    if (!nome) return
    const { data } = await supabase
      .from('character_relationships')
      .insert({ character_id: character.id, alvo_character_id: o?.id ?? null, nome, foto_url: o?.avatar_url ?? null, sort: (lista?.length ?? 0) })
      .select('*')
      .single()
    setAdicionando(false)
    setNomeNovo('')
    await carregar()
    if (data) setAberto((data as Relacionamento).id)
  }

  async function trocarFoto(e: ChangeEvent<HTMLInputElement>, id: string) {
    const escolhido = e.target.files?.[0]
    e.target.value = ''
    const file = escolhido ? await recortarImagem(escolhido, { proporcao: 'quadrado', titulo: 'Foto do relacionamento' }) : null
    if (!file || !session) return
    setEnviando(true)
    const caminho = `${session.user.id}/${Date.now()}-${nomeSeguro(file.name)}`
    const { error } = await supabase.storage.from('character_photos').upload(caminho, file, { upsert: true })
    setEnviando(false)
    if (!error) await alterar(id, { foto_url: supabase.storage.from('character_photos').getPublicUrl(caminho).data.publicUrl })
  }

  async function salvarMeuPerfil(p: PerfilRelacionamento) {
    setPerfilProprio(p)
    await supabase.from('characters').update({ perfil_relacionamento: p }).eq('id', character.id)
  }

  // Ações de afinidade (mestre): escreve, marca sucesso/fracasso (mexe na afinidade) e revela como dica.
  async function salvarAcao(r: Relacionamento, ordem: number, campos: Partial<AcaoDeAfinidade>) {
    const atual = acoes.find((a) => a.relationship_id === r.id && a.ordem === ordem)
    if (atual) {
      setAcoes((l) => l.map((a) => (a.id === atual.id ? { ...a, ...campos } : a)))
      await supabase.from('relationship_affinity_actions').update(campos).eq('id', atual.id)
      if (campos.status && campos.status !== atual.status) {
        const delta = efeitoDaMudanca(atual.status, campos.status)
        if (delta) await alterar(r.id, { afinidade: limitarAfinidade(r.afinidade + delta) })
      }
    } else {
      const { data } = await supabase.from('relationship_affinity_actions').insert({ relationship_id: r.id, ordem, texto: '', ...campos }).select('*').single()
      if (data) setAcoes((l) => [...l, data as AcaoDeAfinidade])
      if (campos.status && campos.status !== 'pendente') await alterar(r.id, { afinidade: limitarAfinidade(r.afinidade + efeitoDaMudanca('pendente', campos.status)) })
    }
  }

  const outraDe = (r: Relacionamento) => (r.alvo_character_id ? outras.find((o) => o.id === r.alvo_character_id) : undefined)
  // Outro jogador: o perfil é o que ele mesmo preencheu (sempre atualizado).
  const perfilDe = (r: Relacionamento): { perfil: PerfilRelacionamento; doJogador: boolean } => {
    const o = outraDe(r)
    return o && !o.npc ? { perfil: lerPerfil(o.perfil), doJogador: true } : { perfil: r.perfil, doJogador: false }
  }

  const cor = elemento ? elementoPorChave(elemento as never)?.cor : null
  const rel = aberto ? lista?.find((r) => r.id === aberto) : undefined
  const jaTem = new Set(lista?.map((r) => r.alvo_character_id).filter(Boolean))

  let janela: ReactNode = null
  if (rel) {
    const { perfil, doJogador } = perfilDe(rel)
    const nivel = nivelDeAfinidade(rel.afinidade)
    const aliado = aliadoDe(rel.tipo_aliado)
    const atributo = ATRIBUTOS_DE_AFINIDADE.find((a) => a.id === rel.atributo_afinidade)
    const minhasAcoes = acoes.filter((a) => a.relationship_id === rel.id)
    janela = (
      <div className="rel-fundo" onClick={() => setAberto(null)}>
        <div className="rel-janela rel-vidro" role="dialog" aria-label={`Relacionamento com ${rel.nome}`} onClick={(e) => e.stopPropagation()}>
          <button type="button" className="rel-fechar" aria-label="Fechar" onClick={() => setAberto(null)}>✕</button>
          <div className="rel-janela-col">
            <label className={`rel-foto-grande${podeEditar ? ' editavel' : ''}`} title={podeEditar ? 'Trocar a foto' : undefined}>
              <Foto url={rel.foto_url} nome={rel.nome} className="rel-foto" />
              {podeEditar && <input type="file" accept="image/*" hidden disabled={enviando} onChange={(e) => trocarFoto(e, rel.id)} />}
              {podeEditar && <span className="rel-foto-trocar">{enviando ? 'Enviando…' : 'Trocar foto'}</span>}
            </label>
            {podeEditar && !doJogador
              ? <input className="rel-nome-grande" defaultValue={rel.nome} aria-label="Nome" onBlur={(e) => e.target.value.trim() && e.target.value !== rel.nome && alterar(rel.id, { nome: e.target.value.trim() })} />
              : <h3 className="rel-nome-grande">{rel.nome}</h3>}
            <p className="rel-dica">{doJogador ? 'Personagem de jogador: o perfil abaixo é o que o próprio jogador preencheu.' : outraDe(rel)?.npc ? 'NPC: o perfil é a visão do seu personagem sobre ele.' : 'O perfil é a visão do seu personagem sobre essa pessoa.'}</p>
            <CamposDoPerfil key={rel.id} perfil={perfil} onMudar={podeEditar && !doJogador ? (p) => alterar(rel.id, { perfil: p }) : undefined} />
          </div>

          <div className="rel-janela-col">
            <h4 className="rel-titulo">Afinidade</h4>
            <Coracoes grande valor={rel.afinidade} onMudar={podeEditar ? (n) => alterar(rel.id, { afinidade: n }) : undefined} />
            <p className="rel-nivel"><strong>Nível {rel.afinidade}</strong> · {nivel.atitude} · <em>{nivel.chance}</em></p>

            <div className="rel-linha-dupla">
              <div>
                <span className="rel-rotulo">Tipo de Aliado</span>
                {mestre ? (
                  <select value={rel.tipo_aliado ?? ''} onChange={(e) => alterar(rel.id, { tipo_aliado: (e.target.value || null) as Relacionamento['tipo_aliado'] })}>
                    <option value="">— definir —</option>
                    {ALIADOS.map((a) => <option key={a.id} value={a.id}>{a.nome}</option>)}
                  </select>
                ) : <strong>{aliado?.nome ?? 'O mestre define'}</strong>}
              </div>
              <div>
                <span className="rel-rotulo">Atributo de Afinidade</span>
                {mestre ? (
                  <select value={rel.atributo_afinidade ?? ''} onChange={(e) => alterar(rel.id, { atributo_afinidade: (e.target.value || null) as Relacionamento['atributo_afinidade'] })}>
                    <option value="">— definir —</option>
                    {ATRIBUTOS_DE_AFINIDADE.map((a) => <option key={a.id} value={a.id}>{a.rotulo}</option>)}
                  </select>
                ) : <strong>{atributo?.rotulo ?? 'O mestre define'}</strong>}
              </div>
            </div>

            <details className="rel-subir" open>
              <summary>Como subir de nível</summary>
              {atributo && rel.afinidade < 10 && (
                <p className="rel-destaque">Dica do mestre: teste de <strong>{atributo.rotulo}</strong> ou de uma perícia de {atributo.rotulo} ({atributo.pericias}) contra <strong>DT {dtDaDica(rel.afinidade)}</strong>.</p>
              )}
              {COMO_SUBIR.map((t) => <p key={t}><Texto t={t} /></p>)}
            </details>

            <h4 className="rel-titulo">Ações de Afinidade {mestre && <small>(só você vê; revele uma pro jogador como dica)</small>}</h4>
            {mestre ? (
              <ol className="rel-acoes">
                {Array.from({ length: 10 }, (_, i) => {
                  const a = minhasAcoes.find((x) => x.ordem === i + 1)
                  return (
                    <li key={i} className={a?.status ?? 'pendente'}>
                      <span className="rel-acao-n">{i + 1}</span>
                      <textarea key={a?.id ?? `n${i}`} rows={2} defaultValue={a?.texto ?? ''} placeholder={`Ação ${i + 1}…`} onBlur={(e) => e.target.value !== (a?.texto ?? '') && salvarAcao(rel, i + 1, { texto: e.target.value })} />
                      <span className="rel-acao-botoes">
                        <button type="button" className={a?.status === 'sucesso' ? 'ativo sucesso' : undefined} title="Sucesso (+1 afinidade)" onClick={() => salvarAcao(rel, i + 1, { status: a?.status === 'sucesso' ? 'pendente' : 'sucesso' })}>✓</button>
                        <button type="button" className={a?.status === 'fracasso' ? 'ativo fracasso' : undefined} title="Fracasso (−1 afinidade)" onClick={() => salvarAcao(rel, i + 1, { status: a?.status === 'fracasso' ? 'pendente' : 'fracasso' })}>✕</button>
                        <button type="button" className={a?.revelada ? 'ativo' : undefined} title={a?.revelada ? 'Revelada pro jogador (clique pra esconder)' : 'Revelar pro jogador como dica'} onClick={() => salvarAcao(rel, i + 1, { revelada: !a?.revelada })}>👁</button>
                      </span>
                    </li>
                  )
                })}
              </ol>
            ) : minhasAcoes.length ? (
              <ol className="rel-acoes leitura">
                {minhasAcoes.map((a) => <li key={a.id} className={a.status}><span className="rel-acao-n">{a.ordem}</span><p>{a.texto || '…'}</p>{a.status !== 'pendente' && <span className="rel-acao-status">{a.status === 'sucesso' ? 'Sucesso' : 'Fracasso'}</span>}</li>)}
              </ol>
            ) : <p className="rel-dica">O mestre guarda as ações de afinidade. Quando ele revelar uma, ela aparece aqui.</p>}

            <h4 className="rel-titulo">Bônus de Afinidade</h4>
            <Bonus tipo={rel.tipo_aliado} afinidade={rel.afinidade} />

            {podeEditar && (
              <button type="button" className="rel-apagar" onClick={async () => { if (!window.confirm(`Apagar o relacionamento com ${rel.nome}?`)) return; setAberto(null); await supabase.from('character_relationships').delete().eq('id', rel.id); await carregar() }}>
                Apagar relacionamento
              </button>
            )}
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="rel aba-travada" style={{ '--rel-cor': cor ?? '#c2566f' } as React.CSSProperties}>
      <header className="rel-topo">
        <h2>Relacionamentos</h2>
        <div className="rel-topo-botoes">
          {podeEditar && <button type="button" className="rel-botao forte" onClick={() => setAdicionando(true)}>+ Adicionar relacionamento</button>}
          {podeEditar && <button type="button" className={`rel-botao${meuPerfil ? ' ativo' : ''}`} onClick={() => setMeuPerfil((v) => !v)}>Meu perfil</button>}
          <button type="button" className={`rel-botao${verBonus ? ' ativo' : ''}`} onClick={() => setVerBonus((v) => !v)}>Bônus de afinidade</button>
        </div>
      </header>

      <div className={`rel-corpo${verBonus ? ' com-lado' : ''}`}>
        <div>
          {meuPerfil && (
            <section className="rel-vidro rel-meu-perfil">
              <div className="rel-meu-perfil-topo">
                <Foto url={character.avatar_url} nome={character.name ?? ''} />
                <div>
                  <h3>{character.name || 'Seu personagem'}</h3>
                  <p className="rel-dica">Esse é o perfil que os outros jogadores veem quando adicionam seu personagem como relacionamento.</p>
                </div>
              </div>
              <CamposDoPerfil perfil={perfilProprio} onMudar={salvarMeuPerfil} />
            </section>
          )}

          {lista === null && <p className="rel-dica">Carregando…</p>}
          {lista?.length === 0 && <p className="rel-vazio-grande">Nenhum relacionamento ainda.{podeEditar ? ' Clique em Adicionar relacionamento.' : ''}</p>}
          <div className="rel-grade">
            {lista?.map((r) => (
              <div key={r.id} role="button" tabIndex={0} className="rel-cartao rel-vidro" onClick={() => setAberto(r.id)} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setAberto(r.id) } }}>
                <Foto url={r.foto_url} nome={r.nome} />
                <strong className="rel-cartao-nome">{r.nome}</strong>
                <span className="rel-cartao-nivel">Nível {r.afinidade} · {nivelDeAfinidade(r.afinidade).atitude.split(',')[0]}</span>
                <Coracoes valor={r.afinidade} onMudar={podeEditar ? (n) => alterar(r.id, { afinidade: n }) : undefined} />
                {aliadoDe(r.tipo_aliado) && <span className="rel-cartao-aliado">{aliadoDe(r.tipo_aliado)!.nome}</span>}
              </div>
            ))}
          </div>
        </div>

        {verBonus && (
          <aside className="rel-vidro rel-lado">
            <h3>Bônus de Afinidade</h3>
            <p className="rel-dica">NPCs apaixonáveis funcionam como Aliados de um tipo a critério do mestre, mas os benefícios fornecidos pelo aliado ficam melhores conforme o nível de afinidade aumenta. O bônus precisa fazer sentido na história pra ser usado.</p>
            <Bonus tipo={null} afinidade={0} todos />
          </aside>
        )}
      </div>

      {adicionando && createPortal(
        <div className="rel-fundo" style={{ '--rel-cor': cor ?? '#c2566f' } as React.CSSProperties} onClick={() => setAdicionando(false)}>
          <div className="rel-janela pequena rel-vidro" role="dialog" aria-label="Adicionar relacionamento" onClick={(e) => e.stopPropagation()}>
            <button type="button" className="rel-fechar" aria-label="Fechar" onClick={() => setAdicionando(false)}>✕</button>
            <h3>Adicionar relacionamento</h3>
            {outras.length > 0 && (
              <>
                <p className="rel-dica">Personagens desta campanha (já vem com a foto e, se for de jogador, com o perfil dele):</p>
                <div className="rel-escolher">
                  {outras.map((o) => (
                    <button key={o.id} type="button" disabled={jaTem.has(o.id)} onClick={() => adicionar(o)}>
                      <Foto url={o.avatar_url} nome={o.nome ?? ''} />
                      <span>{o.nome || 'Sem nome'}</span>
                      <small>{jaTem.has(o.id) ? 'Já adicionado' : o.npc ? 'NPC' : 'Jogador'}</small>
                    </button>
                  ))}
                </div>
              </>
            )}
            <p className="rel-dica">{outras.length ? 'Ou alguém que não está na mesa:' : 'Nome da pessoa:'}</p>
            <form className="rel-novo" onSubmit={(e) => { e.preventDefault(); void adicionar() }}>
              <input autoFocus={!outras.length} value={nomeNovo} onChange={(e) => setNomeNovo(e.target.value)} placeholder="Nome do personagem" />
              <button type="submit" className="rel-botao forte" disabled={!nomeNovo.trim()}>Adicionar</button>
            </form>
          </div>
        </div>,
        document.body,
      )}
      {janela && createPortal(<div className="rel-portal" style={{ '--rel-cor': cor ?? '#c2566f' } as React.CSSProperties}>{janela}</div>, document.body)}
    </div>
  )
}
