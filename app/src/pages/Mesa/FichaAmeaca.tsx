import { useEffect, useState } from 'react'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faAnglesLeft, faAnglesRight, faBolt, faChevronLeft, faChevronRight, faComment, faDiceD20, faCheck, faPenToSquare, faPlus, faSkull, faXmark } from '@fortawesome/free-solid-svg-icons'
import { supabase } from '../../lib/supabase'
import { lerPericias, lerTeste, rolarDano, rolarTeste } from './combate'
import { ATRIBUTOS_DA_AMEACA_OP2, dadosDoTexto, danoDaAmeaca, danoPelaRA, detalheDosDados, ehAmeacaOP2, partesDoDano, periciasOP2, rolarDadosOP2 } from '../../sistemas/op2/ameaca'
import type { Dado } from '../../sistemas/op2/dados'
import type { Rolagem } from './chat'
import { ataqueDaCriatura, textoDosAlvos, type Alvo, type AtaqueDaAcao } from './mira'
import CondicoesDaAmeaca from './CondicoesDaAmeaca'
import { defesaDeCondicoes, penalidadeDeCondicoes, rotuloComCondicoes, type ContextoDoTeste } from '../CharacterSheet/condicoes'
import { lerCondicoesPersonalizadas, type CondicaoPersonalizada } from '../CharacterSheet/efeitosEscolhidos'
import { comAjuste, comResistencia, lerResistenciasAjustadas, nomeDaResistencia, resistenciasComAjustes, textoDasResistencias, TIPOS_DE_RESISTENCIA, valorDoAjuste, type AlvoDoAjuste } from './ajustesDaAmeaca'
import { lerResistenciasDaCriatura } from './mira'

type Acao = { nome: string; tipo?: string; teste?: string; dano?: string; descricao?: string }

type Criatura = {
  id: string
  name: string
  vd: number | null
  image_url: string | null
  tipo_criatura: string | null
  tamanho: string | null
  pv_maximo: number | null
  defesa: number | null
  deslocamento: string | null
  atributos: Record<string, number> | null
  percepcao: string | null
  iniciativa: string | null
  fortitude: string | null
  reflexos: string | null
  vontade: string | null
  pericias: string | null
  resistencias: string | null
  vulnerabilidades: string | null
  descritores: string[] | null
  presenca_dt: number | null
  presenca_dano: string | null
  presenca_nex_imune: number | null
  acoes: Acao[] | null
  habilidades: Acao[] | null
  enigma_medo: string | null
  owner_id: string | null
  flavor_text: string | null
  description: string | null
}

type Aba = 'status' | 'combate' | 'descricao'

const comSinal = (v: number) => (v > 0 ? `+${v}` : v < 0 ? `−${-v}` : '0')

// Resistências a dano desta cópia: cada tipo com − número + e X; dá pra pôr um tipo novo.
function EditorDeResistencias({ valores, onMudar, onDesfazer, onFechar }: { valores: Record<string, number>; onMudar: (tipo: string, valor: number) => void; onDesfazer: () => void; onFechar: () => void }) {
  const tipos = Object.keys(valores)
  const faltam = TIPOS_DE_RESISTENCIA.filter((t) => !(t.id in valores))
  return (
    <div className="ameaca-resist-editor">
      {tipos.map((t) => (
        <div key={t} className="ameaca-resist-linha">
          <span>{nomeDaResistencia(t)}</span>
          <span className="ameaca-ajuste-editor">
            <button type="button" aria-label={`Menos 1 de ${nomeDaResistencia(t)}`} onClick={() => onMudar(t, Math.max(0, valores[t] - 1))}>−</button>
            <input type="number" min={0} value={valores[t]} aria-label={`Resistência a ${nomeDaResistencia(t)}`} onFocus={(e) => e.target.select()} onChange={(e) => onMudar(t, Math.max(0, Math.round(Number(e.target.value)) || 0))} />
            <button type="button" aria-label={`Mais 1 de ${nomeDaResistencia(t)}`} onClick={() => onMudar(t, valores[t] + 1)}>+</button>
            <button type="button" aria-label={`Tirar ${nomeDaResistencia(t)}`} onClick={() => onMudar(t, 0)}><FontAwesomeIcon icon={faXmark} /></button>
          </span>
        </div>
      ))}
      {!tipos.length && <p className="janela-dica">Sem resistência a dano.</p>}
      <div className="ameaca-resist-acoes">
        {faltam.length > 0 && (
          <select aria-label="Adicionar resistência" value="" onChange={(e) => e.target.value && onMudar(e.target.value, 5)}>
            <option value="">+ Adicionar tipo…</option>
            {faltam.map((t) => <option key={t.id} value={t.id}>{t.nome}</option>)}
          </select>
        )}
        <button type="button" className="mesa-botao" onClick={onDesfazer}>Voltar ao bestiário</button>
        <button type="button" className="mesa-botao" onClick={onFechar}><FontAwesomeIcon icon={faCheck} /> Pronto</button>
      </div>
    </div>
  )
}

// Lápis do mestre ao lado da Defesa e das perícias: abre − [número] + pra ajustar só esta ameaça.
function AjusteDoMestre({ valor, rotulo, onMudar, sempreAberto = false }: { valor: number; rotulo: string; onMudar: (v: number) => void; sempreAberto?: boolean }) {
  const [aberto, setAberto] = useState(false)
  if (!aberto && !sempreAberto) {
    return (
      <button type="button" className={`ameaca-ajuste-botao${valor ? ' marcado' : ''}`} aria-label={`Ajustar ${rotulo}`} title={`Ajustar ${rotulo} desta ameaça`} onClick={() => setAberto(true)}>
        <FontAwesomeIcon icon={faPenToSquare} />
      </button>
    )
  }
  return (
    <span className="ameaca-ajuste-editor" role="group" aria-label={`Ajuste de ${rotulo}`}>
      <button type="button" aria-label="Menos 1" onClick={() => onMudar(valor - 1)}>−</button>
      <input
        type="number"
        value={valor}
        autoFocus={!sempreAberto}
        aria-label={`Ajuste de ${rotulo}`}
        onFocus={(e) => e.target.select()}
        onChange={(e) => onMudar(Math.round(Number(e.target.value)) || 0)}
        onKeyDown={(e) => { if (e.key === 'Enter' || e.key === 'Escape') setAberto(false) }}
      />
      <button type="button" aria-label="Mais 1" onClick={() => onMudar(valor + 1)}>+</button>
      {!sempreAberto && <button type="button" className="ameaca-ajuste-ok" aria-label="Pronto" onClick={() => setAberto(false)}><FontAwesomeIcon icon={faCheck} /></button>}
    </span>
  )
}

const ATRIBUTOS = ['agi', 'for', 'int', 'pre', 'vig']
const ATRIBUTO_DA_SIGLA: Record<string, string> = { agi: 'agilidade', for: 'forca', int: 'intelecto', pre: 'presenca', vig: 'vigor' }
// Atributo de cada perícia (livro), pra condição que pesa em atributo (Fraco, Frustrado…) valer no teste da ameaça.
const ATRIBUTO_DA_PERICIA: Record<string, string> = {
  acrobacia: 'agilidade', crime: 'agilidade', furtividade: 'agilidade', iniciativa: 'agilidade', pilotagem: 'agilidade', pontaria: 'agilidade', reflexos: 'agilidade',
  atletismo: 'forca', luta: 'forca',
  atualidades: 'intelecto', ciencias: 'intelecto', investigacao: 'intelecto', medicina: 'intelecto', ocultismo: 'intelecto', profissao: 'intelecto', sobrevivencia: 'intelecto', tatica: 'intelecto', tecnologia: 'intelecto',
  adestramento: 'presenca', artes: 'presenca', diplomacia: 'presenca', enganacao: 'presenca', intimidacao: 'presenca', intuicao: 'presenca', percepcao: 'presenca', religiao: 'presenca', vontade: 'presenca',
  fortitude: 'vigor',
}
const semAcento = (t: string) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim()
const contextoDaPericia = (nome: string): ContextoDoTeste => ({ atributo: ATRIBUTO_DA_PERICIA[semAcento(nome)] ?? null, pericia: nome })

// Ficha de Ameaça (12.4): cabeçalho, Vida com as setas e as abas Status / Combate / Descrição.
// O mestre rola atributos, perícias, testes e danos e manda ações/poderes pro chat
// (podeRolar); na escolha de ameaças ela é só pra ver, com o botão Adicionar no rodapé.
export default function FichaAmeaca({ criaturaId, pvAtual, pvMax, resistenciasAjustadas, onAjustar, condicoes = [], condicoesPersonalizadas, onMudarCondicoes, podeEditar, podeRolar = false, nome, onMudarPv, onRolar, onMostrar, onAdicionar, alvos = [], onAtacar, meuId, onEditar, onTransformar }: {
  criaturaId: string
  pvAtual: number | null
  pvMax?: number | null
  // Ajustes do mestre nesta cópia (08/11): resistências trocadas e onde salvar Vida máxima/resistências.
  resistenciasAjustadas?: unknown
  onAjustar?: (campos: { pv_maximo?: number | null; pv_atual?: number | null; resistencias_ajustadas?: unknown }) => void
  // Condições e efeitos desta ameaça na mesa (18/10); sem onMudarCondicoes é só pra ver.
  condicoes?: string[]
  condicoesPersonalizadas?: unknown
  onMudarCondicoes?: (condicoes: string[], personalizadas: CondicaoPersonalizada[]) => void
  podeEditar: boolean
  podeRolar?: boolean
  nome?: string
  onMudarPv?: (pv: number) => void
  onRolar?: (rolagem: Rolagem, autor: { nome: string; foto: string | null }) => void
  // Manda uma ação/poder pro chat (nome, tipo, teste, dano e descrição).
  onMostrar?: (html: string, autor: { nome: string; foto: string | null }) => void
  onAdicionar?: () => void
  // Mira (12.9): com alvos marcados, o teste de uma ação com dano vira ataque no chat.
  alvos?: Alvo[]
  onAtacar?: (ataque: AtaqueDaAcao, autor: { nome: string; foto: string | null }) => void
  // Homebrew do próprio mestre: Editar abre o editor.
  meuId?: string
  onEditar?: (criaturaId: string) => void
  // Mestre: a ameaça vira outra (28/12).
  onTransformar?: () => void
}) {
  const [c, setC] = useState<Criatura | null>(null)
  const [aba, setAba] = useState<Aba>('status')
  const [subaba, setSubaba] = useState<'acoes' | 'poderes'>('acoes')
  const [editandoResist, setEditandoResist] = useState(false)

  useEffect(() => {
    const carregar = () => supabase.from('creatures').select('*').eq('id', criaturaId).single().then(({ data }) => setC(data as Criatura | null))
    carregar()
    // Homebrew editada: a ficha aberta acompanha.
    const editada = (e: Event) => (e as CustomEvent<string>).detail === criaturaId && carregar()
    window.addEventListener('arkanis-ameaca-salva', editada)
    return () => window.removeEventListener('arkanis-ameaca-salva', editada)
  }, [criaturaId])

  if (!c) return <p className="mesa-painel-vazio">Carregando…</p>

  const maximo = pvMax ?? c.pv_maximo ?? 0
  const pv = pvAtual ?? maximo
  const mudar = (d: number) => onMudarPv?.(Math.max(0, Math.min(maximo || Infinity, pv + d)))
  const autor = { nome: nome ?? c.name, foto: c.image_url }

  const proprias = lerCondicoesPersonalizadas(condicoesPersonalizadas)
  const podeAjustar = podeEditar && !!onMudarCondicoes
  const ajuste = (a: AlvoDoAjuste) => valorDoAjuste(proprias, condicoes, a)
  const ajustar = (a: AlvoDoAjuste, v: number) => {
    const r = comAjuste(condicoes, proprias, a, v)
    onMudarCondicoes?.(r.condicoes, r.personalizadas)
  }
  // Condição que tira (ou dá) dado no teste: vale sozinha e a rolagem diz por quê.
  function comCondicoes(t: { dados: number; bonus: number }, contexto: ContextoDoTeste) {
    const p = penalidadeDeCondicoes(condicoes, contexto, proprias)
    return { teste: { dados: t.dados + p.dados, bonus: t.bonus + p.valor }, motivos: p.motivos }
  }

  function rolarPericia(rotulo: string, texto: string, contexto: ContextoDoTeste = { atributo: null }) {
    if (!podeRolar || !onRolar) return
    const { teste: t, motivos } = comCondicoes(lerTeste(texto), contexto)
    const r = rolarTeste(t)
    onRolar({
      label: `${rotuloComCondicoes(rotulo, motivos)} (${nome ?? c!.name})`, total: r.total, bonus: r.bonus,
      detail: `d20 mantido: ${r.kept} (rolados: ${r.rolls.join(', ')}) + ${r.bonus}`,
      dice: r.rolls.map((v) => ({ sides: 20, value: v, discarded: v !== r.kept })),
    }, autor)
  }

  // ---- Ordem 2: teste em dados ("d8+d10"), dano pela rolagem alta, sem d20 ----
  const op2 = ehAmeacaOP2(c.atributos)
  function rolarOP2(rotulo: string, dados: Dado[], a?: Acao) {
    if (!podeRolar || !onRolar || !dados.length) return
    const ataque = a?.dano ? danoPelaRA(a.dano) : null
    const r = rolarDadosOP2(dados)
    const dano = ataque && a ? danoDaAmeaca(r, a.dano) : null
    const critico = r.sucessoCritico ? 'Sucesso crítico' : r.falhaCritica ? 'Falha crítica' : ''
    onRolar({
      label: `${rotulo} (${nome ?? c!.name})`, total: r.total, bonus: 0, detail: detalheDosDados(r),
      dice: r.dados.map((d) => ({ sides: d.lados, value: d.valor, discarded: !d.somado })),
      nota: [
        `RA ${r.ra} · RB ${r.rb}`, critico,
        dano && !r.falhaCritica ? `Dano se acertar: ${dano.total} de ${dano.tipo}` : '',
        ataque && alvos.length ? `Alvo: ${textoDosAlvos(alvos)}` : '',
      ].filter(Boolean).join(' · '),
      ...(ataque && a
        ? { efeito: { tipo: 'arma' as const, nome: a.nome, dano: ataque.tipo.split(' ')[0], errou: r.falhaCritica || r.total < 7, critico: r.sucessoCritico, alvos } }
        : a && c!.descritores?.length ? { efeito: { tipo: 'ritual' as const, nome: a.nome, elemento: c!.descritores[0], alvos } } : {}),
    }, autor)
  }
  function rolarDanoOP2(a: Acao) {
    if (!podeRolar || !onRolar) return
    const partes = partesDoDano(a.dano).map((p) => ({ ...p, valores: p.dados.map((l) => 1 + Math.floor(Math.random() * l)) }))
    if (!partes.length) return
    onRolar({
      label: `Dano: ${a.nome} (${nome ?? c!.name})`, bonus: 0, dice: null, total: partes.reduce((s, p) => s + p.valores.reduce((x, v) => x + v, 0), 0),
      detail: partes.map((p) => `${p.formula} (${p.valores.join(' + ')}) ${p.tipo}`).join(' + '),
    }, autor)
  }

  // Ação com teste e dano, com alvo marcado: manda "[Ameaça] está atacando [Alvo]" pro chat.
  function testarAcao(a: Acao) {
    if (op2) return rolarOP2(danoPelaRA(a.dano) ? `Ataque: ${a.nome}` : a.nome, dadosDoTexto(a.teste), a)
    const ataque = alvos.length && a.dano && onAtacar ? ataqueDaCriatura(a.nome, a.teste ?? '', a.dano) : null
    if (ataque && podeRolar) {
      const { teste, motivos } = comCondicoes(ataque, { atributo: null, ataque: ataque.corpo === false ? 'distancia' : 'corpo' })
      onAtacar!({ ...ataque, ...teste, nome: rotuloComCondicoes(ataque.nome, motivos) }, autor)
    } else rolarPericia(`Teste: ${a.nome}`, a.teste ?? '', a.dano ? { atributo: null, ataque: /bal[ií]stic|disparo|dist[âa]ncia|arremess|tiro/i.test(`${a.nome} ${a.teste ?? ''} ${a.dano}`) ? 'distancia' : 'corpo' } : { atributo: null })
  }

  function rolarDanoDaAcao(a: Acao) {
    if (!a.dano) return
    rolarDanoTexto(`Dano: ${a.nome}`, a.dano)
  }

  function rolarDanoTexto(rotulo: string, texto: string) {
    if (!podeRolar || !onRolar) return
    const d = rolarDano(texto)
    if (!d) return
    onRolar({ label: `${rotulo}${d.tipo ? ` (${d.tipo})` : ''}`, total: d.total, bonus: 0, detail: d.detalhe, dice: null }, autor)
  }

  // Teste de atributo: d20 igual ao valor do atributo, fica com o maior (igual à ficha).
  function rolarAtributo(sigla: string, valor: number) {
    rolarPericia(`Teste de ${sigla.toUpperCase()}`, `+0 (${valor}d20)`, { atributo: ATRIBUTO_DA_SIGLA[sigla] ?? null })
  }

  function mostrar(a: Acao) {
    if (!onMostrar) return
    const esc = (t: string) => t.replace(/[&<>"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[ch]!)
    const linhas = [
      `<b>${esc(a.tipo ? `${a.tipo.toUpperCase()} - ${a.nome}` : a.nome)}</b>`,
      a.teste ? `<b>Teste:</b> ${esc(a.teste)}` : '',
      a.dano ? `<b>Dano:</b> ${esc(a.dano)}` : '',
      a.descricao ? esc(a.descricao).replace(/\n/g, '<br>') : '',
    ].filter(Boolean)
    onMostrar(linhas.join('<br>'), autor)
  }

  const dado = (onClick: () => void, rotulo: string) => (
    <button type="button" className="ficha-ameaca-dado" disabled={!podeRolar} aria-label={rotulo} title={podeRolar ? rotulo : undefined} onClick={onClick}>
      <FontAwesomeIcon icon={faDiceD20} />
    </button>
  )

  const testes: [string, string | null][] = [
    ['Percepção', c.percepcao], ['Iniciativa', c.iniciativa], ['Fortitude', c.fortitude], ['Reflexos', c.reflexos], ['Vontade', c.vontade],
  ]
  const lista = subaba === 'acoes' ? c.acoes ?? [] : c.habilidades ?? []

  return (
    <div className="ficha-ameaca">
      <header className="ficha-ameaca-topo">
        <div className="ficha-ameaca-foto">{c.image_url ? <img src={c.image_url} alt="" /> : <FontAwesomeIcon icon={faSkull} />}</div>
        <div>
          <h3>{nome ?? c.name}</h3>
          {!op2 && <p>VD: {c.vd ?? '—'}</p>}
          <p>{[c.tipo_criatura, c.tamanho].filter(Boolean).join(' - ')}</p>
        </div>
        {onTransformar && (
          <button type="button" className="mesa-botao ficha-ameaca-transformar" title="Trocar de forma: ficha e token juntos" onClick={onTransformar}>
            <FontAwesomeIcon icon={faBolt} /> Transformar
          </button>
        )}
        {onEditar && meuId && c.owner_id === meuId && (
          <button type="button" className="combate-icone ficha-ameaca-editar" aria-label="Editar ameaça" title="Editar (Homebrew)" onClick={() => onEditar(c.id)}>
            <FontAwesomeIcon icon={faPenToSquare} />
          </button>
        )}
      </header>

      {maximo > 0 && (
        <div className="ficha-ameaca-vida">
          {podeEditar && onMudarPv && (
            <>
              <button type="button" aria-label="Menos 5" onClick={() => mudar(-5)}><FontAwesomeIcon icon={faAnglesLeft} /></button>
              <button type="button" aria-label="Menos 1" onClick={() => mudar(-1)}><FontAwesomeIcon icon={faChevronLeft} /></button>
            </>
          )}
          <div className="ficha-ameaca-barra">
            <span style={{ width: `${Math.min(100, (pv / maximo) * 100)}%` }} />
            <strong>{pv}/{maximo}</strong>
          </div>
          {podeEditar && onMudarPv && (
            <>
              <button type="button" aria-label="Mais 1" onClick={() => mudar(1)}><FontAwesomeIcon icon={faChevronRight} /></button>
              <button type="button" aria-label="Mais 5" onClick={() => mudar(5)}><FontAwesomeIcon icon={faAnglesRight} /></button>
            </>
          )}
        </div>
      )}

      {podeEditar && onAjustar && (
        <div className="ameaca-vida-maxima">
          <span>Vida máxima{pvMax != null && c.pv_maximo != null && pvMax !== c.pv_maximo ? <small> (bestiário: {c.pv_maximo})</small> : null}</span>
          <AjusteDoMestre
            valor={maximo}
            rotulo="Vida máxima"
            sempreAberto
            onMudar={(v) => {
              const novo = Math.max(1, v)
              // Com a vida cheia, ela acompanha o máximo novo.
              onAjustar({ pv_maximo: novo === c.pv_maximo ? null : novo, ...(pv >= maximo ? { pv_atual: novo } : pv > novo ? { pv_atual: novo } : {}) })
            }}
          />
        </div>
      )}

      <CondicoesDaAmeaca condicoes={condicoes} personalizadas={condicoesPersonalizadas} podeEditar={podeEditar && !!onMudarCondicoes} onMudar={onMudarCondicoes} />

      <nav className="janela-abas ficha-ameaca-abas" role="tablist">
        {(['status', 'combate', 'descricao'] as Aba[]).map((a) => (
          <button key={a} type="button" role="tab" aria-selected={aba === a} className={aba === a ? 'ativa' : undefined} onClick={() => setAba(a)}>
            {a === 'status' ? 'Status' : a === 'combate' ? 'Combate' : 'Descrição'}
          </button>
        ))}
      </nav>

      <div className="ficha-ameaca-corpo">
        {aba === 'status' && (
          <>
            {c.atributos && (
              <div className="ficha-ameaca-atributos">
                {op2 ? ATRIBUTOS_DA_AMEACA_OP2.map((k) => (
                  <button key={k.id} type="button" className="ficha-ameaca-atributo" disabled={!podeRolar} title={podeRolar ? `Rolar ${k.rotulo}` : undefined} onClick={() => rolarOP2(`Teste de ${k.rotulo}`, dadosDoTexto(`d${c.atributos![k.id]}`))}>
                    <span>{k.rotulo.toUpperCase()}</span><strong>d{c.atributos![k.id]}</strong>
                  </button>
                )) : ATRIBUTOS.map((k) => (
                  <button
                    key={k}
                    type="button"
                    className="ficha-ameaca-atributo"
                    disabled={!podeRolar}
                    title={podeRolar ? `Rolar teste de ${k.toUpperCase()}` : undefined}
                    onClick={() => rolarAtributo(k, c.atributos?.[k] ?? 0)}
                  >
                    <span>{k.toUpperCase()}</span><strong>{c.atributos?.[k] ?? 0}</strong>
                  </button>
                ))}
              </div>
            )}
            <dl className="ficha-ameaca-lista">
              {c.defesa !== null && !op2 && (() => {
                const d = defesaDeCondicoes(condicoes, proprias)
                return <><dt>Defesa</dt><dd title={d.motivos.join(', ') || undefined}>{c.defesa + d.valor}{d.valor ? <small className="ficha-ameaca-motivo"> ({c.defesa} {d.motivos.join(', ')})</small> : null}{podeAjustar && <AjusteDoMestre valor={ajuste({ tipo: 'defesa' })} rotulo="Defesa" onMudar={(v) => ajustar({ tipo: 'defesa' }, v)} />}</dd></>
              })()}
              {c.deslocamento && <><dt>Deslocamento</dt><dd>{c.deslocamento}</dd></>}
            </dl>
            <h4 className="ficha-ameaca-titulo">Perícias</h4>
            <ul className="ficha-ameaca-pericias">
              {[...testes.filter(([, t]) => t), ...(op2 ? periciasOP2(c.pericias) : lerPericias(c.pericias)).map((p) => [p.nome, p.teste] as [string, string])].map(([n, t]) => (
                <li key={n}>
                  <span>{n.toUpperCase()}</span>
                  <strong>{t}{(() => { const v = ajuste({ tipo: 'pericia', nome: n }); return v ? <em className="ameaca-ajuste-valor" title="Ajuste do mestre">{comSinal(v)}</em> : null })()}</strong>
                  {podeAjustar && !op2 && <AjusteDoMestre valor={ajuste({ tipo: 'pericia', nome: n })} rotulo={n} onMudar={(v) => ajustar({ tipo: 'pericia', nome: n }, v)} />}
                  {dado(() => (op2 ? rolarOP2(`Teste de ${n}`, dadosDoTexto(t)) : rolarPericia(n, t ?? '', contextoDaPericia(n))), `Rolar ${n}`)}
                </li>
              ))}
            </ul>
            <dl className="ficha-ameaca-lista">
              {!!c.descritores?.length && <><dt>Elementos</dt><dd>{c.descritores.join(', ')}</dd></>}
              {(() => {
                const base = lerResistenciasDaCriatura(c.resistencias, null).resist
                const ajustes = lerResistenciasAjustadas(resistenciasAjustadas)
                const valores = resistenciasComAjustes(base, ajustes)
                const podeMudar = podeEditar && !!onAjustar
                if (!c.resistencias && !ajustes.length && !podeMudar) return null
                // Imunidades e o texto do livro continuam valendo; mostra os números ajustados quando houver.
                const texto = ajustes.length ? textoDasResistencias(valores) || 'Nenhuma' : c.resistencias || '—'
                return (
                  <>
                    <dt>Resistências</dt>
                    <dd>
                      {texto}
                      {ajustes.length > 0 && <small className="ficha-ameaca-motivo"> (ajustado)</small>}
                      {podeMudar && !editandoResist && (
                        <button type="button" className={`ameaca-ajuste-botao${ajustes.length ? ' marcado' : ''}`} aria-label="Ajustar resistências" title="Ajustar resistências a dano desta ameaça" onClick={() => setEditandoResist(true)}>
                          <FontAwesomeIcon icon={faPenToSquare} />
                        </button>
                      )}
                    </dd>
                    {podeMudar && editandoResist && (
                      <dd className="ameaca-resist-cheia">
                        <EditorDeResistencias
                          valores={valores}
                          onMudar={(tipo, v) => onAjustar!({ resistencias_ajustadas: comResistencia(ajustes, tipo, v) })}
                          onDesfazer={() => onAjustar!({ resistencias_ajustadas: [] })}
                          onFechar={() => setEditandoResist(false)}
                        />
                      </dd>
                    )}
                  </>
                )
              })()}
              {c.vulnerabilidades && <><dt>Vulnerabilidades</dt><dd>{c.vulnerabilidades}</dd></>}
            </dl>
          </>
        )}

        {aba === 'combate' && (
          <>
            {c.presenca_dt && (
              <p className="ficha-ameaca-presenca">
                <strong>Presença Perturbadora:</strong> DT {c.presenca_dt}{c.presenca_dano ? ` - ${c.presenca_dano}` : ''}
                {c.presenca_nex_imune ? ` (NEX ${c.presenca_nex_imune}% imune)` : ''}
                {c.presenca_dano && rolarDano(c.presenca_dano) !== null && dado(() => rolarDanoTexto('Presença Perturbadora', c.presenca_dano!), 'Rolar dano da Presença Perturbadora')}
              </p>
            )}
            {podeRolar && onAtacar && !op2 && alvos.length > 0 && (
              <p className="ficha-mira-aviso">Mirando: <strong>{textoDosAlvos(alvos)}</strong>. O teste das ações com dano vai pro chat como ataque.</p>
            )}
            <nav className="ficha-ameaca-subabas">
              <button type="button" className={subaba === 'acoes' ? 'ativa' : undefined} onClick={() => setSubaba('acoes')}>Ações</button>
              <button type="button" className={subaba === 'poderes' ? 'ativa' : undefined} onClick={() => setSubaba('poderes')}>Poderes</button>
            </nav>
            {lista.map((a, i) => (
              <details key={i} className="ficha-ameaca-acao">
                <summary>{a.tipo ? <span>{a.tipo.toUpperCase()} - </span> : null}{a.nome}</summary>
                {a.teste && (
                  <p className="ficha-ameaca-linha"><strong>Teste:</strong> {a.teste} {dado(() => testarAcao(a), alvos.length && a.dano && onAtacar ? `Atacar ${textoDosAlvos(alvos)} com ${a.nome}` : `Rolar teste de ${a.nome}`)}</p>
                )}
                {a.dano && (
                  <p className="ficha-ameaca-linha"><strong>Dano:</strong> {a.dano} {(op2 ? partesDoDano(a.dano).length > 0 : rolarDano(a.dano) !== null) && dado(() => (op2 ? rolarDanoOP2(a) : rolarDanoDaAcao(a)), `Rolar dano de ${a.nome}`)}</p>
                )}
                {a.descricao && <p className="ficha-ameaca-texto">{a.descricao}</p>}
                {podeRolar && onMostrar && (
                  <button type="button" className="mesa-botao ficha-ameaca-mostrar" onClick={() => mostrar(a)}>
                    <FontAwesomeIcon icon={faComment} /> Mostrar no chat
                  </button>
                )}
              </details>
            ))}
            {!lista.length && <p className="janela-dica">Nada cadastrado.</p>}
          </>
        )}

        {aba === 'descricao' && (
          <>
            <p className="ficha-ameaca-texto">{c.description || c.flavor_text || 'Sem descrição.'}</p>
            {c.enigma_medo && (
              <>
                <h4 className="ficha-ameaca-titulo">Enigma do Medo</h4>
                <p className="ficha-ameaca-texto">{c.enigma_medo}</p>
              </>
            )}
          </>
        )}
      </div>

      {onAdicionar && (
        <button type="button" className="janela-botao ficha-ameaca-adicionar" onClick={onAdicionar}>
          <FontAwesomeIcon icon={faPlus} /> Adicionar
        </button>
      )}
    </div>
  )
}
