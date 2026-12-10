import { createApp } from 'vue'
import { Quasar, Notify, Dialog } from 'quasar'
import quasarLang from 'quasar/lang/pt-BR'

import '@quasar/extras/material-icons/material-icons.css'
import 'quasar/src/css/index.sass'

import App from './App.vue'
import router from './router'
import { iniciarVigilanciaSistema } from './lib/sistema'

const app = createApp(App)

app.use(Quasar, {
  plugins: { Notify, Dialog },
  lang: quasarLang
})
app.use(router)
iniciarVigilanciaSistema(router)

app.mount('#app')
