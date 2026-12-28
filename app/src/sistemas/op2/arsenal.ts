import { danoDoAtaque, passo, rolarTeste, type Dado, type ResultadoDoTeste } from './dados'
import type { EquipamentoNaFicha } from './ficha'

// Arsenal do Ordem 2 (playtest Gamma): os números das armas e as contas do ataque e da carga.

export type ArmaOP2 = {
  mod?: number // dano = RA + mod
  tipo: 'corte' | 'impacto' | 'perfuracao' | 'eletricidade'
  pericia: 'luta' | 'pontaria'
  maos: 1 | 2
  habilidades: string
  // Projéteis que cabem (Disparo).
  municao?: number
  fogo?: boolean
  recargaLivre?: boolean
  arremessavel?: boolean
  rajada?: boolean
  cruel?: boolean
  alongada?: boolean
  passoNoCurto?: boolean
  semDano?: boolean
}

export type ItemDoArsenal = {
  id: string; nome: string; categoria: string; preco: string; espacos: number; texto: string
  usos?: number; imagem?: number; arma?: ArmaOP2; armadura?: number; vestir?: boolean; carga?: number; consumivel?: boolean
  cura?: { recurso: 'pv' | 'pd'; dados: string }
}

export const NOME_DO_DANO: Record<ArmaOP2['tipo'], string> = { corte: 'corte', impacto: 'impacto', perfuracao: 'perfuração', eletricidade: 'eletricidade' }

export function doArsenal(i: ItemDoArsenal, id: string = crypto.randomUUID()): EquipamentoNaFicha {
  return {
    id, nome: i.nome, descricao: i.texto, espacos: i.espacos,
    usos: i.usos ? { maximo: i.usos, gastos: 0 } : null,
    ...(i.arma ? { arma: i.arma } : {}),
    ...(i.arma?.municao ? { municao: i.arma.municao } : {}),
    ...(i.armadura ? { armadura: i.armadura } : {}),
    ...(i.vestir ? { vestir: true, vestido: false } : {}),
    ...(i.carga ? { carga: i.carga } : {}),
    ...(i.consumivel ? { consumivel: true } : {}),
    ...(i.cura ? { cura: i.cura } : {}),
  }
}

// Carga: até o valor do Físico sem penalidade; daí até o dobro, lento.
export function cargaDaFicha(equipamentos: EquipamentoNaFicha[], fisico: Dado) {
  const total = equipamentos.reduce((s, e) => s + (e.espacos ?? 0), 0)
  const extra = equipamentos.reduce((s, e) => s + (e.vestido ? e.carga ?? 0 : 0), 0)
  const livre = fisico + extra
  const maximo = fisico * 2 + extra
  return { total, livre, maximo, estado: total > maximo ? ('demais' as const) : total > livre ? ('lento' as const) : ('livre' as const) }
}

export const MUNICAO_DA_RAJADA = 10

export type OpcoesDoAtaque = {
  atributo: Dado; pericia: Dado; bonus?: Dado[]; pavor?: Dado | null; pavorComoBonus?: boolean
  distancia: 'curto' | 'longo'
  rajada?: boolean
}
export type ResultadoDoAtaque = { teste: ResultadoDoTeste; dt: number; acertou: boolean; dano: number | null; detalheDoDano: string; gasta: number }

const d = (lados: number, rnd: () => number) => 1 + Math.floor(rnd() * lados)

// Ataque: DT 7 (10 em alcance longo); dano RA + modificador; no crítico, as duas maiores.
export function atacar(arma: ArmaOP2, o: OpcoesDoAtaque, rnd: () => number = Math.random): ResultadoDoAtaque {
  const dt = arma.pericia === 'pontaria' && o.distancia === 'longo' ? 10 : 7
  const pericia = arma.passoNoCurto && o.distancia === 'curto' ? passo(o.pericia, 1) : o.pericia
  const teste = rolarTeste({ atributo: o.atributo, pericia, bonus: o.bonus, pavor: o.pavor, pavorComoBonus: o.pavorComoBonus, dt }, rnd)
  const acertou = teste.sucesso
  const gasta = arma.municao ? (o.rajada ? MUNICAO_DA_RAJADA : 1) : 0
  if (!acertou || arma.semDano) return { teste, dt, acertou, dano: null, detalheDoDano: '', gasta }
  let dano = danoDoAtaque(teste, arma.mod ?? 0)
  let detalheDoDano = teste.sucessoCritico ? `duas maiores ${teste.duasMaiores} + ${arma.mod ?? 0}` : `RA ${teste.ra} + ${arma.mod ?? 0}`
  if (teste.sucessoCritico && arma.cruel) {
    const extra = d(6, rnd)
    dano += extra
    detalheDoDano += ` + cruel ${extra}`
  }
  return { teste, dt, acertou, dano, detalheDoDano, gasta }
}

// Rajada: depois de acertar, rola quantos d4 quiser. 2 ou mais soma no dano; saiu 1, errou tudo.
export function dadoDaRajada(dano: number, rnd: () => number = Math.random): { valor: number; dano: number | null } {
  const valor = d(4, rnd)
  return { valor, dano: valor === 1 ? null : dano + valor }
}
