import { useState } from 'react'
import { faCheck, faUserGear } from '@fortawesome/free-solid-svg-icons'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import Janela from './Janela'
import { supabase } from '../../lib/supabase'

// Dar para um jogador (28/12): a ficha que está com o mestre passa a ser do jogador.
export default function DarFicha({ fichaId, nome, jogadores, onDeu, onFechar }: {
  fichaId: string
  nome: string
  jogadores: { userId: string; nomeConta: string; personagem: string | null }[]
  onDeu: (userId: string) => void
  onFechar: () => void
}) {
  const [quem, setQuem] = useState<string | null>(null)
  const [salvando, setSalvando] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  const jogador = jogadores.find((j) => j.userId === quem)

  async function dar() {
    if (!quem || salvando) return
    setSalvando(true)
    setErro(null)
    const { error } = await supabase.rpc('dar_ficha', { p_ficha: fichaId, p_jogador: quem })
    setSalvando(false)
    if (error) return setErro(error.message || 'Não deu pra passar a ficha.')
    onDeu(quem)
    onFechar()
  }

  return (
    <Janela titulo={`Dar para um jogador: ${nome}`} icone={faUserGear} largura={440} onFechar={onFechar}>
      <div className="janela-form">
        {jogadores.map((j) => (
          <label key={j.userId} className="janela-check">
            <input type="radio" name="dar-ficha" checked={quem === j.userId} onChange={() => setQuem(j.userId)} />
            {j.nomeConta}{j.personagem ? ` (hoje com ${j.personagem})` : ' (sem personagem)'}
          </label>
        ))}
        {!jogadores.length && <p className="janela-dica">Ainda não entrou nenhum jogador na campanha.</p>}
        <p className="janela-dica">
          A ficha de {nome} passa a ser dessa pessoa, com o token.
          {jogador?.personagem && ` ${jogador.personagem}, que está com ${jogador.nomeConta}, sai da mesa e continua guardado na conta dessa pessoa.`}
        </p>
        {erro && <p role="alert" className="janela-dica">{erro}</p>}
        <button type="button" className="janela-botao" disabled={!quem || salvando} onClick={dar}>
          <FontAwesomeIcon icon={faCheck} /> {salvando ? 'Passando…' : 'Dar a ficha'}
        </button>
      </div>
    </Janela>
  )
}
