import { Fragment, type ReactNode } from 'react'
import DadoIcone from './DadoIcone'
import { ehDado } from '../../sistemas/op2/dados'

// Texto das habilidades do OP2 (sempre no mesmo padrão, pedido da Millie): **negrito** sai na cor do
// tema, {d4} vira o ícone do dado e as linhas "- " viram lista. Nas regras, "§" é subtítulo e "|a|b"
// é linha de tabela (a primeira é o cabeçalho).

// Espaço da barra de ímpeto (o raio dos espaços preenchidos), usado nas listas do Ímpeto.
export function IconeEspaco({ className = 'op2-esp-inline' }: { className?: string }) {
  return <svg className={className} viewBox="0 0 24 12" aria-label="espaço" role="img"><path d="M14.5 0.6 7.2 6.6h4.6L9 11.4l7.8-6.4h-4.7z" fill="currentColor" /></svg>
}

function trecho(texto: string, chave: string): ReactNode[] {
  return texto.split(/(\*\*[^*]+\*\*|\{d\d+\}|\{esp\})/g).filter(Boolean).map((t, i) => {
    if (t.startsWith('**')) return <strong key={`${chave}-${i}`} className="op2-destaque">{t.slice(2, -2)}</strong>
    if (t === '{esp}') return <IconeEspaco key={`${chave}-${i}`} />
    const d = /^\{d(\d+)\}$/.exec(t)
    if (d && ehDado(Number(d[1]))) return <DadoIcone key={`${chave}-${i}`} lados={Number(d[1]) as 4} tamanho={18} className="op2-dado-inline" />
    return <Fragment key={`${chave}-${i}`}>{t}</Fragment>
  })
}

export default function TextoHabilidade({ texto }: { texto: string }) {
  const blocos: ReactNode[] = []
  let lista: string[] = []
  const fecharLista = () => {
    if (lista.length) blocos.push(<ul key={`l${blocos.length}`}>{lista.map((l, i) => <li key={i}>{trecho(l, `li${blocos.length}-${i}`)}</li>)}</ul>)
    lista = []
  }
  let tabela: string[][] = []
  const fecharTabela = () => {
    if (tabela.length) {
      const [topo, ...linhas] = tabela
      const k = blocos.length
      blocos.push(
        <div key={`t${k}`} className="op2-tabela">
          <table>
            <thead><tr>{topo.map((c, i) => <th key={i}>{trecho(c, `th${k}-${i}`)}</th>)}</tr></thead>
            <tbody>{linhas.map((l, n) => <tr key={n}>{l.map((c, i) => <td key={i}>{trecho(c, `td${k}-${n}-${i}`)}</td>)}</tr>)}</tbody>
          </table>
        </div>,
      )
    }
    tabela = []
  }
  for (const linha of texto.split('\n')) {
    if (linha.startsWith('|')) {
      fecharLista()
      tabela.push(linha.slice(1).split('|'))
      continue
    }
    fecharTabela()
    if (linha.startsWith('- ')) lista.push(linha.slice(2))
    else if (linha.startsWith('§')) {
      fecharLista()
      blocos.push(<h4 key={`h${blocos.length}`}>{linha.slice(1)}</h4>)
    } else {
      fecharLista()
      if (linha.trim()) blocos.push(<p key={`p${blocos.length}`}>{trecho(linha, `p${blocos.length}`)}</p>)
    }
  }
  fecharLista()
  fecharTabela()
  return <div className="op2-texto">{blocos}</div>
}
