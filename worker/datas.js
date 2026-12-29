// Dia (YYYY-MM-DD) no horário de Brasília (UTC-3)
export function diaBRT(ms) {
  return new Date(ms - 3 * 3600000).toISOString().slice(0, 10)
}

// data_vencimento chega do Supabase como timestamp completo
// (2026-09-19T12:17:27+00:00), mas aceita também só a data (2026-09-19).
export function diasRestantes(reg) {
  if (!reg.data_vencimento) return 999
  const valor = String(reg.data_vencimento)
  const ms = Date.parse(valor)
  if (isNaN(ms)) return 999
  const venc = valor.length === 10 ? valor : diaBRT(ms)
  return Math.round((Date.parse(venc) - Date.parse(diaBRT(Date.now()))) / 86400000)
}

// Meia-noite de hoje no horário de Brasília (UTC-3), convertida para UTC
export function hojeInicioUTC() {
  return new Date(Date.parse(diaBRT(Date.now())) + 3 * 3600000)
}

// Domingo de Páscoa (algoritmo de Meeus), em UTC
function pascoa(ano) {
  const a = ano % 19, b = Math.floor(ano / 100), c = ano % 100
  const h = (19 * a + b - Math.floor(b / 4) - Math.floor((b - Math.floor((b + 8) / 25) + 1) / 3) + 15) % 30
  const l = (32 + 2 * (b % 4) + 2 * Math.floor(c / 4) - h - (c % 4)) % 7
  const m = Math.floor((a + 11 * h + 22 * l) / 451)
  const n = h + l - 7 * m + 114
  return Date.UTC(ano, Math.floor(n / 31) - 1, (n % 31) + 1)
}

const FERIADOS_FIXOS = {
  '01-01': 'Confraternização Universal',
  '04-21': 'Tiradentes',
  '05-01': 'Dia do Trabalho',
  '09-07': 'Independência',
  '10-12': 'Nossa Senhora Aparecida',
  '11-02': 'Finados',
  '11-15': 'Proclamação da República',
  '11-20': 'Consciência Negra',
  '12-25': 'Natal',
}

// Nome do feriado nacional no dia (horário de Brasília), ou null.
// Carnaval e Corpus Christi são ponto facultativo, não feriado nacional.
export function feriadoNacional(ms) {
  const dia = diaBRT(ms)
  const sextaSanta = new Date(pascoa(Number(dia.slice(0, 4))) - 2 * 86400000).toISOString().slice(0, 10)
  return FERIADOS_FIXOS[dia.slice(5)] || (dia === sextaSanta ? 'Sexta-feira Santa' : null)
}
