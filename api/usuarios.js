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

function nomeDe(user) {
  return user?.user_metadata?.nome || user?.email?.split('@')[0] || ''
}

async function listarAuthUsers(admin) {
  const usuarios = []
  let page = 1
  while (page <= 20) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 200 })
    if (error) throw error
    const lote = data?.users || []
    usuarios.push(...lote)
    if (lote.length < 200) break
    page += 1
  }
  return usuarios
}

async function encerrarSessao(url, serviceKey, userId) {
  await fetch(`${url}/auth/v1/admin/users/${userId}/logout`, {
    method: 'POST',
    headers: {
      apikey: serviceKey,
      Authorization: `Bearer ${serviceKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ scope: 'global' }),
  })
}

export default async function handler(req, res) {
  if (req.method !== 'GET' && req.method !== 'POST') {
    return res.status(405).json({ error: 'Método não permitido' })
  }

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
  if (!usuarioEhAdmin(user)) return res.status(403).json({ error: 'Apenas administradores podem gerenciar usuários.' })

  if (req.method === 'GET') {
    try {
      const authUsers = await listarAuthUsers(admin)
      const ids = authUsers.map(u => u.id)
      const { data: statusRows } = ids.length
        ? await admin.from('usuarios_acesso').select('user_id, desativado, desativado_em').in('user_id', ids)
        : { data: [] }
      const status = new Map((statusRows || []).map(row => [row.user_id, row]))

      await Promise.all(authUsers.map(u => admin.from('usuarios_acesso').upsert({
        user_id: u.id,
        email: u.email || '',
        nome: nomeDe(u),
        atualizado_em: new Date().toISOString(),
      }, { onConflict: 'user_id', defaultToNull: false })))

      const usuarios = authUsers
        .map(u => ({
          user_id: u.id,
          email: u.email || '',
          nome: nomeDe(u),
          desativado: !!status.get(u.id)?.desativado,
          desativado_em: status.get(u.id)?.desativado_em || null,
          admin: usuarioEhAdmin(u),
        }))
        .sort((a, b) => Number(a.desativado) - Number(b.desativado) || a.nome.localeCompare(b.nome, 'pt'))

      return res.status(200).json({ usuarios })
    } catch (err) {
      const message = /usuarios_acesso|schema cache/i.test(err.message || '')
        ? 'Falta aplicar o script scripts/usuarios_acesso.sql no SQL Editor do Supabase.'
        : (err.message || 'Não foi possível listar os usuários.')
      return res.status(500).json({ error: message })
    }
  }

  const { acao, userId } = lerBody(req)
  if (!userId || (acao !== 'desativar' && acao !== 'reativar')) {
    return res.status(400).json({ error: 'Ação inválida' })
  }
  if (userId === user.id) {
    return res.status(400).json({ error: 'Você não pode desativar a própria conta.' })
  }

  const desativado = acao === 'desativar'
  const agora = new Date().toISOString()
  const { data: alvo } = await admin.auth.admin.getUserById(userId)
  const patch = {
    user_id: userId,
    desativado,
    desativado_em: desativado ? agora : null,
    atualizado_em: agora,
  }
  if (alvo?.user) {
    patch.email = alvo.user.email || ''
    patch.nome = nomeDe(alvo.user)
  }
  const { error } = await admin.from('usuarios_acesso').upsert(patch, { onConflict: 'user_id', defaultToNull: false })

  if (error) {
    const message = /usuarios_acesso|schema cache/i.test(error.message || '')
      ? 'Falta aplicar o script scripts/usuarios_acesso.sql no SQL Editor do Supabase.'
      : error.message
    return res.status(500).json({ error: message })
  }

  const { error: banError } = await admin.auth.admin.updateUserById(userId, {
    ban_duration: desativado ? '876000h' : 'none',
  })
  if (desativado) await encerrarSessao(url, serviceKey, userId)

  return res.status(200).json({ ok: true, ban: !banError })
}
