import { useState } from 'react'
import { supabase } from '../lib/supabase'
import { conferirPacote, emLotes, type Pacote } from '../lib/pacoteBiblioteca'
import { esquecerConteudoOP2 } from '../lib/conteudoOP2'
import { esquecerBiblioteca } from './Mesa/bibliotecaExtra'

// Colocar um pacote pronto na Biblioteca da mesa (só a administradora). A pasta tem um pacote.json
// com a lista e os arquivos. Dá pra repetir sem duplicar: o que já subiu é só confirmado.
export default function EnviarBiblioteca() {
  const [estado, setEstado] = useState<{ feitos: number; total: number } | null>(null)
  const [aviso, setAviso] = useState<string | null>(null)

  async function enviar(lista: FileList | null) {
    if (!lista?.length) return
    setAviso(null)
    // "pacote/tokens/1101.webp" → "tokens/1101.webp"
    const arquivos = new Map([...lista].map((f) => [f.webkitRelativePath.split('/').slice(1).join('/'), f]))
    let pacote: Pacote
    try {
      pacote = JSON.parse((await arquivos.get('pacote.json')?.text()) ?? '') as Pacote
    } catch {
      setAviso('Esta pasta não tem um pacote da biblioteca (falta o pacote.json).')
      return
    }
    const problema = conferirPacote(pacote, (c) => arquivos.has(c))
    if (problema) {
      setAviso(problema)
      return
    }
    const caminhos = pacote.itens.flatMap((i) => (i.mini ? [i.arquivo, i.mini] : [i.arquivo]))
    setEstado({ feitos: 0, total: caminhos.length })
    let feitos = 0
    const falhas: string[] = []
    await emLotes(caminhos, 5, async (c) => {
      const f = arquivos.get(c)!
      const { error } = await supabase.storage.from('biblioteca').upload(`${pacote.pasta}/${c}`, f, { upsert: true, cacheControl: '31536000', contentType: c.endsWith('.mp3') ? 'audio/mpeg' : 'image/webp' })
      if (error) falhas.push(`${c}: ${error.message}`)
      feitos++
      setEstado({ feitos, total: caminhos.length })
    })
    if (falhas.length) {
      setEstado(null)
      setAviso(`${falhas.length} arquivos não subiram (${falhas[0]}). Escolha a pasta de novo pra completar.`)
      return
    }
    const linhas = pacote.itens.map((i) => ({ ...i, arquivo: `${pacote.pasta}/${i.arquivo}`, mini: i.mini ? `${pacote.pasta}/${i.mini}` : null }))
    const { error } = linhas.length ? await supabase.from('biblioteca_itens').upsert(linhas) : { error: null }
    const fichas = pacote.fichas ?? []
    const nasFichas = !error && fichas.length ? (await supabase.rpc('importar_fichas', { fichas })).error : null
    const op2 = pacote.op2 ?? []
    const noOP2 = !error && !nasFichas && op2.length ? (await supabase.rpc('importar_op2', { itens: op2 })).error : null
    esquecerBiblioteca()
    esquecerConteudoOP2()
    setEstado(null)
    if (error) setAviso(`Os arquivos subiram, mas a lista não: ${error.message}`)
    else if (nasFichas) setAviso(`As fichas não entraram: ${nasFichas.message}`)
    else if (noOP2) setAviso(`O conteúdo do Ordem 2 não entrou: ${noOP2.message}`)
    else setAviso(`Pronto! ${[linhas.length && `${linhas.length} itens na biblioteca da mesa`, fichas.length && `${fichas.length} fichas no bestiário`, op2.length && (op2.some((x) => x.tipo === 'mesa') ? 'as regras do Ordem 2 e a mesa pronta (monte em Criar Campanha)' : 'as regras do Ordem 2')].filter(Boolean).join(' e ')}.`)
  }

  return (
    <section>
      <h2>Biblioteca da mesa</h2>
      <p className="acesso-vazio">Escolha a pasta de um pacote pronto pra colocar os mapas, sons, tokens e fichas dele na mesa.</p>
      <label className="btn-pill acesso-pacote" aria-disabled={!!estado}>
        {estado ? estado.total ? `Enviando ${estado.feitos} de ${estado.total} arquivos… não feche esta página` : 'Enviando fichas… não feche esta página' : 'Escolher pasta do pacote'}
        <input type="file" hidden disabled={!!estado} ref={(el) => el?.setAttribute('webkitdirectory', '')} onChange={(e) => { const l = e.target.files; enviar(l).catch((x: Error) => { setEstado(null); setAviso(`Parou no meio: ${x.message}. Escolha a pasta de novo pra completar.`) }) }} />
      </label>
      {aviso && <p className="acesso-aviso" role="status">{aviso}</p>}
    </section>
  )
}
