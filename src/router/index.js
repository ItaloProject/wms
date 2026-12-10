import { createRouter, createWebHistory } from 'vue-router'
import HomePage from '../pages/HomePage.vue'
import LoginPage from '../pages/LoginPage.vue'
import GerenciamentoPage from '../pages/GerenciamentoPage.vue'
import PessoalPage from '../pages/PessoalPage.vue'
import ResetSenhaPage from '../pages/ResetSenhaPage.vue'
import { findSector } from '../sectors'
import { supabase } from '../lib/supabase'
import { motivoEncerramentoSessao } from '../lib/sistema'

const router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: '/', name: 'home', component: HomePage },
    {
      path: '/login/:sector',
      name: 'login',
      component: LoginPage,
      beforeEnter: (to) => {
        const sector = findSector(to.params.sector)
        if (!sector || sector.locked) return { name: 'home' }
        return true
      }
    },
    {
      path: '/gerenciamento',
      name: 'gerenciamento',
      component: GerenciamentoPage,
      meta: { requiresAuth: true }
    },
    {
      path: '/pessoal',
      name: 'pessoal',
      component: PessoalPage,
      meta: { requiresAuth: true }
    },
    { path: '/reset-senha', name: 'reset-senha', component: ResetSenhaPage },
    { path: '/:pathMatch(.*)*', redirect: '/' }
  ]
})

router.beforeEach(async (to) => {
  if (!to.meta.requiresAuth) return true
  const { data: { session } } = await supabase.auth.getSession()
  const sector = to.name === 'pessoal' ? 'pessoal' : 'gerenciamento'
  if (!session) return { name: 'login', params: { sector } }
  const motivo = await motivoEncerramentoSessao(session)
  if (motivo) {
    await supabase.auth.signOut()
    const query = motivo === 'conta' ? { conta: 'desativada' } : { suspenso: '1' }
    return { name: 'login', params: { sector }, query }
  }
  return true
})

export default router
