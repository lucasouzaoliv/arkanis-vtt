import { useDeferredValue, useMemo, useState } from 'react'
import TextoHabilidade from './TextoHabilidade'
import { useConteudoOP2 } from '../../lib/conteudoOP2'
import { buscarRegras, type Regra } from '../../sistemas/op2/regras'

// Aba Regras do OP2 (28/12): todas as regras do playtest, pra consultar no meio do jogo. Dá pra
// digitar uma palavra ou perguntar do jeito que vier; o trecho que responde aparece primeiro.
const EXEMPLOS = ['Como me escondo?', 'O que é crítico?', 'Cheguei a 0 PV', 'Agarrar', 'Dado de pavor', 'Quanto eu carrego?', 'Examinar', 'Como ajudo alguém?']

function CartaoDaRegra({ regra, titulo, texto, inteira, onAbrir }: { regra: Regra; titulo: string; texto: string; inteira: boolean; onAbrir?: () => void }) {
  return (
    <article className="op2-regra">
      <header>
        <h3>{titulo}</h3>
        <span>{regra.grupo}{titulo !== regra.titulo && ` · ${regra.titulo}`}</span>
      </header>
      <TextoHabilidade texto={texto} />
      {!inteira && onAbrir && <button type="button" className="op2-inv-botao" onClick={onAbrir}>Ver a regra inteira</button>}
    </article>
  )
}

export default function AbaRegras() {
  const { conteudo, estado } = useConteudoOP2()
  const [pergunta, setPergunta] = useState('')
  const [aberta, setAberta] = useState<string | null>(null)
  const [grupo, setGrupo] = useState<string | null>(null)
  const adiada = useDeferredValue(pergunta)
  const regras = conteudo.regra
  const grupos = useMemo(() => [...new Set(regras.map((r) => r.grupo))], [regras])
  const achados = useMemo(() => buscarRegras(regras, adiada), [regras, adiada])
  const buscando = adiada.trim().length > 0
  const regraAberta = aberta ? regras.find((r) => r.id === aberta) : undefined
  const perguntar = (t: string) => { setPergunta(t); setAberta(null) }

  return (
    <div className="op2-regras">
      <h1 className="op2-inv-titulo">Regras</h1>
      <label className="op2-regras-busca">
        <input type="search" value={pergunta} onChange={(e) => perguntar(e.target.value)} placeholder="Digite uma palavra ou faça uma pergunta…" aria-label="Buscar nas regras" />
        <span aria-hidden>⌕</span>
      </label>
      {!buscando && !!regras.length && (
        <div className="op2-regras-exemplos">
          {EXEMPLOS.map((e) => <button key={e} type="button" onClick={() => perguntar(e)}>{e}</button>)}
        </div>
      )}

      {estado === 'carregando' && <p className="op2-regras-aviso">Carregando as regras…</p>}
      {estado === 'erro' && <p className="op2-regras-aviso">Não deu pra carregar as regras. Recarregue a página.</p>}
      {estado === 'pronto' && !regras.length && <p className="op2-regras-aviso">As regras ainda não foram colocadas no site. A administradora envia o pacote delas em Acessos.</p>}

      {regraAberta ? (
        <>
          <button type="button" className="op2-inv-botao op2-regras-voltar" onClick={() => setAberta(null)}>← Voltar</button>
          <CartaoDaRegra regra={regraAberta} titulo={regraAberta.titulo} texto={regraAberta.texto} inteira />
        </>
      ) : buscando ? (
        <div className="op2-regras-achados" aria-live="polite">
          {achados.map((a, i) => (
            <CartaoDaRegra key={`${a.regra.id}-${i}`} regra={a.regra} titulo={a.verbete ?? a.regra.titulo} texto={a.texto} inteira={a.texto === a.regra.texto} onAbrir={() => setAberta(a.regra.id)} />
          ))}
          {!achados.length && !!regras.length && <p className="op2-regras-aviso">Nada encontrado. Tente outra palavra (por exemplo, “ataque” em vez de “porrada”).</p>}
        </div>
      ) : (
        <div className="op2-regras-grupos">
          {grupos.map((g) => {
            const dele = regras.filter((r) => r.grupo === g)
            return (
              <section key={g} className="op2-regras-grupo">
                <button type="button" className="op2-regras-grupo-nome" aria-expanded={grupo === g} onClick={() => setGrupo(grupo === g ? null : g)}>
                  <span>{g}</span><small>{dele.length}</small>
                </button>
                {grupo === g && <ul>{dele.map((r) => <li key={r.id}><button type="button" onClick={() => setAberta(r.id)}>{r.titulo}</button></li>)}</ul>}
              </section>
            )
          })}
        </div>
      )}
    </div>
  )
}
