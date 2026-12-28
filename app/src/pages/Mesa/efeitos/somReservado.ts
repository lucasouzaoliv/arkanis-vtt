// Ataques cujo som de arma sai junto com o efeito 3D: os dados não tocam o mesmo som de novo.
const reservados = new Set<string>()
export const reservarSomDaArma = (mensagemId: string) => { reservados.add(mensagemId) }
export const somDaArmaReservado = (mensagemId: string) => reservados.has(mensagemId)
