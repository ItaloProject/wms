import { createRouter, createWebHistory } from 'vue-router'
import HomePage from '../pages/HomePage.vue'
import LoginPage from '../pages/LoginPage.vue'
import GerenciamentoPage from '../pages/GerenciamentoPage.vue'
import PessoalPage from '../pages/PessoalPage.vue'
import ResetSenhaPage from '../pages/ResetSenhaPage.vue'
import { findSector } from '../sectors'
import { supabase } from '../lib/supabase'
import { sessaoDeveEncerrar } from '../lib/sistema'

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
  if (await sessaoDeveEncerrar(session)) {
    await supabase.auth.signOut()
    return { name: 'login', params: { sector }, query: { suspenso: '1' } }
  }
  return true
})

export default router
