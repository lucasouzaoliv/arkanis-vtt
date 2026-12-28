// Sons dos efeitos 3D (pedido da Millie, 28/12), gerados na hora pelo navegador: nada pra baixar.
// Cada som é uma receita de ruídos filtrados e notas; "cauda" manda um pouco pra um eco curto.
import { saidaDeEfeitos } from '../../../lib/sons'

type Ruido = { em?: number; dur: number; vol?: number; ataque?: number; filtro?: BiquadFilterType; de?: number; ate?: number; q?: number; cauda?: number }
type Tom = { em?: number; dur: number; vol?: number; ataque?: number; onda?: OscillatorType; de: number; ate?: number; vibra?: number; quantoVibra?: number; cauda?: number }

const bufferDeRuido = new WeakMap<BaseAudioContext, AudioBuffer>()
const eco = new WeakMap<BaseAudioContext, AudioBuffer>()

function ruidoBranco(ctx: BaseAudioContext): AudioBuffer {
  let b = bufferDeRuido.get(ctx)
  if (!b) {
    b = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate)
    const d = b.getChannelData(0)
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
    bufferDeRuido.set(ctx, b)
  }
  return b
}

function respostaDoEco(ctx: BaseAudioContext): AudioBuffer {
  let b = eco.get(ctx)
  if (!b) {
    const n = Math.floor(ctx.sampleRate * 1.6)
    b = ctx.createBuffer(2, n, ctx.sampleRate)
    for (let c = 0; c < 2; c++) {
      const d = b.getChannelData(c)
      for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 3.2) * 0.5
    }
    eco.set(ctx, b)
  }
  return b
}

class Mesa {
  private seco: GainNode
  private molhado: GainNode
  ctx: BaseAudioContext
  t: number
  constructor(ctx: BaseAudioContext, destino: AudioNode, t: number, volume: number) {
    this.ctx = ctx
    this.t = t
    this.seco = ctx.createGain()
    this.seco.gain.value = volume
    this.seco.connect(destino)
    this.molhado = ctx.createGain()
    this.molhado.gain.value = volume
    const conv = ctx.createConvolver()
    conv.buffer = respostaDoEco(ctx)
    this.molhado.connect(conv).connect(destino)
  }

  private envelope(o: { em?: number; dur: number; vol?: number; ataque?: number; cauda?: number }): GainNode {
    const g = this.ctx.createGain()
    const t = this.t + (o.em ?? 0)
    const a = Math.min(o.ataque ?? 0.004, o.dur * 0.8)
    g.gain.setValueAtTime(0.0001, t)
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, o.vol ?? 0.5), t + a)
    g.gain.exponentialRampToValueAtTime(0.0001, t + o.dur)
    g.connect(this.seco)
    if (o.cauda) {
      const s = this.ctx.createGain()
      s.gain.value = o.cauda
      g.connect(s).connect(this.molhado)
    }
    return g
  }

  ruido(o: Ruido) {
    const t = this.t + (o.em ?? 0)
    const f = this.ctx.createBufferSource()
    f.buffer = ruidoBranco(this.ctx)
    f.loop = true
    const filtro = this.ctx.createBiquadFilter()
    filtro.type = o.filtro ?? 'lowpass'
    filtro.Q.value = o.q ?? 0.8
    filtro.frequency.setValueAtTime(o.de ?? 1000, t)
    filtro.frequency.exponentialRampToValueAtTime(Math.max(20, o.ate ?? o.de ?? 1000), t + o.dur)
    f.connect(filtro).connect(this.envelope(o))
    f.start(t, Math.random())
    f.stop(t + o.dur + 0.02)
  }

  tom(o: Tom) {
    const t = this.t + (o.em ?? 0)
    const osc = this.ctx.createOscillator()
    osc.type = o.onda ?? 'sine'
    osc.frequency.setValueAtTime(o.de, t)
    osc.frequency.exponentialRampToValueAtTime(Math.max(18, o.ate ?? o.de), t + o.dur)
    if (o.vibra) {
      const l = this.ctx.createOscillator()
      const q = this.ctx.createGain()
      l.frequency.value = o.vibra
      q.gain.value = o.quantoVibra ?? o.de * 0.05
      l.connect(q).connect(osc.frequency)
      l.start(t)
      l.stop(t + o.dur + 0.02)
    }
    osc.connect(this.envelope(o))
    osc.start(t)
    osc.stop(t + o.dur + 0.02)
  }

  // Vários estalinhos espalhados (faísca, brasa, osso, gotas).
  estalos(n: number, dur: number, o: Partial<Ruido> = {}) {
    for (let i = 0; i < n; i++) {
      this.ruido({ filtro: 'bandpass', q: 3, dur: 0.02 + Math.random() * 0.04, ...o, de: (o.de ?? 3000) * (0.6 + Math.random() * 0.9), ate: undefined, em: (o.em ?? 0) + Math.random() * dur, vol: (o.vol ?? 0.3) * (0.4 + Math.random() * 0.6) })
    }
  }

  sino(notas: number[], o: { em?: number; dur?: number; vol?: number; passo?: number; cauda?: number } = {}) {
    notas.forEach((f, i) => {
      const em = (o.em ?? 0) + i * (o.passo ?? 0)
      const dur = o.dur ?? 1
      const vol = o.vol ?? 0.16
      this.tom({ de: f, dur, vol, em, cauda: o.cauda ?? 0.5 })
      this.tom({ de: f * 2.76, dur: dur * 0.5, vol: vol * 0.35, em })
    })
  }

  metal(em = 0, vol = 0.3, base = 1900) {
    for (const r of [1, 1.47, 2.09, 2.56]) this.tom({ de: base * r, ate: base * r * 0.985, dur: 0.35 + Math.random() * 0.2, vol: (vol * 0.45) / r, onda: 'triangle', em, cauda: 0.25 })
    this.ruido({ filtro: 'highpass', de: 5000, dur: 0.05, vol: vol * 0.8, em })
  }

  voz(em: number, dur: number, base: number, vol: number, formantes = [700, 1200]) {
    // Sussurro: ruído passando pelas "vogais".
    for (const f of formantes) this.ruido({ filtro: 'bandpass', q: 9, de: f, ate: f * (0.8 + Math.random() * 0.5), dur, ataque: dur * 0.35, vol, em, cauda: 0.6 })
    if (base) this.tom({ de: base, ate: base * 0.92, dur, ataque: dur * 0.3, vol: vol * 0.3, onda: 'sawtooth', em, vibra: 5, cauda: 0.4 })
  }
}

export const SONS_DE_EFEITO = {
  explosao: (m: Mesa) => {
    m.ruido({ filtro: 'highpass', de: 2500, dur: 0.06, vol: 0.9 })
    m.ruido({ de: 3800, ate: 60, dur: 1.5, vol: 1, cauda: 0.7 })
    m.tom({ de: 130, ate: 28, dur: 0.9, vol: 1 })
    m.estalos(18, 0.9, { em: 0.2, de: 1400, vol: 0.25 })
  },
  'explosao-grave': (m: Mesa) => {
    m.tom({ de: 40, ate: 160, dur: 0.35, vol: 0.4, ataque: 0.3 })
    m.ruido({ de: 5000, ate: 45, dur: 2.1, vol: 1, em: 0.3, cauda: 1 })
    m.tom({ de: 100, ate: 22, dur: 1.5, vol: 1, em: 0.3 })
    m.tom({ de: 190, ate: 34, dur: 0.8, vol: 0.5, onda: 'triangle', em: 0.3 })
  },
  implosao: (m: Mesa) => {
    m.ruido({ filtro: 'bandpass', q: 1.5, de: 200, ate: 3500, dur: 0.75, ataque: 0.7, vol: 0.7 })
    m.tom({ de: 45, ate: 420, dur: 0.75, ataque: 0.7, vol: 0.4, onda: 'triangle' })
    m.tom({ de: 150, ate: 24, dur: 1.1, vol: 1, em: 0.75, cauda: 0.4 })
    m.ruido({ de: 1800, ate: 50, dur: 1, vol: 0.7, em: 0.75, cauda: 0.8 })
  },
  'impacto-carne': (m: Mesa) => {
    m.tom({ de: 150, ate: 45, dur: 0.14, vol: 0.8 })
    m.ruido({ de: 1500, ate: 200, dur: 0.16, vol: 0.6 })
    m.estalos(5, 0.12, { de: 900, vol: 0.25 })
  },
  'impacto-pesado': (m: Mesa) => {
    m.tom({ de: 120, ate: 30, dur: 0.35, vol: 1 })
    m.ruido({ de: 900, ate: 90, dur: 0.35, vol: 0.8, cauda: 0.4 })
    m.estalos(9, 0.2, { de: 1200, vol: 0.35 })
  },
  soco: (m: Mesa) => {
    m.ruido({ filtro: 'bandpass', de: 500, ate: 1400, dur: 0.12, ataque: 0.1, vol: 0.35 })
    m.tom({ de: 170, ate: 50, dur: 0.16, vol: 0.9, em: 0.1 })
    m.ruido({ de: 2400, ate: 300, dur: 0.09, vol: 0.7, em: 0.1 })
  },
  vento: (m: Mesa) => m.ruido({ filtro: 'bandpass', q: 1.2, de: 500, ate: 2600, dur: 0.28, ataque: 0.13, vol: 0.55 }),
  'vento-grave': (m: Mesa) => m.ruido({ filtro: 'bandpass', q: 1, de: 180, ate: 900, dur: 0.45, ataque: 0.25, vol: 0.8 }),
  vendaval: (m: Mesa) => {
    m.ruido({ filtro: 'bandpass', q: 2, de: 300, ate: 1300, dur: 1.9, ataque: 0.7, vol: 0.9, cauda: 0.5 })
    m.ruido({ filtro: 'bandpass', q: 5, de: 900, ate: 500, dur: 1.7, ataque: 0.5, vol: 0.4 })
  },
  corte: (m: Mesa) => {
    m.ruido({ filtro: 'highpass', de: 3000, ate: 8000, dur: 0.16, ataque: 0.05, vol: 0.45 })
    m.ruido({ de: 2200, ate: 260, dur: 0.2, vol: 0.5, em: 0.1 })
  },
  metal: (m: Mesa) => m.metal(0, 0.45),
  mola: (m: Mesa) => {
    m.tom({ de: 190, ate: 120, dur: 0.22, vol: 0.5, onda: 'triangle', vibra: 38, quantoVibra: 30 })
    m.ruido({ filtro: 'bandpass', de: 900, ate: 3000, dur: 0.22, ataque: 0.05, vol: 0.4 })
  },
  cravar: (m: Mesa) => {
    m.tom({ de: 260, ate: 90, dur: 0.1, vol: 0.7, onda: 'triangle' })
    m.ruido({ de: 3000, ate: 400, dur: 0.07, vol: 0.6 })
  },
  granada: (m: Mesa) => {
    m.metal(0, 0.22, 2600)
    m.metal(0.5, 0.13, 1500)
  },
  foguete: (m: Mesa) => {
    m.ruido({ de: 900, ate: 3500, dur: 0.7, ataque: 0.04, vol: 0.8, cauda: 0.4 })
    m.tom({ de: 90, ate: 220, dur: 0.6, vol: 0.5, onda: 'sawtooth' })
  },
  fogo: (m: Mesa) => {
    m.ruido({ de: 300, ate: 1100, dur: 1.3, ataque: 0.25, vol: 0.8 })
    m.estalos(22, 1.2, { de: 2400, vol: 0.25 })
  },
  gelo: (m: Mesa) => {
    m.ruido({ filtro: 'highpass', de: 3500, ate: 7000, dur: 1, ataque: 0.1, vol: 0.4 })
    m.estalos(16, 0.8, { em: 0.4, de: 5200, vol: 0.4, q: 8 })
    m.sino([2093, 2637, 3136], { em: 0.6, passo: 0.07, dur: 0.6, vol: 0.07 })
  },
  eletrico: (m: Mesa) => {
    m.ruido({ filtro: 'highpass', de: 1800, dur: 0.09, vol: 0.9 })
    m.tom({ de: 118, ate: 92, dur: 0.75, vol: 0.45, onda: 'sawtooth', vibra: 31, quantoVibra: 45, cauda: 0.3 })
    m.estalos(34, 0.7, { de: 4200, vol: 0.6 })
  },
  trovao: (m: Mesa) => {
    m.ruido({ filtro: 'highpass', de: 1200, dur: 0.16, vol: 1 })
    m.estalos(26, 0.4, { de: 3600, vol: 0.7 })
    m.ruido({ de: 1600, ate: 55, dur: 1.9, vol: 0.9, em: 0.05, cauda: 0.9 })
    m.tom({ de: 85, ate: 30, dur: 1.2, vol: 0.7, em: 0.05 })
  },
  taser: (m: Mesa) => {
    for (let i = 0; i < 16; i++) m.ruido({ filtro: 'highpass', de: 2600, dur: 0.018, vol: 0.55, em: i * 0.042 })
    m.tom({ de: 240, dur: 0.7, vol: 0.18, onda: 'square' })
  },
  carga: (m: Mesa) => {
    m.tom({ de: 90, ate: 760, dur: 0.8, ataque: 0.7, vol: 0.35, onda: 'sawtooth' })
    m.estalos(14, 0.8, { de: 3800, vol: 0.3 })
  },
  spray: (m: Mesa) => {
    m.ruido({ filtro: 'highpass', de: 3200, ate: 4800, dur: 0.95, ataque: 0.03, vol: 0.38 })
    m.ruido({ filtro: 'bandpass', de: 1800, dur: 0.05, vol: 0.4 })
  },
  vapor: (m: Mesa) => m.ruido({ filtro: 'bandpass', q: 0.7, de: 4000, ate: 700, dur: 1.5, ataque: 0.08, vol: 0.6, cauda: 0.3 }),
  cura: (m: Mesa) => {
    m.sino([523, 659, 784, 1047, 1319], { passo: 0.09, dur: 1.2, vol: 0.16, cauda: 0.8 })
    m.ruido({ filtro: 'bandpass', de: 2500, ate: 6000, dur: 0.9, ataque: 0.4, vol: 0.1 })
  },
  brilho: (m: Mesa) => m.sino([988, 1319, 1661, 1976], { passo: 0.055, dur: 0.8, vol: 0.12, cauda: 0.8 }),
  sagrado: (m: Mesa) => {
    for (const f of [261, 329, 392, 523]) m.tom({ de: f, dur: 1.8, ataque: 0.5, vol: 0.14, onda: 'triangle', vibra: 5, quantoVibra: 3, cauda: 0.9 })
    m.sino([1047, 1568], { em: 0.3, passo: 0.2, vol: 0.1 })
  },
  injecao: (m: Mesa) => {
    m.ruido({ filtro: 'bandpass', de: 3200, dur: 0.03, vol: 0.5 })
    m.ruido({ filtro: 'highpass', de: 4000, ate: 2500, dur: 0.4, ataque: 0.05, vol: 0.28, em: 0.08 })
  },
  comprimido: (m: Mesa) => {
    m.estalos(5, 0.25, { de: 2600, vol: 0.5 })
    m.tom({ de: 330, ate: 190, dur: 0.13, vol: 0.3, em: 0.35 })
  },
  mastigar: (m: Mesa) => { for (const e of [0, 0.22, 0.42]) m.estalos(9, 0.1, { em: e, de: 1700, vol: 0.5 }) },
  gole: (m: Mesa) => { for (const e of [0, 0.24, 0.46]) m.tom({ de: 190, ate: 420, dur: 0.12, vol: 0.45, em: e }) },
  coracao: (m: Mesa) => { for (const e of [0, 0.2, 0.75, 0.95]) m.tom({ de: 82, ate: 38, dur: 0.2, vol: e === 0 || e === 0.75 ? 1 : 0.7, em: e }) },
  choque: (m: Mesa) => {
    m.tom({ de: 700, ate: 1900, dur: 0.45, ataque: 0.4, vol: 0.14 })
    m.tom({ de: 110, ate: 40, dur: 0.25, vol: 1, em: 0.45 })
    m.ruido({ filtro: 'highpass', de: 1500, dur: 0.1, vol: 0.7, em: 0.45 })
  },
  sangue: (m: Mesa) => {
    m.ruido({ de: 1900, ate: 180, dur: 0.32, vol: 0.8 })
    m.tom({ de: 200, ate: 55, dur: 0.2, vol: 0.6 })
    for (let i = 0; i < 9; i++) m.tom({ de: 380 + Math.random() * 500, ate: 170, dur: 0.05, vol: 0.18, em: 0.12 + Math.random() * 0.5 })
  },
  descarnar: (m: Mesa) => {
    for (let i = 0; i < 7; i++) m.ruido({ filtro: 'bandpass', q: 1.5, de: 1600 + i * 180, ate: 500, dur: 0.14, vol: 0.65, em: i * 0.1 })
    m.ruido({ de: 2600, ate: 80, dur: 1, vol: 1, em: 0.85, cauda: 0.4 })
    m.tom({ de: 140, ate: 32, dur: 0.6, vol: 1, em: 0.85 })
    for (let i = 0; i < 16; i++) m.tom({ de: 300 + Math.random() * 600, ate: 140, dur: 0.06, vol: 0.2, em: 1 + Math.random() * 0.8 })
  },
  ferver: (m: Mesa) => {
    m.ruido({ de: 500, ate: 1200, dur: 1.6, ataque: 0.6, vol: 0.4 })
    for (let i = 0; i < 26; i++) m.tom({ de: 160 + Math.random() * 200, ate: 420 + Math.random() * 300, dur: 0.08, vol: 0.28, em: Math.random() * 1.6 })
  },
  lodo: (m: Mesa) => {
    m.ruido({ de: 380, ate: 130, dur: 1.4, ataque: 0.2, vol: 0.8, q: 4 })
    for (let i = 0; i < 12; i++) m.tom({ de: 110 + Math.random() * 90, ate: 230 + Math.random() * 120, dur: 0.14, vol: 0.4, em: Math.random() * 1.2 })
  },
  morte: (m: Mesa) => {
    m.tom({ de: 65, ate: 49, dur: 2, ataque: 0.5, vol: 0.6, onda: 'sawtooth', vibra: 3, quantoVibra: 3, cauda: 0.7 })
    m.tom({ de: 69, ate: 46, dur: 2, ataque: 0.5, vol: 0.45, onda: 'triangle' })
    m.ruido({ filtro: 'bandpass', q: 4, de: 900, ate: 220, dur: 1.8, ataque: 0.5, vol: 0.45, cauda: 0.8 })
  },
  cinzas: (m: Mesa) => {
    m.ruido({ filtro: 'bandpass', q: 0.8, de: 1500, ate: 400, dur: 1.2, ataque: 0.2, vol: 0.6, cauda: 0.4 })
    m.estalos(16, 1, { de: 4600, vol: 0.1 })
  },
  relogio: (m: Mesa) => {
    for (let i = 0; i < 6; i++) {
      m.ruido({ filtro: 'bandpass', q: 9, de: i % 2 ? 2100 : 2900, dur: 0.035, vol: 0.9, em: i * 0.24 })
      m.tom({ de: i % 2 ? 900 : 1250, dur: 0.05, vol: 0.18, em: i * 0.24, cauda: 0.6 })
    }
    m.tom({ de: 98, ate: 60, dur: 1.6, ataque: 0.4, vol: 0.35, onda: 'triangle', cauda: 0.6 })
  },
  sussurros: (m: Mesa) => {
    for (let i = 0; i < 9; i++) m.voz(i * 0.17 + Math.random() * 0.08, 0.32 + Math.random() * 0.2, 0, 0.34, [[600, 1100], [320, 2200], [480, 900], [720, 1500]][i % 4])
  },
  mente: (m: Mesa) => {
    m.tom({ de: 330, ate: 220, dur: 1.4, ataque: 0.2, vol: 0.25, vibra: 7, quantoVibra: 22, cauda: 0.9 })
    m.tom({ de: 495, ate: 311, dur: 1.4, ataque: 0.3, vol: 0.18, vibra: 6, quantoVibra: 26, cauda: 0.9 })
    m.voz(0.2, 0.7, 0, 0.2)
  },
  sigilo: (m: Mesa) => {
    m.voz(0, 1.1, 82, 0.8, [420, 800])
    m.voz(0.1, 1.1, 61, 0.7, [300, 640])
    m.sino([196, 294, 415], { em: 0.7, dur: 1.8, vol: 0.28, cauda: 1 })
    m.tom({ de: 98, ate: 36, dur: 1, vol: 0.9, em: 0.8 })
  },
  apagar: (m: Mesa) => {
    m.sino([1568, 1245, 988, 784, 622, 494], { passo: 0.14, dur: 0.9, vol: 0.15, cauda: 1 })
    m.ruido({ filtro: 'highpass', de: 2000, ate: 9000, dur: 1.6, ataque: 0.9, vol: 0.25, cauda: 0.7 })
  },
  digital: (m: Mesa) => { for (let i = 0; i < 12; i++) m.tom({ de: 300 + Math.random() * 1900, dur: 0.05, vol: 0.2, onda: 'square', em: i * 0.055, cauda: 0.2 }) },
  teleporte: (m: Mesa) => {
    m.tom({ de: 180, ate: 2400, dur: 0.5, ataque: 0.35, vol: 0.3, onda: 'sawtooth', cauda: 0.6 })
    m.ruido({ filtro: 'highpass', de: 900, dur: 0.12, vol: 0.6, em: 0.5 })
    m.tom({ de: 1400, ate: 130, dur: 0.5, vol: 0.3, em: 0.52, cauda: 0.7 })
  },
  sonico: (m: Mesa) => { for (const e of [0, 0.28, 0.56]) m.tom({ de: 1050, ate: 170, dur: 0.42, vol: 0.45, onda: 'square', vibra: 45, quantoVibra: 170, em: e, cauda: 0.4 }) },
  zumbido: (m: Mesa) => { for (const f of [142, 151, 187, 203]) m.tom({ de: f, ate: f * 1.12, dur: 1.7, ataque: 0.4, vol: 0.22, onda: 'sawtooth', vibra: 13, quantoVibra: 18 }) },
  corrente: (m: Mesa) => { for (let i = 0; i < 8; i++) m.metal(i * 0.07 + Math.random() * 0.03, 0.17, 1500 + Math.random() * 1400) },
  monstro: (m: Mesa) => {
    m.tom({ de: 92, ate: 46, dur: 1.3, ataque: 0.12, vol: 0.8, onda: 'sawtooth', vibra: 24, quantoVibra: 26, cauda: 0.6 })
    m.ruido({ filtro: 'bandpass', q: 3, de: 420, ate: 240, dur: 1.2, ataque: 0.12, vol: 0.8, cauda: 0.5 })
    m.voz(0.05, 1, 58, 0.6, [520, 1050])
  },
  mordida: (m: Mesa) => {
    m.ruido({ filtro: 'bandpass', q: 2, de: 350, ate: 700, dur: 0.2, ataque: 0.17, vol: 0.5 })
    m.estalos(12, 0.09, { em: 0.2, de: 1700, vol: 0.8 })
    m.tom({ de: 160, ate: 55, dur: 0.16, vol: 0.8, em: 0.2 })
  },
  pavor: (m: Mesa) => {
    for (const f of [58, 61.5, 87, 92.5]) m.tom({ de: f, ate: f * 0.94, dur: 2.2, ataque: 0.5, vol: 0.3, onda: 'sawtooth', cauda: 0.6 })
    for (const f of [1480, 1568, 1661]) m.tom({ de: f, ate: f * 1.05, dur: 1.7, ataque: 0.9, vol: 0.06, onda: 'triangle', vibra: 8, quantoVibra: 14, cauda: 1 })
    m.voz(0.4, 1.1, 0, 0.35, [500, 1900])
  },
  fenda: (m: Mesa) => {
    m.ruido({ filtro: 'highpass', de: 2500, ate: 9500, dur: 0.4, ataque: 0.05, vol: 0.55, cauda: 0.9 })
    m.tom({ de: 1900, ate: 70, dur: 0.75, vol: 0.4, onda: 'sawtooth', em: 0.1, cauda: 0.8 })
    m.tom({ de: 72, ate: 26, dur: 1.2, vol: 1, em: 0.22 })
  },
  escudo: (m: Mesa) => {
    m.tom({ de: 140, ate: 330, dur: 0.7, ataque: 0.25, vol: 0.4, onda: 'triangle', cauda: 0.5 })
    m.sino([440, 660, 880], { em: 0.25, dur: 1, vol: 0.13 })
  },
  dissipar: (m: Mesa) => {
    m.ruido({ filtro: 'bandpass', de: 3500, ate: 250, dur: 1, ataque: 0.05, vol: 0.55, cauda: 0.9 })
    m.sino([880, 622], { passo: 0.1, dur: 0.8, vol: 0.13 })
  },
  vidro: (m: Mesa) => {
    m.ruido({ filtro: 'highpass', de: 3500, dur: 0.08, vol: 0.8 })
    for (let i = 0; i < 14; i++) m.tom({ de: 2200 + Math.random() * 4500, dur: 0.12 + Math.random() * 0.2, vol: 0.1, em: Math.random() * 0.35, cauda: 0.4 })
  },
  motosserra: (m: Mesa) => {
    m.tom({ de: 85, ate: 165, dur: 1, ataque: 0.05, vol: 0.6, onda: 'sawtooth', vibra: 27, quantoVibra: 32 })
    m.ruido({ filtro: 'bandpass', de: 1200, ate: 2600, dur: 1, ataque: 0.1, vol: 0.45 })
  },
  terra: (m: Mesa) => {
    m.ruido({ de: 260, ate: 110, dur: 1.5, ataque: 0.15, vol: 1 })
    m.estalos(20, 1.1, { de: 800, vol: 0.5 })
    m.tom({ de: 55, ate: 32, dur: 1.4, vol: 0.8 })
  },
  agua: (m: Mesa) => {
    m.ruido({ filtro: 'bandpass', de: 500, ate: 1500, dur: 1.4, ataque: 0.3, vol: 0.7 })
    for (let i = 0; i < 14; i++) m.tom({ de: 500 + Math.random() * 500, ate: 1100, dur: 0.06, vol: 0.18, em: Math.random() * 1.3 })
  },
  flash: (m: Mesa) => {
    m.ruido({ filtro: 'highpass', de: 2600, dur: 0.05, vol: 0.6 })
    m.tom({ de: 3200, ate: 5200, dur: 0.7, ataque: 0.1, vol: 0.07 })
  },
  atordoar: (m: Mesa) => {
    m.ruido({ filtro: 'highpass', de: 700, dur: 0.22, vol: 1, cauda: 0.8 })
    m.tom({ de: 140, ate: 40, dur: 0.35, vol: 1 })
    m.tom({ de: 3700, dur: 2.2, ataque: 0.15, vol: 0.12, em: 0.1 })
  },
} satisfies Record<string, (m: Mesa) => void>

export type SomDeEfeito = keyof typeof SONS_DE_EFEITO

// Ganho de cada som, medido, pra todos saírem num volume parecido (explosão e trovão mais fortes).
const GANHO: Record<SomDeEfeito, number> = {
  explosao: 0.67,
  'explosao-grave': 0.64,
  implosao: 0.98,
  'impacto-carne': 0.68,
  'impacto-pesado': 0.52,
  soco: 0.83,
  vento: 3.19,
  'vento-grave': 4.25,
  vendaval: 5.00,
  corte: 1.80,
  metal: 1.80,
  mola: 1.18,
  cravar: 0.84,
  granada: 2.32,
  foguete: 1.27,
  fogo: 5.29,
  gelo: 1.98,
  eletrico: 0.83,
  trovao: 0.92,
  taser: 1.21,
  carga: 2.81,
  spray: 1.55,
  vapor: 1.91,
  cura: 1.14,
  brilho: 1.47,
  sagrado: 2.00,
  injecao: 1.50,
  comprimido: 2.35,
  mastigar: 3.92,
  gole: 1.84,
  coracao: 0.96,
  choque: 0.75,
  sangue: 1.33,
  descarnar: 0.79,
  ferver: 2.00,
  lodo: 1.38,
  morte: 1.01,
  cinzas: 2.62,
  relogio: 1.96,
  sussurros: 9.00,
  mente: 1.76,
  sigilo: 0.79,
  apagar: 1.88,
  digital: 1.74,
  teleporte: 1.70,
  sonico: 0.84,
  zumbido: 1.19,
  corrente: 2.90,
  monstro: 1.03,
  mordida: 1.17,
  pavor: 1.27,
  fenda: 0.60,
  escudo: 1.67,
  dissipar: 2.00,
  vidro: 1.16,
  motosserra: 1.14,
  terra: 0.78,
  agua: 3.00,
  flash: 0.93,
  atordoar: 0.62,
}

const ultimo: Partial<Record<SomDeEfeito, number>> = {}

export function tocarEfeito(nome: SomDeEfeito, volume = 1) {
  const s = saidaDeEfeitos()
  if (!s) return
  // O mesmo som em vários alvos no mesmo instante toca uma vez.
  const agora = performance.now()
  if ((ultimo[nome] ?? -1e9) > agora - 70) return
  ultimo[nome] = agora
  SONS_DE_EFEITO[nome](new Mesa(s.ctx, s.saida, s.ctx.currentTime + 0.01, volume * s.volume * GANHO[nome] * 0.75))
}

// Gera o som num arquivo de memória (conferência: nenhum pode sair mudo nem estourado).
export async function gerarSom(nome: SomDeEfeito, segundos = 3.5): Promise<AudioBuffer> {
  const ctx = new OfflineAudioContext(1, 44100 * segundos, 44100)
  SONS_DE_EFEITO[nome](new Mesa(ctx, ctx.destination, 0, GANHO[nome] * 0.75))
  return ctx.startRendering()
}
