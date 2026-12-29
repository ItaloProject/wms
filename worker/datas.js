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
