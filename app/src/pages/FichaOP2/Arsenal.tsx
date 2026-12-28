import { useState } from 'react'
import TextoHabilidade from './TextoHabilidade'
import { NOME_DO_DANO, type ArmaOP2, type ItemDoArsenal } from '../../sistemas/op2/arsenal'
import { semAcento } from '../../sistemas/op2/regras'

export function LinhaDaArma({ arma }: { arma: ArmaOP2 }) {
  return (
    <p className="op2-arma-linha">
      {arma.semDano ? 'Sem dano' : `RA+${arma.mod ?? 0} ${NOME_DO_DANO[arma.tipo]}`} · {arma.pericia === 'luta' ? 'Luta' : 'Pontaria'} · {arma.maos === 2 ? 'duas mãos' : 'uma mão'}
      {arma.habilidades && !/^(—|Veja o texto)$/.test(arma.habilidades) && ` · ${arma.habilidades}`}
    </p>
  )
}

// Seleção do Arsenal da Van: por tipo ou pela busca; o + põe na ficha e a janela continua aberta.
export default function Arsenal({ itens, onAdicionar }: { itens: ItemDoArsenal[]; onAdicionar: (i: ItemDoArsenal) => void }) {
  const [busca, setBusca] = useState('')
  const [tipo, setTipo] = useState('Armas')
  const [lendo, setLendo] = useState<string | null>(null)
  const [postos, setPostos] = useState<Record<string, number>>({})
  const tipos = [...new Set(itens.map((i) => i.categoria))]
  const lista = itens.filter((i) => (busca.trim() ? semAcento(i.nome).includes(semAcento(busca.trim())) : i.categoria === tipo))
  return (
    <>
      <label className="op2-busca"><input value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar no arsenal" /><span aria-hidden>⌕</span></label>
      {!busca.trim() && (
        <div className="op2-arsenal-tipos">
          {tipos.map((t) => <button key={t} type="button" className={t === tipo ? 'ativa' : undefined} onClick={() => setTipo(t)}>{t}</button>)}
        </div>
      )}
      <div className="op2-janela-lista">
        {lista.map((i) => (
          <div key={i.id} className={`op2-cartao${lendo === i.id ? ' aberto' : ''}`}>
            <div className="op2-cartao-topo">
              <button type="button" className="op2-cartao-titulo" onClick={() => setLendo(lendo === i.id ? null : i.id)}>{i.nome}</button>
              <small className="op2-arsenal-preco">Preço {i.preco}{postos[i.id] ? ` · na ficha: ${postos[i.id]}` : ''}</small>
              <button type="button" className="op2-cartao-mais" aria-label={`Adicionar ${i.nome}`} onClick={() => { onAdicionar(i); setPostos((p) => ({ ...p, [i.id]: (p[i.id] ?? 0) + 1 })) }}>+</button>
            </div>
            {i.arma && <LinhaDaArma arma={i.arma} />}
            {lendo === i.id && <TextoHabilidade texto={i.texto} />}
          </div>
        ))}
        {!lista.length && <p className="op2-vazio-lista">Nada encontrado.</p>}
      </div>
    </>
  )
}
