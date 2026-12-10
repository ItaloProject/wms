import { supabase } from './supabase'

let colunasAusentes = false
let tabelaUsuariosAusente = false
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

function tabelaAusenteMsg(mensagem) {
  return /usuarios_acesso|schema cache/i.test(mensagem || '')
}

export async function usuarioEstaDesativado(userId) {
  if (!userId || tabelaUsuariosAusente) return false
  const { data, error } = await supabase
    .from('usuarios_acesso')
    .select('desativado')
    .eq('user_id', userId)
    .maybeSingle()
  if (error) {
    if (tabelaAusenteMsg(error.message)) tabelaUsuariosAusente = true
    return false
  }
  return !!data?.desativado
}

export async function motivoEncerramentoSessao(session) {
  if (!session) return null
  if (await usuarioEstaDesativado(session.user.id)) return 'conta'

  const ctrl = await lerControleSistema()
  if (!ctrl.disponivel) return null
  if (ctrl.sistemaSuspenso && !usuarioEhAdmin(session.user)) return 'sistema'
  if (!ctrl.logoutEm) return null
  if (ctrl.suspensoPor && ctrl.suspensoPor === session.user.id) return null

  const emitido = tokenEmitidoEm(session.access_token)
  const logoutMs = Date.parse(ctrl.logoutEm)
  if (Number.isFinite(logoutMs) && emitido > 0 && logoutMs > emitido) return 'sistema'
  return null
}

export async function sessaoDeveEncerrar(session) {
  return !!(await motivoEncerramentoSessao(session))
}

export async function registrarAcessoUsuario(user) {
  if (!user || tabelaUsuariosAusente) return
  const { error } = await supabase.from('usuarios_acesso').upsert({
    user_id: user.id,
    email: user.email || '',
    nome: user.user_metadata?.nome || user.email?.split('@')[0] || '',
    atualizado_em: new Date().toISOString(),
  }, { onConflict: 'user_id', defaultToNull: false })
  if (error && tabelaAusenteMsg(error.message)) tabelaUsuariosAusente = true
}

export async function aplicarBloqueioSistema(router) {
  if (aplicando) return false
  const { data: { session } } = await supabase.auth.getSession()
  const motivo = session ? await motivoEncerramentoSessao(session) : null
  if (!motivo) return false

  aplicando = true
  try {
    const sector = router.currentRoute.value.path.startsWith('/pessoal') ? 'pessoal' : 'gerenciamento'
    const query = motivo === 'conta' ? { conta: 'desativada' } : { suspenso: '1' }
    await supabase.auth.signOut()
    if (router.currentRoute.value.name !== 'login') {
      await router.replace({ name: 'login', params: { sector }, query })
    }
  } finally {
    aplicando = false
  }
  return true
}

export function iniciarVigilanciaSistema(router) {
  let registrado = false
  const checar = async () => {
    const encerrou = await aplicarBloqueioSistema(router)
    if (encerrou || registrado) return
    const { data: { session } } = await supabase.auth.getSession()
    if (!session) return
    await registrarAcessoUsuario(session.user)
    registrado = true
  }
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

async function sessaoAdmin() {
  const { data: { session } } = await supabase.auth.getSession()
  if (!session) throw new Error('Sessão expirada. Entre novamente.')
  if (!usuarioEhAdmin(session.user)) throw new Error('Apenas administradores podem gerenciar usuários.')
  return session
}

export async function listarUsuariosAcesso() {
  const session = await sessaoAdmin()
  try {
    const res = await fetch('/api/usuarios', {
      headers: { Authorization: `Bearer ${session.access_token}` },
    })
    const body = await res.json().catch(() => ({}))
    if (res.ok) return body.usuarios || []
    if (tabelaAusenteMsg(body.error)) throw new Error(body.error)
  } catch (err) {
    if (tabelaAusenteMsg(err.message)) throw err
  }

  const { data, error } = await supabase
    .from('usuarios_acesso')
    .select('user_id, email, nome, desativado, desativado_em')
    .order('nome')
  if (error) {
    throw new Error(tabelaAusenteMsg(error.message)
      ? 'Falta aplicar o script scripts/usuarios_acesso.sql no SQL Editor do Supabase.'
      : (error.message || 'Não foi possível listar os usuários.'))
  }
  tabelaUsuariosAusente = false
  return data || []
}

export async function definirAcessoUsuario(userId, acao) {
  const session = await sessaoAdmin()
  if (userId === session.user.id) throw new Error('Você não pode desativar a própria conta.')
  if (acao !== 'desativar' && acao !== 'reativar') throw new Error('Ação inválida.')

  try {
    const res = await fetch('/api/usuarios', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${session.access_token}`,
      },
      body: JSON.stringify({ acao, userId }),
    })
    const body = await res.json().catch(() => ({}))
    if (res.ok) return
    if (tabelaAusenteMsg(body.error) || res.status === 400) throw new Error(body.error || 'Não foi possível alterar o usuário.')
  } catch (err) {
    if (tabelaAusenteMsg(err.message) || /própria conta|Ação inválida/.test(err.message || '')) throw err
  }

  const desativado = acao === 'desativar'
  const { data, error } = await supabase
    .from('usuarios_acesso')
    .update({
      desativado,
      desativado_em: desativado ? new Date().toISOString() : null,
      atualizado_em: new Date().toISOString(),
    })
    .eq('user_id', userId)
    .select('user_id')

  if (error) {
    throw new Error(tabelaAusenteMsg(error.message)
      ? 'Falta aplicar o script scripts/usuarios_acesso.sql no SQL Editor do Supabase.'
      : (error.message || 'Não foi possível alterar o usuário.'))
  }
  if (!data?.length) throw new Error('Usuário ainda não apareceu na lista. Peça para entrar uma vez e tente de novo.')
  tabelaUsuariosAusente = false
}
