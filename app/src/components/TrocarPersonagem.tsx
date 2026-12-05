import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../lib/AuthContext'
import { fallbackAvatarColor } from '../lib/color'
import { SISTEMAS } from '../lib/sistemas'
import arkanisLogo from '../assets/icons/arkanis-logo.png'

type Ficha = { id: string; nome: string | null; avatar_url: string | null; campanha_atual: string | null; nome_da_campanha: string | null }
export type ResultadoDaTroca = { novo: string; saiu: string[]; npc: boolean; novoId: string }

// Trocar personagem (pedido da Millie, 05/12): o jogador entra na campanha com outro personagem.
// O mestre troca pra qualquer jogador (e pode deixar o antigo na mesa como NPC dele); o próprio
// jogador troca o dele (o antigo sai da campanha).
export default function TrocarPersonagem({ campanha, jogador, onFechar, onTrocou }: {
  campanha: { id: string; name: string; system?: string | null }
  jogador: { userId: string; nome: string }
  onFechar: () => void
  onTrocou?: (r: ResultadoDaTroca) => void
}) {
  const { session } = useAuth()
  const [fichas, setFichas] = useState<Ficha[] | null>(null)
  const [mestre, setMestre] = useState(false)
  const [escolhida, setEscolhida] = useState<string | null>(null)
  const [antigo, setAntigo] = useState<'sair' | 'npc'>('sair')
  const [salvando, setSalvando] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  const [feito, setFeito] = useState<ResultadoDaTroca | null>(null)
  const souEu = session?.user.id === jogador.userId
  const jogo = SISTEMAS.find((s) => s.id === (campanha.system ?? 'ordem_paranormal')) ?? SISTEMAS[0]

  const carregar = useCallback(async () => {
    setErro(null)
    const { data, error } = await supabase.rpc('fichas_para_troca', { p_campaign_id: campanha.id, p_user_id: jogador.userId })
    if (error) setErro('Não deu pra carregar os personagens.')
    setFichas((data ?? []) as Ficha[])
  }, [campanha.id, jogador.userId])

  useEffect(() => {
    void carregar()
    supabase.rpc('is_campaign_owner', { p_campaign_id: campanha.id }).then(({ data }) => setMestre(!!data))
  }, [campanha.id, carregar])

  const atual = fichas?.filter((f) => f.campanha_atual === campanha.id) ?? []
  const opcoes = fichas?.filter((f) => f.campanha_atual !== campanha.id) ?? []
  const novo = opcoes.find((f) => f.id === escolhida)

  async function trocar() {
    if (!escolhida || salvando) return
    setSalvando(true)
    setErro(null)
    const { data, error } = await supabase.rpc('trocar_personagem', { p_campaign_id: campanha.id, p_user_id: jogador.userId, p_novo_id: escolhida, p_antigo: antigo })
    setSalvando(false)
    if (error) return setErro(error.message || 'Não deu pra trocar.')
    const r = { ...(data as Omit<ResultadoDaTroca, 'novoId'>), novoId: escolhida }
    setFeito(r)
    onTrocou?.(r)
  }

  return (
    <div className="modal-backdrop trocar-fundo" onClick={onFechar}>
      <div className="modal-box escolher-personagem trocar-personagem" role="dialog" aria-label="Trocar personagem" onClick={(e) => e.stopPropagation()}>
        {feito ? (
          <>
            <h2>Personagem trocado</h2>
            <p><strong>{feito.novo}</strong> entrou na campanha <strong>{campanha.name}</strong>.</p>
            {feito.saiu.length > 0 && (
              <p className="character-list-desc">
                {feito.npc
                  ? `${feito.saiu.join(', ')} continua na mesa como NPC seu (aba Personagens), com os tokens. A ficha original voltou pro jogador.`
                  : `${feito.saiu.join(', ')} saiu da campanha e continua nas fichas do jogador.`}
              </p>
            )}
            <div className="modal-actions"><button type="button" className="btn-pill" onClick={onFechar}>Fechar</button></div>
          </>
        ) : (
          <>
            <h2>Trocar personagem</h2>
            <p className="character-list-desc">
              {souEu ? 'Escolha com qual personagem você vai jogar em' : `Escolha o personagem novo de ${jogador.nome} em`} <strong>{campanha.name}</strong>.
              {atual.length > 0 && <> Hoje: <strong>{atual.map((a) => a.nome || 'Sem nome').join(', ')}</strong>.</>}
            </p>

            {fichas === null && <p>Carregando…</p>}
            {fichas && opcoes.length === 0 && (
              <p className="character-list-desc">
                {souEu ? `Você não tem outro personagem de ${jogo.name}. Crie um e volte aqui.` : `${jogador.nome} não tem outro personagem de ${jogo.name}. Peça pra criar um em Criar Personagem.`}
              </p>
            )}
            {opcoes.length > 0 && (
              <div className="character-tile-grid escolher-personagem-lista">
                {opcoes.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    className={`character-tile character-tile-selectable${escolhida === c.id ? ' selected' : ''}`}
                    style={c.avatar_url ? { backgroundImage: `url(${c.avatar_url})` } : { backgroundColor: fallbackAvatarColor(c.id) }}
                    onClick={() => setEscolhida(c.id)}
                  >
                    {!c.avatar_url && <img className="character-tile-watermark" src={arkanisLogo} alt="" />}
                    <div className="character-tile-info">
                      <strong>{c.nome || 'Sem nome'}</strong>
                      <span>{c.nome_da_campanha ? `Em ${c.nome_da_campanha}` : jogo.name}</span>
                    </div>
                  </button>
                ))}
              </div>
            )}
            {novo?.nome_da_campanha && <p className="trocar-aviso">{novo.nome || 'Esse personagem'} sai de <strong>{novo.nome_da_campanha}</strong> pra entrar aqui.</p>}

            {atual.length > 0 && mestre && (
              <fieldset className="trocar-antigo">
                <legend>E {atual.map((a) => a.nome || 'o antigo').join(', ')}?</legend>
                <label><input type="radio" name="antigo" checked={antigo === 'sair'} onChange={() => setAntigo('sair')} /> <span><strong>Sai da campanha.</strong> Continua nas fichas do jogador; o cartão e os tokens dele saem da mesa.</span></label>
                <label><input type="radio" name="antigo" checked={antigo === 'npc'} onChange={() => setAntigo('npc')} /> <span><strong>Vira NPC seu.</strong> Fica na mesa (aba Personagens, tokens no mapa) como uma cópia controlada por você; a ficha original volta pro jogador.</span></label>
              </fieldset>
            )}
            {atual.length > 0 && !mestre && <p className="character-list-desc">{atual.map((a) => a.nome || 'Seu personagem atual').join(', ')} sai da campanha e continua nas suas fichas.</p>}

            {erro && <p role="alert" className="trocar-erro">{erro}</p>}
            <div className="modal-actions">
              {souEu && <a className="btn-pill btn-pill-neutral" href={`/personagem/criar/${jogo.slug}`} target="_blank" rel="noreferrer">Criar personagem novo</a>}
              {souEu && <button type="button" className="btn-pill btn-pill-neutral" onClick={() => void carregar()}>Atualizar lista</button>}
              <button type="button" className="btn-pill btn-pill-neutral" onClick={onFechar}>Cancelar</button>
              <button type="button" className="btn-pill" disabled={!escolhida || salvando} onClick={trocar}>{salvando ? 'Trocando…' : 'Trocar'}</button>
            </div>
          </>
        )}
      </div>
    </div>
  )
}
