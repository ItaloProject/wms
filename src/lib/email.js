import { supabase } from './supabase'

// A API só envia para quem está logado: getSession renova o token se preciso.
export async function postarEmail(payload) {
  const { data: { session } } = await supabase.auth.getSession()
  if (!session) throw new Error('Sessão expirada. Entre novamente.')
  return fetch('/api/enviar-email', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${session.access_token}`,
    },
    body: JSON.stringify(payload),
  })
}
