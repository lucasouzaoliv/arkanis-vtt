import { supabase } from './supabase'
import { ehAnimada, limiteDoBucket, nomeWebp, novoTamanho, GIF_GRANDE, textoDoTamanho } from './imagens'

// Todo envio de arquivo passa por aqui (pedido da Millie, 23/12: o site estourou o limite de
// download do Supabase). Imagem parada vira WebP num tamanho que ainda fica bonito; GIF, animação,
// vídeo, áudio e PDF vão como estão; GIF enorme pergunta antes.

const COMPRIMIVEIS = ['image/png', 'image/jpeg', 'image/webp', 'image/bmp']

async function desenhar(arquivo: Blob, lado: number, qualidade: number): Promise<Blob | null> {
  const img = await createImageBitmap(arquivo)
  try {
    const t = novoTamanho(img.width, img.height, lado)
    const tela = document.createElement('canvas')
    tela.width = t.w
    tela.height = t.h
    const ctx = tela.getContext('2d')
    if (!ctx) return null
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(img, 0, 0, t.w, t.h)
    const saida = await new Promise<Blob | null>((ok) => tela.toBlob(ok, 'image/webp', qualidade))
    // Navegador que não grava WebP devolve PNG: não serve.
    return saida?.type === 'image/webp' ? saida : null
  } finally {
    img.close()
  }
}

export async function otimizarImagem(arquivo: Blob, bucket: string): Promise<Blob> {
  if (!COMPRIMIVEIS.includes(arquivo.type)) return arquivo
  try {
    if (ehAnimada(new Uint8Array(await arquivo.arrayBuffer()), arquivo.type)) return arquivo
    const novo = await desenhar(arquivo, limiteDoBucket(bucket), 0.86)
    return novo && novo.size < arquivo.size ? novo : arquivo
  } catch {
    // Não deu pra ler a imagem: vai a original.
    return arquivo
  }
}

export async function miniaturaDe(url: string): Promise<Blob | null> {
  try {
    const r = await fetch(url)
    if (!r.ok) return null
    return await desenhar(await r.blob(), 480, 0.78)
  } catch {
    return null
  }
}

export async function subirArquivo(bucket: string, caminho: string, arquivo: File | Blob): Promise<{ url: string; error: null } | { url: null; error: { message: string } }> {
  if (arquivo.type === 'image/gif' && arquivo.size > GIF_GRANDE) {
    const ok = window.confirm(
      `Este GIF tem ${textoDoTamanho(arquivo.size)}. Cada pessoa que abrir a mesa baixa isso tudo, e o limite do site é gasto rápido.\n\nEnviar mesmo assim?`,
    )
    if (!ok) return { url: null, error: { message: 'Envio cancelado.' } }
  }
  const pronto = await otimizarImagem(arquivo, bucket)
  const destino = pronto === arquivo ? caminho : nomeWebp(caminho)
  // O nome leva a hora do envio, então o arquivo nunca muda: o navegador pode guardar por um ano.
  const { error } = await supabase.storage.from(bucket).upload(destino, pronto, { upsert: false, cacheControl: '31536000', contentType: pronto.type || undefined })
  if (error) return { url: null, error }
  return { url: supabase.storage.from(bucket).getPublicUrl(destino).data.publicUrl, error: null }
}
