/**
 * Alerta em imagem: monta o HTML, o Gotenberg (Chromium) devolve o PNG.
 * Cada processo vencido é uma barra que vai da data do prazo até hoje.
 */
import { diaBRT, diasRestantes, hojeInicioUTC } from './datas.js'

const MAX_LINHAS = 8        // o que cabe em 4:5, que o WhatsApp mostra sem cortar
const ALTURA_LINHA = 94
const MAX_LEGENDA = 1000    // acima de 1024 o WhatsApp pode cortar a legenda
const DIA = 86400000
const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']

const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]))
const dias = n => `${n} dia${n !== 1 ? 's' : ''}`
const nomeDe = r => (r.razao_social || 'Sem nome').trim()

function semRepetir(lista) {
  const vistos = new Set()
  return lista.filter(r => {
    const k = nomeDe(r).toUpperCase()
    return vistos.has(k) ? false : vistos.add(k)
  })
}

// Vencidos que dependem da equipe, do mais atrasado para o menos
export function listarVencidos(processos) {
  return semRepetir(
    processos
      .filter(r => !r.aguardando_cliente && diasRestantes(r) < 0)
      .sort((a, b) => diasRestantes(a) - diasRestantes(b))
  )
}

export function montarHtml(processos, appUrl) {
  const vencidos = listarVencidos(processos)
  const linhas = vencidos.slice(0, MAX_LINHAS)
  const resto = vencidos.length - linhas.length
  const aguardando = processos.filter(r => r.aguardando_cliente).length

  const hoje = Date.parse(diaBRT(Date.now()))
  const maior = -diasRestantes(linhas[0])
  const inicio = hoje - maior * DIA

  // Meses no eixo, sem encostar uns nos outros nem no "hoje"
  const meses = []
  let d = new Date(inicio)
  if (d.getUTCDate() !== 1) d = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1))
  for (; +d < hoje; d = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1))) {
    const x = ((+d - inicio) / (hoje - inicio)) * 100
    if (x < 86 && (!meses.length || x - meses.at(-1).x >= 9)) meses.push({ x, nome: MESES[d.getUTCMonth()] })
  }

  const data = new Date(hoje).toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' })
  const altura = 1350 - (MAX_LINHAS - linhas.length) * ALTURA_LINHA

  const itens = linhas.map(r => {
    const atraso = -diasRestantes(r)
    const [, mes, dia] = new Date(hoje - atraso * DIA).toISOString().slice(0, 10).split('-')
    return `<li><div class="cab"><span class="nome">${esc(nomeDe(r))}</span><span class="dias"><b>${atraso}</b> ${atraso !== 1 ? 'dias' : 'dia'}</span></div>` +
      `<div class="trilho"><i style="left:min(${(100 - (atraso / maior) * 100).toFixed(2)}%,calc(100% - 96px))"><em>${dia}/${mes}</em></i></div></li>`
  }).join('')

  const html = `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Archivo:wdth,wght@75..100,400..700&family=Epilogue:wght@700;800&display=block">
<style>
*{box-sizing:border-box;margin:0;padding:0}
body{width:1080px;height:${altura}px;overflow:hidden;position:relative;padding:56px 64px 0;color:#fff;font-family:Archivo,Arial,sans-serif;background:linear-gradient(160deg,#04285a 0%,#02143a 38%,#010a22 100%)}
header{display:flex;justify-content:space-between;align-items:center;height:132px}
header img{height:132px;margin-left:-6px}
header strong{font:800 40px Epilogue,Arial,sans-serif}
time{font-size:30px;color:#b9c6de}
time::first-letter{text-transform:uppercase}
h1{font:800 78px/1.02 Epilogue,Arial,sans-serif;letter-spacing:-.03em;margin:34px 0 30px}
.graf{position:relative;padding-top:40px}
.eixo{position:absolute;inset:0}
.eixo span{position:absolute;top:0;height:28px;border-left:2px solid rgba(185,198,222,.16);padding-left:10px;font-size:24px;line-height:26px;color:#8fa1c2}
.eixo .hoje{right:0;height:auto;bottom:6px;border-left:0;border-right:4px solid #12a5f7;padding:0 12px 0 0;color:#5cc4ff;font-weight:700}
ul{list-style:none;position:relative}
li{height:${ALTURA_LINHA}px}
.cab{display:flex;justify-content:space-between;align-items:baseline;gap:24px;padding-right:20px}
.nome{font-size:29px;font-weight:600;font-stretch:82%;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.dias{font-size:25px;color:#ffc56b;white-space:nowrap}
.dias b{font:800 36px/1 Epilogue,Arial,sans-serif;letter-spacing:-.02em}
.trilho{position:relative;height:32px;margin-top:4px}
.trilho i{position:absolute;right:0;top:0;bottom:0;border-radius:5px 0 0 5px;background:linear-gradient(180deg,#9aa1ac 0%,#e6e9ed 28%,#f4f5f7 42%,#c6cbd3 70%,#868e9a 100%)}
.trilho em{position:absolute;left:14px;font:600 23px/32px Archivo,Arial,sans-serif;color:#02143a}
footer{position:absolute;left:64px;right:64px;bottom:46px;display:flex;justify-content:space-between;font-size:29px;color:#dbe3f1}
</style></head><body>
<header><img src="${esc(appUrl)}/logo.png" onerror="this.outerHTML='<strong>WMS Consultoria</strong>'"><time>${data}</time></header>
<h1>${vencidos.length} processo${vencidos.length !== 1 ? 's' : ''}<br>com o prazo vencido</h1>
<div class="graf"><div class="eixo">${meses.map(m => `<span style="left:${m.x.toFixed(2)}%">${m.nome}</span>`).join('')}<span class="hoje">hoje</span></div><ul>${itens}</ul></div>
<footer><span>${resto ? `Mais ${resto} vencido${resto !== 1 ? 's' : ''}` : ''}</span><span>${aguardando ? `${aguardando} aguardando cliente` : ''}</span></footer>
</body></html>`

  return { html, altura }
}

/**
 * Textos que acompanham a imagem. O que não couber na legenda volta em
 * `continuacao`, para ir como mensagem de texto logo depois.
 */
export function montarTextos(processos, historico, modoCompleto, appUrl) {
  const hist = historico || []
  const vencidos = listarVencidos(processos)
  const resto = vencidos.slice(MAX_LINHAS)
  const ativos = processos.filter(r => !r.aguardando_cliente)
  const aguardando = processos.length - ativos.length

  const ultimo = {}
  for (const h of hist) if (h.processo_id && !ultimo[h.processo_id]) ultimo[h.processo_id] = h
  const andamento = (r, h) => `• ${nomeDe(r)}: ${h.pct}%${r.proximo_passo ? `, próximo: ${r.proximo_passo}` : ''}`

  const secoes = []
  const secao = (titulo, linhas) => { if (linhas.length) secoes.push(`${titulo}\n${linhas.join('\n')}`) }

  // Ainda no prazo, mas pedem atenção
  const atencao = semRepetir(ativos.filter(r => {
    const d = diasRestantes(r)
    return d >= 0 && (d <= 3 || ['urgente', 'priorizar'].includes(r.prazo))
  }).sort((a, b) => diasRestantes(a) - diasRestantes(b)))
  secao('🟡 *Atenção ao prazo*', atencao.map(r => {
    const d = diasRestantes(r)
    const quando = d === 0 ? 'vence hoje' : d === 999 ? 'sem prazo definido' : `vence em ${dias(d)}`
    return `• ${nomeDe(r)}: ${quando}${r.prazo === 'urgente' ? ' (urgente)' : ''}`
  }))

  if (modoCompleto) {
    const seteAtras = Date.now() - 7 * DIA
    secao('🔴 *Também vencidos*', resto.map(r => `• ${nomeDe(r)} (${dias(-diasRestantes(r))})`))
    secao('🆕 *Adicionados hoje*', processos.filter(r => r.created_at && new Date(r.created_at) >= hojeInicioUTC()).map(r => `• ${nomeDe(r)}`))
    secao('📋 *Em andamento*', ativos.filter(r => ultimo[r.id]?.pct > 0 && ultimo[r.id].pct < 100).map(r => andamento(r, ultimo[r.id])))
    secao('✅ *Concluídos nos últimos 7 dias*', hist.filter(h => h.pct === 100 && Date.parse(h.created_at) >= seteAtras).slice(0, 5).map(h => `• ${h.empresa || 'Sem nome'}`))
  } else {
    // Desde o resumo das 07:50
    const manha = +hojeInicioUTC() + (7 * 60 + 50) * 60000
    const desde = r => r.created_at && Date.parse(r.created_at) >= manha
    const antes = secoes.length
    secao('🆕 *Novos desde a manhã*', processos.filter(desde).map(r => `• ${nomeDe(r)}`))
    secao('📋 *Avançaram desde a manhã*', ativos.filter(r => ultimo[r.id] && desde(ultimo[r.id]) && ultimo[r.id].pct < 100).map(r => andamento(r, ultimo[r.id])))
    secao('✅ *Concluídos desde a manhã*', hist.filter(h => h.pct === 100 && desde(h)).map(h => `• ${h.empresa || 'Sem nome'}`))
    if (secoes.length === antes) secoes.push('Nada mudou desde a manhã.')
  }

  const n = vencidos.length
  const topo = `${modoCompleto ? '☀️ *Resumo da manhã*' : '🌆 *Alerta da tarde*'}\n` +
    `${n} processo${n !== 1 ? 's' : ''} com o prazo vencido, ${n !== 1 ? 'o mais antigo ' : ''}há ${dias(-diasRestantes(vencidos[0]))}.` +
    (aguardando ? `\n${aguardando} aguardando cliente.` : '')
  const fim = `Abrir o WMS: ${appUrl}`

  const cabem = []
  const sobram = []
  for (const s of secoes) {
    const total = [topo, ...cabem, s, fim].join('\n\n').length
    ;(!sobram.length && total <= MAX_LEGENDA ? cabem : sobram).push(s)
  }
  return { legenda: [topo, ...cabem, fim].join('\n\n'), continuacao: sobram.join('\n\n') || null }
}

export async function gerarImagem(gotenbergUrl, html, altura) {
  const pedir = async () => {
    const form = new FormData()
    form.append('files', new Blob([html], { type: 'text/html' }), 'index.html')
    form.append('width', '1080')
    form.append('height', String(altura))
    form.append('clip', 'true')
    const res = await fetch(`${gotenbergUrl.replace(/\/$/, '')}/forms/chromium/screenshot/html`, {
      method: 'POST', body: form, signal: AbortSignal.timeout(45000),
    })
    if (!res.ok) throw new Error(`Gotenberg ${res.status}: ${(await res.text()).slice(0, 200)}`)
    const tipo = res.headers.get('Content-Type') || ''
    if (!tipo.includes('image/png')) throw new Error(`Gotenberg devolveu ${tipo || 'sem tipo'}`)
    return new Blob([await res.arrayBuffer()], { type: 'image/png' })
  }
  // Segunda tentativa cobre o Gotenberg acordando
  return pedir().catch(err => { console.warn('[WMS] imagem, 1ª tentativa:', err.message); return pedir() })
}
