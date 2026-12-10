import { createClient } from '@supabase/supabase-js'

const env = (...nomes) => nomes.map(n => process.env[n]).find(Boolean)

function lerBody(req) {
  if (!req.body) return {}
  if (typeof req.body === 'string') {
    try { return JSON.parse(req.body) } catch { return {} }
  }
  return req.body
}

function usuarioEhAdmin(user) {
  return user?.app_metadata?.admin === true || user?.user_metadata?.admin === true
}

function colunaAusente(mensagem) {
  return /sistema_suspenso|schema cache|column/i.test(mensagem || '')
}

async function encerrarOutrasSessoes(url, serviceKey, excetoUserId) {
  const headers = {
    apikey: serviceKey,
    Authorization: `Bearer ${serviceKey}`,
    'Content-Type': 'application/json',
  }
  let page = 1
  let deslogados = 0

  while (page <= 20) {
    const lista = await fetch(`${url}/auth/v1/admin/users?page=${page}&per_page=200`, { headers })
    if (!lista.ok) break
    const body = await lista.json()
    const users = body.users || []

    for (const user of users) {
      if (user.id === excetoUserId) continue
      const out = await fetch(`${url}/auth/v1/admin/users/${user.id}/logout`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ scope: 'global' }),
      })
      if (out.ok || out.status === 204) deslogados += 1
    }

    if (users.length < 200) break
    page += 1
  }

  return deslogados
}

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Método não permitido' })

  const token = String(req.headers.authorization || '').replace(/^Bearer\s+/i, '')
  if (!token) return res.status(401).json({ error: 'Não autenticado' })

  const url = env('SUPABASE_URL', 'VITE_SUPABASE_URL')
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!url || !serviceKey) {
    return res.status(503).json({ error: 'Serviço de sessão indisponível' })
  }

  const admin = createClient(url, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  })

  const { data: { user }, error: authError } = await admin.auth.getUser(token)
  if (authError || !user) return res.status(401).json({ error: 'Sessão inválida' })
  if (!usuarioEhAdmin(user)) return res.status(403).json({ error: 'Apenas administradores podem alterar o sistema.' })

  const acao = lerBody(req).acao
  if (acao !== 'suspender' && acao !== 'reativar') {
    return res.status(400).json({ error: 'Ação inválida' })
  }

  const agora = new Date().toISOString()
  const patch = acao === 'suspender'
    ? {
        sistema_suspenso: true,
        suspenso_em: agora,
        logout_em: agora,
        suspenso_por: user.id,
      }
    : { sistema_suspenso: false }

  const { error } = await admin.from('configuracoes').update(patch).eq('id', 1)
  if (error) {
    const message = colunaAusente(error.message)
      ? 'Falta aplicar o script scripts/controle_sistema.sql no SQL Editor do Supabase.'
      : error.message
    return res.status(500).json({ error: message })
  }

  let deslogados = null
  if (acao === 'suspender') {
    try {
      deslogados = await encerrarOutrasSessoes(url, serviceKey, user.id)
    } catch {
      deslogados = null
    }
  }

  return res.status(200).json({ ok: true, deslogados })
}
