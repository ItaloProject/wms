import { supabase } from './supabase'

let colunasAusentes = false
let aplicando = false

export function usuarioEhAdmin(user) {
  return user?.app_metadata?.admin === true || user?.user_metadata?.admin === true
}

function tokenEmitidoEm(accessToken) {
  try {
    const parte = accessToken.split('.')[1]
    const json = JSON.parse(atob(parte.replace(/-/g, '+').replace(/_/g, '/')))
    return (json.iat || 0) * 1000
  } catch {
    return 0
  }
}

export async function lerControleSistema() {
  if (colunasAusentes) {
    return { disponivel: false, sistemaSuspenso: false, logoutEm: null, suspensoPor: null }
  }

  const { data, error } = await supabase
    .from('configuracoes')
    .select('sistema_suspenso, logout_em, suspenso_por')
    .eq('id', 1)
    .maybeSingle()

  if (error) {
    if (/sistema_suspenso|schema cache|column/i.test(error.message || '')) colunasAusentes = true
    return { disponivel: false, sistemaSuspenso: false, logoutEm: null, suspensoPor: null }
  }

  return {
    disponivel: true,
    sistemaSuspenso: !!data?.sistema_suspenso,
    logoutEm: data?.logout_em || null,
    suspensoPor: data?.suspenso_por || null,
  }
}

export async function sessaoDeveEncerrar(session) {
  if (!session) return false
  const ctrl = await lerControleSistema()
  if (!ctrl.disponivel) return false

  if (ctrl.sistemaSuspenso && !usuarioEhAdmin(session.user)) return true
  if (!ctrl.logoutEm) return false
  if (ctrl.suspensoPor && ctrl.suspensoPor === session.user.id) return false

  const emitido = tokenEmitidoEm(session.access_token)
  const logoutMs = Date.parse(ctrl.logoutEm)
  return Number.isFinite(logoutMs) && emitido > 0 && logoutMs > emitido
}

export async function aplicarBloqueioSistema(router) {
  if (aplicando) return false
  const { data: { session } } = await supabase.auth.getSession()
  if (!session || !(await sessaoDeveEncerrar(session))) return false

  aplicando = true
  try {
    const sector = router.currentRoute.value.path.startsWith('/pessoal') ? 'pessoal' : 'gerenciamento'
    await supabase.auth.signOut()
    if (router.currentRoute.value.name !== 'login') {
      await router.replace({ name: 'login', params: { sector }, query: { suspenso: '1' } })
    }
  } finally {
    aplicando = false
  }
  return true
}

export function iniciarVigilanciaSistema(router) {
  const checar = () => aplicarBloqueioSistema(router)
  checar()
  const timer = setInterval(checar, 5000)
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') checar()
  })
  return () => clearInterval(timer)
}

function colunaAusente(mensagem) {
  return /sistema_suspenso|schema cache|column/i.test(mensagem || '')
}

export async function definirSuspensaoSistema(acao) {
  const { data: { session } } = await supabase.auth.getSession()
  if (!session) throw new Error('Sessão expirada. Entre novamente.')
  if (!usuarioEhAdmin(session.user)) throw new Error('Apenas administradores podem alterar o sistema.')
  if (acao !== 'suspender' && acao !== 'reativar') throw new Error('Ação inválida.')

  let avisoApi = ''
  try {
    const res = await fetch('/api/controle-sistema', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${session.access_token}`,
      },
      body: JSON.stringify({ acao }),
    })
    const body = await res.json().catch(() => ({}))
    if (res.ok) return { via: 'api', deslogados: body.deslogados ?? null }
    avisoApi = body.error || ''
    if (colunaAusente(avisoApi)) throw new Error(avisoApi)
  } catch (err) {
    if (colunaAusente(err.message)) throw err
    if (!avisoApi) avisoApi = err.message || ''
  }

  const agora = new Date().toISOString()
  const patch = acao === 'suspender'
    ? {
        sistema_suspenso: true,
        suspenso_em: agora,
        logout_em: agora,
        suspenso_por: session.user.id,
      }
    : { sistema_suspenso: false }

  const { error } = await supabase.from('configuracoes').update(patch).eq('id', 1)
  if (error) {
    throw new Error(colunaAusente(error.message)
      ? 'Falta aplicar o script scripts/controle_sistema.sql no SQL Editor do Supabase.'
      : (error.message || 'Não foi possível alterar o sistema.'))
  }

  colunasAusentes = false
  return { via: 'cliente', avisoApi, deslogados: null }
}
