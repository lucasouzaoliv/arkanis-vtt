import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useAuth } from '../lib/AuthContext'
import { prepararMesa, type Roteiro } from '../sistemas/op2/mesaPronta'

// Mesas prontas (28/12): a campanha inteira montada num clique (cenas, agentes, pistas, roteiro,
// trilha). Só a administradora vê, porque o roteiro tem os segredos da história.
export default function MesasProntas() {
  const { session, acesso } = useAuth()
  const navigate = useNavigate()
  const [mesas, setMesas] = useState<{ id: string; dados: Pick<Roteiro, 'nome' | 'descricao' | 'capa'> }[]>([])
  const [montando, setMontando] = useState<string | null>(null)
  const [erro, setErro] = useState<string | null>(null)

  useEffect(() => {
    if (!acesso.admin) return
    supabase.from('conteudo_op2').select('id, nome:dados->>nome, descricao:dados->>descricao, capa:dados->>capa').eq('tipo', 'mesa').order('ordem').then(({ data }) => {
      setMesas((data ?? []).map((m) => ({ id: m.id, dados: { nome: String(m.nome), descricao: String(m.descricao), capa: String(m.capa) } })))
    })
  }, [acesso.admin])

  async function montar(id: string) {
    if (!session || montando) return
    setMontando(id)
    setErro(null)
    const [{ data: linha, error }, { data: fonte }] = await Promise.all([
      supabase.from('conteudo_op2').select('dados').eq('tipo', 'mesa').eq('id', id).single(),
      supabase.from('sources').select('id').eq('slug', 'homebrew').maybeSingle(),
    ])
    if (error || !linha || !fonte) {
      setMontando(null)
      setErro(`Não deu pra abrir o roteiro da mesa${error ? `: ${error.message}` : '.'}`)
      return
    }
    const { data: mesa, error: falha } = await supabase.rpc('montar_mesa', { p: prepararMesa(linha.dados as Roteiro, session.user.id, fonte.id) })
    setMontando(null)
    if (falha || !mesa) setErro(`Não deu pra montar a mesa (nada ficou pela metade): ${falha?.message ?? 'sem resposta'}`)
    else navigate(`/mesa/${mesa}`)
  }

  if (!mesas.length) return null
  return (
    <section>
      <h2>Mesas prontas</h2>
      {mesas.map((m) => (
        <div key={m.id} className="mesa-pronta" style={{ backgroundImage: `linear-gradient(90deg, rgba(8, 8, 10, 0.94) 30%, rgba(8, 8, 10, 0.35)), url(${m.dados.capa})` }}>
          <h3>{m.dados.nome}</h3>
          <p>{m.dados.descricao}</p>
          <button type="button" className="cc-botao" disabled={!!montando} onClick={() => montar(m.id)}>{montando === m.id ? 'Montando a mesa…' : 'Montar esta mesa'}</button>
        </div>
      ))}
      {erro && <p role="alert" className="cc-erro">{erro}</p>}
    </section>
  )
}
