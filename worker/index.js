/**
 * WMS Alertas Worker — Cloudflare Worker com Cron Trigger
 * Horários (BRT = UTC-3): 07:50 → 10:50 UTC | 15:00 → 18:00 UTC
 */

import { diasRestantes, feriadoNacional, hojeInicioUTC } from './datas.js'
import { gerarImagem, listarVencidos, montarHtml, montarTextos } from './alertaImagem.js'

export default {
  async scheduled(event, env, ctx) {
    // O cron de 5 em 5 min é só a fila de e-mails. Sem essa separação ele cairia
    // no run() e dispararia os alertas de WhatsApp a cada 5 minutos.
    if (event.cron === CRON_EMAILS) {
      ctx.waitUntil(processarEmailsAgendados(env))
      return
    }
    const feriado = feriadoNacional(event.scheduledTime)
    if (feriado) {
      console.log('[WMS] feriado nacional, sem alerta:', feriado)
      return
    }
    // 10:50 UTC = 07:50 BRT → resumo completo | 18:00 UTC = 15:00 BRT → só urgências
    const utcHour = new Date(event.scheduledTime).getUTCHours()
    const modoCompleto = utcHour < 14  // manhã
    ctx.waitUntil(run(env, modoCompleto))
  },

  async fetch(request, env) {
    const url = new URL(request.url)
    // Rotas /test* disparam mensagens de verdade para a equipe: exigem o CRON_SECRET
    if (url.pathname.startsWith('/test') && !autorizado(request, env)) {
      return new Response('Não autorizado', { status: 401 })
    }
    if (url.pathname === '/test') {
      await run(env, true)
      return new Response('✅ Alertas processados', { status: 200 })
    }
    if (url.pathname === '/test-tarde') {
      await run(env, false)
      return new Response('✅ Alerta de tarde processado', { status: 200 })
    }
    if (url.pathname === '/test-emails') {
      const r = await processarEmailsAgendados(env)
      return new Response(`✅ Fila de e-mails: ${r}`, { status: 200 })
    }
    // Confere se o Worker lê o banco com a chave privada. Não envia nada nem expõe
    // dados: emails_enviados só é legível por quem está logado ou pelo servidor.
    if (url.pathname === '/saude') {
      const ok = await fetchSupabase(env, '/rest/v1/emails_enviados?select=processo_id&limit=1')
        .then(linhas => linhas.length > 0)
        .catch(err => { console.error('[saude]', err.message); return false })
      return new Response(ok ? 'banco: ok' : 'banco: sem acesso', { status: ok ? 200 : 503 })
    }
    if (url.pathname === '/converter') {
      return converterDocxPdf(request, env)
    }
    return new Response('WMS Alertas Worker — OK', { status: 200 })
  },
}

// Sem CRON_SECRET configurado, nega tudo
function autorizado(request, env) {
  return !!env.CRON_SECRET && request.headers.get('Authorization') === `Bearer ${env.CRON_SECRET}`
}

// ── Fila de e-mails agendados ──
// A fila fica no Supabase; quem envia é /api/processar-agendados no Vercel
// (tem nodemailer e credenciais SMTP). Aqui só acionamos no horário.
const CRON_EMAILS = '*/5 * * * *'

async function processarEmailsAgendados(env) {
  if (!env.APP_URL || !env.CRON_SECRET) {
    const msg = 'APP_URL ou CRON_SECRET não configurados no Worker'
    console.error('[emails-agendados]', msg)
    return msg
  }
  try {
    const res = await fetch(`${env.APP_URL.replace(/\/$/, '')}/api/processar-agendados`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${env.CRON_SECRET}` },
    })
    const body = await res.text()
    console.log('[emails-agendados]', res.status, body)
    return `${res.status} ${body}`
  } catch (err) {
    console.error('[emails-agendados]', err.message)
    return `erro: ${err.message}`
  }
}

// ── Conversão DOCX → PDF (proxy para Gotenberg/LibreOffice) ──
const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': '*',
}

async function converterDocxPdf(request, env) {
  if (request.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: CORS })
  }
  if (request.method !== 'POST') {
    return new Response('Use POST', { status: 405, headers: CORS })
  }
  if (!env.GOTENBERG_URL) {
    return new Response('GOTENBERG_URL não configurada', { status: 500, headers: CORS })
  }
  const base = env.GOTENBERG_URL.replace(/\/$/, '')
  try {
    const upstream = await fetch(`${base}/forms/libreoffice/convert`, {
      method: 'POST',
      body: request.body,
      headers: { 'Content-Type': request.headers.get('Content-Type') || '' },
    })
    if (!upstream.ok) {
      const t = await upstream.text()
      return new Response(`Gotenberg erro ${upstream.status}: ${t.slice(0, 300)}`, { status: 502, headers: CORS })
    }
    return new Response(upstream.body, {
      status: 200,
      headers: { ...CORS, 'Content-Type': 'application/pdf' },
    })
  } catch (err) {
    return new Response(`Falha na conversão: ${err.message}`, { status: 502, headers: CORS })
  }
}

// ── Helpers ────────────────────────────────────────────────────────────────

// Chave privada do servidor. A pública só serve enquanto o banco não exige login
// (scripts/seguranca/2_aplicar.sql); depois disso ela não lê mais nada.
async function fetchSupabase(env, path) {
  const chave = env.SUPABASE_SERVICE_ROLE_KEY || env.SUPABASE_ANON_KEY
  const res = await fetch(`${env.SUPABASE_URL}${path}`, {
    headers: {
      apikey:        chave,
      Authorization: `Bearer ${chave}`,
    },
  })
  if (!res.ok) throw new Error(`Supabase ${res.status}: ${(await res.text()).slice(0, 200)}`)
  return res.json()
}

function montarMensagem(processos, historico, modoCompleto = true) {
  const hojeStr = new Date().toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' })
  const hojeUTC = hojeInicioUTC()

  // Map: processo_id → último historico
  const histMap = {}
  for (const h of historico || []) {
    if (h.processo_id && !histMap[h.processo_id]) histMap[h.processo_id] = h
  }

  // Processos aguardando informação do cliente ficam fora das urgências —
  // não dependem da equipe, então não entram em VENCIDOS/URGENTE/PRIORIZAR.
  const ativos           = processos.filter(r => !r.aguardando_cliente)
  const aguardandoCliente = processos.filter(r => r.aguardando_cliente)

  // Dedup independente por seção — a mesma empresa pode ter vários processos
  const makeDedupFn = () => {
    const vistos = new Set()
    return list => list.filter(r => {
      const k = (r.razao_social || '').trim().toUpperCase()
      if (vistos.has(k)) return false
      vistos.add(k)
      return true
    })
  }
  const dedupAtivos = makeDedupFn()
  const dedupAguard = makeDedupFn()

  // Urgência (presente nos dois turnos)
  const vencidos  = dedupAtivos(ativos.filter(r => diasRestantes(r) < 0))
  const urgentes  = dedupAtivos(ativos.filter(r => {
    const d = diasRestantes(r)
    return (r.prazo || 'normal') === 'urgente' || d === 0
  }))
  const priorizar = dedupAtivos(ativos.filter(r => {
    const d = diasRestantes(r)
    return d > 0 && d < 999 && (r.prazo || 'normal') !== 'urgente' && (r.prazo === 'priorizar' || d <= 3)
  }))

  // Só no resumo completo da manhã
  const novosHoje = modoCompleto
    ? ativos.filter(r => r.created_at && new Date(r.created_at) >= hojeUTC)
    : []

  const emAndamento = modoCompleto
    ? ativos.filter(r => { const h = histMap[r.id]; return h && h.pct > 0 && h.pct < 100 })
    : []

  // Lista de "aguardando cliente" só no resumo completo da manhã (não é urgência)
  const aguardandoClienteLista = modoCompleto ? dedupAguard(aguardandoCliente) : []

  const seteAtras = new Date(); seteAtras.setDate(seteAtras.getDate() - 7)
  const recentes = modoCompleto
    ? (historico || []).filter(h => {
        if (!h.data) return false
        const [d, m, y] = h.data.split('/').map(Number)
        return new Date(y, m - 1, d) >= seteAtras && h.pct === 100
      })
    : []

  const temConteudo = novosHoje.length || vencidos.length || urgentes.length ||
                      priorizar.length || emAndamento.length || aguardandoClienteLista.length
  if (!temConteudo) return null

  const turno = modoCompleto ? '☀️ Resumo da manhã' : '🌆 Alerta da tarde'
  let msg = `⚠️ *WMS Consultoria — ${turno}*\n📅 ${hojeStr}\n`

  if (novosHoje.length) {
    msg += `\n🆕 *ADICIONADOS HOJE (${novosHoje.length})*\n`
    novosHoje.forEach(r => {
      msg += `• *${r.razao_social || 'Sem nome'}*`
      if (r.data_formatada) msg += ` — abertura: ${r.data_formatada}`
      if (r.prazo && r.prazo !== 'normal') msg += ` · ${r.prazo.toUpperCase()}`
      msg += '\n'
    })
  }

  if (vencidos.length) {
    msg += `\n🔴 *VENCIDOS (${vencidos.length})*\n`
    vencidos.forEach(r => {
      const d = Math.abs(diasRestantes(r))
      msg += `• *${r.razao_social || 'Sem nome'}*`
      if (r.data_venc_formatada) msg += ` — encerrou em ${r.data_venc_formatada}`
      msg += ` (${d} dia${d !== 1 ? 's' : ''} atrás)\n`
    })
  }

  if (urgentes.length) {
    msg += `\n🚨 *URGENTE (${urgentes.length})*\n`
    urgentes.forEach(r => {
      const d = diasRestantes(r)
      msg += `• *${r.razao_social || 'Sem nome'}*`
      if (r.data_venc_formatada) msg += ` — vence em ${r.data_venc_formatada}`
      msg += ` (${d === 0 ? 'hoje' : d < 999 ? `${d} dia${d !== 1 ? 's' : ''}` : 'sem prazo'})\n`
    })
  }

  if (priorizar.length) {
    msg += `\n🟡 *PRIORIZAR (${priorizar.length})*\n`
    priorizar.forEach(r => {
      const d = diasRestantes(r)
      msg += `• *${r.razao_social || 'Sem nome'}*`
      if (r.data_venc_formatada) msg += ` — vence em ${r.data_venc_formatada}`
      msg += ` (${d} dia${d !== 1 ? 's' : ''})\n`
    })
  }

  if (aguardandoClienteLista.length) {
    msg += `\n🕓 *AGUARDANDO CLIENTE (${aguardandoClienteLista.length})*\n`
    aguardandoClienteLista.forEach(r => {
      const d = diasRestantes(r)
      msg += `• *${r.razao_social || 'Sem nome'}*`
      if (r.data_venc_formatada) msg += d < 0 ? ` — prazo encerrou em ${r.data_venc_formatada}` : ` — vence em ${r.data_venc_formatada}`
      msg += '\n'
    })
  }

  if (emAndamento.length) {
    msg += `\n📋 *EM ANDAMENTO (${emAndamento.length})*\n`
    emAndamento.forEach(r => {
      const h = histMap[r.id]
      msg += `• *${r.razao_social || 'Sem nome'}* — ${h.pct}% concluído`
      if (r.proximo_passo) msg += ` · próximo: ${r.proximo_passo}`
      else if (h.localizacao && h.localizacao !== '—') msg += ` · em: ${h.localizacao}`
      msg += '\n'
    })
  }

  if (recentes.length) {
    msg += `\n✅ *CONCLUÍDOS RECENTES*\n`
    recentes.slice(0, 5).forEach(h => {
      msg += `• *${h.empresa || '—'}*`
      if (h.protocolo && h.protocolo !== '—') msg += ` · Prot: ${h.protocolo}`
      if (h.localizacao && h.localizacao !== '—') msg += ` · ${h.localizacao}`
      msg += ` — ${h.data}\n`
    })
  }

  msg += `\n_WMS Consultoria Contábil_`
  return msg
}

async function enviarWhatsApp(cfg, numero, texto) {
  if (cfg.provider === 'zapi') {
    await fetch(
      `https://api.z-api.io/instances/${cfg.z_instance_id}/token/${cfg.z_token}/send-text`,
      {
        method:  'POST',
        headers: { 'Content-Type': 'application/json', 'Client-Token': cfg.z_client_token || '' },
        body:    JSON.stringify({ phone: numero, message: texto }),
      }
    )
  } else if (cfg.url && cfg.token) {
    const instance = cfg.evolution_instance || 'wms'
    const base = cfg.url.replace(/\/$/, '')
    const res = await fetch(`${base}/message/sendText/${instance}`, {
      method:  'POST',
      headers: { 'Content-Type': 'application/json', apikey: cfg.token },
      body:    JSON.stringify({ number: numero, text: texto }),
    })
    const body = await res.text()
    console.log('[WMS] evolution response:', res.status, body.slice(0, 200))
  }
}

// multipart em vez de base64: não gasta CPU do Worker convertendo a imagem
async function enviarImagem(cfg, numero, imagem, legenda) {
  const form = new FormData()
  form.append('number', numero)
  form.append('mediatype', 'image')
  form.append('mimetype', 'image/png')
  form.append('fileName', 'alerta-prazos.png')
  form.append('caption', legenda)
  form.append('file', imagem, 'alerta-prazos.png')
  const base = cfg.url.replace(/\/$/, '')
  const res = await fetch(`${base}/message/sendMedia/${cfg.evolution_instance || 'wms'}`, {
    method: 'POST', headers: { apikey: cfg.token }, body: form,
  })
  const body = await res.text()
  console.log('[WMS] evolution imagem:', res.status, body.slice(0, 200))
  if (!res.ok) throw new Error(`Evolution ${res.status}`)
}

// Imagem com legenda quando há vencidos. Devolve null para seguir só com texto.
async function prepararImagem(env, cfg, processos, historico, modoCompleto) {
  if (cfg.provider === 'zapi' || !env.GOTENBERG_URL || !env.APP_URL) return null
  if (!listarVencidos(processos).length) return null
  try {
    const appUrl = env.APP_URL.replace(/\/$/, '')
    const { html, altura } = montarHtml(processos, appUrl)
    const imagem = await gerarImagem(env.GOTENBERG_URL, html, altura)
    return { imagem, ...montarTextos(processos, historico, modoCompleto, appUrl) }
  } catch (err) {
    console.error('[WMS] imagem falhou, enviando texto:', err.message)
    return null
  }
}

async function enviarAlerta(cfg, numero, texto, comImagem) {
  if (!comImagem) return enviarWhatsApp(cfg, numero, texto)
  try {
    await enviarImagem(cfg, numero, comImagem.imagem, comImagem.legenda)
  } catch (err) {
    console.error(`[WMS] imagem para ${numero} falhou, enviando texto:`, err.message)
    return enviarWhatsApp(cfg, numero, texto)
  }
  if (comImagem.continuacao) await enviarWhatsApp(cfg, numero, comImagem.continuacao)
}

// ── Lógica principal ────────────────────────────────────────────────────────

async function run(env, modoCompleto = true) {
  // 1. Configuração
  const configs = await fetchSupabase(env, '/rest/v1/configuracoes?id=eq.1')
  const cfg = configs?.[0]
  if (!cfg) { console.log('[WMS] Sem configuração'); return }

  const pronto = cfg.provider === 'zapi'
    ? (cfg.z_instance_id && cfg.z_token)
    : (cfg.url && cfg.token && cfg.evolution_instance)
  if (!pronto) { console.log('[WMS] API não configurada'); return }

  // 2. Processos ativos (inclui proximo_passo e created_at)
  const processos = await fetchSupabase(env, '/rest/v1/processos?concluido=eq.false&deleted_at=is.null&select=*')
  console.log('[WMS] processos ativos:', processos?.length ?? 0)
  if (!processos?.length) return

  // 3. Histórico (100 entradas para cobrir todos os processos)
  const historico = await fetchSupabase(env, '/rest/v1/historico?select=*&order=id.desc&limit=100')

  // 4. Montar mensagem com todas as seções
  const msg = montarMensagem(processos, historico, modoCompleto)
  console.log('[WMS] mensagem:', msg ? `${msg.length} chars` : 'nenhuma (sem alertas)')
  if (!msg) return

  // 5. Enviar (imagem com legenda; se ela falhar, a mensagem em texto)
  const comImagem = await prepararImagem(env, cfg, processos, historico, modoCompleto)
  const numeros = env.NUMEROS_ALERTA.split(',').map(n => n.trim()).filter(Boolean)
  const results = await Promise.allSettled(numeros.map(num => enviarAlerta(cfg, num, msg, comImagem)))
  results.forEach((r, i) => console.log(`[WMS] envio[${numeros[i]}]:`, r.status, r.reason?.message || 'ok'))
}
