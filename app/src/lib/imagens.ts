// Regras puras do envio de imagens (testadas).

// Maior lado de cada tipo de imagem. O mapa fica grande porque a pessoa dá zoom nele.
const LIMITES: Record<string, number> = {
  scene_images: 4096,
  posicionaveis: 2048,
  diario: 2048,
  chat_images: 1600,
  banners: 1920,
  celular_arquivos: 1600,
  sustos: 1920,
}

export const limiteDoBucket = (bucket: string) => LIMITES[bucket] ?? 1280

export const GIF_GRANDE = 5 * 1024 * 1024

export function novoTamanho(w: number, h: number, lado: number): { w: number; h: number } {
  const k = Math.min(1, lado / Math.max(w, h))
  return { w: Math.max(1, Math.round(w * k)), h: Math.max(1, Math.round(h * k)) }
}

export function nomeWebp(caminho: string): string {
  return `${caminho.replace(/\.[a-z0-9]{1,5}$/i, '')}.webp`
}

export function textoDoTamanho(bytes: number): string {
  return `${(bytes / 1024 / 1024).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} MB`
}

// PNG animado (bloco acTL antes do primeiro IDAT) e WebP animado (bit de animação no VP8X):
// passar pelo canvas deixaria só o primeiro quadro.
export function ehAnimada(b: Uint8Array, tipo: string): boolean {
  const letras = (i: number) => String.fromCharCode(b[i], b[i + 1], b[i + 2], b[i + 3])
  if (tipo === 'image/webp') return b.length > 20 && letras(12) === 'VP8X' && (b[20] & 2) !== 0
  if (tipo !== 'image/png') return false
  let i = 8
  while (i + 8 <= b.length) {
    const bloco = letras(i + 4)
    if (bloco === 'acTL') return true
    if (bloco === 'IDAT') return false
    i += 12 + (((b[i] << 24) | (b[i + 1] << 16) | (b[i + 2] << 8) | b[i + 3]) >>> 0)
  }
  return false
}
