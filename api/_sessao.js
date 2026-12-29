import { createClient } from '@supabase/supabase-js'

// Confere o login de quem chamou a API. Devolve { user } ou { status, error }.
// O "_" no nome evita que a Vercel publique este arquivo como rota.
export async function exigirSessao(req) {
  const token = String(req.headers.authorization || '').replace(/^Bearer\s+/i, '').trim()
  if (!token) return { status: 401, error: 'Sessão não encontrada. Recarregue a página e entre novamente.' }

  const url = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!url || !serviceKey) return { status: 503, error: 'Serviço de sessão indisponível' }

  const admin = createClient(url, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  })
  const { data, error } = await admin.auth.getUser(token)
  if (error || !data?.user) {
    if (error && !(error.status >= 400 && error.status < 500)) {
      return { status: 503, error: 'Não foi possível conferir a sessão. Tente de novo.' }
    }
    return { status: 401, error: 'Sessão expirada. Recarregue a página e entre novamente.' }
  }

  const { data: acesso } = await admin
    .from('usuarios_acesso').select('desativado').eq('user_id', data.user.id).maybeSingle()
  if (acesso?.desativado) return { status: 403, error: 'Sua conta foi desativada. Fale com o administrador.' }

  return { user: data.user }
}
