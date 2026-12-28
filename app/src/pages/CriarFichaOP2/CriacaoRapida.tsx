import { useState } from 'react'
import TextoHabilidade from '../FichaOP2/TextoHabilidade'
import type { ConteudoOP2 } from '../../lib/conteudoOP2'
import { fichaCriada } from '../../sistemas/op2/criacao'
import type { FichaNova } from '../../sistemas/op2/ficha'

// Modo rápido do playtest Gamma: perfil, vocação e ocupação, com o texto do livro e o sorteio.
type Opcao = { id: string; nome: string }

function Passo<T extends Opcao>({ n, titulo, dado, lista, atual, onEscolher }: { n: number; titulo: string; dado: string; lista: T[]; atual: T | null; onEscolher: (x: T) => void }) {
  return (
    <section className="op2-passo">
      <h3>{n}. {titulo}
        <button type="button" className="op2-inv-botao" onClick={() => onEscolher(lista[Math.floor(Math.random() * lista.length)])}>Sortear ({dado})</button>
      </h3>
      <div className="op2-passo-opcoes" role="radiogroup" aria-label={titulo}>
        {lista.map((x) => <button key={x.id} type="button" role="radio" aria-checked={atual?.id === x.id} className={atual?.id === x.id ? 'ativa' : undefined} onClick={() => onEscolher(x)}>{x.nome}</button>)}
      </div>
    </section>
  )
}

export default function CriacaoRapida({ conteudo, onCriar }: { conteudo: ConteudoOP2; onCriar: (f: FichaNova) => void }) {
  const [perfil, setPerfil] = useState<(typeof conteudo.perfil)[number] | null>(null)
  const [vocacao, setVocacao] = useState<(typeof conteudo.vocacao)[number] | null>(null)
  const [ocupacao, setOcupacao] = useState<(typeof conteudo.ocupacao)[number] | null>(null)
  const [nome, setNome] = useState('')
  const pronto = perfil && vocacao && ocupacao
  return (
    <div className={`op2-criacao-rapida op2-folha-cor op2-tema-${perfil?.id ?? 'executor'}`}>
      <Passo n={1} titulo="Perfil" dado="d3" lista={conteudo.perfil} atual={perfil} onEscolher={setPerfil} />
      {perfil && <TextoHabilidade texto={`${perfil.texto}\n§Habilidade: ${perfil.habilidade.nome}\n${perfil.habilidade.texto}`} />}
      <Passo n={2} titulo="Vocação" dado="d10" lista={conteudo.vocacao} atual={vocacao} onEscolher={setVocacao} />
      {vocacao && <TextoHabilidade texto={vocacao.texto} />}
      <Passo n={3} titulo="Ocupação" dado="d12" lista={conteudo.ocupacao} atual={ocupacao} onEscolher={setOcupacao} />
      {ocupacao && <TextoHabilidade texto={ocupacao.texto} />}
      <div className="op2-criacao-fim">
        <label className="op2-campo">Nome do agente<input value={nome} onChange={(e) => setNome(e.target.value)} placeholder="Novo Agente" /></label>
        <button type="button" className="op2-botao-adicionar" disabled={!pronto} onClick={() => pronto && onCriar(fichaCriada(perfil, vocacao, ocupacao, nome.trim() || undefined))}>Criar ficha</button>
      </div>
    </div>
  )
}
