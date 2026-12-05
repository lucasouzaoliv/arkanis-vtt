// Relacionamentos (pedido da Millie, 05/12). Regras de "Relacionamentos Paranormais" (Arquivos
// Secretos, Miguel Souza) e dos Aliados do livro (OPRPG p. 171), com o texto como está impresso.
// O ícone de dado do livro ("+O") está escrito como +1d20, como o próprio artigo trata ("o bônus
// em Ocultismo muda para +2d20").

export type TipoAliado = 'acolito' | 'faz_tudo' | 'guerrilheiro' | 'socorrista'
export type AtributoAfinidade = 'agilidade' | 'forca' | 'intelecto' | 'presenca' | 'vigor'

export type PerfilRelacionamento = {
  conceito?: string
  idade?: string
  naturalidade?: string
  etnia?: string
  religiosidade?: string
  aparencia?: string
  personalidade?: string
}

export const CAMPOS_DO_PERFIL: { id: keyof PerfilRelacionamento; rotulo: string; longo?: boolean }[] = [
  { id: 'conceito', rotulo: 'Conceito', longo: true },
  { id: 'idade', rotulo: 'Idade' },
  { id: 'naturalidade', rotulo: 'Naturalidade' },
  { id: 'etnia', rotulo: 'Etnia' },
  { id: 'religiosidade', rotulo: 'Religiosidade' },
  { id: 'aparencia', rotulo: 'Traços da Aparência', longo: true },
  { id: 'personalidade', rotulo: 'Traços da Personalidade', longo: true },
]

export function lerPerfil(v: unknown): PerfilRelacionamento {
  if (!v || typeof v !== 'object') return {}
  const o = v as Record<string, unknown>
  return Object.fromEntries(CAMPOS_DO_PERFIL.filter((c) => typeof o[c.id] === 'string').map((c) => [c.id, o[c.id] as string]))
}

export type Relacionamento = {
  id: string
  character_id: string
  alvo_character_id: string | null
  nome: string
  foto_url: string | null
  afinidade: number
  perfil: PerfilRelacionamento
  tipo_aliado: TipoAliado | null
  atributo_afinidade: AtributoAfinidade | null
  sort: number
  created_at: string
}

export type AcaoDeAfinidade = { id: string; relationship_id: string; ordem: number; texto: string; status: 'pendente' | 'sucesso' | 'fracasso'; revelada: boolean }

export const ATRIBUTOS_DE_AFINIDADE: { id: AtributoAfinidade; rotulo: string; pericias: string }[] = [
  { id: 'agilidade', rotulo: 'Agilidade', pericias: 'Acrobacia, Crime, Furtividade, Iniciativa, Pilotagem, Pontaria, Reflexos' },
  { id: 'forca', rotulo: 'Força', pericias: 'Atletismo, Luta' },
  { id: 'intelecto', rotulo: 'Intelecto', pericias: 'Atualidades, Ciências, Investigação, Medicina, Ocultismo, Profissão, Sobrevivência, Tática, Tecnologia' },
  { id: 'presenca', rotulo: 'Presença', pericias: 'Adestramento, Artes, Diplomacia, Enganação, Intimidação, Intuição, Percepção, Religião, Vontade' },
  { id: 'vigor', rotulo: 'Vigor', pericias: 'Fortitude' },
]

// Tabela da Afinidade.
export const NIVEIS_DE_AFINIDADE: { nivel: number; atitude: string; chance: string }[] = [
  { nivel: 0, atitude: 'Hostil ou inamistoso, à critério do mestre', chance: 'Você não tem chance' },
  { nivel: 1, atitude: 'Inamistoso', chance: 'Você não tem chance' },
  { nivel: 2, atitude: 'Inamistoso', chance: 'Você não tem chance' },
  { nivel: 3, atitude: 'Inamistoso', chance: 'Você não tem chance' },
  { nivel: 4, atitude: 'Indiferente', chance: 'Há luz no fim do túnel' },
  { nivel: 5, atitude: 'Indiferente', chance: 'Há luz no fim do túnel' },
  { nivel: 6, atitude: 'Indiferente', chance: 'Há luz no fim do túnel' },
  { nivel: 7, atitude: 'Amistoso', chance: 'Ele(a) está tão na sua' },
  { nivel: 8, atitude: 'Amistoso', chance: 'Ele(a) está tão na sua' },
  { nivel: 9, atitude: 'Amistoso', chance: 'Ele(a) está tão na sua' },
  { nivel: 10, atitude: 'Prestativo', chance: 'Beija logo!' },
]

export const limitarAfinidade = (n: number) => Math.max(0, Math.min(10, Math.round(n) || 0))
export const nivelDeAfinidade = (n: number) => NIVEIS_DE_AFINIDADE[limitarAfinidade(n)]

// DT do teste pra receber uma dica do mestre: 20 + 2 por nível de afinidade que se quer alcançar.
export const dtDaDica = (afinidadeAtual: number) => 20 + 2 * Math.min(10, limitarAfinidade(afinidadeAtual) + 1)

// Faixa do bônus: 0 a 3, 4 a 6, 7 a 9, 10.
export function faixaDoBonus(afinidade: number): 0 | 1 | 2 | 3 {
  const n = limitarAfinidade(afinidade)
  return n >= 10 ? 3 : n >= 7 ? 2 : n >= 4 ? 1 : 0
}
export const FAIXAS = ['Nível de Afinidade 0 a 3', 'Nível de Afinidade 4 a 6', 'Nível de Afinidade 7 a 9', 'Nível de Afinidade 10']

// O texto de cada tipo de aliado. "base" é o do livro (OPRPG p. 171), que vale no nível 0 a 3.
export const ALIADOS: { id: TipoAliado; nome: string; descricao: string; base: string[]; faixas: [string, string, string] }[] = [
  {
    id: 'acolito',
    nome: 'Acólito',
    descricao: 'Uma pessoa envolvida com o paranormal, com conhecimento suficiente para auxiliar em rituais.',
    base: [
      '**Bônus.** Você recebe +1d20 em testes de Ocultismo e não precisa manipular componentes ritualísticos para conjurar rituais (o aliado faz isso por você).',
      '**Conjuração Conjunta.** Quando conjura um ritual, você pode gastar 1 PE para aumentar a DT contra esse ritual em +2.',
    ],
    faixas: [
      'o bônus em Ocultismo muda para +2d20 e, quando conjura um ritual, pode reduzir o custo do ritual em –1 PE.',
      'você recebe +1d20 em Vontade e, quando conjura um ritual, pode gastar +1 PE (para um total de 2 PE) para aumentar a DT em +4.',
      'o bônus em Vontade muda para +2d20 e, quando conjura um ritual, pode reduzir o custo do ritual em –2 PE (em vez de –1 PE).',
    ],
  },
  {
    id: 'faz_tudo',
    nome: 'Faz-Tudo',
    descricao: 'O faz-tudo é uma pessoa treinada em uma ou mais perícias e possui bastante prática com elas.',
    base: [
      '**Bônus.** Escolha duas perícias exceto Luta e Pontaria. Você é considerado treinado nessas perícias.',
      '**Dica Valiosa.** Você pode gastar 1 PE para receber +1d6 em um teste de uma das perícias escolhidas.',
    ],
    faixas: [
      'você é considerado veterano nas duas perícias em que era considerado treinado.',
      'você pode gastar +1 PE (para um total de 2 PE) para receber +1d10 em um teste de uma das perícias escolhidas.',
      'você é considerado expert nas duas perícias em que era considerado veterano e, quando falha em um teste de qualquer perícia, pode gastar 3 PE para rolá-lo novamente.',
    ],
  },
  {
    id: 'guerrilheiro',
    nome: 'Guerrilheiro',
    descricao: 'Um soldado, policial ou outro indivíduo treinado para o combate armado.',
    base: [
      '**Bônus.** Você recebe +1d20 em testes de ataque.',
      '**Ataque Conjunto.** Quando ataca, você pode gastar 1 PE. Se acertar o ataque, causa +1d8 pontos de dano.',
    ],
    faixas: [
      'quando errar um teste de ataque, você pode gastar 2 PE para realizar um único ataque adicional.',
      'quando acerta um ataque, você causa +1d8 pontos de dano +1d8 para cada PE que gastar (1 PE = +2d8; 2 PE = +3d8; 3PE = +4d8).',
      'você recebe +5 na Defesa e, quando bloqueia, recebe RD 5.',
    ],
  },
  {
    id: 'socorrista',
    nome: 'Socorrista',
    descricao: 'Um médico, enfermeiro ou outro indivíduo treinado em primeiros socorros e no uso de remédios.',
    base: [
      '**Bônus.** Você é considerado treinado em Medicina.',
      '**Bolsa de Remédios.** Você pode gastar 1 PE para recuperar 1d8+1 PV de si mesmo ou de um aliado adjacente.',
    ],
    faixas: [
      'você é considerado veterano em Medicina e pode gastar 3 PE para remover uma condição negativa (exceto morrendo) de um aliado em alcance curto. O mestre tem a palavra final sobre a condição poder ser removida ou não.',
      'você pode gastar +1 PE ou mais para recuperar +1d8+1 PV de si mesmo ou de um aliado em alcance curto (1 PE = 1d8+1; 2 PE = 2d8+2; 3 PE = 3d8+3…).',
      'você é considerado expert em Medicina e pode gastar 5 PE para remover a condição morrendo de um aliado em alcance curto.',
    ],
  },
]
export const aliadoDe = (id: string | null | undefined) => ALIADOS.find((a) => a.id === id)

// Como subir de nível (resumo das regras do artigo, pra consulta na janela).
export const COMO_SUBIR = [
  'Para subir de nível na afinidade, o agente deve concluir as **Ações de Afinidade**. Para cada ação de afinidade bem-sucedida, o nível aumenta em um, mas para cada fracasso, diminui na mesma proporção.',
  'Ações de afinidade não devem ser apenas sobre rolar dados e acumular números. A interpretação tem prioridade. Por isso, é favorável que o mestre peça ao jogador para lidar com as ações de afinidade durante os interlúdios.',
  'Se não souber como avançar nas ações de afinidade do NPC, o agente pode fazer um teste de atributo ou de uma perícia baseada no atributo correspondente ao do NPC (**DT 20 + 2 por nível de afinidade que o agente quer alcançar**) para receber uma dica do mestre sobre como proceder.',
  'Fazer este teste exige uma ação de interlúdio e a mesma perícia não pode ser usada mais de uma vez durante o mesmo caso paranormal. Se falhar no teste, não pode tentar novamente até o fim do caso em que está trabalhando — mas ainda pode tentar avançar no nível de afinidade através da interpretação.',
]

// Mestre marcou uma ação: sucesso sobe um nível, fracasso desce um; voltar pra pendente desfaz.
export function efeitoDaMudanca(antes: AcaoDeAfinidade['status'], depois: AcaoDeAfinidade['status']): number {
  const valor = (s: AcaoDeAfinidade['status']) => (s === 'sucesso' ? 1 : s === 'fracasso' ? -1 : 0)
  return valor(depois) - valor(antes)
}
