<template>
  <q-layout view="hHh LpR fFf" :class="{ 'wms-app--light': lightMode }">

    <!-- Top bar -->
    <q-header class="wms-header" elevated>
      <q-toolbar class="q-px-lg">
        <q-btn flat dense round icon="menu" color="white" class="q-mr-md" @click="drawer = !drawer" />
        <div class="brand row items-center no-wrap">
          <img src="/logo.png" alt="Gerenciamento de Processos" class="header-logo" />
          <div class="q-ml-sm header-brand-text">
            <div class="header-title">GERENCIAMENTO</div>
            <div class="header-sub">DE PROCESSOS</div>
          </div>
        </div>

        <q-space />

        <div class="status-online q-mr-md">
          <span class="status-online-dot"></span>
          <span class="status-online-txt">Online</span>
        </div>

        <button
          class="theme-toggle q-mr-sm"
          :class="{ 'theme-toggle--light': lightMode }"
          @click="lightMode = !lightMode"
          :title="lightMode ? 'Ativar modo escuro' : 'Ativar modo claro'"
        >
          <span class="theme-toggle-thumb">
            <transition name="t-icon" mode="out-in">
              <q-icon :key="String(lightMode)" :name="lightMode ? 'light_mode' : 'dark_mode'" size="13px" />
            </transition>
          </span>
        </button>

        <q-btn
          flat dense round
          :icon="notifPermissao === 'granted' ? 'notifications' : 'notifications_off'"
          color="white"
          class="q-mr-sm"
        >
          <q-badge v-if="totalAlertas > 0" color="red" floating>{{ totalAlertas }}</q-badge>
          <q-menu anchor="bottom right" self="top right" :offset="[0, 8]" style="border-radius:14px">
            <div class="notif-panel">
              <div class="notif-panel-head">
                <span class="notif-panel-title">Notificações</span>
                <button
                  v-if="notifPermissao !== 'granted'"
                  class="notif-ativar-btn"
                  @click="solicitarPermissaoNotif"
                >Ativar</button>
              </div>

              <div v-if="totalAlertas === 0" class="notif-empty">
                <q-icon name="check_circle" size="28px" style="color:#5ab82e" />
                <span>Tudo em dia!</span>
              </div>

              <div v-else class="notif-list">
                <div
                  v-for="reg in registros.filter(r => !r.concluido && ((() => { const d = diasRestantes(r); return (r.prazo||'normal')==='urgente' || d < 0 || d <= 3 })())).map(r => ({...r, _dias: diasRestantes(r)}))"
                  :key="reg.id"
                  class="notif-item"
                  :class="{ 'notif-item--urgente': (reg.prazo||'normal')==='urgente' || reg._dias < 0, 'notif-item--aviso': reg._dias >= 0 && reg._dias <= 3 }"
                  @click="activeNav = 'Prazos'"
                >
                  <div class="notif-item-icon">
                    <q-icon
                      :name="(reg.prazo||'normal')==='urgente' || reg._dias < 0 ? 'priority_high' : 'schedule'"
                      size="16px"
                    />
                  </div>
                  <div class="notif-item-body">
                    <div class="notif-item-nome">{{ reg.razaoSocial || 'Sem nome' }}</div>
                    <div class="notif-item-desc">
                      {{ reg._dias < 0
                        ? 'Vencido há ' + Math.abs(reg._dias) + ' dia' + (Math.abs(reg._dias) === 1 ? '' : 's')
                        : reg._dias === 0 ? 'Vence hoje'
                        : 'Vence em ' + reg._dias + ' dia' + (reg._dias === 1 ? '' : 's') }}
                    </div>
                  </div>
                  <div class="notif-item-badge" :class="`prazo-badge--${reg.prazo||'normal'}`">
                    {{ prazoEmoji(reg.prazo) }}
                  </div>
                </div>
              </div>

              <div class="notif-panel-foot">
                <button class="notif-ver-btn" @click="activeNav = 'Prazos'">
                  Ver todos os prazos <q-icon name="chevron_right" size="15px" />
                </button>
              </div>
            </div>
          </q-menu>
        </q-btn>

      </q-toolbar>
    </q-header>

    <!-- Sidebar -->
    <q-drawer v-model="drawer" :width="240" :breakpoint="900" class="wms-drawer">
      <div class="drawer-inner column no-wrap full-height">

        <!-- Nav principal -->
        <div class="drawer-scroll col">
          <div class="nav-section-label q-px-md q-pt-md q-pb-xs">Principal</div>

          <div
            v-for="item in navItems"
            :key="item.label"
            class="nav-item"
            :class="{ 'nav-item--active': activeNav === item.label }"
            @click="activeNav = item.label"
          >
            <div class="nav-indicator" />
            <q-icon :name="item.icon" size="20px" class="nav-icon" />
            <span class="nav-label">{{ item.label }}</span>
            <q-badge
              v-if="item.badge"
              :color="item.badgeColor || 'primary'"
              :label="item.badge"
              class="nav-badge"
            />
          </div>

          <div class="drawer-divider q-my-md" />
          <div class="nav-section-label q-px-md q-pb-xs">Sistema</div>

          <div class="nav-item" :class="{ 'nav-item--active': activeNav === 'Preferências' }" @click="activeNav = 'Preferências'; drawer = false">
            <div class="nav-indicator" />
            <q-icon name="settings" size="20px" class="nav-icon" />
            <span class="nav-label">Preferências</span>
          </div>
          <div class="nav-item nav-item--danger" @click="fazerLogout">
            <div class="nav-indicator" />
            <q-icon name="logout" size="20px" class="nav-icon" />
            <span class="nav-label">Sair</span>
          </div>
        </div>

        <!-- Footer -->
        <div class="drawer-footer">
          <div class="drawer-user row items-center no-wrap">
            <div class="drawer-avatar flex flex-center">
              <q-icon name="person" size="18px" color="white" />
            </div>
            <div class="q-ml-sm" style="min-width:0">
              <div class="drawer-user-name" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">
                {{ currentUser?.user_metadata?.nome || currentUser?.email?.split('@')[0] || 'Usuário' }}
              </div>
              <div class="drawer-user-role" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:0.68rem;opacity:0.6">
                {{ currentUser?.email || 'Gerenciamento' }}
              </div>
            </div>
          </div>
        </div>

      </div>
    </q-drawer>

    <!-- Page content -->
    <q-page-container @click="drawer = false">
      <q-page class="dash-page q-px-lg q-pt-md q-pb-lg">

        <!-- ══ VIEW: RESUMO ══ -->
        <div v-if="activeNav === 'Resumo'" class="resumo-page">

          <!-- Header -->
          <div class="rp-header q-mb-xl">
            <div>
              <div class="rp-eyebrow row items-center no-wrap q-mb-xs">
                <q-icon name="description" size="15px" class="q-mr-xs" style="color:#5ab82e" />
                <span>Abertura de Empresa LTDA Unipessoal</span>
              </div>
              <h2 class="rp-title">Relação de Documentos</h2>
            </div>
            <div class="rp-header-right">
              <button class="rp-btn-novo" @click="limparFormulario">
                <q-icon name="add" size="15px" />
                Novo
              </button>
              <button class="prazos-nav-btn" @click="activeNav = 'Prazos'">
                <div v-if="registrosAtivos.some(r => r.prazo === 'urgente')" class="prazos-nav-dot prazos-nav-dot--urgente" />
                <div v-else-if="registrosAtivos.some(r => r.prazo === 'priorizar')" class="prazos-nav-dot prazos-nav-dot--priorizar" />
                <q-icon name="schedule" size="16px" />
                Prazos
              </button>
              <div class="rp-progress-box">
                <div class="rp-progress-nums">
                  <span class="rp-progress-val">{{ totalPreenchido }}</span>
                  <span class="rp-progress-of">/{{ totalCampos }}</span>
                  <span class="rp-progress-label">campos preenchidos</span>
                </div>
                <div class="rp-progress-track">
                  <div class="rp-progress-fill" :style="{ width: progressPercent + '%' }" />
                </div>
                <div class="rp-progress-pct">{{ progressPercent }}%</div>
              </div>
            </div>
          </div>

          <!-- Seções do resumo (layout único, sem abas) -->
          <div class="rs-layout">

            <!-- Empresa (obrigatório) -->
            <div class="rs-card">
              <div class="rs-card-head">
                <div class="rs-card-icon" style="--rc-color:rgba(26,63,160,0.45)">
                  <q-icon name="business" size="20px" color="white" />
                </div>
                <div class="col">
                  <div class="rs-card-title">Dados da Empresa <span class="rs-obrig">Obrigatório</span></div>
                  <div class="rs-card-sub">Fotos legíveis obrigatórias</div>
                </div>
                <div class="rs-card-count">
                  <span :class="docsEmpresaOk === docsEmpresa.length ? 'rs-count--done' : ''">
                    {{ docsEmpresaOk }}/{{ docsEmpresa.length }}
                  </span>
                </div>
                <button class="sec-copy-btn" @click="copiarSecaoEmpresa">
                  <q-icon name="content_copy" size="14px" />
                  Copiar
                </button>
              </div>
              <div class="rp-fields">
                <div
                  v-for="doc in docsEmpresa"
                  :key="doc.label"
                  class="rp-field"
                  :class="{ 'rp-field--filled': doc.valor, 'rp-field--invalido': doc.valor && !campoValido(doc) }"
                >
                  <label class="rp-field-label">{{ doc.label }}</label>
                  <div class="rp-field-wrap">
                    <input
                      :value="doc.valor"
                      class="rp-field-input"
                      :placeholder="placeholderCampo(doc)"
                      :type="doc.tipo === 'email' ? 'email' : 'text'"
                      :style="doc.tipo === 'senha' ? 'text-transform:none' : ''"
                      :inputmode="inputmodeCampo(doc)"
                      @input="onInputDoc(doc, $event)"
                    />
                    <q-icon v-if="doc.valor && campoValido(doc)"  name="check_circle" size="16px" class="rp-field-ok" />
                    <q-icon v-else-if="doc.valor && !campoValido(doc)" name="error" size="16px" class="rp-field-err" />
                  </div>
                </div>
              </div>
            </div>

            <!-- Sócio (obrigatório) -->
            <div class="rs-card">
              <div class="rs-card-head">
                <div class="rs-card-icon" style="--rc-color:rgba(124,58,237,0.45)">
                  <q-icon name="person" size="20px" color="white" />
                </div>
                <div class="col">
                  <div class="rs-card-title">Dados do Sócio <span class="rs-obrig">Obrigatório</span></div>
                  <div class="rs-card-sub">Documentação pessoal</div>
                </div>
                <div class="rs-card-count">
                  <span :class="docsSocioOk === docsSocioCount ? 'rs-count--done' : ''">
                    {{ docsSocioOk }}/{{ docsSocioCount }}
                  </span>
                </div>
                <button class="sec-copy-btn" @click="copiarSecaoSocio">
                  <q-icon name="content_copy" size="14px" />
                  Copiar
                </button>
              </div>
              <div
                v-for="(socio, si) in sociosLista"
                :key="socio.id"
                class="rs-socio-block"
                :class="{ 'rs-socio-block--extra': si > 0 }"
              >
                <div v-if="si > 0" class="rs-socio-block-head">
                  <span class="rs-socio-block-title">Sócio {{ si + 1 }}</span>
                  <button type="button" class="rs-socio-remove-btn" @click="removerSocio(socio.id)" title="Remover sócio">
                    <q-icon name="close" size="14px" />
                  </button>
                </div>
                <div class="rp-fields">
                  <div
                    v-for="doc in socio.campos"
                    :key="doc.label"
                    class="rp-field"
                    :class="{ 'rp-field--filled': doc.valor, 'rp-field--invalido': doc.valor && !campoValido(doc) }"
                  >
                    <label class="rp-field-label">{{ doc.label }}</label>
                    <div class="rp-field-wrap">
                      <input
                        :value="doc.valor"
                        class="rp-field-input"
                        :placeholder="placeholderCampo(doc)"
                        :type="doc.tipo === 'email' ? 'email' : 'text'"
                        :style="doc.tipo === 'senha' ? 'text-transform:none' : ''"
                        :inputmode="inputmodeCampo(doc)"
                        @input="onInputSocioCampo(doc, $event)"
                      />
                      <q-icon v-if="doc.valor && campoValido(doc)"  name="check_circle" size="16px" class="rp-field-ok" />
                      <q-icon v-else-if="doc.valor && !campoValido(doc)" name="error" size="16px" class="rp-field-err" />
                    </div>
                  </div>
                </div>
              </div>

              <button type="button" class="rs-socio-add-btn" @click="adicionarSocio">
                <q-icon name="person_add" size="16px" />
                Adicionar sócio
              </button>

              <div v-if="sociosLista.length > 1 && quadroSocietarioNomes" class="rs-quadro-preview">
                <div class="rs-quadro-preview-label">Quadro Societário</div>
                <div class="rs-quadro-preview-text">{{ quadroSocietarioNomes }}</div>
              </div>
            </div>

            <!-- Observação -->
            <div class="rs-card rs-card--obs">
              <div class="rs-card-head">
                <div class="rs-card-icon" style="--rc-color:rgba(99,102,241,0.3)">
                  <q-icon name="edit_note" size="20px" style="color:#818cf8" />
                </div>
                <div class="col">
                  <div class="rs-card-title">Observação</div>
                  <div class="rs-card-sub">Anotações livres</div>
                </div>
              </div>
              <div class="rp-fields">
                <div class="rp-field rp-field--full" :class="{ 'rp-field--filled': observacao }">
                  <textarea
                    v-model="observacao"
                    class="rp-obs-textarea"
                    placeholder="Digite aqui suas observações..."
                    rows="4"
                  />
                </div>
              </div>
            </div>

            <!-- Taxas e Custos (única seção) -->
            <div class="rs-card rs-card--taxas">
              <div class="rs-card-head">
                <div class="rs-card-icon" style="--rc-color:rgba(245,158,11,0.3)">
                  <q-icon name="payments" size="20px" style="color:#f59e0b" />
                </div>
                <div class="col">
                  <div class="rs-card-title">Taxas e Custos</div>
                  <div class="rs-card-sub">Valores estimados</div>
                </div>
              </div>
              <div class="rp-fields">
                <div v-for="taxa in taxas" :key="taxa.label" class="rp-field" :class="{ 'rp-field--filled': taxa.valor }">
                  <label class="rp-field-label">{{ taxa.label }}</label>

                  <!-- Sim / Não -->
                  <div v-if="taxa.tipo === 'simnom'" class="rp-simnom-wrap">
                    <button
                      :class="['rp-simnom-btn', taxa.valor === 'SIM' && 'rp-simnom-btn--sim']"
                      @click="taxa.valor = taxa.valor === 'SIM' ? '' : 'SIM'"
                    >SIM</button>
                    <button
                      :class="['rp-simnom-btn', taxa.valor === 'NÃO' && 'rp-simnom-btn--nom']"
                      @click="taxa.valor = taxa.valor === 'NÃO' ? '' : 'NÃO'"
                    >NÃO</button>
                  </div>

                  <!-- Valor monetário -->
                  <div v-else class="rp-field-wrap rp-field-wrap--taxa">
                    <span class="rp-prefix">R$</span>
                    <input
                      :value="taxa.valor"
                      class="rp-field-input"
                      placeholder="0,00"
                      type="text"
                      inputmode="numeric"
                      @input="onInputDoc(taxa, $event)"
                    />
                    <q-icon v-if="taxa.valor" name="check_circle" size="16px" class="rp-field-ok" />
                  </div>
                </div>
              </div>
            </div>

          </div>


          <!-- Ação final -->
          <div class="rp-nav">
            <button class="rp-btn-concluir" @click="concluir">
              <q-icon name="check_circle" size="20px" />
              Concluir
            </button>
            <button v-if="isAdmin" class="rp-btn-config" @click="dialogConfig = true" title="Configurar API WhatsApp">
              <q-icon name="settings" size="18px" />
            </button>
          </div>

        </div>

        <!-- ══ VIEW: DASHBOARD ══ -->
        <template v-if="activeNav === 'Dashboard'">

          <!-- Faixa de alerta -->
          <div v-if="statsVencidos > 0 || statsUrgentes > 0" class="db-alert-bar q-mb-md">
            <q-icon name="warning" size="16px" style="flex-shrink:0" />
            <span>
              <template v-if="statsVencidos > 0">
                <strong>{{ statsVencidos }} processo{{ statsVencidos > 1 ? 's' : '' }} vencido{{ statsVencidos > 1 ? 's' : '' }}</strong>
              </template>
              <template v-if="statsVencidos > 0 && statsUrgentes > 0"> e </template>
              <template v-if="statsUrgentes > 0">
                <strong>{{ statsUrgentes }} urgente{{ statsUrgentes > 1 ? 's' : '' }}</strong>
              </template>
              {{ statsVencidos + statsUrgentes > 1 ? ' precisam' : ' precisa' }} de atenção imediata.
            </span>
            <button class="db-alert-link" @click="activeNav = 'Prazos'">
              Ver todos <q-icon name="chevron_right" size="14px" />
            </button>
          </div>

          <!-- Cards de estágio -->
          <div class="db-stages q-mb-md">
            <button class="db-stage db-stage--nao" @click="irParaConsultar">
              <div class="db-stage-top">
                <div class="db-stage-icon"><q-icon name="radio_button_unchecked" size="20px" /></div>
                <div class="db-stage-pct">{{ dbTotalEstagios ? Math.round(dbNaoIniciados.length / dbTotalEstagios * 100) : 0 }}%</div>
              </div>
              <div class="db-stage-num">{{ dbNaoIniciados.length }}</div>
              <div class="db-stage-label">Não iniciados</div>
              <div class="db-stage-bar"><div class="db-stage-fill" :style="{ width: dbTotalEstagios ? (dbNaoIniciados.length / dbTotalEstagios * 100) + '%' : '0%' }" /></div>
            </button>

            <button class="db-stage db-stage--and" @click="irParaConsultar">
              <div class="db-stage-top">
                <div class="db-stage-icon"><q-icon name="autorenew" size="20px" /></div>
                <div class="db-stage-pct">média {{ dbProgressoMedio }}%</div>
              </div>
              <div class="db-stage-num">{{ dbEmAndamento.length }}</div>
              <div class="db-stage-label">Em andamento</div>
              <div class="db-stage-bar"><div class="db-stage-fill" :style="{ width: dbTotalEstagios ? (dbEmAndamento.length / dbTotalEstagios * 100) + '%' : '0%' }" /></div>
            </button>

            <button class="db-stage db-stage--ok" @click="irParaConsultar">
              <div class="db-stage-top">
                <div class="db-stage-icon"><q-icon name="check_circle" size="20px" /></div>
                <div class="db-stage-pct">{{ dbTotalEstagios ? Math.round(dbConcluidosCount / dbTotalEstagios * 100) : 0 }}%</div>
              </div>
              <div class="db-stage-num">{{ dbConcluidosCount }}</div>
              <div class="db-stage-label">Concluídos</div>
              <div class="db-stage-bar"><div class="db-stage-fill" :style="{ width: dbTotalEstagios ? (dbConcluidosCount / dbTotalEstagios * 100) + '%' : '0%' }" /></div>
            </button>
          </div>

          <!-- KPI Cards (prazos) -->
          <div class="db-kpis q-mb-md">
            <div class="db-kpi-card">
              <div class="db-kpi-accent" style="background:#60a5fa"></div>
              <div class="db-kpi-body">
                <div class="db-kpi-label">Total de processos</div>
                <div class="db-kpi-val" style="color:#bfdbfe">{{ registros.length }}</div>
                <div class="db-kpi-sub">ativos no momento</div>
              </div>
            </div>
            <div class="db-kpi-card">
              <div class="db-kpi-accent" style="background:#5ab82e"></div>
              <div class="db-kpi-body">
                <div class="db-kpi-label">Aproveitamento</div>
                <div class="db-kpi-val" :style="{ color: dbAproveitamento >= 70 ? '#86efac' : dbAproveitamento >= 50 ? '#fcd34d' : '#fca5a5' }">
                  {{ dbAproveitamento }}%
                </div>
                <div class="db-kpi-sub">{{ dbEmDia }} de {{ registrosAtivos.length }} em dia</div>
              </div>
              <svg width="42" height="42" viewBox="0 0 42 42" class="db-kpi-ring" aria-hidden="true">
                <circle cx="21" cy="21" r="15" fill="none" stroke="rgba(255,255,255,0.1)" stroke-width="4"/>
                <circle cx="21" cy="21" r="15" fill="none"
                  :stroke="dbAproveitamento >= 70 ? '#5ab82e' : dbAproveitamento >= 50 ? '#f59e0b' : '#ef4444'"
                  stroke-width="4"
                  :stroke-dasharray="dbRingDash"
                  stroke-dashoffset="0"
                  stroke-linecap="round"
                  transform="rotate(-90 21 21)"/>
              </svg>
            </div>
            <div class="db-kpi-card">
              <div class="db-kpi-accent" style="background:#f59e0b"></div>
              <div class="db-kpi-body">
                <div class="db-kpi-label">Vencendo em 7 dias</div>
                <div class="db-kpi-val" style="color:#fcd34d">{{ dbVencendo7 }}</div>
                <div class="db-kpi-sub">
                  <template v-if="statsVencidos > 0">{{ statsVencidos }} vencido{{ statsVencidos !== 1 ? 's' : '' }} · </template>
                  {{ statsUrgentes + statsPriorizar }} crítico{{ (statsUrgentes + statsPriorizar) !== 1 ? 's' : '' }} monitorado{{ (statsUrgentes + statsPriorizar) !== 1 ? 's' : '' }}
                </div>
              </div>
            </div>
            <div class="db-kpi-card">
              <div class="db-kpi-accent" style="background:#ef4444"></div>
              <div class="db-kpi-body">
                <div class="db-kpi-label">Vencidos</div>
                <div class="db-kpi-val" :style="{ color: statsVencidos > 0 ? '#fca5a5' : '#86efac' }">{{ statsVencidos }}</div>
                <div class="db-kpi-sub">{{ statsVencidos > 0 ? 'requerem ação imediata' : 'nenhum em atraso' }}</div>
              </div>
            </div>
          </div>

          <!-- Grid: coluna principal + lateral -->
          <div class="db-grid">

            <!-- Coluna principal -->
            <div class="db-col-main">

              <!-- Em andamento -->
              <div class="db-panel q-mb-md">
                <div class="db-panel-head">
                  <q-icon name="autorenew" size="17px" style="color:#f59e0b" />
                  <span class="db-panel-title">Em andamento</span>
                  <span v-if="dbEmAndamento.length" class="db-head-count">{{ dbEmAndamento.length }}</span>
                  <q-space />
                  <button class="db-link-btn" @click="irParaConsultar">
                    consultar <q-icon name="chevron_right" size="14px" />
                  </button>
                </div>
                <div v-if="dbEmAndamento.length === 0" class="db-empty">
                  <q-icon name="inbox" size="32px" style="color:rgba(255,255,255,0.15)" />
                  <span>Nenhum processo em andamento</span>
                </div>
                <div v-else class="db-and-list">
                  <div v-for="p in dbEmAndamento.slice(0, 6)" :key="p.id" class="db-and-row" @click="irParaConsultar">
                    <div class="db-and-info">
                      <div class="db-and-nome">{{ p.nome }}</div>
                      <div class="db-and-meta">
                        <template v-if="p.local">{{ p.local }} · </template>vence {{ p.venc }}
                      </div>
                    </div>
                    <div class="db-and-progress">
                      <div class="db-and-bar-bg">
                        <div class="db-and-bar" :style="{ width: p.pct + '%', background: p.pct >= 70 ? '#5ab82e' : p.pct >= 40 ? '#f59e0b' : '#fcd34d' }" />
                      </div>
                      <span class="db-and-pct" :style="{ color: p.pct >= 70 ? '#86efac' : '#fcd34d' }">{{ p.pct }}%</span>
                    </div>
                  </div>
                  <div v-if="dbEmAndamento.length > 6" class="db-pend-more">+{{ dbEmAndamento.length - 6 }} mais</div>
                </div>
              </div>

              <!-- Prazos críticos -->
              <div class="db-panel q-mb-md">
                <div class="db-panel-head">
                  <q-icon name="report_problem" size="17px" style="color:#ef4444" />
                  <span class="db-panel-title">Prazos críticos</span>
                  <q-space />
                  <button class="db-link-btn" @click="activeNav = 'Prazos'">
                    ver todos <q-icon name="chevron_right" size="14px" />
                  </button>
                </div>
                <div v-if="dbProcessosCriticos.length === 0" class="db-empty">
                  <q-icon name="check_circle" size="32px" style="color:#5ab82e" />
                  <span>Todos os processos estão em dia!</span>
                </div>
                <div v-else class="db-criticos-list">
                  <div
                    v-for="reg in dbProcessosCriticos"
                    :key="reg.id"
                    class="db-critico-row"
                    :class="{
                      'db-critico-row--vencido':   reg._dias < 0,
                      'db-critico-row--urgente':   reg._dias >= 0 && reg.prazo === 'urgente',
                      'db-critico-row--priorizar': reg._dias >= 0 && reg.prazo !== 'urgente',
                    }"
                    @click="activeNav = 'Prazos'"
                  >
                    <div class="db-critico-dot"
                      :style="{ background: reg._dias < 0 ? '#ef4444' : reg.prazo === 'urgente' ? '#ef4444' : '#f59e0b' }" />
                    <div class="db-critico-info">
                      <div class="db-critico-nome">{{ reg.razaoSocial || 'Sem razão social' }}</div>
                      <div class="db-critico-meta">Vence {{ reg.dataVencFormatada || '—' }}</div>
                    </div>
                    <span class="db-critico-badge"
                      :class="{
                        'db-cb--vencido':   reg._dias < 0,
                        'db-cb--urgente':   reg._dias >= 0 && reg.prazo === 'urgente',
                        'db-cb--priorizar': reg._dias >= 0 && reg.prazo !== 'urgente',
                      }">
                      {{ reg._dias < 0 ? 'Vencido' : reg.prazo === 'urgente' ? 'Urgente' : 'Priorizar' }}
                    </span>
                    <div class="db-critico-dias"
                      :style="{ color: reg._dias < 0 ? '#fca5a5' : reg._dias <= 3 ? '#fca5a5' : '#fcd34d' }">
                      {{ reg._dias < 0 ? Math.abs(reg._dias) + 'd atraso' : reg._dias === 0 ? 'hoje!' : reg._dias + 'd restantes' }}
                    </div>
                    <button
                      class="db-critico-aguarda-btn"
                      title="Aguardando informação do cliente"
                      @click.stop="moverParaAguardandoCliente(reg)"
                    >
                      <q-icon name="hourglass_bottom" size="14px" />
                    </button>
                  </div>
                </div>
              </div>

              <!-- Timeline 14 dias -->
              <div class="db-panel">
                <div class="db-panel-head">
                  <q-icon name="event_note" size="17px" style="color:#60a5fa" />
                  <span class="db-panel-title">Vencimentos — próximos 14 dias</span>
                </div>
                <div v-if="registros.length === 0" class="db-empty">
                  <span>Nenhum processo cadastrado</span>
                </div>
                <div v-else class="db-tl-list">
                  <div v-for="bucket in dbTimeline" :key="bucket.label" class="db-tl-row">
                    <span class="db-tl-label">{{ bucket.label }}</span>
                    <div class="db-tl-bar-bg">
                      <div class="db-tl-bar"
                        :style="{ width: dbTimelineMax ? (bucket.count / dbTimelineMax * 100) + '%' : '0%', background: bucket.cor }" />
                    </div>
                    <span class="db-tl-count" :style="{ color: bucket.count > 0 ? bucket.cor : 'rgba(255,255,255,0.2)' }">
                      {{ bucket.count }}
                    </span>
                  </div>
                </div>
              </div>

            </div>

            <!-- Coluna lateral -->
            <div class="db-col-side">

              <!-- Gauge aproveitamento -->
              <div class="db-panel db-gauge-panel">
                <svg width="140" height="78" viewBox="0 0 140 78" aria-hidden="true">
                  <path d="M12,70 A58,58 0 0,1 128,70" fill="none" stroke="rgba(255,255,255,0.08)" stroke-width="9" stroke-linecap="round"/>
                  <path d="M12,70 A58,58 0 0,1 128,70" fill="none"
                    :stroke="dbAproveitamento >= 70 ? '#5ab82e' : dbAproveitamento >= 50 ? '#f59e0b' : '#ef4444'"
                    stroke-width="9"
                    :stroke-dasharray="dbGaugeDash"
                    stroke-linecap="round"/>
                </svg>
                <div class="db-gauge-num"
                  :style="{ color: dbAproveitamento >= 70 ? '#86efac' : dbAproveitamento >= 50 ? '#fcd34d' : '#fca5a5' }">
                  {{ dbAproveitamento }}%
                </div>
                <div class="db-gauge-label">Aproveitamento geral</div>
                <div class="db-gauge-sub">{{ dbEmDia }} de {{ registrosAtivos.length }} processos em dia</div>
              </div>

              <!-- Distribuição -->
              <div class="db-panel">
                <div class="db-panel-head">
                  <q-icon name="bar_chart" size="17px" style="color:#60a5fa" />
                  <span class="db-panel-title">Distribuição</span>
                </div>
                <div class="db-dist-list">
                  <div class="db-dist-row">
                    <span class="db-dist-label" style="color:#86efac">Em dia</span>
                    <div class="db-dist-bar-wrap">
                      <div class="db-dist-bar" :style="{ width: registrosAtivos.length ? (dbEmDia / registrosAtivos.length * 100) + '%' : '0%', background:'#5ab82e' }" />
                    </div>
                    <span class="db-dist-num" style="color:#86efac">{{ dbEmDia }}</span>
                  </div>
                  <div class="db-dist-row">
                    <span class="db-dist-label" style="color:#fcd34d">Priorizar</span>
                    <div class="db-dist-bar-wrap">
                      <div class="db-dist-bar" :style="{ width: registrosAtivos.length ? (statsPriorizar / registrosAtivos.length * 100) + '%' : '0%', background:'#f59e0b' }" />
                    </div>
                    <span class="db-dist-num" style="color:#fcd34d">{{ statsPriorizar }}</span>
                  </div>
                  <div class="db-dist-row">
                    <span class="db-dist-label" style="color:#fca5a5">Urgente</span>
                    <div class="db-dist-bar-wrap">
                      <div class="db-dist-bar" :style="{ width: registrosAtivos.length ? (statsUrgentes / registrosAtivos.length * 100) + '%' : '0%', background:'#ef4444' }" />
                    </div>
                    <span class="db-dist-num" style="color:#fca5a5">{{ statsUrgentes }}</span>
                  </div>
                  <div class="db-dist-row">
                    <span class="db-dist-label" style="color:#f87171">Vencidos</span>
                    <div class="db-dist-bar-wrap">
                      <div class="db-dist-bar" :style="{ width: registrosAtivos.length ? (statsVencidos / registrosAtivos.length * 100) + '%' : '0%', background:'#991b1b' }" />
                    </div>
                    <span class="db-dist-num" style="color:#f87171">{{ statsVencidos }}</span>
                  </div>
                </div>
              </div>

              <!-- Histórico Recente -->
              <div class="db-panel">
                <div class="db-panel-head">
                  <q-icon name="history" size="17px" style="color:#5ab82e" />
                  <span class="db-panel-title">Histórico Recente</span>
                  <q-space />
                  <button class="db-link-btn" @click="activeNav = 'Relatórios'">
                    ver todos <q-icon name="chevron_right" size="14px" />
                  </button>
                </div>
                <div v-if="historicoComNome.length === 0" class="db-empty" style="padding:12px 0">
                  <span style="font-size:0.8rem">Nenhum processo concluído</span>
                </div>
                <div v-else class="db-pend-list">
                  <div v-for="h in historicoRecenteVisivel" :key="h.id" class="db-pend-item">
                    <q-icon name="check_circle" size="13px" style="color:#5ab82e;flex-shrink:0" />
                    <div style="flex:1;min-width:0">
                      <div class="db-pend-name">{{ nomeHistorico(h) }}</div>
                      <div style="font-size:0.68rem;color:rgba(255,255,255,0.4)">
                        {{ localizacaoHistorico(h) ? localizacaoHistorico(h) + ' · ' : '' }}{{ h.data }}
                      </div>
                    </div>
                    <span class="db-pend-tag" :style="{ color: h.pct === 100 ? '#86efac' : '#fcd34d' }">{{ h.pct }}%</span>
                  </div>
                  <div v-if="historicoComNome.length > 5" class="db-pend-more">
                    +{{ historicoComNome.length - 5 }} mais
                  </div>
                </div>
              </div>

              <!-- Ações rápidas -->
              <div class="db-panel">
                <div class="db-panel-head">
                  <q-icon name="bolt" size="17px" style="color:#5ab82e" />
                  <span class="db-panel-title">Ações rápidas</span>
                </div>
                <div class="db-actions">
                  <button class="db-action-btn db-action-btn--primary" @click="activeNav = 'Resumo'">
                    <q-icon name="add_circle_outline" size="17px" />
                    Novo Processo
                  </button>
                  <button class="db-action-btn db-action-btn--secondary" @click="activeNav = 'Prazos'">
                    <q-icon name="schedule" size="17px" />
                    Ver Prazos
                  </button>
                </div>
              </div>

            </div>
          </div>

        </template><!-- fim dashboard -->

        <!-- ══ VIEW: CONTROLE ══ -->
        <div v-if="activeNav === 'Controle'" class="controle-page">

          <!-- Seleção de sessão (some quando uma sessão está ativa) -->
          <template v-if="!ctrlSessao1 && !ctrlSessao2 && !ctrlSessao3">

            <div class="ctrl-header q-mb-xl">
              <div class="rp-eyebrow row items-center no-wrap q-mb-xs">
                <q-icon name="inventory_2" size="15px" class="q-mr-xs" style="color:#5ab82e" />
                <span>Selecione o tipo de serviço</span>
              </div>
              <h2 class="rp-title">Controle</h2>
            </div>

            <div class="ctrl-grid">

              <!-- Sessão 1: Constituição -->
              <button class="ctrl-card" @click="abrirNovaConstituicao()">
                <div class="ctrl-card-icon" style="background:rgba(90,184,46,0.12)">
                  <q-icon name="domain_add" size="30px" style="color:#5ab82e" />
                </div>
                <span class="ctrl-card-label">Processos</span>
                <span class="ctrl-card-desc">Abertura · Alteração · Transformação · Novas Empresas</span>
                <div class="ctrl-card-go">
                  Acessar <q-icon name="arrow_forward" size="15px" />
                </div>
              </button>

              <!-- Sessão 2: Baixa -->
              <button class="ctrl-card ctrl-card--baixa" @click="abrirNovaBaixa()">
                <div class="ctrl-card-icon" style="background:rgba(239,68,68,0.12)">
                  <q-icon name="domain_disabled" size="30px" style="color:#ef4444" />
                </div>
                <span class="ctrl-card-label">Baixa</span>
                <span class="ctrl-card-desc">Encerramento de empresa</span>
                <div class="ctrl-card-go ctrl-card-go--baixa">
                  Acessar <q-icon name="arrow_forward" size="15px" />
                </div>
              </button>

            </div>

            <!-- Consultar -->
            <div class="ctrl-consultar-wrap">
              <button class="ctrl-btn--consultar" @click="ctrlSessao3 = 'Consultar'">
                <q-icon name="manage_search" size="18px" />
                Consultar
              </button>
            </div>

          </template>

          <!-- Guia de etapas: Constituição -->
          <transition name="sec-fade">
            <div v-if="ctrlSessao1 === 'Constituição'" class="et-guia">

              <div class="row items-center no-wrap q-mb-lg" style="gap:16px">
                <button class="rp-btn-back" @click="ctrlSessao1 = null">
                  <q-icon name="arrow_back" size="16px" />
                  Controle
                </button>
                <div style="flex:1">
                  <div class="rp-eyebrow row items-center no-wrap q-mb-xs">
                    <q-icon name="inventory_2" size="15px" class="q-mr-xs" style="color:#5ab82e" />
                    <span>Abertura · Alteração · Transformação · Novas Empresas</span>
                  </div>
                  <h2 class="rp-title">Processos</h2>
                </div>
                <button class="rp-btn-importar-resumo" @click="abrirImportarResumo(false)">
                  <q-icon name="download_for_offline" size="15px" />
                  Importar Resumo
                </button>
                <button class="rp-btn-editar-resumo" @click="editarResumo">
                  <q-icon name="edit_note" size="15px" />
                  Editar Resumo
                </button>
                <button class="rp-btn-novo-proc" @click="dialogNovoProcesso = true">
                  <q-icon name="add_circle_outline" size="15px" />
                  Novo Processo
                </button>
              </div>

              <div class="et-guia-head">
                <div>
                  <div class="et-guia-title">Guia de Processos</div>
                  <div class="et-guia-sub">{{ etapasConcluidas }} de {{ etapas.length }} etapas concluídas</div>
                </div>
                <div class="et-guia-progress">
                  <div class="et-guia-track">
                    <div class="et-guia-fill" :style="{ width: progressoEtapas + '%' }" />
                  </div>
                  <span class="et-guia-pct">{{ progressoEtapas }}%</span>
                </div>
              </div>

              <!-- Painel fixo direito: Anotações + caixa Empresa/CNPJ/Protocolo num único container -->
              <Teleport to="body">
                <div class="et-painel-direito">
                  <!-- Anotações -->
                  <div class="notas-fixas" :class="{ 'notas-fixas--expandido': notasExpandido }" ref="notasPainelRef">
                    <div class="notas-fixas-header" @click="toggleNotas">
                      <q-icon name="sticky_note_2" size="15px" style="color:#f59e0b" />
                      <span class="notas-fixas-titulo">Anotações</span>
                      <button
                        v-if="notasExpandido && notasTexto.trim()"
                        class="notas-fixas-btn notas-fixas-btn--lixo"
                        title="Apagar anotações"
                        @click.stop="confirmarApagarNotas"
                      >
                        <q-icon name="delete_outline" size="14px" />
                      </button>
                      <q-icon :name="notasExpandido ? 'expand_more' : 'expand_less'" size="15px" style="color:rgba(255,255,255,0.4);margin-left:2px" />
                    </div>
                    <div v-if="notasExpandido" class="notas-fixas-body">
                      <pre class="notas-fixas-fixa">{{ NOTAS_FIXAS_TEXTO }}</pre>
                      <div class="notas-fixas-separador" />
                      <textarea
                        v-model="notasTexto"
                        class="notas-fixas-textarea"
                        placeholder="Anotações adicionais do processo..."
                        @input="salvarNotas"
                      />
                    </div>
                    <div v-if="notasExpandido" class="notas-fixas-resize-handle" @mousedown.prevent="iniciarResizeNotas" />
                  </div>

                  <!-- Caixa fixa com empresa, CNPJ e protocolo -->
                  <div
                    v-if="etapaValor('empresa') || cnpjResumoAtual || etapaValor('protocolo')"
                    class="et-info-fixa"
                  >
                    <div v-if="etapaValor('empresa')" class="et-info-fixa-item">
                      <q-icon name="business" size="13px" class="et-info-fixa-icon" />
                      <span class="et-info-fixa-label">Empresa</span>
                      <span class="et-info-fixa-valor">{{ etapaValor('empresa') }}</span>
                      <span class="et-info-fixa-copy" @click="copiarInfo('empresa')" title="Copiar">
                        <q-icon :name="copiado === 'empresa' ? 'check' : 'content_copy'" size="14px" :style="{ color: copiado === 'empresa' ? '#5ab82e' : 'rgba(255,255,255,0.6)' }" />
                      </span>
                    </div>
                    <div v-if="cnpjResumoAtual" class="et-info-fixa-item">
                      <q-icon name="badge" size="13px" class="et-info-fixa-icon" />
                      <span class="et-info-fixa-label">CNPJ</span>
                      <span class="et-info-fixa-valor">{{ cnpjResumoAtual }}</span>
                      <span class="et-info-fixa-copy" @click="copiarInfo('cnpj')" title="Copiar">
                        <q-icon :name="copiado === 'cnpj' ? 'check' : 'content_copy'" size="14px" :style="{ color: copiado === 'cnpj' ? '#5ab82e' : 'rgba(255,255,255,0.6)' }" />
                      </span>
                    </div>
                    <div v-if="etapaValor('protocolo')" class="et-info-fixa-item">
                      <q-icon name="tag" size="13px" class="et-info-fixa-icon" />
                      <span class="et-info-fixa-label">Protocolo</span>
                      <span class="et-info-fixa-valor">{{ etapaValor('protocolo') }}</span>
                      <span class="et-info-fixa-copy" @click="copiarInfo('protocolo')" title="Copiar">
                        <q-icon :name="copiado === 'protocolo' ? 'check' : 'content_copy'" size="14px" :style="{ color: copiado === 'protocolo' ? '#5ab82e' : 'rgba(255,255,255,0.6)' }" />
                      </span>
                    </div>
                  </div>
                </div>
              </Teleport>

              <div class="et-list">
                <div
                  v-for="(etapa, i) in etapas"
                  :key="etapa.key"
                  class="et-card"
                  :class="`et-card--${etapa.status}`"
                >
                  <div class="et-card-top">
                    <div class="et-num" :class="`et-num--${etapa.status}`">
                      <q-icon v-if="etapa.status === 'concluida'" name="check" size="15px" />
                      <q-icon v-else-if="etapa.status === 'nao_concluida'" name="close" size="15px" />
                      <span v-else>{{ i + 1 }}</span>
                    </div>
                    <div class="et-titulo-wrap">
                      <div class="et-titulo">{{ etapa.titulo }}</div>
                      <div v-if="etapa.status === 'concluida' && etapa.concluidaEm" class="et-concluida-em">
                        <q-icon name="check_circle" size="11px" />{{ etapa.concluidaEm }}
                      </div>
                    </div>
                    <div class="et-status-btns">
                      <button
                        class="et-st-btn et-st-btn--ok"
                        :class="{ 'et-st-active': etapa.status === 'concluida' }"
                        @click="setStatusEtapa(etapa, 'concluida')"
                        title="Concluída"
                      ><q-icon name="check" size="14px" /></button>
                      <button
                        class="et-st-btn et-st-btn--nao"
                        :class="{ 'et-st-active': etapa.status === 'nao_concluida' }"
                        @click="setStatusEtapa(etapa, 'nao_concluida')"
                        title="Não Concluída"
                      ><q-icon name="close" size="14px" /></button>
                      <button
                        class="et-st-btn et-st-btn--pend"
                        :class="{ 'et-st-active': etapa.status === 'pendente' }"
                        @click="setStatusEtapa(etapa, 'pendente')"
                        title="Pendente"
                      ><q-icon name="schedule" size="14px" /></button>
                    </div>
                  </div>

                  <!-- Campo da etapa -->
                  <div v-if="etapa.tipo !== 'ok'" class="et-campo">
                    <div v-if="etapa.tipo === 'toggle'" class="et-toggle-btns">
                      <button
                        v-for="op in etapa.opcoes"
                        :key="op"
                        class="et-toggle-btn"
                        :class="{ 'et-toggle-btn--ativo': etapa.valor === op }"
                        @click="etapa.valor = etapa.valor === op ? '' : op; salvarEtapas()"
                      >{{ op }}</button>
                    </div>
                    <!-- Processo: lista de itens (mesmo tipo pode repetir) -->
                    <div v-else-if="etapa.tipo === 'select' && etapa.key === 'processo'" class="et-proc-multi">
                      <div v-for="(item, idx) in (etapa.procItens || [])" :key="idx" class="et-proc-item-row">
                        <select v-model="item.tipo" class="et-proc-tipo-sel" @change="computarValorProcesso(etapa); salvarEtapas()">
                          <option value="" disabled>Tipo...</option>
                          <option v-for="op in etapa.opcoes" :key="op" :value="op">{{ op }}</option>
                        </select>
                        <input
                          :value="item.desc"
                          class="et-proc-desc"
                          placeholder="O que foi feito..."
                          style="text-transform:uppercase; flex:1"
                          @input="item.desc = $event.target.value.toUpperCase(); computarValorProcesso(etapa); salvarEtapas()"
                        />
                        <button class="et-proc-del" @click="removerProcessoItem(etapa, idx)" title="Remover">
                          <q-icon name="close" size="13px" />
                        </button>
                      </div>
                      <button class="et-proc-add" @click="adicionarProcessoItem(etapa)">
                        <q-icon name="add" size="14px" /> Adicionar processo
                      </button>
                      <button type="button" class="et-proc-se-toggle" @click="procSaiEntraAberto = !procSaiEntraAberto">
                        <q-icon :name="procSaiEntraAberto ? 'expand_less' : 'expand_more'" size="16px" />
                        Quem sai / Quem entra
                        <span v-if="!procSaiEntraAberto && contagemSaiEntra(etapa)" class="et-proc-se-badge">{{ contagemSaiEntra(etapa) }}</span>
                      </button>
                      <div v-show="procSaiEntraAberto" class="et-proc-sai-entra">
                        <div v-for="(item, si) in (etapa.saiItens || [])" :key="'sai'+si" class="et-proc-se-row">
                          <span class="et-proc-se-label">SAI:</span>
                          <input :value="item.nome || ''" class="et-proc-se-input" placeholder="Nome de quem sai..." style="text-transform:uppercase" @input="item.nome = $event.target.value.toUpperCase(); salvarEtapas()" />
                          <button class="et-proc-del" @click="etapa.saiItens.splice(si,1); salvarEtapas()" title="Remover"><q-icon name="close" size="13px" /></button>
                        </div>
                        <button class="et-proc-se-add" @click="(etapa.saiItens = etapa.saiItens||[]).push({nome:''}); salvarEtapas()">
                          <q-icon name="add" size="13px" /> Quem sai
                        </button>
                        <div v-for="(item, ei) in (etapa.entraItens || [])" :key="'entra'+ei" class="et-proc-se-row">
                          <span class="et-proc-se-label">ENTRA:</span>
                          <input :value="item.nome || ''" class="et-proc-se-input" placeholder="Nome de quem entra..." style="text-transform:uppercase" @input="item.nome = $event.target.value.toUpperCase(); salvarEtapas()" />
                          <button class="et-proc-del" @click="etapa.entraItens.splice(ei,1); salvarEtapas()" title="Remover"><q-icon name="close" size="13px" /></button>
                        </div>
                        <button class="et-proc-se-add" @click="(etapa.entraItens = etapa.entraItens||[]).push({nome:''}); salvarEtapas()">
                          <q-icon name="add" size="13px" /> Quem entra
                        </button>
                      </div>
                      <div v-if="etapa.valor" class="et-proc-preview">
                        <q-icon name="edit_note" size="13px" />{{ etapa.valor }}
                      </div>
                    </div>
                    <select
                      v-else-if="etapa.tipo === 'select'"
                      v-model="etapa.valor"
                      class="et-select"
                      @change="salvarEtapas"
                    >
                      <option value="" disabled>Selecione...</option>
                      <option v-for="op in etapa.opcoes" :key="op" :value="op">{{ op }}</option>
                    </select>
                    <div v-else-if="etapa.tipo === 'texto' && etapa.key === 'empresa'" class="et-autocomplete">
                      <input
                        v-model="etapa.valor"
                        class="et-input"
                        :placeholder="etapa.placeholder"
                        autocomplete="off"
                        @input="filtrarSugestoes(etapa.valor)"
                        @focus="filtrarSugestoes(etapa.valor)"
                        @blur="fecharSugestoes"
                        @change="salvarEtapas"
                      />
                      <div v-if="sugestoesFiltradas.length && mostrarSugestoes" class="et-sugest-list">
                        <button
                          v-for="s in sugestoesFiltradas"
                          :key="s"
                          class="et-sugest-item"
                          @mousedown.prevent="selecionarSugestao(etapa, s)"
                        >
                          <q-icon name="business" size="13px" class="et-sugest-icon" />
                          {{ s }}
                        </button>
                      </div>
                    </div>
                    <div v-else-if="etapa.tipo === 'texto' && etapa.key === 'localizacao'" class="et-autocomplete">
                      <input
                        v-model="etapa.valor"
                        class="et-input"
                        :placeholder="etapa.placeholder"
                        autocomplete="off"
                        @input="filtrarMunicipios(etapa.valor)"
                        @focus="carregarMunicipios(); filtrarMunicipios(etapa.valor)"
                        @blur="fecharMunicipios"
                        @change="salvarEtapas"
                      />
                      <div v-if="municipiosFiltrados.length && mostrarMunicipios" class="et-sugest-list">
                        <button
                          v-for="m in municipiosFiltrados"
                          :key="m"
                          class="et-sugest-item"
                          @mousedown.prevent="selecionarMunicipio(etapa, m, salvarEtapas)"
                        >
                          <q-icon name="location_on" size="13px" class="et-sugest-icon" />
                          {{ m }}
                        </button>
                      </div>
                    </div>
                    <div v-else-if="etapa.tipo === 'texto' && etapa.key === 'nfse_senha'" class="et-nfse-wrap">
                      <div class="et-nfse-login">
                        <q-icon name="badge" size="13px" />
                        Login: <strong>{{ cnpjResumoAtual || 'CNPJ não preenchido no Resumo' }}</strong>
                      </div>
                      <input
                        v-model="etapa.valor"
                        class="et-input"
                        :placeholder="etapa.placeholder"
                        @change="salvarEtapas"
                      />
                    </div>
                    <input
                      v-else-if="etapa.tipo === 'texto'"
                      v-model="etapa.valor"
                      class="et-input"
                      :placeholder="etapa.placeholder"
                      @change="salvarEtapas"
                    />
                    <div v-else-if="etapa.tipo === 'carimbo'" class="et-carimbo" :class="{ 'et-carimbo--vazio': !etapa.valor }">
                      <q-icon :name="etapa.valor ? 'verified' : 'pending'" size="16px" />
                      <span>{{ etapa.valor || 'Gerado automaticamente ao concluir' }}</span>
                    </div>
                    <input
                      v-else-if="etapa.tipo === 'senha'"
                      v-model="etapa.valor"
                      type="password"
                      class="et-input"
                      :placeholder="etapa.placeholder"
                      @change="salvarEtapas"
                    />
                    <input
                      v-else-if="etapa.tipo === 'data'"
                      v-model="etapa.valor"
                      type="date"
                      class="et-input"
                      @change="salvarEtapas"
                    />
                    <div v-else-if="etapa.tipo === 'docs'" class="bx-docs-lista">
                      <div v-for="item in etapa.itens" :key="item" class="bx-doc-item">
                        <span class="bx-doc-nome">{{ item }}</span>
                        <div class="bx-doc-btns">
                          <button
                            class="bx-doc-btn bx-doc-btn--ok"
                            :class="{ 'et-st-active': etapa.statusItens[item] === 'ok' }"
                            @click="setStatusItemConst(etapa, item, 'ok')"
                            title="OK"
                          ><q-icon name="check" size="12px" /></button>
                          <button
                            class="bx-doc-btn bx-doc-btn--falta"
                            :class="{ 'et-st-active': etapa.statusItens[item] === 'falta' }"
                            @click="setStatusItemConst(etapa, item, 'falta')"
                            title="Falta"
                          ><q-icon name="close" size="12px" /></button>
                        </div>
                      </div>
                    </div>
                  </div>

                  <!-- Anexos (apenas etapa contrato) -->
                  <div v-if="etapa.key === 'contrato'" class="et-anexos">
                    <div class="et-anx-titulo" @click="anexosExpandido = !anexosExpandido" style="cursor:pointer;user-select:none">
                      <q-icon name="attach_file" size="14px" />
                      Documentos anexados
                      <span class="et-anx-contador" v-if="totalAnexos > 0">({{ totalAnexos }})</span>
                      <q-icon
                        :name="anexosExpandido ? 'expand_less' : 'expand_more'"
                        size="16px"
                        style="margin-left:auto"
                      />
                    </div>
                    <div v-if="anexosExpandido" class="et-anx-cats">
                      <div v-for="cat in categoriasDocs" :key="cat.key" class="et-anx-cat">
                        <div class="et-anx-cat-head">
                          <span class="et-anx-cat-label">{{ cat.label }}</span>
                          <button v-if="cat.key !== 'outros'" class="et-anx-add-btn" @click="abrirAnexo(cat.key)" :title="'Anexar ' + cat.label" :disabled="uploadAndo">
                            <q-spinner v-if="uploadAndo && catAnexoAtiva === cat.key" size="13px" />
                            <q-icon v-else name="add" size="13px" />
                          </button>
                        </div>
                        <div v-if="docsAnexados[cat.key] && docsAnexados[cat.key].length" class="et-anx-files">
                          <div v-for="arq in docsAnexados[cat.key]" :key="arq.id" class="et-anx-file">
                            <q-icon :name="iconeTipoArquivo(arq.tipo)" size="13px" class="et-anx-file-icon" />
                            <span class="et-anx-file-nome" @click="verDoc(arq)" :title="arq.nome" style="cursor:pointer">{{ arq.nome }}</span>
                            <span class="et-anx-file-size">{{ formatarTamanho(arq.tamanho) }}</span>
                            <button class="et-anx-del-btn" @click="removerAnexo(cat.key, arq.id)" title="Remover">
                              <q-icon name="close" size="11px" />
                            </button>
                          </div>
                        </div>
                        <div v-else class="et-anx-empty">Nenhum arquivo</div>

                        <!-- OUTROS: linha para adicionar documentos com nome personalizado -->
                        <div v-if="cat.key === 'outros'" class="et-arquiv-outros-row">
                          <input
                            v-model="outroNomeConstTemp"
                            class="et-arquiv-outros-input"
                            placeholder="Nome do documento (ex: Certidão de Débitos)..."
                            @keyup.enter="outroNomeConstTemp.trim() && abrirAnexo('outros')"
                          />
                          <button
                            class="et-arquiv-upload-btn"
                            :class="{ 'et-arquiv-upload-btn--disabled': !outroNomeConstTemp.trim() || uploadAndo }"
                            :disabled="!outroNomeConstTemp.trim() || uploadAndo"
                            @click="abrirAnexo('outros')"
                          >
                            <q-spinner v-if="uploadAndo && catAnexoAtiva === 'outros'" size="13px" />
                            <q-icon v-else name="upload" size="13px" /> Anexar
                          </button>
                        </div>
                      </div>
                    </div>
                    <input
                      ref="inputAnexoRef"
                      type="file"
                      multiple
                      accept=".pdf,.jpg,.jpeg,.png,.docx,.doc,.xlsx"
                      style="display:none"
                      @change="onAnexoSelecionado"
                    />
                  </div>

                  <!-- Sub-itens: Ativar no Estado -->
                  <div v-if="etapa.key === 'estado' && etapa.valor === 'OK'" class="et-estado-subs">
                    <div class="et-sub-titulo">
                      <q-icon name="folder_open" size="13px" />
                      Documentos do Estado
                    </div>
                    <div v-for="sub in etapa.subItens" :key="sub.key" class="et-sub-item">
                      <div class="et-sub-head">
                        <span class="et-sub-label">{{ sub.label }}</span>
                        <div class="et-sub-acoes">
                          <button
                            class="et-sub-btn et-sub-sim"
                            :class="{ 'et-sub-btn--ativo': (etapa.subStatus[sub.key] || {}).status === 'sim' }"
                            @click="setSubStatus(etapa, sub.key, 'sim')"
                          >SIM</button>
                          <button
                            class="et-sub-btn et-sub-nao"
                            :class="{ 'et-sub-btn--ativo-nao': (etapa.subStatus[sub.key] || {}).status === 'nao' }"
                            @click="setSubStatus(etapa, sub.key, 'nao')"
                          >NÃO</button>
                          <button
                            class="et-sub-btn et-sub-arq"
                            @click="abrirSubAnexo(sub.key)"
                            title="Inserir arquivo"
                          ><q-icon name="attach_file" size="12px" /> Arquivo</button>
                        </div>
                      </div>
                      <!-- Arquivos do sub-item -->
                      <div v-if="subDocs[sub.key] && subDocs[sub.key].length" class="et-sub-files">
                        <div v-for="arq in subDocs[sub.key]" :key="arq.id" class="et-sub-file">
                          <q-icon :name="iconeTipoArquivo(arq.tipo)" size="11px" class="et-anx-file-icon" />
                          <span class="et-sub-file-nome" @click="abrirArquivo(arq)">{{ arq.nome }}</span>
                          <span class="et-anx-file-size">{{ formatarTamanho(arq.tamanho) }}</span>
                          <button class="et-anx-del-btn" @click="removerSubDoc(sub.key, arq.id)"><q-icon name="close" size="11px" /></button>
                        </div>
                      </div>
                      <!-- Campo protocolo (somente CRC) -->
                      <input
                        v-if="sub.temProtocolo"
                        v-model="etapa.subStatus[sub.key].protocolo"
                        class="et-input et-sub-proto"
                        placeholder="Número do protocolo"
                        @change="salvarEtapas"
                      />
                    </div>
                    <input
                      ref="inputSubAnexoRef"
                      type="file"
                      multiple
                      accept=".pdf,.jpg,.jpeg,.png,.docx,.doc"
                      style="display:none"
                      @change="onSubAnexoSelecionado"
                    />
                  </div>

                  <div class="et-obs">
                    <template v-if="etapa.key === 'processo'">
                      <div v-if="etapa.obs" class="et-obs-pulled">
                        <q-icon name="edit_note" size="14px" class="et-obs-icon" style="flex-shrink:0" />
                        <span class="et-obs-pulled-text">{{ etapa.obs }}</span>
                        <button class="et-obs-clear-btn" @click="etapa.obs = ''; salvarEtapas()" title="Limpar">
                          <q-icon name="close" size="13px" />
                        </button>
                      </div>
                      <button v-else class="et-obs-pull-btn" @click="abrirImportarResumo(true)" title="Importar observação e dados do Resumo de um processo">
                        <q-icon name="download_for_offline" size="14px" />
                        Puxar Observação e Resumo
                      </button>
                    </template>
                    <template v-else>
                      <q-icon name="edit_note" size="16px" class="et-obs-icon" />
                      <input
                        v-model="etapa.obs"
                        class="et-obs-input"
                        placeholder="Observação..."
                        @change="salvarEtapas"
                      />
                    </template>
                  </div>
                </div>
              </div>

              <!-- Botões de ação -->
              <div class="et-concluir-wrap">
                <button class="et-concluir-btn--depois" @click="concluirDepois" :disabled="gerandoRelatorio">
                  <q-icon name="schedule" size="18px" />
                  Concluir Depois
                </button>
                <button class="et-concluir-btn--relatorio" @click="gerarRelatorio" :disabled="gerandoRelatorio">
                  <q-icon :name="gerandoRelatorio ? 'hourglass_empty' : 'download'" size="18px" />
                  {{ gerandoRelatorio ? 'Gerando...' : 'Gerar Relatório' }}
                </button>
                <button class="et-concluir-btn" @click="concluirProcesso" :disabled="gerandoRelatorio">
                  <q-icon name="check_circle" size="18px" />
                  Concluir
                </button>
              </div>

              <!-- Histórico de conclusões -->
              <div v-if="historico.length" class="hist-wrap">
                <div class="hist-header" @click="historicoExpandido = !historicoExpandido">
                  <div class="hist-header-left">
                    <q-icon name="history" size="16px" />
                    <span>Histórico</span>
                    <span class="hist-badge">{{ historico.length }}</span>
                  </div>
                  <q-icon :name="historicoExpandido ? 'expand_less' : 'expand_more'" size="16px" />
                </div>
                <div v-if="historicoExpandido" class="hist-list">
                  <div v-for="h in historico" :key="h.id" class="hist-item">
                    <div class="hist-item-main">
                      <div class="hist-empresa">{{ nomeHistorico(h) || '—' }}</div>
                      <div class="hist-meta">
                        <span v-if="localizacaoHistorico(h)" class="hist-local">
                          <q-icon name="place" size="11px" /> {{ localizacaoHistorico(h) }}
                        </span>
                        <span v-if="h.protocolo && h.protocolo !== '—'" class="hist-protocolo">
                          <q-icon name="tag" size="11px" /> {{ h.protocolo }}
                        </span>
                      </div>
                    </div>
                    <div class="hist-item-right">
                      <span class="hist-data">{{ h.data }} {{ h.hora }}</span>
                      <button class="hist-del-btn" @click.stop="removerHistorico(h.id)" title="Remover">
                        <q-icon name="close" size="11px" />
                      </button>
                    </div>
                  </div>
                </div>
              </div>

            </div>
          </transition>

          <!-- Sessão: Baixa -->
          <transition name="sec-fade">
            <div v-if="ctrlSessao2 === 'Baixa'" class="et-guia">

              <div class="row items-center no-wrap q-mb-lg" style="gap:16px">
                <button class="rp-btn-back" @click="ctrlSessao2 = null">
                  <q-icon name="arrow_back" size="16px" />
                  Controle
                </button>
                <div style="flex:1">
                  <div class="rp-eyebrow row items-center no-wrap q-mb-xs">
                    <q-icon name="inventory_2" size="15px" class="q-mr-xs" style="color:#ef4444" />
                    <span>Encerramento de empresa</span>
                  </div>
                  <h2 class="rp-title">Baixa</h2>
                </div>
                <button class="rp-btn-importar-resumo" @click="abrirImportarResumo(false)">
                  <q-icon name="download_for_offline" size="15px" />
                  Importar Resumo
                </button>
                <button class="rp-btn-editar-resumo" @click="editarResumo">
                  <q-icon name="edit_note" size="15px" />
                  Editar Resumo
                </button>
              </div>

              <!-- Barra de progresso -->
              <div class="et-guia-head">
                <div>
                  <div class="et-guia-title">Guia de Baixa</div>
                  <div class="et-guia-sub">{{ etapasBaixaConcluidas }} de {{ etapasBaixa.length }} etapas concluídas</div>
                </div>
                <div class="et-guia-progress">
                  <div class="et-guia-track">
                    <div class="et-guia-fill et-guia-fill--baixa" :style="{ width: progressoBaixa + '%' }" />
                  </div>
                  <span class="et-guia-pct">{{ progressoBaixa }}%</span>
                </div>
              </div>

              <!-- Lista de etapas -->
              <div class="et-list">
                <div
                  v-for="(etapa, i) in etapasBaixa"
                  :key="etapa.key"
                  class="et-card"
                  :class="`et-card--${etapa.status}`"
                >
                  <div class="et-card-top">
                    <div class="et-num" :class="`et-num--${etapa.status}`">
                      <q-icon v-if="etapa.status === 'concluida'"    name="check" size="15px" />
                      <q-icon v-else-if="etapa.status === 'nao_concluida'" name="close" size="15px" />
                      <span v-else>{{ i + 1 }}</span>
                    </div>
                    <div class="et-titulo-wrap">
                      <div class="et-titulo">{{ etapa.titulo }}</div>
                      <div v-if="etapa.status === 'concluida' && etapa.concluidaEm" class="et-concluida-em">
                        <q-icon name="check_circle" size="11px" />{{ etapa.concluidaEm }}
                      </div>
                    </div>
                    <div class="et-status-btns">
                      <button class="et-st-btn et-st-btn--ok"   :class="{ 'et-st-active': etapa.status === 'concluida' }"    @click="setStatusEtapaBaixa(etapa, 'concluida')"    title="Concluída"><q-icon name="check"    size="14px" /></button>
                      <button class="et-st-btn et-st-btn--nao"  :class="{ 'et-st-active': etapa.status === 'nao_concluida' }" @click="setStatusEtapaBaixa(etapa, 'nao_concluida')" title="Não Concluída"><q-icon name="close"  size="14px" /></button>
                      <button class="et-st-btn et-st-btn--pend" :class="{ 'et-st-active': etapa.status === 'pendente' }"      @click="setStatusEtapaBaixa(etapa, 'pendente')"       title="Pendente"><q-icon name="schedule" size="14px" /></button>
                    </div>
                  </div>

                  <!-- Campo da etapa -->
                  <div v-if="etapa.tipo !== 'ok'" class="et-campo">

                    <!-- Toggle (CONC/NÃO, GOV/Cert) -->
                    <div v-if="etapa.tipo === 'toggle'" class="et-toggle-btns">
                      <button
                        v-for="op in etapa.opcoes" :key="op"
                        class="et-toggle-btn"
                        :class="{ 'et-toggle-btn--ativo': etapa.valor === op }"
                        @click="etapa.valor = etapa.valor === op ? '' : op; salvarEtapasBaixa()"
                      >{{ op }}</button>
                    </div>

                    <!-- Processo: lista de itens (Baixa) -->
                    <div v-else-if="etapa.tipo === 'select' && etapa.key === 'processo'" class="et-proc-multi">
                      <div v-for="(item, idx) in (etapa.procItens || [])" :key="idx" class="et-proc-item-row">
                        <select v-model="item.tipo" class="et-proc-tipo-sel" @change="computarValorProcesso(etapa); salvarEtapasBaixa()">
                          <option value="" disabled>Tipo...</option>
                          <option v-for="op in etapa.opcoes" :key="op" :value="op">{{ op }}</option>
                        </select>
                        <input
                          :value="item.desc"
                          class="et-proc-desc"
                          placeholder="O que foi feito..."
                          style="text-transform:uppercase; flex:1"
                          @input="item.desc = $event.target.value.toUpperCase(); computarValorProcesso(etapa); salvarEtapasBaixa()"
                        />
                        <button class="et-proc-del" @click="removerProcessoItemBaixa(etapa, idx)" title="Remover">
                          <q-icon name="close" size="13px" />
                        </button>
                      </div>
                      <button class="et-proc-add" @click="adicionarProcessoItemBaixa(etapa)">
                        <q-icon name="add" size="14px" /> Adicionar processo
                      </button>
                      <button type="button" class="et-proc-se-toggle" @click="procSaiEntraAberto = !procSaiEntraAberto">
                        <q-icon :name="procSaiEntraAberto ? 'expand_less' : 'expand_more'" size="16px" />
                        Quem sai / Quem entra
                        <span v-if="!procSaiEntraAberto && contagemSaiEntra(etapa)" class="et-proc-se-badge">{{ contagemSaiEntra(etapa) }}</span>
                      </button>
                      <div v-show="procSaiEntraAberto" class="et-proc-sai-entra">
                        <div v-for="(item, si) in (etapa.saiItens || [])" :key="'sai'+si" class="et-proc-se-row">
                          <span class="et-proc-se-label">SAI:</span>
                          <input :value="item.nome || ''" class="et-proc-se-input" placeholder="Nome de quem sai..." style="text-transform:uppercase" @input="item.nome = $event.target.value.toUpperCase(); salvarEtapasBaixa()" />
                          <button class="et-proc-del" @click="etapa.saiItens.splice(si,1); salvarEtapasBaixa()" title="Remover"><q-icon name="close" size="13px" /></button>
                        </div>
                        <button class="et-proc-se-add" @click="(etapa.saiItens = etapa.saiItens||[]).push({nome:''}); salvarEtapasBaixa()">
                          <q-icon name="add" size="13px" /> Quem sai
                        </button>
                        <div v-for="(item, ei) in (etapa.entraItens || [])" :key="'entra'+ei" class="et-proc-se-row">
                          <span class="et-proc-se-label">ENTRA:</span>
                          <input :value="item.nome || ''" class="et-proc-se-input" placeholder="Nome de quem entra..." style="text-transform:uppercase" @input="item.nome = $event.target.value.toUpperCase(); salvarEtapasBaixa()" />
                          <button class="et-proc-del" @click="etapa.entraItens.splice(ei,1); salvarEtapasBaixa()" title="Remover"><q-icon name="close" size="13px" /></button>
                        </div>
                        <button class="et-proc-se-add" @click="(etapa.entraItens = etapa.entraItens||[]).push({nome:''}); salvarEtapasBaixa()">
                          <q-icon name="add" size="13px" /> Quem entra
                        </button>
                      </div>
                      <div v-if="etapa.valor" class="et-proc-preview">
                        <q-icon name="edit_note" size="13px" />{{ etapa.valor }}
                      </div>
                    </div>

                    <!-- Select -->
                    <select v-else-if="etapa.tipo === 'select'" v-model="etapa.valor" class="et-select" @change="salvarEtapasBaixa">
                      <option value="" disabled>Selecione...</option>
                      <option v-for="op in etapa.opcoes" :key="op" :value="op">{{ op }}</option>
                    </select>

                    <!-- Texto (empresa com autocomplete) -->
                    <div v-else-if="etapa.tipo === 'texto' && etapa.key === 'empresa'" class="et-autocomplete">
                      <input
                        v-model="etapa.valor"
                        class="et-input"
                        :placeholder="etapa.placeholder"
                        autocomplete="off"
                        @input="filtrarSugestoes(etapa.valor)"
                        @focus="filtrarSugestoes(etapa.valor)"
                        @blur="fecharSugestoes"
                        @change="salvarEtapasBaixa"
                      />
                      <div v-if="sugestoesFiltradas.length && mostrarSugestoes" class="et-sugest-list">
                        <button
                          v-for="s in sugestoesFiltradas"
                          :key="s"
                          class="et-sugest-item"
                          @mousedown.prevent="selecionarSugestao(etapa, s); salvarEtapasBaixa()"
                        >
                          <q-icon name="business" size="13px" class="et-sugest-icon" />
                          {{ s }}
                        </button>
                      </div>
                    </div>

                    <!-- Texto (localização com autocomplete de municípios) -->
                    <div v-else-if="etapa.tipo === 'texto' && etapa.key === 'localizacao'" class="et-autocomplete">
                      <input
                        v-model="etapa.valor"
                        class="et-input"
                        :placeholder="etapa.placeholder"
                        autocomplete="off"
                        @input="filtrarMunicipios(etapa.valor)"
                        @focus="carregarMunicipios(); filtrarMunicipios(etapa.valor)"
                        @blur="fecharMunicipios"
                        @change="salvarEtapasBaixa"
                      />
                      <div v-if="municipiosFiltrados.length && mostrarMunicipios" class="et-sugest-list">
                        <button
                          v-for="m in municipiosFiltrados"
                          :key="m"
                          class="et-sugest-item"
                          @mousedown.prevent="selecionarMunicipio(etapa, m, salvarEtapasBaixa)"
                        >
                          <q-icon name="location_on" size="13px" class="et-sugest-icon" />
                          {{ m }}
                        </button>
                      </div>
                    </div>

                    <!-- Texto simples -->
                    <input
                      v-else-if="etapa.tipo === 'texto'"
                      v-model="etapa.valor"
                      class="et-input"
                      :placeholder="etapa.placeholder"
                      @change="salvarEtapasBaixa"
                    />

                    <!-- Data -->
                    <input
                      v-else-if="etapa.tipo === 'data'"
                      v-model="etapa.valor"
                      type="date"
                      class="et-input"
                      @change="salvarEtapasBaixa"
                    />

                    <!-- Arquivamento de Informações — dropdown com upload por item -->
                    <div v-else-if="etapa.tipo === 'checklist'" class="et-arquiv">
                      <!-- Cabeçalho colapsável da lista -->
                      <button class="et-arquiv-lista-toggle" @click="arquivListaExpandida = !arquivListaExpandida">
                        <q-icon name="folder_open" size="14px" />
                        <span>Documentos para arquivar</span>
                        <span v-if="Object.values(docsArquivamentoBaixa).some(a => a?.length)" class="et-arquiv-badge" style="margin-left:4px">
                          {{ Object.values(docsArquivamentoBaixa).reduce((s,a)=>s+(a?.length||0),0) }}
                        </span>
                        <q-icon :name="arquivListaExpandida ? 'expand_less' : 'expand_more'" size="14px" style="margin-left:auto" />
                      </button>

                      <!-- Lista de itens — só visível quando expandida -->
                      <template v-if="arquivListaExpandida">
                      <div v-for="item in etapa.itens" :key="item" class="et-arquiv-item" :class="{ 'et-arquiv-item--hasfiles': docsArquivamentoBaixa[item]?.length }">
                        <div class="et-arquiv-head">
                          <div class="et-arquiv-dot" :class="{ 'et-arquiv-dot--done': docsArquivamentoBaixa[item]?.length }"></div>
                          <span class="et-arquiv-label">{{ item }}</span>
                          <span v-if="docsArquivamentoBaixa[item]?.length" class="et-arquiv-badge">{{ docsArquivamentoBaixa[item].length }}</span>
                          <button class="et-arquiv-toggle-btn" :class="{ 'et-arquiv-toggle-btn--open': arquivAberto[item] }" @click="toggleArquiv(item)">
                            Arquivos <q-icon :name="arquivAberto[item] ? 'expand_less' : 'expand_more'" size="13px" />
                          </button>
                        </div>
                        <div v-if="arquivAberto[item]" class="et-arquiv-body">
                          <!-- Lista de arquivos já anexados -->
                          <div v-if="docsArquivamentoBaixa[item]?.length" class="et-anx-files">
                            <div v-for="arq in docsArquivamentoBaixa[item]" :key="arq.id" class="et-anx-file">
                              <q-icon :name="iconeTipoArquivo(arq.tipo)" size="13px" class="et-anx-file-icon" />
                              <span class="et-anx-file-nome" @click="verDoc(arq)" :title="arq.nome">{{ arq.nome }}</span>
                              <span class="et-anx-file-size">{{ formatarTamanho(arq.tamanho) }}</span>
                              <button class="et-anx-del-btn" @click="removerArquivamento(item, arq.id)"><q-icon name="close" size="11px" /></button>
                            </div>
                          </div>
                          <div v-else class="et-anx-empty">Nenhum arquivo anexado</div>

                          <!-- Campo de nome personalizado (somente OUTROS) -->
                          <div v-if="item === 'OUTROS'" class="et-arquiv-outros-row">
                            <input
                              v-model="outroNomeTemp"
                              class="et-arquiv-outros-input"
                              placeholder="Nome do documento (ex: Certidão de Débitos)..."
                            />
                            <button
                              class="et-arquiv-upload-btn"
                              :class="{ 'et-arquiv-upload-btn--disabled': !outroNomeTemp.trim() }"
                              :disabled="!outroNomeTemp.trim()"
                              @click="abrirArquivamento(item)"
                            >
                              <q-icon name="upload" size="13px" /> Anexar
                            </button>
                          </div>
                          <button v-else class="et-arquiv-upload-btn" @click="abrirArquivamento(item)">
                            <q-icon name="upload" size="13px" /> Anexar arquivo
                          </button>
                        </div>
                      </div>
                      </template><!-- fim v-if arquivListaExpandida -->

                      <input
                        ref="inputArquivRef"
                        type="file" multiple
                        accept=".pdf,.jpg,.jpeg,.png,.docx,.doc,.xlsx"
                        style="display:none"
                        @change="onArquivamentoSelecionado"
                      />
                    </div>

                  </div>

                  <!-- Bloco especial: e-mails de envio -->
                  <div v-if="etapa.key === 'envio_email'" class="et-emails">
                    <div v-for="dest in emailsBaixa" :key="dest.email" class="et-email-item">
                      <q-icon name="mail" size="13px" class="et-email-icon" />
                      <div class="et-email-info">
                        <span class="et-email-nome">{{ dest.nome }}</span>
                        <span class="et-email-addr">{{ dest.email }}</span>
                      </div>
                      <button class="et-email-copy" @click="copiarTexto(dest.email, dest.nome)" title="Copiar e-mail">
                        <q-icon name="content_copy" size="12px" />
                      </button>
                    </div>
                  </div>

                  <!-- Anexos (etapa contrato da Baixa) -->
                  <div v-if="etapa.key === 'contrato'" class="et-anexos">
                    <div class="et-anx-titulo" @click="anexosBaixaExpandido = !anexosBaixaExpandido" style="cursor:pointer;user-select:none">
                      <q-icon name="attach_file" size="14px" />
                      Documentos anexados
                      <span class="et-anx-contador" v-if="totalAnexosBaixa > 0">({{ totalAnexosBaixa }})</span>
                      <q-icon :name="anexosBaixaExpandido ? 'expand_less' : 'expand_more'" size="16px" style="margin-left:auto" />
                    </div>
                    <div v-if="anexosBaixaExpandido" class="et-anx-cats">
                      <div v-for="cat in categoriasBaixaDocs" :key="cat.key" class="et-anx-cat">
                        <div class="et-anx-cat-head">
                          <span class="et-anx-cat-label">{{ cat.label }}</span>
                          <button class="et-anx-add-btn" @click="abrirAnexoBaixa(cat.key)" :disabled="uploadAndoBaixa">
                            <q-spinner v-if="uploadAndoBaixa && catAnexoBaixaAtiva === cat.key" size="13px" />
                            <q-icon v-else name="add" size="13px" />
                          </button>
                        </div>
                        <div v-if="docsAnexadosBaixa[cat.key] && docsAnexadosBaixa[cat.key].length" class="et-anx-files">
                          <div v-for="arq in docsAnexadosBaixa[cat.key]" :key="arq.id" class="et-anx-file">
                            <q-icon :name="iconeTipoArquivo(arq.tipo)" size="13px" class="et-anx-file-icon" />
                            <span class="et-anx-file-nome" @click="verDoc(arq)" :title="arq.nome" style="cursor:pointer">{{ arq.nome }}</span>
                            <span class="et-anx-file-size">{{ formatarTamanho(arq.tamanho) }}</span>
                            <button class="et-anx-del-btn" @click="removerAnexoBaixa(cat.key, arq.id)"><q-icon name="close" size="11px" /></button>
                          </div>
                        </div>
                        <div v-else class="et-anx-empty">Nenhum arquivo</div>
                      </div>
                    </div>
                    <input
                      ref="inputAnexoBaixaRef"
                      type="file" multiple
                      accept=".pdf,.jpg,.jpeg,.png,.docx,.doc,.xlsx"
                      style="display:none"
                      @change="onAnexoBaixaSelecionado"
                    />
                  </div>

                  <!-- Observação -->
                  <div class="et-obs">
                    <q-icon name="edit_note" size="16px" class="et-obs-icon" />
                    <input v-model="etapa.obs" class="et-obs-input" placeholder="Observação..." @change="salvarEtapasBaixa" />
                  </div>
                </div>
              </div>

              <!-- Botões de ação -->
              <div class="et-concluir-wrap">
                <button class="et-concluir-btn--depois" @click="concluirDepoisBaixa" :disabled="gerandoRelatorioBaixa">
                  <q-icon name="schedule" size="18px" />
                  Concluir Depois
                </button>
                <button class="et-concluir-btn--relatorio" @click="gerarRelatorioBaixa" :disabled="gerandoRelatorioBaixa">
                  <q-icon :name="gerandoRelatorioBaixa ? 'hourglass_empty' : 'download'" size="18px" />
                  {{ gerandoRelatorioBaixa ? 'Gerando...' : 'Gerar Relatório' }}
                </button>
                <button class="et-concluir-btn" @click="concluirBaixa" :disabled="gerandoRelatorioBaixa">
                  <q-icon name="check_circle" size="18px" />
                  Concluir
                </button>
              </div>

            </div>
          </transition>

          <!-- Sessão: Consultar -->
          <transition name="sec-fade">
            <div v-if="ctrlSessao3 === 'Consultar'" class="cons-page">

              <div class="row items-center no-wrap q-mb-lg" style="gap:16px">
                <button class="rp-btn-back" @click="ctrlSessao3 = null">
                  <q-icon name="arrow_back" size="16px" />
                  Controle
                </button>
                <div>
                  <div class="rp-eyebrow row items-center no-wrap q-mb-xs">
                    <q-icon name="manage_search" size="15px" class="q-mr-xs" style="color:#3b82f6" />
                    <span>Verificação de processos</span>
                  </div>
                  <h2 class="rp-title">Consultar</h2>
                </div>
              </div>

              <!-- barra de busca -->
              <div class="cons-search-row q-mb-md">
                <div class="cons-search-wrap">
                  <q-icon name="search" size="18px" class="cons-search-icon" />
                  <input
                    v-model="consultarBusca"
                    class="cons-search-input"
                    placeholder="Buscar por empresa, sócio, quadro societário, protocolo ou localização..."
                  />
                  <button v-if="consultarBusca" class="cons-search-clear" @click="consultarBusca = ''">
                    <q-icon name="close" size="16px" />
                  </button>
                </div>
                <button class="cons-refresh-btn" :class="{ 'cons-refresh-btn--loading': atualizandoConsultar }" @click="atualizarConsultar" :disabled="atualizandoConsultar" title="Atualizar lista">
                  <q-icon name="refresh" size="18px" :class="{ 'cons-refresh-spin': atualizandoConsultar }" />
                </button>
              </div>

              <!-- filtros de status + mês -->
              <div class="cons-filtros q-mb-lg">
                <div class="cons-filtros-status">
                  <button
                    v-for="f in [
                      { key: 'todos',       label: 'Todos' },
                      { key: 'andamento',   label: 'Em andamento' },
                      { key: 'nao_iniciado',label: 'Não iniciado' },
                      { key: 'concluido',   label: 'Concluído' },
                      { key: 'aguardando',  label: 'Aguardando' },
                    ]"
                    :key="f.key"
                    class="cons-filtro-chip"
                    :class="{ 'cons-filtro-chip--ativo': consultarFiltroStatus === f.key }"
                    @click="consultarFiltroStatus = f.key"
                  >{{ f.label }}</button>
                </div>
                <div class="cons-filtros-mes">
                  <select v-model="consultarFiltroEtapa" class="cons-filtro-select" title="Filtrar por etapa parada">
                    <option value="todos">Todas as etapas</option>
                    <option v-for="et in etapasFiltroOpcoes" :key="et.key" :value="et.key">Parado em: {{ et.titulo }}</option>
                  </select>
                  <select v-model="consultarFiltroMes" class="cons-filtro-select">
                    <option :value="0">Todos os meses</option>
                    <option v-for="(m, i) in rlMeses" :key="i" :value="i + 1">{{ m }}</option>
                  </select>
                  <select v-model="consultarFiltroAno" class="cons-filtro-select">
                    <option v-for="a in rlAnos" :key="a" :value="a">{{ a }}</option>
                  </select>
                </div>
              </div>

              <div v-if="processosConsultar.length" class="cons-list">
                <div
                  v-for="p in processosConsultar"
                  :key="p.id"
                  class="cons-card"
                  :class="[`cons-card--${p.status}`, 'cons-card--clicavel']"
                  @click="continuarProcesso(p)"
                >
                  <div class="cons-card-left">
                    <div class="cons-status-dot" :class="`cons-dot--${p.status}`"></div>
                    <div class="cons-info">
                      <div class="cons-empresa">
                        <span class="cons-tipo-badge" :class="`cons-tipo-badge--${p.tipo}`">
                          {{ p.tipo === 'baixa' ? 'Baixa' : 'Processos' }}
                        </span>
                        {{ p.empresa }}
                        <span v-if="p.protocolo && p.protocolo !== '—'" class="cons-empresa-proto"># {{ p.protocolo }}</span>
                        <button
                          v-if="p.empresa || (p.protocolo && p.protocolo !== '—')"
                          class="cons-copiar-btn"
                          @click.stop="copiarInfoProcesso(p)"
                          title="Copiar nome e protocolo"
                        ><q-icon name="content_copy" size="12px" /></button>
                      </div>
                      <div class="cons-meta">
                        <span class="cons-meta-item" v-if="p.protocolo !== '—'">
                          <q-icon name="tag" size="12px" /> {{ p.protocolo }}
                        </span>
                        <span class="cons-meta-item" v-if="p.localizacao !== '—'">
                          <q-icon name="place" size="12px" /> {{ p.localizacao }}
                        </span>
                        <span v-if="p.data" class="cons-meta-item cons-data">
                          <q-icon name="schedule" size="12px" /> {{ p.data }}
                        </span>
                      </div>
                    </div>
                  </div>
                  <div class="cons-card-right">
                    <div class="cons-pct-wrap">
                      <svg class="cons-ring" viewBox="0 0 36 36">
                        <circle class="cons-ring-bg" cx="18" cy="18" r="15.9" />
                        <circle
                          class="cons-ring-fill"
                          :class="`cons-ring--${p.status}`"
                          cx="18" cy="18" r="15.9"
                          :stroke-dasharray="`${p.pct} ${100 - p.pct}`"
                          stroke-dashoffset="25"
                        />
                      </svg>
                      <span class="cons-pct-num">{{ p.pct }}%</span>
                    </div>
                    <div class="cons-badge-wrap">
                      <div class="cons-badge" :class="`cons-badge--${p.status}`">
                        {{ p.status === 'concluido' ? 'Concluído' : p.status === 'andamento' ? 'Em andamento' : 'Não iniciado' }}
                      </div>
                      <div v-if="p.status === 'concluido' && p.concluidoPor" class="cons-carimbo">
                        <div class="cons-carimbo-nome">
                          <q-icon name="verified" size="11px" />
                          {{ p.concluidoPor }}
                        </div>
                        <div v-if="p.dataConcluidaEm" class="cons-carimbo-data">{{ p.dataConcluidaEm }}</div>
                      </div>
                    </div>
                    <button class="cons-docs-btn" @click.stop="abrirDialogDocs(p, $event)" title="Ver documentos anexados">
                      <q-icon name="folder_open" size="14px" />
                      Documentos
                    </button>
                    <button
                      class="cons-email-btn"
                      :class="{ 'cons-email-btn--enviado': temEmailAgendado(p) || temEmailEnviado(p) }"
                      @click.stop="abrirDialogEmail(p)"
                      :title="temEmailEnviado(p) ? 'E-mail já enviado' : temEmailAgendado(p) ? 'E-mail agendado' : 'Enviar e-mail'"
                    >
                      <q-icon name="email" size="14px" />
                      E-mail
                      <span v-if="temEmailAgendado(p) || temEmailEnviado(p)" class="cons-email-badge"></span>
                    </button>
                    <button
                      v-if="p.tipo === 'constituicao' && p._reg"
                      class="cons-editar-btn"
                      @click.stop="abrirResumoProcesso(p._reg)"
                      title="Editar resumo do processo"
                    >
                      <q-icon name="edit" size="14px" />
                      Editar
                    </button>
                    <div class="cons-continuar-btn" :class="{ 'cons-continuar-btn--ver': p.status === 'concluido' }">
                      <q-icon :name="p.status === 'concluido' ? 'visibility' : 'play_arrow'" size="14px" />
                      {{ p.status === 'concluido' ? 'Visualizar' : 'Continuar' }}
                    </div>
                    <button class="cons-excluir-btn" @click.stop="excluirProcessoConsultar(p)" title="Excluir processo">
                      <q-icon name="delete_outline" size="15px" />
                    </button>
                  </div>
                </div>
              </div>

              <div v-else class="cons-empty">
                <q-icon name="inbox" size="40px" style="color:rgba(255,255,255,0.15)" />
                <span>Nenhum processo encontrado</span>
              </div>

              <!-- Botão lixeira -->
              <div class="lixeira-section">
                <button class="lixeira-toggle" @click="() => { lixeiraAberta = true; carregarLixeira() }">
                  <q-icon name="delete_outline" size="15px" />
                  Lixeira
                  <span v-if="lixeira.length" class="lixeira-count">{{ lixeira.length }}</span>
                </button>
              </div>

              <!-- Modal lixeira -->
              <Teleport to="body">
                <transition name="lx-fade">
                  <div v-if="lixeiraAberta" class="lixeira-overlay" @click.self="lixeiraAberta = false">
                    <div class="lixeira-modal">
                      <div class="lixeira-modal-header">
                        <div class="lixeira-modal-title">
                          <q-icon name="delete_outline" size="18px" style="color:rgba(239,68,68,0.7)" />
                          Lixeira
                          <span v-if="lixeira.length" class="lixeira-count">{{ lixeira.length }}</span>
                        </div>
                        <div style="display:flex;align-items:center;gap:8px">
                          <button v-if="lixeira.length" class="lixeira-esvaziar-btn" @click="esvaziarLixeira">
                            <q-icon name="delete_forever" size="13px" /> Esvaziar lixeira
                          </button>
                          <button class="lixeira-fechar-btn" @click="lixeiraAberta = false" title="Fechar">
                            <q-icon name="close" size="18px" />
                          </button>
                        </div>
                      </div>
                      <div class="lixeira-modal-body">
                        <div v-if="carregandoLixeira" class="lixeira-empty">
                          <q-spinner size="24px" color="grey-5" />
                        </div>
                        <div v-else-if="!lixeira.length" class="lixeira-empty">
                          <q-icon name="check_circle_outline" size="36px" style="color:rgba(255,255,255,0.15)" />
                          <span>Lixeira vazia</span>
                        </div>
                        <template v-else>
                          <div v-for="reg in lixeira" :key="reg.id" class="lixeira-row">
                            <div class="lixeira-row-info">
                              <span class="lixeira-nome">{{ reg.razaoSocial || '(sem nome)' }}</span>
                              <span class="lixeira-data">excluído {{ new Date(reg.deletedAt).toLocaleDateString('pt-BR') }}</span>
                            </div>
                            <div class="lixeira-row-actions">
                              <button class="lixeira-restaurar-btn" @click="restaurarProcesso(reg)" title="Restaurar processo">
                                <q-icon name="restore" size="14px" /> Restaurar
                              </button>
                              <button class="lixeira-del-btn" @click="excluirDefinitivamente(reg)" title="Excluir permanentemente">
                                <q-icon name="delete_forever" size="14px" />
                              </button>
                            </div>
                          </div>
                        </template>
                      </div>
                    </div>
                  </div>
                </transition>
              </Teleport>

            </div>
          </transition>

        </div>

        <!-- ══ VIEW: PRAZOS ══ -->
        <div v-if="activeNav === 'Prazos'" class="prazos-page">

          <!-- Cabeçalho -->
          <div class="row items-center no-wrap q-mb-lg" style="gap:16px">
            <button class="rp-btn-back" @click="activeNav = 'Resumo'">
              <q-icon name="arrow_back" size="16px" />
              Resumo
            </button>
            <div>
              <div class="rp-eyebrow row items-center no-wrap q-mb-xs">
                <q-icon name="schedule" size="15px" class="q-mr-xs" style="color:#5ab82e" />
                <span>Abertura de CNPJ · prazo de 10 dias</span>
              </div>
              <h2 class="rp-title">Gestão de Prazos</h2>
            </div>
          </div>

          <!-- Tabs Ativos / Concluídos -->
          <div class="pz-tabs q-mb-lg">
            <button :class="['pz-tab', abaPrazos === 'ativos' && 'pz-tab--active']" @click="abaPrazos = 'ativos'">
              <q-icon name="pending_actions" size="15px" /> Ativos
              <span class="pz-tab-count">{{ registrosAtivos.length }}</span>
            </button>
            <button :class="['pz-tab', abaPrazos === 'aguardando' && 'pz-tab--active']" @click="abaPrazos = 'aguardando'">
              <q-icon name="hourglass_bottom" size="15px" /> Aguardando Cliente
              <span class="pz-tab-count pz-tab-count--azul">{{ registrosAguardandoCliente.length }}</span>
            </button>
            <button :class="['pz-tab', abaPrazos === 'concluidos' && 'pz-tab--active']" @click="abaPrazos = 'concluidos'">
              <q-icon name="check_circle" size="15px" /> Concluídos
              <span class="pz-tab-count pz-tab-count--green">{{ registrosConcluidos.length }}</span>
            </button>
          </div>

          <!-- Busca (ativos e concluídos) -->
          <div class="cons-search-row q-mb-lg">
            <div class="cons-search-wrap">
              <q-icon name="search" size="18px" class="cons-search-icon" />
              <input
                v-model="prazosBusca"
                class="cons-search-input"
                placeholder="Buscar por empresa, sócio, quadro societário, protocolo ou localização..."
              />
              <button v-if="prazosBusca" class="cons-search-clear" @click="prazosBusca = ''">
                <q-icon name="close" size="16px" />
              </button>
            </div>
          </div>

          <!-- Filtros (só para ativos) -->
          <div v-if="abaPrazos === 'ativos'" class="pz-filters q-mb-lg">
            <div class="pz-filter-group">
              <span class="pz-filter-label">Urgência</span>
              <div class="pz-filter-btns">
                <button
                  v-for="u in [{v:'todos',l:'Todos'},{v:'normal',l:'🟢 Normal'},{v:'priorizar',l:'🟡 Priorizar'},{v:'urgente',l:'🔴 Urgente'}]"
                  :key="u.v"
                  class="pz-filter-btn"
                  :class="[`pz-filter-btn--${u.v}`, { 'pz-filter-btn--active': filtroUrgencia === u.v }]"
                  @click="filtroUrgencia = u.v"
                >{{ u.l }}</button>
              </div>
            </div>
            <div class="pz-filter-group">
              <span class="pz-filter-label">Vencimento</span>
              <div class="pz-filter-btns">
                <button
                  v-for="t in [{v:'todos',l:'Todos'},{v:'hoje',l:'Hoje'},{v:'proximos3',l:'Próx. 3 dias'},{v:'proximos7',l:'Próx. 7 dias'},{v:'vencidos',l:'Vencidos'}]"
                  :key="t.v"
                  class="pz-filter-btn"
                  :class="{ 'pz-filter-btn--active': filtroTempo === t.v }"
                  @click="filtroTempo = t.v"
                >{{ t.l }}</button>
              </div>
            </div>
          </div>

          <!-- ABA: ATIVOS -->
          <template v-if="abaPrazos === 'ativos'">
            <div v-if="registrosAtivos.length === 0" class="prazos-empty">
              <q-icon name="schedule" size="48px" style="color:rgba(255,255,255,0.12)" />
              <p>Nenhum processo ativo.</p>
              <button class="rp-btn-back" @click="activeNav = 'Resumo'">
                <q-icon name="add" size="16px" /> Ir para Resumo
              </button>
            </div>
            <div v-else-if="registrosFiltrados.length === 0" class="prazos-empty">
              <q-icon :name="prazosBusca.trim() ? 'search_off' : 'filter_list'" size="40px" style="color:rgba(255,255,255,0.12)" />
              <p>{{ prazosBusca.trim() ? 'Nenhum processo encontrado.' : 'Nenhum registro para este filtro.' }}</p>
            </div>
            <div v-else class="prazos-list">
            <div
              v-for="reg in registrosFiltrados"
              :key="reg.id"
              class="prazo-card prazo-card--clicavel"
              :class="`prazo-card--${reg.prazo || 'normal'}`"
              @click="abrirResumoProcesso(reg)"
            >
              <div class="prazo-card-bar" />

              <!-- Nome + datas + barra de tempo -->
              <div class="prazo-card-body">
                <div class="prazo-card-razao">{{ reg.razaoSocial || 'Sem razão social' }}</div>
                <div class="prazo-card-meta">
                  Cadastrado {{ reg.dataFormatada }} · Vence {{ reg.dataVencFormatada || '—' }}
                </div>
                <div class="prazo-time-bar">
                  <div class="prazo-time-fill" :style="{ width: progressoDias(reg) + '%', background: corTempo(reg._dias) }" />
                </div>
              </div>

              <!-- Dias restantes -->
              <div class="prazo-dias" :style="{ color: corTempo(reg._dias) }">
                <div class="prazo-dias-num">{{ reg._dias < 0 ? Math.abs(reg._dias) : reg._dias }}</div>
                <div class="prazo-dias-label">
                  {{ reg._dias < 0 ? 'dias vencido' : reg._dias === 0 ? 'vence hoje' : 'dias restantes' }}
                </div>
              </div>

              <!-- Badge de urgência + botões de alteração -->
              <div class="prazo-card-right">
                <div class="prazo-badge" :class="`prazo-badge--${reg.prazo || 'normal'}`">
                  {{ prazoEmoji(reg.prazo) }} {{ prazoLabel(reg.prazo) }}
                </div>
                <div class="prazo-dots">
                  <button class="pd-btn pd-btn--normal"    :class="{'pd-active': (reg.prazo||'normal')==='normal'}"    @click.stop="alterarPrazo(reg.id,'normal')"    title="Normal" />
                  <button class="pd-btn pd-btn--priorizar" :class="{'pd-active': reg.prazo==='priorizar'}" @click.stop="alterarPrazo(reg.id,'priorizar')" title="Priorizar" />
                  <button class="pd-btn pd-btn--urgente"   :class="{'pd-active': reg.prazo==='urgente'}"   @click.stop="alterarPrazo(reg.id,'urgente')"   title="Urgente" />
                </div>
                <button class="prazo-aguarda-btn" title="Aguardando informação do cliente" @click.stop="moverParaAguardandoCliente(reg)">
                  <q-icon name="hourglass_bottom" size="16px" />
                </button>
                <button class="prazo-concluir-btn" title="Marcar como concluído" @click.stop="marcarConcluido(reg)">
                  <q-icon name="check_circle_outline" size="16px" />
                </button>
                <button class="prazo-excluir-btn" title="Excluir processo" @click.stop="confirmarExcluir(reg)">
                  <q-icon name="delete_outline" size="16px" />
                </button>
              </div>
            </div>
          </div><!-- fim prazos-list ativos -->
          </template><!-- fim aba ativos -->

          <!-- ABA: AGUARDANDO CLIENTE -->
          <template v-if="abaPrazos === 'aguardando'">
            <div v-if="registrosAguardandoCliente.length === 0" class="prazos-empty">
              <q-icon name="hourglass_bottom" size="48px" style="color:rgba(255,255,255,0.12)" />
              <p>Nenhum processo aguardando o cliente.</p>
            </div>
            <div v-else-if="registrosAguardandoClienteFiltrados.length === 0" class="prazos-empty">
              <q-icon name="search_off" size="40px" style="color:rgba(255,255,255,0.12)" />
              <p>Nenhum processo encontrado.</p>
            </div>
            <div v-else class="prazos-list">
              <div
                v-for="reg in registrosAguardandoClienteFiltrados"
                :key="reg.id"
                class="prazo-card prazo-card--clicavel"
                @click="abrirResumoProcesso(reg)"
              >
                <div class="prazo-card-bar" style="background:#60a5fa" />
                <div class="prazo-card-body">
                  <div class="prazo-card-razao">{{ reg.razaoSocial || 'Sem razão social' }}</div>
                  <div class="prazo-card-meta">
                    Cadastrado {{ reg.dataFormatada }} · Vence {{ reg.dataVencFormatada || '—' }}
                  </div>
                </div>
                <div class="prazo-dias" style="color:#93c5fd">
                  <q-icon name="hourglass_bottom" size="28px" />
                </div>
                <div class="prazo-card-right">
                  <div class="prazo-badge" style="background:rgba(96,165,250,0.15); color:#93c5fd">
                    <q-icon name="hourglass_bottom" size="13px" /> Aguardando cliente
                  </div>
                  <button class="prazo-retomar-btn" title="Retomar como ativo" @click.stop="retomarProcessoAtivo(reg)">
                    <q-icon name="undo" size="16px" /> Retomar
                  </button>
                  <button class="prazo-excluir-btn" title="Excluir processo" @click.stop="confirmarExcluir(reg)">
                    <q-icon name="delete_outline" size="16px" />
                  </button>
                </div>
              </div>
            </div>
          </template><!-- fim aba aguardando cliente -->

          <!-- ABA: CONCLUÍDOS -->
          <template v-if="abaPrazos === 'concluidos'">
            <div v-if="registrosConcluidos.length === 0" class="prazos-empty">
              <q-icon name="check_circle" size="48px" style="color:rgba(255,255,255,0.12)" />
              <p>Nenhum processo concluído ainda.</p>
            </div>
            <div v-else-if="registrosConcluidosFiltrados.length === 0" class="prazos-empty">
              <q-icon name="search_off" size="40px" style="color:rgba(255,255,255,0.12)" />
              <p>Nenhum processo encontrado.</p>
            </div>
            <div v-else class="prazos-list">
              <div
                v-for="reg in registrosConcluidosFiltrados"
                :key="reg.id"
                class="prazo-card prazo-card--concluido-item"
              >
                <div class="prazo-card-bar" style="background:#22c55e" />
                <div class="prazo-card-body">
                  <div class="prazo-card-razao">{{ reg.razaoSocial || 'Sem razão social' }}</div>
                  <div class="prazo-card-meta">
                    Cadastrado {{ reg.dataFormatada }} · Concluído em {{ reg.dataVencFormatada || '—' }}
                  </div>
                </div>
                <div class="prazo-dias" style="color:#22c55e">
                  <q-icon name="check_circle" size="28px" />
                </div>
                <div class="prazo-card-right">
                  <div class="prazo-badge prazo-badge--concluido-item">
                    <q-icon name="verified" size="13px" /> Concluído
                  </div>
                  <button class="prazo-excluir-btn" title="Excluir" @click.stop="confirmarExcluir(reg)">
                    <q-icon name="delete_outline" size="16px" />
                  </button>
                </div>
              </div>
            </div>
          </template><!-- fim aba concluídos -->

        </div>

        <!-- ══ VIEW: RELATÓRIOS ══ -->
        <div v-if="activeNav === 'Relatórios'" class="rl-page">

          <!-- Header -->
          <div class="rl-header q-mb-lg">
            <div>
              <div class="rp-eyebrow row items-center no-wrap q-mb-xs">
                <q-icon name="bar_chart" size="15px" class="q-mr-xs" style="color:#5ab82e" />
                <span>Relatório Mensal de Intensas</span>
              </div>
              <h2 class="rl-title">STATUS DOS PROCESSOS</h2>
              <p class="rl-subtitle">Concluído · Em Andamento · Pendente · Não Iniciado · Suspenso</p>
            </div>
            <div class="rl-controls">
              <button class="rl-modo-btn" @click="toggleRlModo" :title="rlModo === 'mensal' ? 'Alternar para intervalo de meses' : 'Alternar para mês único'">
                <q-icon :name="rlModo === 'mensal' ? 'date_range' : 'calendar_month'" size="13px" />
                {{ rlModo === 'mensal' ? 'Intervalo' : 'Mês único' }}
              </button>
              <select v-model="rlMes" class="rl-select">
                <option v-for="(m, i) in rlMeses" :key="i" :value="i + 1">{{ m }}</option>
              </select>
              <select v-model="rlAno" class="rl-select">
                <option v-for="a in rlAnos" :key="a" :value="a">{{ a }}</option>
              </select>
              <template v-if="rlModo === 'intervalo'">
                <span class="rl-ate">até</span>
                <select v-model="rlMesFim" class="rl-select">
                  <option v-for="(m, i) in rlMeses" :key="i" :value="i + 1">{{ m }}</option>
                </select>
                <select v-model="rlAnoFim" class="rl-select">
                  <option v-for="a in rlAnos" :key="a" :value="a">{{ a }}</option>
                </select>
              </template>
              <select v-model="rlFiltroStatus" class="rl-select rl-select--status">
                <option value="todos">Todos os Status</option>
                <option v-for="g in rlGrupos" :key="g.key" :value="g.key">{{ g.abbr }}</option>
              </select>
              <button class="rl-export-btn rl-export-btn--pdf" @click="exportarPDF">
                <q-icon name="picture_as_pdf" size="16px" /> PDF
              </button>
              <button class="rl-export-btn rl-export-btn--excel" @click="exportarExcel">
                <q-icon name="table_view" size="16px" /> Excel
              </button>
            </div>
          </div>

          <!-- Stats -->
          <div class="rl-stats q-mb-lg">
            <div
              v-for="st in rlStats"
              :key="st.key"
              class="rl-stat-card"
              :style="{ '--st-cor': st.cor }"
            >
              <div class="rl-stat-num">{{ st.count }}</div>
              <div class="rl-stat-abbr">{{ st.abbr }}</div>
            </div>
          </div>

          <!-- Grupos -->
          <div v-for="grupo in rlGrupos" v-show="rlFiltroStatus === 'todos' || rlFiltroStatus === grupo.key" :key="grupo.key" class="rl-section q-mb-md">
            <div class="rl-section-head">
              <div class="rl-section-dot" :style="{ background: grupo.cor }"></div>
              <span class="rl-section-title">{{ grupo.abbr }}</span>
              <span class="rl-section-count">{{ grupo.items.length }}</span>
            </div>

            <div v-if="grupo.items.length === 0" class="rl-empty">
              <q-icon name="inbox" size="20px" />
              Nenhum processo nesta categoria para {{ rlPeriodoLabel }}
            </div>

            <div v-else class="rl-rows">
              <div class="rl-row" v-for="p in grupo.items" :key="p.id">

                <!-- linha 1: nome + badge + delete -->
                <div class="rl-row-top">
                  <span class="rl-row-nome">{{ p.empresa || p.razaoSocial || '—' }}</span>
                  <div class="rl-row-actions">
                    <div class="rl-row-badge" :style="{ background: grupo.corBg, color: grupo.cor }">{{ grupo.abbr }}</div>
                    <button class="rl-del-btn" @click.stop="excluirProcessoConsultar(p)" title="Excluir">
                      <q-icon name="delete_outline" size="15px" />
                    </button>
                  </div>
                </div>

                <!-- linha 2: chips de atributos -->
                <div class="rl-chips">
                  <span v-if="p.tipoProcesso && p.tipoProcesso !== '—'" class="rl-chip rl-chip--tipo">
                    <q-icon name="work_outline" size="11px" /> {{ p.tipoProcesso }}
                  </span>
                  <span v-if="p.localizacao && p.localizacao !== '—'" class="rl-chip">
                    <q-icon name="place" size="11px" /> {{ p.localizacao }}
                  </span>
                  <span v-if="p.cnpj && p.cnpj !== '—'" class="rl-chip">
                    <q-icon name="tag" size="11px" /> {{ p.cnpj }}
                  </span>
                  <span v-if="p.assinatura && p.assinatura !== '—'" class="rl-chip rl-chip--assin">
                    <q-icon name="verified_user" size="11px" /> {{ p.assinatura }}
                  </span>
                </div>

                <!-- linha 3: datas em colunas -->
                <div class="rl-datecols">
                  <div class="rl-datecol">
                    <span class="rl-datecol-label">Inserção</span>
                    <span class="rl-datecol-val rl-datecol-ins">{{ p.dataInsercao || '—' }}</span>
                  </div>
                  <div v-if="p.dataStr && p.dataStr !== '—'" class="rl-datecol">
                    <span class="rl-datecol-label">Contrato Autenticado</span>
                    <span class="rl-datecol-val rl-datecol-contr">{{ p.dataStr }}</span>
                  </div>
                  <div v-if="p.dataConc && p.dataConc !== '—'" class="rl-datecol">
                    <span class="rl-datecol-label">Conclusão</span>
                    <span class="rl-datecol-val rl-datecol-conc">{{ p.dataConc }}</span>
                  </div>
                </div>

              </div>
            </div>
          </div>

        </div>

        <!-- ══ VIEW: PREFERÊNCIAS ══ -->
        <div v-if="activeNav === 'Preferências'" class="pref-page">

          <div class="page-title q-mb-xs">Preferências</div>
          <div class="page-subtitle q-mb-xl">Personalize o sistema conforme sua necessidade</div>

          <div class="pref-grid">

            <!-- Aparência -->
            <div class="pref-section">
              <div class="pref-section-label">Aparência</div>

              <div class="pref-card">
                <!-- Tema -->
                <div class="pref-row">
                  <div class="pref-row-left">
                    <div class="pref-row-icon-wrap" style="background:rgba(99,102,241,0.15)">
                      <q-icon name="palette" size="18px" style="color:#a5b4fc" />
                    </div>
                    <div>
                      <div class="pref-row-label">Tema de cores</div>
                      <div class="pref-row-desc">Alterne entre modo escuro e claro</div>
                    </div>
                  </div>
                  <div class="pref-theme-toggle">
                    <button
                      class="pref-theme-btn"
                      :class="{ 'pref-theme-btn--active': !lightMode }"
                      @click="lightMode = false"
                    >
                      <q-icon name="dark_mode" size="15px" />
                      Escuro
                    </button>
                    <button
                      class="pref-theme-btn"
                      :class="{ 'pref-theme-btn--active pref-theme-btn--light': lightMode }"
                      @click="lightMode = true"
                    >
                      <q-icon name="light_mode" size="15px" />
                      Claro
                    </button>
                  </div>
                </div>

                <div class="pref-divider" />

                <!-- Preview mini -->
                <div class="pref-preview-wrap">
                  <div class="pref-preview" :class="{ 'pref-preview--light': lightMode }">
                    <div class="pref-preview-sidebar">
                      <div class="pref-preview-brand" />
                      <div class="pref-preview-nav" v-for="i in 4" :key="i" :style="{ opacity: i === 1 ? 1 : 0.35 }" />
                    </div>
                    <div class="pref-preview-main">
                      <div class="pref-preview-topbar" />
                      <div class="pref-preview-cards">
                        <div class="pref-preview-card" v-for="c in 3" :key="c" />
                      </div>
                      <div class="pref-preview-panel" />
                    </div>
                  </div>
                  <div class="pref-preview-label">{{ lightMode ? 'Modo claro ativo' : 'Modo escuro ativo' }}</div>
                </div>
              </div>
            </div>

            <!-- Alertas automáticos WhatsApp — visível apenas para admin -->
            <div v-if="isAdmin" class="pref-section">
              <div class="pref-section-label">Alertas Automáticos</div>
              <div class="pref-card">
                <div class="pref-card-head q-mb-md">
                  <div class="pref-row-icon-wrap" style="background:rgba(37,211,102,0.15)">
                    <q-icon name="whatsapp" size="18px" style="color:#25d366" />
                  </div>
                  <div>
                    <div class="pref-row-label">Alertas de Prazo via WhatsApp</div>
                    <div class="pref-row-desc">Notificação automática ao abrir o sistema e a cada hora</div>
                  </div>
                </div>
                <div class="pref-divider" />
                <div v-for="(num, i) in NUMEROS_ALERTA" :key="num" class="pref-alerta-row">
                  <q-icon name="phone" size="14px" style="color:#25d366;flex-shrink:0" />
                  <span class="pref-alerta-num">{{ num }}</span>
                  <span class="pref-alerta-badge">Ativo</span>
                </div>
                <div class="pref-divider q-mt-sm" />
                <div class="row justify-between items-center q-mt-sm">
                  <button class="pref-alerta-cfg-btn" @click="dialogConfig = true">
                    <q-icon name="settings" size="13px" /> Configurar API
                  </button>
                  <button class="pref-alerta-test-btn" @click="testarAlertasAgora">
                    <q-icon name="send" size="14px" /> Testar alertas agora
                  </button>
                </div>
                <div class="pref-row-desc q-mt-xs" style="font-size:0.68rem">
                  Processos urgentes, priorizar ou vencidos nos próximos 3 dias. Cada processo é alertado apenas uma vez por dia.
                </div>
              </div>
            </div>

            <div v-if="isAdmin" class="pref-section">
              <div class="pref-section-label">Sistema</div>
              <div class="pref-card" :class="{ 'pref-card--suspenso': sistemaSuspenso }">
                <div class="pref-card-head">
                  <div
                    class="pref-row-icon-wrap"
                    :style="sistemaSuspenso ? 'background:rgba(239,68,68,0.15)' : 'background:rgba(90,184,46,0.15)'"
                  >
                    <q-icon
                      :name="sistemaSuspenso ? 'pause_circle' : 'power_settings_new'"
                      size="18px"
                      :style="{ color: sistemaSuspenso ? '#f87171' : '#5ab82e' }"
                    />
                  </div>
                  <div style="flex:1; min-width:0">
                    <div class="pref-row-label">Suspender o sistema</div>
                    <div class="pref-row-desc">Desconecta os usuários ativos e bloqueia novos acessos. Administradores continuam podendo entrar.</div>
                  </div>
                  <span class="pref-sistema-badge" :class="sistemaSuspenso ? 'pref-sistema-badge--off' : 'pref-sistema-badge--on'">
                    {{ sistemaSuspenso ? 'Suspenso' : 'Operando' }}
                  </span>
                </div>
                <div class="pref-divider" />
                <div class="pref-sistema-actions">
                  <div class="pref-row-desc" style="font-size:0.68rem">
                    {{ sistemaSuspenso
                      ? 'Usuários comuns não conseguem entrar até a reativação.'
                      : 'O sistema está liberado para todos os usuários.' }}
                  </div>
                  <button
                    class="pref-sistema-btn"
                    :class="sistemaSuspenso ? 'pref-sistema-btn--on' : 'pref-sistema-btn--off'"
                    :disabled="sistemaAcao"
                    @click="confirmarSuspensao"
                  >
                    <q-spinner v-if="sistemaAcao" size="14px" color="white" />
                    <template v-else>
                      <q-icon :name="sistemaSuspenso ? 'play_arrow' : 'logout'" size="15px" />
                      {{ sistemaSuspenso ? 'Reativar sistema' : 'Suspender e deslogar' }}
                    </template>
                  </button>
                </div>
              </div>
            </div>

            <div v-if="isAdmin" class="pref-section pref-section--wide">
              <div class="pref-section-label">Usuários</div>
              <div class="pref-card">
                <div class="pref-card-head">
                  <div class="pref-row-icon-wrap" style="background:rgba(59,130,246,0.15)">
                    <q-icon name="group" size="18px" style="color:#93c5fd" />
                  </div>
                  <div style="flex:1; min-width:0">
                    <div class="pref-row-label">Desativar usuários</div>
                    <div class="pref-row-desc">Encerra a sessão de uma pessoa e impede o próximo login. O sistema continua disponível para os demais.</div>
                  </div>
                </div>
                <div class="pref-divider" />

                <div v-if="usuariosCarregando" class="pref-usuarios-vazio">
                  <q-spinner size="18px" color="primary" />
                  Carregando usuários
                </div>
                <div v-else-if="usuariosErro" class="pref-usuarios-erro">{{ usuariosErro }}</div>
                <div v-else-if="usuariosLista.length === 0" class="pref-usuarios-vazio">
                  Nenhum usuário apareceu ainda. A lista é preenchida quando alguém entra no sistema.
                </div>
                <div v-else class="pref-usuarios">
                  <div v-for="u in usuariosLista" :key="u.user_id" class="pref-usuario">
                    <div class="pref-row-icon-wrap" style="background:rgba(255,255,255,0.06)">
                      <q-icon name="person" size="16px" style="color:rgba(255,255,255,0.7)" />
                    </div>
                    <div class="pref-usuario-dados">
                      <div class="pref-usuario-nome">
                        {{ u.nome || u.email?.split('@')[0] || 'Usuário' }}
                        <span v-if="u.user_id === currentUser?.id" class="pref-usuario-voce">Você</span>
                      </div>
                      <div class="pref-usuario-email">{{ u.email || 'Sem e-mail' }}</div>
                    </div>
                    <span class="pref-sistema-badge" :class="u.desativado ? 'pref-sistema-badge--off' : 'pref-sistema-badge--on'">
                      {{ u.desativado ? 'Desativado' : 'Ativo' }}
                    </span>
                    <button
                      v-if="u.user_id !== currentUser?.id"
                      class="pref-sistema-btn"
                      :class="u.desativado ? 'pref-sistema-btn--on' : 'pref-sistema-btn--off'"
                      :disabled="usuarioAcaoId === u.user_id"
                      @click="confirmarAcessoUsuario(u)"
                    >
                      <q-spinner v-if="usuarioAcaoId === u.user_id" size="14px" color="white" />
                      <template v-else>
                        <q-icon :name="u.desativado ? 'how_to_reg' : 'person_off'" size="15px" />
                        {{ u.desativado ? 'Reativar' : 'Desativar' }}
                      </template>
                    </button>
                  </div>
                </div>
              </div>
            </div>

          </div>
        </div>

      </q-page>
    </q-page-container>

    <!-- Dialog: Selecionar Prazo -->
    <q-dialog v-model="dialogPrazo" persistent>
      <div class="prazo-dialog">
        <div class="prazo-dialog-header">
          <q-icon name="schedule" size="24px" style="color:#5ab82e" />
          <div>
            <div class="prazo-dialog-title">Selecionar Prazo</div>
            <div class="prazo-dialog-sub">Defina a urgência deste processo</div>
          </div>
        </div>

        <div class="prazo-opts">
          <button class="prazo-opt prazo-opt--normal" @click="selecionarPrazo('normal')">
            <div class="prazo-opt-indicator" />
            <div>
              <div class="prazo-opt-label">Normal</div>
              <div class="prazo-opt-desc">Sem urgência — fluxo padrão</div>
            </div>
            <q-icon name="arrow_forward_ios" size="14px" class="prazo-opt-arrow" />
          </button>
          <button class="prazo-opt prazo-opt--priorizar" @click="selecionarPrazo('priorizar')">
            <div class="prazo-opt-indicator" />
            <div>
              <div class="prazo-opt-label">Priorizar</div>
              <div class="prazo-opt-desc">Atenção em breve necessária</div>
            </div>
            <q-icon name="arrow_forward_ios" size="14px" class="prazo-opt-arrow" />
          </button>
          <button class="prazo-opt prazo-opt--urgente" @click="selecionarPrazo('urgente')">
            <div class="prazo-opt-indicator" />
            <div>
              <div class="prazo-opt-label">Urgente</div>
              <div class="prazo-opt-desc">Ação imediata necessária</div>
            </div>
            <q-icon name="arrow_forward_ios" size="14px" class="prazo-opt-arrow" />
          </button>
        </div>

        <button class="prazo-cancel" @click="dialogPrazo = false">Cancelar</button>
      </div>
    </q-dialog>

    <!-- Dialog: Configuração API WhatsApp -->
    <q-dialog v-model="dialogConfig">
      <div class="cfg-dialog">
        <div class="cfg-dialog-head">
          <q-icon name="settings" size="22px" style="color:#5ab82e" />
          <div>
            <div class="cfg-dialog-title">API WhatsApp</div>
            <div class="cfg-dialog-sub">Configuração de envio automático</div>
          </div>
        </div>

        <div class="cfg-fields">
          <!-- Responsável -->
          <div class="cfg-section-label">
            <q-icon name="person" size="14px" /> Responsável
          </div>
          <div class="cfg-field">
            <label class="cfg-label">Nome do responsável</label>
            <input v-model="configAPI.responsavel" class="cfg-input" placeholder="Ex: Ítalo Fontes" />
            <span class="cfg-hint">Aparece como assinatura nos processos concluídos</span>
          </div>

          <!-- Seletor de provedor -->
          <div class="cfg-section-label" style="margin-top:10px">
            <q-icon name="chat" size="14px" /> Provedor WhatsApp
          </div>
          <div class="cfg-provider-row">
            <button
              :class="['cfg-provider-btn', configAPI.provider === 'zapi' && 'cfg-provider-btn--active']"
              @click="configAPI.provider = 'zapi'"
            >
              <span class="cfg-provider-dot" style="background:#25d366"></span>
              Z-API <span class="cfg-provider-tag">Recomendado</span>
            </button>
            <button
              :class="['cfg-provider-btn', configAPI.provider === 'evolution' && 'cfg-provider-btn--active']"
              @click="configAPI.provider = 'evolution'"
            >
              <span class="cfg-provider-dot" style="background:#3b82f6"></span>
              Evolution API
            </button>
          </div>

          <!-- Z-API fields -->
          <template v-if="configAPI.provider === 'zapi'">
            <div class="cfg-field">
              <label class="cfg-label">Instance ID</label>
              <input v-model="configAPI.zInstanceId" class="cfg-input" placeholder="Ex: 3D995BCDE46A36D5" />
              <span class="cfg-hint">Encontrado no painel Z-API → sua instância → "Instance ID"</span>
            </div>
            <div class="cfg-field">
              <label class="cfg-label">Token</label>
              <input v-model="configAPI.zToken" class="cfg-input" placeholder="Ex: AB12CD34EF56GH78" type="password" />
              <span class="cfg-hint">Token da instância (não o Client-Token)</span>
            </div>
            <div class="cfg-field">
              <label class="cfg-label">Client-Token (segurança)</label>
              <input v-model="configAPI.zClientToken" class="cfg-input" placeholder="Ex: F6cbxxxx..." type="password" />
              <span class="cfg-hint">Painel Z-API → Segurança → Client-Token</span>
            </div>
          </template>

          <!-- Evolution API fields -->
          <template v-else>
            <div class="cfg-field">
              <label class="cfg-label">URL da API</label>
              <input v-model="configAPI.url" class="cfg-input" placeholder="https://xxx.up.railway.app" />
              <span class="cfg-hint">URL do servidor Evolution API no Railway</span>
            </div>
            <div class="cfg-field">
              <label class="cfg-label">API Key</label>
              <input v-model="configAPI.token" class="cfg-input" placeholder="wms2024secret" type="password" />
              <span class="cfg-hint">Valor de AUTHENTICATION_API_KEY definido no Railway</span>
            </div>
            <div class="cfg-field">
              <label class="cfg-label">Nome da instância</label>
              <input v-model="configAPI.evolutionInstance" class="cfg-input" placeholder="wms" />
              <span class="cfg-hint">Nome que você deu ao criar a instância (ex: wms)</span>
            </div>
          </template>

          <!-- Número compartilhado -->
          <div class="cfg-field" style="margin-top:4px">
            <label class="cfg-label">Número de destino (envio manual)</label>
            <input v-model="configAPI.telefone" class="cfg-input" placeholder="5598999999999" />
            <span class="cfg-hint">DDI + DDD + número, sem espaços ou traços</span>
          </div>

          <div class="cfg-section-label" style="margin-top:10px">
            <q-icon name="mail" size="14px" /> E-mail (envio automático)
          </div>
          <div class="cfg-field">
            <div class="cfg-info-box">
              <q-icon name="check_circle" size="16px" color="positive" />
              <span>O envio de e-mail é feito pelo servidor (Vercel) de forma segura.
              As credenciais ficam protegidas nas variáveis de ambiente
              <code>GMAIL_USER</code> e <code>GMAIL_APP_PASSWORD</code> — não precisam ser
              preenchidas aqui.</span>
            </div>
          </div>
        </div>

        <button class="rp-btn-concluir" style="width:100%; margin-top:8px" @click="salvarConfig">
          <q-icon name="save" size="18px" /> Salvar configuração
        </button>
        <button class="prazo-cancel" style="margin-top:8px" @click="dialogConfig = false">Cancelar</button>
      </div>
    </q-dialog>

    <!-- Dialog: Complementar Relatório -->
    <q-dialog v-model="dialogComplementar" @hide="_valoresPendentes = null">
      <div class="compl-dialog">
        <div class="compl-dialog-header">
          <q-icon name="edit_note" size="24px" style="color:#5ab82e" />
          <div>
            <div class="compl-dialog-title">Completar Relatório</div>
            <div class="compl-dialog-sub">Preencha as informações em falta para gerar em 100%</div>
          </div>
          <q-btn flat round dense icon="close" style="margin-left:auto;color:#aaa" @click="dialogComplementar = false; _valoresPendentes.value = null" />
        </div>

        <div class="compl-fields">
          <div v-for="campo in camposComplementar" :key="campo.token" class="compl-field">
            <label class="compl-label">{{ campo.label }}</label>
            <input
              :value="campo.valor"
              class="compl-input"
              :style="!campo.label.toLowerCase().includes('senha') ? 'text-transform:uppercase' : ''"
              :placeholder="`Digite ${campo.label.toLowerCase()}…`"
              @input="campo.valor = campo.label.toLowerCase().includes('senha') ? $event.target.value : $event.target.value.toUpperCase(); $event.target.value = campo.valor"
            />
          </div>
        </div>

        <div class="compl-actions">
          <button class="prazo-cancel" @click="confirmarComplementar">Pular e gerar assim</button>
          <button class="rp-btn-concluir" @click="confirmarComplementar">
            <q-icon name="download" size="16px" /> Gerar Relatório
          </button>
        </div>
      </div>
    </q-dialog>

    <!-- Dialog: Confirmar Novo Processo -->
    <q-dialog v-model="dialogNovoProcesso">
      <div class="compl-dialog" style="max-width:420px">
        <div class="compl-dialog-header">
          <q-icon name="warning_amber" size="24px" style="color:#f59e0b" />
          <div>
            <div class="compl-dialog-title">Iniciar Novo Processo?</div>
            <div class="compl-dialog-sub">Todos os dados do formulário atual serão apagados.</div>
          </div>
        </div>
        <div class="compl-actions" style="margin-top:24px">
          <button class="prazo-cancel" @click="dialogNovoProcesso = false">Cancelar</button>
          <button class="rp-btn-concluir" style="background:#e53e3e" @click="novoProcesso">
            <q-icon name="restart_alt" size="16px" /> Limpar e iniciar novo
          </button>
        </div>
      </div>
    </q-dialog>

    <!-- Dialog: E-mail do processo -->
    <!-- Dialog: Resumo do processo (Prazos) -->
    <q-dialog v-model="dialogResumoProcesso">
      <div class="resumo-proc-dialog" v-if="resumoProcessoReg">
        <!-- Header -->
        <div class="resumo-proc-header">
          <div>
            <div class="resumo-proc-title">{{ resumoProcessoReg.razaoSocial || 'Sem razão social' }}</div>
            <div class="resumo-proc-sub">{{ editandoResumo ? 'Editando dados do processo' : 'Resumo do processo · Vence ' + (resumoProcessoReg.dataVencFormatada || '—') }}</div>
          </div>
          <div style="display:flex;align-items:center;gap:8px;flex-shrink:0">
            <button v-if="!editandoResumo" class="resumo-proc-btn resumo-proc-btn--edit" @click="iniciarEdicaoResumo">
              <q-icon name="edit" size="14px" /> Editar
            </button>
            <button class="resumo-proc-close" @click="editandoResumo ? cancelarEdicaoResumo() : (dialogResumoProcesso = false)">
              <q-icon name="close" size="18px" />
            </button>
          </div>
        </div>

        <!-- VIEW MODE -->
        <div v-if="!editandoResumo" class="resumo-proc-body">
          <div v-if="resumoProcessoReg.empresa?.some(d => d.valor)" class="resumo-proc-section">
            <div class="resumo-proc-section-title"><q-icon name="business" size="14px" /> Dados da Empresa</div>
            <div class="resumo-proc-grid">
              <div v-for="d in resumoProcessoReg.empresa?.filter(x => x.valor)" :key="d.label" class="resumo-proc-field">
                <span class="resumo-proc-label">{{ d.label }}</span>
                <span class="resumo-proc-valor">{{ d.valor }}</span>
              </div>
            </div>
          </div>

          <div v-if="resumoProcessoReg.socio?.some(d => d.valor)" class="resumo-proc-section">
            <div class="resumo-proc-section-title"><q-icon name="person" size="14px" /> Sócio Administrador</div>
            <div class="resumo-proc-grid">
              <div v-for="d in camposSocioVisiveis(resumoProcessoReg.socio)" :key="d.label" class="resumo-proc-field">
                <span class="resumo-proc-label">{{ d.label }}</span>
                <span class="resumo-proc-valor">{{ d.valor }}</span>
              </div>
            </div>
          </div>

          <div
            v-for="(socioCampos, si) in sociosExtrasDoReg(resumoProcessoReg)"
            :key="'socio-extra-' + si"
            class="resumo-proc-section"
          >
            <div class="resumo-proc-section-title"><q-icon name="person" size="14px" /> Sócio {{ si + 2 }}</div>
            <div class="resumo-proc-grid">
              <div v-for="d in camposSocioVisiveis(socioCampos)" :key="d.label" class="resumo-proc-field">
                <span class="resumo-proc-label">{{ d.label }}</span>
                <span class="resumo-proc-valor">{{ d.valor }}</span>
              </div>
            </div>
          </div>

          <div v-if="quadroNomesDoReg(resumoProcessoReg)" class="resumo-proc-section">
            <div class="resumo-proc-section-title"><q-icon name="groups" size="14px" /> Quadro Societário</div>
            <div class="resumo-proc-field" style="grid-column:1/-1">
              <span class="resumo-proc-valor" style="white-space:pre-line;font-weight:700">{{ quadroNomesDoReg(resumoProcessoReg) }}</span>
            </div>
          </div>

          <div v-if="resumoProcessoReg.taxas?.some(d => d.valor)" class="resumo-proc-section">
            <div class="resumo-proc-section-title"><q-icon name="payments" size="14px" /> Taxas e Custos</div>
            <div class="resumo-proc-grid">
              <div v-for="d in resumoProcessoReg.taxas?.filter(x => x.valor)" :key="d.label" class="resumo-proc-field">
                <span class="resumo-proc-label">{{ d.label }}</span>
                <span class="resumo-proc-valor">{{ d.valor }}</span>
              </div>
            </div>
          </div>

          <div v-if="resumoProcessoReg.observacao" class="resumo-proc-section">
            <div class="resumo-proc-section-title"><q-icon name="notes" size="14px" /> Observação</div>
            <div class="resumo-proc-field" style="grid-column:1/-1">
              <span class="resumo-proc-valor" style="white-space:pre-wrap">{{ resumoProcessoReg.observacao }}</span>
            </div>
          </div>

          <div v-if="!resumoProcessoReg.empresa?.some(d => d.valor) && !resumoProcessoReg.socio?.some(d => d.valor) && !sociosExtrasDoReg(resumoProcessoReg).length && !resumoProcessoReg.taxas?.some(d => d.valor) && !resumoProcessoReg.observacao" class="resumo-proc-empty">
            <q-icon name="folder_off" size="36px" style="color:rgba(255,255,255,0.15)" />
            <p>Nenhum dado do Resumo foi preenchido para este processo.</p>
          </div>
        </div>

        <!-- EDIT MODE -->
        <div v-else-if="resumoEditData" class="resumo-proc-body">
          <div class="resumo-proc-section">
            <div class="resumo-proc-section-title"><q-icon name="business" size="14px" /> Dados da Empresa</div>
            <div class="resumo-proc-grid">
              <div v-for="d in resumoEditData.empresa" :key="d.label" class="resumo-proc-field">
                <span class="resumo-proc-label">{{ d.label }}</span>
                <input
                  v-model="d.valor"
                  class="resumo-proc-edit-input"
                  :style="!d.label.toLowerCase().includes('e-mail') && !d.label.toLowerCase().includes('senha') ? 'text-transform:uppercase' : ''"
                  @input="!d.label.toLowerCase().includes('e-mail') && !d.label.toLowerCase().includes('senha') && (d.valor = $event.target.value.toUpperCase())"
                />
              </div>
            </div>
          </div>

          <div class="resumo-proc-section">
            <div class="resumo-proc-section-title"><q-icon name="person" size="14px" /> Dados do Sócio</div>
            <div class="resumo-proc-grid">
              <div v-for="d in resumoEditData.socio" :key="d.label" class="resumo-proc-field">
                <span class="resumo-proc-label">{{ d.label }}</span>
                <input
                  v-model="d.valor"
                  class="resumo-proc-edit-input"
                  :style="!d.label.toLowerCase().includes('e-mail') && !d.label.toLowerCase().includes('senha') ? 'text-transform:uppercase' : ''"
                  @input="!d.label.toLowerCase().includes('e-mail') && !d.label.toLowerCase().includes('senha') && (d.valor = $event.target.value.toUpperCase())"
                />
              </div>
            </div>
          </div>

          <div class="resumo-proc-section">
            <div class="resumo-proc-section-title"><q-icon name="payments" size="14px" /> Taxas e Custos</div>
            <div class="resumo-proc-grid">
              <div v-for="d in resumoEditData.taxas" :key="d.label" class="resumo-proc-field">
                <span class="resumo-proc-label">{{ d.label }}</span>
                <input v-model="d.valor" class="resumo-proc-edit-input" inputmode="numeric" />
              </div>
            </div>
          </div>

          <div class="resumo-proc-section">
            <div class="resumo-proc-section-title"><q-icon name="notes" size="14px" /> Observação</div>
            <div class="resumo-proc-field" style="grid-column:1/-1">
              <textarea v-model="resumoEditData.observacao" class="resumo-proc-edit-input resumo-proc-edit-textarea" placeholder="Anotações livres..." />
            </div>
          </div>
        </div>

        <!-- Footer (edit mode only) -->
        <div v-if="editandoResumo" class="resumo-proc-footer">
          <button class="resumo-proc-btn resumo-proc-btn--cancel" @click="cancelarEdicaoResumo">Cancelar</button>
          <button class="resumo-proc-btn resumo-proc-btn--save" @click="salvarEdicaoResumo">
            <q-icon name="save" size="14px" /> Salvar
          </button>
        </div>
      </div>
    </q-dialog>

    <q-dialog v-model="dialogEmail" persistent>
      <div class="email-dialog">
        <div class="email-dialog-header">
          <q-icon name="email" size="17px" style="color:#60a5fa" />
          <span class="email-dialog-title">Enviar E-mail</span>
          <span v-if="emailDialogEmpresa" class="email-dialog-sub">— {{ emailDialogEmpresa }}</span>
          <q-btn flat round dense icon="close" style="margin-left:auto;color:#aaa" @click="dialogEmail = false" />
        </div>

        <!-- Abas: Enviar agora / Agendar -->
        <div class="email-tabs">
          <button class="email-tab" :class="{ 'email-tab--active': emailModo === 'agora' }" @click="emailModo = 'agora'">
            <q-icon name="send" size="14px" /> Enviar agora
          </button>
          <button class="email-tab" :class="{ 'email-tab--active': emailModo === 'agendar' }" @click="emailModo = 'agendar'">
            <q-icon name="schedule_send" size="14px" /> Agendar
          </button>
        </div>

        <div class="email-form">
          <div class="email-field">
            <label class="email-label">Para</label>
            <div class="email-destinatarios">
              <span v-for="(d, i) in emailDestinatarios" :key="d.email" class="email-dest-chip" :title="d.email">
                {{ d.nome || d.email }}
                <button class="email-dest-del" @click="removerDestinatario(i)" title="Remover">
                  <q-icon name="close" size="11px" />
                </button>
              </span>
              <input
                v-model="emailNovoDest"
                class="email-dest-input"
                type="email"
                placeholder="Adicionar e-mail…"
                @keyup.enter="adicionarDestinatario"
                @blur="adicionarDestinatario"
              />
            </div>
          </div>
          <div class="email-field">
            <label class="email-label">Assunto</label>
            <input v-model="emailAssunto" class="email-input" type="text" placeholder="Assunto do e-mail" />
          </div>
          <div class="email-field">
            <label class="email-label">Mensagem</label>
            <textarea v-model="emailMensagem" class="email-textarea" rows="5" placeholder="Digite a mensagem..." />
          </div>

          <!-- Agendamento -->
          <div v-if="emailModo === 'agendar'" class="email-schedule-row">
            <div class="email-field email-field--half">
              <label class="email-label">Data</label>
              <input v-model="emailData" class="email-input" type="date" :min="emailHoje" />
            </div>
            <div class="email-field email-field--half">
              <label class="email-label">Horário</label>
              <input v-model="emailHora" class="email-input" type="time" />
            </div>
          </div>

          <!-- Agendamentos pendentes deste processo -->
          <div v-if="emailsAgendadosDoProcesso.length" class="email-agendados">
            <div class="email-agendados-title">Agendados</div>
            <div v-for="ag in emailsAgendadosDoProcesso" :key="ag.id" class="email-ag-item">
              <div class="email-ag-info">
                <span class="email-ag-para">{{ ag.para }}</span>
                <span class="email-ag-data">{{ ag.dataHoraFormatada }}</span>
                <span v-if="ag.status === 'erro'" class="email-ag-erro">
                  <q-icon name="error_outline" size="12px" /> Falhou: {{ ag.erro }}
                </span>
              </div>
              <button class="email-ag-del" @click="cancelarAgendamento(ag.id)" title="Cancelar">
                <q-icon name="close" size="13px" />
              </button>
            </div>
          </div>
        </div>

        <div class="email-dialog-footer">
          <button class="email-cancel-btn" @click="dialogEmail = false">Cancelar</button>
          <button class="email-send-btn" :disabled="emailEnviando" @click="confirmarEmail">
            <q-spinner v-if="emailEnviando" size="14px" color="white" />
            <q-icon v-else :name="emailModo === 'agora' ? 'send' : 'schedule_send'" size="14px" />
            {{ emailModo === 'agora' ? 'Enviar' : 'Agendar' }}
          </button>
        </div>
      </div>
    </q-dialog>

    <!-- Dialog: Documentos do processo -->
    <q-dialog v-model="dialogDocs">
      <div
        class="docs-dialog"
        :class="{ 'docs-dialog--dragover': docsDialogDragOver }"
        @dragover="onDialogDragOver"
        @dragleave="onDialogDragLeave"
        @drop="onDialogDrop"
      >
        <!-- Overlay de drag -->
        <div v-if="docsDialogDragOver" class="docs-drop-overlay">
          <q-icon name="cloud_upload" size="48px" />
          <span>Solte para anexar</span>
        </div>

        <div class="docs-dialog-header">
          <q-icon name="folder_open" size="22px" style="color:#5ab82e" />
          <div class="docs-dialog-titulo">
            <div class="docs-dialog-empresa">{{ docsDialogEmpresa }}</div>
            <div class="docs-dialog-sub">
              <template v-if="docsDialogLoading">Carregando...</template>
              <template v-else>{{ docsDialogTotal }} documento{{ docsDialogTotal !== 1 ? 's' : '' }} anexado{{ docsDialogTotal !== 1 ? 's' : '' }}</template>
            </div>
          </div>
          <button
            v-if="docsDialogProcessoId"
            class="docs-btn-importar"
            :disabled="docsDialogUploading"
            @click="docsDialogInputRef?.click()"
            title="Importar documentos"
          >
            <q-spinner v-if="docsDialogUploading" size="14px" />
            <q-icon v-else name="upload_file" size="16px" />
            {{ docsDialogUploading ? 'Enviando...' : 'Importar' }}
          </button>
          <q-btn flat round dense icon="close" style="color:#aaa" @click="dialogDocs = false" />
        </div>

        <input
          ref="docsDialogInputRef"
          type="file"
          multiple
          accept=".pdf,.jpg,.jpeg,.png,.docx,.doc,.xlsx"
          style="display:none"
          @change="importarNoDialog($event.target.files); $event.target.value = ''"
        />

        <div v-if="docsDialogLoading" class="docs-empty">
          <q-spinner size="32px" color="green-4" />
          <p>Buscando documentos...</p>
        </div>

        <div v-else-if="!docsDialogProcessoId" class="docs-empty">
          <q-icon name="link_off" size="40px" style="color:rgba(255,255,255,0.15)" />
          <p>Processo não vinculado a um registro de prazos.</p>
        </div>

        <template v-else>
          <div v-if="docsDialogTotal === 0" class="docs-empty" style="padding: 24px 0 8px">
            <q-icon name="folder_off" size="40px" style="color:rgba(255,255,255,0.15)" />
            <p>Nenhum documento foi anexado a este processo.</p>
          </div>

          <div v-else class="docs-cats">
            <template v-for="cat in categoriasDocs" :key="cat.key">
              <div v-if="docsDialogLista[cat.key] && docsDialogLista[cat.key].length" class="docs-cat">
                <div class="docs-cat-label">{{ cat.label }}</div>
                <div class="docs-cat-files">
                  <div v-for="arq in docsDialogLista[cat.key]" :key="arq.id" class="docs-file">
                    <q-icon :name="arq.tipo?.startsWith('image/') ? 'image' : arq.tipo === 'application/pdf' ? 'picture_as_pdf' : 'insert_drive_file'" size="20px" class="docs-file-icon" />
                    <div class="docs-file-info">
                      <div class="docs-file-nome">{{ arq.nome }}</div>
                      <div class="docs-file-meta">
                        <span>{{ formatarTamanho(arq.tamanho) }}</span>
                        <span v-if="formatarDataUpload(arq.created_at)" class="docs-file-data">
                          · Enviado em {{ formatarDataUpload(arq.created_at) }}
                        </span>
                      </div>
                    </div>
                    <div class="docs-file-acoes">
                      <button class="docs-btn-ver" @click="verDoc(arq)" title="Visualizar">
                        <q-icon name="visibility" size="15px" />
                      </button>
                      <button class="docs-btn-baixar" @click="baixarDoc(arq)" title="Baixar">
                        <q-icon name="download" size="15px" />
                      </button>
                      <button class="docs-btn-del" @click="removerDocDialog(arq)" title="Excluir">
                        <q-icon name="delete_outline" size="15px" />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </template>
            <!-- Categorias que não estão em categoriasDocs (Baixa, Arquivamento) -->
            <template v-for="(arqs, cat) in docsDialogLista" :key="'extra_' + cat">
              <div v-if="!categoriasDocs.find(c => c.key === cat) && arqs.length" class="docs-cat">
                <div class="docs-cat-label">{{ cat }}</div>
                <div class="docs-cat-files">
                  <div v-for="arq in arqs" :key="arq.id" class="docs-file">
                    <q-icon :name="arq.tipo?.startsWith('image/') ? 'image' : arq.tipo === 'application/pdf' ? 'picture_as_pdf' : 'insert_drive_file'" size="20px" class="docs-file-icon" />
                    <div class="docs-file-info">
                      <div class="docs-file-nome">{{ arq.nome }}</div>
                      <div class="docs-file-meta">
                        <span>{{ formatarTamanho(arq.tamanho) }}</span>
                        <span v-if="formatarDataUpload(arq.created_at)" class="docs-file-data">
                          · Enviado em {{ formatarDataUpload(arq.created_at) }}
                        </span>
                      </div>
                    </div>
                    <div class="docs-file-acoes">
                      <button class="docs-btn-ver" @click="verDoc(arq)" title="Visualizar">
                        <q-icon name="visibility" size="15px" />
                      </button>
                      <button class="docs-btn-baixar" @click="baixarDoc(arq)" title="Baixar">
                        <q-icon name="download" size="15px" />
                      </button>
                      <button class="docs-btn-del" @click="removerDocDialog(arq)" title="Excluir">
                        <q-icon name="delete_outline" size="15px" />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </template>
          </div>

          <!-- Zona de drop permanente -->
          <div class="docs-dropzone" @click="docsDialogInputRef?.click()">
            <q-icon name="cloud_upload" size="20px" style="color:rgba(255,255,255,0.25)" />
            <span>Arraste arquivos aqui ou <u>clique para selecionar</u></span>
          </div>
        </template>
      </div>
    </q-dialog>

    <!-- Dialog: Importar Resumo -->
    <q-dialog v-model="dialogImportarResumo" :maximized="false">
      <div class="imp-resumo-dialog">
        <!-- Header -->
        <div class="imp-resumo-header">
          <q-icon name="download_for_offline" size="20px" style="color:#60a5fa" />
          <span class="imp-resumo-title">{{ importarResumoParaGuia ? 'Puxar Observação e Resumo' : 'Importar Resumo' }}</span>
          <button class="imp-resumo-close" @click="fecharImportarResumo">
            <q-icon name="close" size="18px" />
          </button>
        </div>

        <!-- Corpo: lista + preview -->
        <div class="imp-resumo-body">
          <!-- Coluna esquerda: busca + lista -->
          <div class="imp-resumo-col-lista">
            <div class="imp-resumo-search-wrap">
              <q-icon name="search" size="16px" style="color:rgba(255,255,255,0.4)" />
              <input
                v-model="buscaImportarResumo"
                class="imp-resumo-search"
                placeholder="Buscar empresa..."
                autofocus
              />
            </div>
            <div class="imp-resumo-list">
              <div
                v-for="reg in processosParaImportar"
                :key="reg.id"
                class="imp-resumo-item"
                :class="{ 'imp-resumo-item--ativo': regImportarSelecionado?.id === reg.id }"
                @click="regImportarSelecionado = reg"
              >
                <div class="imp-resumo-item-nome">{{ reg.razaoSocial || '—' }}</div>
                <div class="imp-resumo-item-data">{{ reg.dataFormatada || '' }}</div>
              </div>
              <div v-if="!processosParaImportar.length" class="imp-resumo-empty">
                Nenhum processo encontrado
              </div>
            </div>
          </div>

          <!-- Coluna direita: pré-visualização -->
          <div class="imp-resumo-col-preview">
            <div v-if="!regImportarSelecionado" class="imp-resumo-preview-vazio">
              <q-icon name="touch_app" size="32px" style="color:rgba(255,255,255,0.15)" />
              <span>Selecione um processo para ver a pré-visualização</span>
            </div>
            <div v-else class="imp-resumo-preview">
              <div class="imp-resumo-preview-nome">{{ regImportarSelecionado.razaoSocial }}</div>

              <template v-if="regImportarSelecionado.empresa?.some(d => d.valor)">
                <div class="imp-resumo-preview-secao">Empresa</div>
                <div v-for="d in regImportarSelecionado.empresa.filter(d => d.valor)" :key="d.label" class="imp-resumo-preview-campo">
                  <span class="imp-resumo-preview-label">{{ d.label }}</span>
                  <span class="imp-resumo-preview-valor">{{ d.valor }}</span>
                </div>
              </template>

              <template v-if="regImportarSelecionado.socio?.some(d => d.valor)">
                <div class="imp-resumo-preview-secao">Sócio Administrador</div>
                <div v-for="d in camposSocioVisiveis(regImportarSelecionado.socio)" :key="d.label" class="imp-resumo-preview-campo">
                  <span class="imp-resumo-preview-label">{{ d.label }}</span>
                  <span class="imp-resumo-preview-valor">{{ d.valor }}</span>
                </div>
              </template>

              <template v-for="(socioCampos, si) in sociosExtrasDoReg(regImportarSelecionado)" :key="'imp-socio-' + si">
                <div class="imp-resumo-preview-secao">Sócio {{ si + 2 }}</div>
                <div v-for="d in camposSocioVisiveis(socioCampos)" :key="d.label" class="imp-resumo-preview-campo">
                  <span class="imp-resumo-preview-label">{{ d.label }}</span>
                  <span class="imp-resumo-preview-valor">{{ d.valor }}</span>
                </div>
              </template>

              <template v-if="quadroNomesDoReg(regImportarSelecionado)">
                <div class="imp-resumo-preview-secao">Quadro Societário</div>
                <div class="imp-resumo-preview-campo">
                  <span class="imp-resumo-preview-valor" style="white-space:pre-line;font-weight:700">{{ quadroNomesDoReg(regImportarSelecionado) }}</span>
                </div>
              </template>

              <template v-if="regImportarSelecionado.taxas?.some(t => t.valor)">
                <div class="imp-resumo-preview-secao">Taxas</div>
                <div v-for="t in regImportarSelecionado.taxas.filter(t => t.valor)" :key="t.label" class="imp-resumo-preview-campo">
                  <span class="imp-resumo-preview-label">{{ t.label }}</span>
                  <span class="imp-resumo-preview-valor">{{ t.valor }}</span>
                </div>
              </template>
            </div>
          </div>
        </div>

        <!-- Footer -->
        <div class="imp-resumo-footer">
          <button class="imp-resumo-cancelar" @click="fecharImportarResumo">Cancelar</button>
          <button
            class="imp-resumo-confirmar"
            :disabled="!regImportarSelecionado"
            @click="importarResumo(regImportarSelecionado)"
          >
            <q-icon name="check" size="16px" />
            {{ importarResumoParaGuia ? 'Confirmar' : 'Confirmar Importação' }}
          </button>
        </div>
      </div>
    </q-dialog>

    <!-- Dialog: Editar Resumo (inline, sem sair da página) -->
    <q-dialog v-model="dialogEditarResumo" persistent>
      <div class="edit-resumo-dialog">
        <div class="edit-resumo-header">
          <q-icon name="edit_note" size="20px" style="color:#fbbf24" />
          <div class="edit-resumo-header-text">
            <span class="edit-resumo-title">Editar Resumo</span>
            <span v-if="resumoModalTitulo" class="edit-resumo-sub">{{ resumoModalTitulo }}</span>
          </div>
          <button class="edit-resumo-close" @click="cancelarEdicaoResumoModal">
            <q-icon name="close" size="18px" />
          </button>
        </div>

        <div class="edit-resumo-body">
          <div class="edit-resumo-section">
            <div class="edit-resumo-section-title"><q-icon name="business" size="14px" /> Dados da Empresa</div>
            <div class="edit-resumo-grid">
              <div
                v-for="doc in docsEmpresa"
                :key="doc.label"
                class="edit-resumo-field"
                :class="{ 'edit-resumo-field--invalido': doc.valor && !campoValido(doc) }"
              >
                <label class="edit-resumo-label">{{ doc.label }}</label>
                <input
                  :value="doc.valor"
                  class="edit-resumo-input"
                  :placeholder="placeholderCampo(doc)"
                  :type="doc.tipo === 'email' ? 'email' : 'text'"
                  :style="doc.tipo === 'senha' ? 'text-transform:none' : ''"
                  :inputmode="inputmodeCampo(doc)"
                  @input="onInputDoc(doc, $event)"
                />
              </div>
            </div>
          </div>

          <div class="edit-resumo-section">
            <div class="edit-resumo-section-title"><q-icon name="person" size="14px" /> Dados do Sócio</div>
            <div
              v-for="(socio, si) in sociosLista"
              :key="'modal-socio-' + socio.id"
              class="edit-resumo-socio-block"
              :class="{ 'edit-resumo-socio-block--extra': si > 0 }"
            >
              <div v-if="si > 0" class="edit-resumo-socio-head">
                <span>Sócio {{ si + 1 }}</span>
                <button type="button" class="edit-resumo-socio-remove" @click="removerSocio(socio.id)">
                  <q-icon name="close" size="13px" />
                </button>
              </div>
              <div class="edit-resumo-grid">
                <div
                  v-for="doc in socio.campos"
                  :key="doc.label"
                  class="edit-resumo-field"
                  :class="{ 'edit-resumo-field--invalido': doc.valor && !campoValido(doc) }"
                >
                  <label class="edit-resumo-label">{{ doc.label }}</label>
                  <input
                    :value="doc.valor"
                    class="edit-resumo-input"
                    :placeholder="placeholderCampo(doc)"
                    :type="doc.tipo === 'email' ? 'email' : 'text'"
                    :style="doc.tipo === 'senha' ? 'text-transform:none' : ''"
                    :inputmode="inputmodeCampo(doc)"
                    @input="onInputSocioCampo(doc, $event)"
                  />
                </div>
              </div>
            </div>
            <button type="button" class="edit-resumo-add-socio" @click="adicionarSocio">
              <q-icon name="person_add" size="15px" />
              Adicionar sócio
            </button>
            <div v-if="sociosLista.length > 1 && quadroSocietarioNomes" class="edit-resumo-quadro">
              <div class="edit-resumo-quadro-label">Quadro Societário</div>
              <div class="edit-resumo-quadro-text">{{ quadroSocietarioNomes }}</div>
            </div>
          </div>

          <div class="edit-resumo-section">
            <div class="edit-resumo-section-title"><q-icon name="payments" size="14px" /> Taxas e Custos</div>
            <div class="edit-resumo-grid">
              <div v-for="taxa in taxas" :key="taxa.label" class="edit-resumo-field">
                <label class="edit-resumo-label">{{ taxa.label }}</label>
                <div v-if="taxa.tipo === 'simnom'" class="edit-resumo-simnom">
                  <button
                    :class="['edit-resumo-simnom-btn', taxa.valor === 'SIM' && 'edit-resumo-simnom-btn--sim']"
                    @click="taxa.valor = taxa.valor === 'SIM' ? '' : 'SIM'"
                  >SIM</button>
                  <button
                    :class="['edit-resumo-simnom-btn', taxa.valor === 'NÃO' && 'edit-resumo-simnom-btn--nom']"
                    @click="taxa.valor = taxa.valor === 'NÃO' ? '' : 'NÃO'"
                  >NÃO</button>
                </div>
                <div v-else class="edit-resumo-input-wrap">
                  <span class="edit-resumo-prefix">R$</span>
                  <input
                    :value="taxa.valor"
                    class="edit-resumo-input"
                    placeholder="0,00"
                    inputmode="numeric"
                    @input="onInputDoc(taxa, $event)"
                  />
                </div>
              </div>
            </div>
          </div>

          <div class="edit-resumo-section">
            <div class="edit-resumo-section-title"><q-icon name="notes" size="14px" /> Observação</div>
            <textarea
              v-model="observacao"
              class="edit-resumo-textarea"
              placeholder="Anotações livres..."
              rows="3"
            />
          </div>
        </div>

        <div class="edit-resumo-footer">
          <button class="edit-resumo-btn edit-resumo-btn--cancel" @click="cancelarEdicaoResumoModal">Cancelar</button>
          <button class="edit-resumo-btn edit-resumo-btn--save" :disabled="salvandoEdicaoResumo" @click="salvarEdicaoResumoModal">
            <q-spinner-dots v-if="salvandoEdicaoResumo" size="16px" color="white" />
            <template v-else><q-icon name="save" size="16px" /> Salvar</template>
          </button>
        </div>
      </div>
    </q-dialog>

    <!-- Modal: Confirmação de Envio Baixa -->
    <transition name="modal-fade">
      <div v-if="mostrarModalEnvio" class="env-overlay" @click.self="mostrarModalEnvio = false">
        <div class="env-modal">

          <!-- Header -->
          <div class="env-modal-head">
            <div class="env-check-icon">
              <q-icon name="check_circle" size="28px" color="white" />
            </div>
            <div class="col">
              <div class="env-modal-title">Processo concluído!</div>
              <div class="env-modal-sub">{{ empresaBaixaEnvio }} · {{ processoBaixaEnvio }}</div>
            </div>
            <button class="env-close-btn" @click="mostrarModalEnvio = false">
              <q-icon name="close" size="18px" />
            </button>
          </div>

          <!-- Status de cada ação -->
          <div class="env-status-list">
            <!-- Relatório baixado -->
            <div class="env-status-item env-status-item--ok">
              <div class="env-status-icon env-si--ok">
                <q-icon name="download_done" size="16px" />
              </div>
              <span class="env-status-label">Relatório baixado</span>
              <q-icon name="check_circle" size="20px" class="env-si-check" />
            </div>

            <!-- WhatsApp -->
            <div class="env-status-item" :class="{
              'env-status-item--ok':      statusWhats === 'ok',
              'env-status-item--error':   statusWhats === 'error',
              'env-status-item--sending': statusWhats === 'sending',
              'env-status-item--skip':    statusWhats === 'skip',
            }">
              <div class="env-status-icon" :class="{
                'env-si--ok':      statusWhats === 'ok',
                'env-si--error':   statusWhats === 'error',
                'env-si--sending': statusWhats === 'sending',
                'env-si--idle':    statusWhats === 'idle' || statusWhats === 'skip',
              }">
                <q-icon name="chat" size="16px" />
              </div>
              <span class="env-status-label">
                WhatsApp
                <span v-if="statusWhats === 'skip'" class="env-status-hint">— não configurado</span>
              </span>
              <q-icon v-if="statusWhats === 'ok'"      name="check_circle" size="20px" class="env-si-check" />
              <q-icon v-else-if="statusWhats === 'error'"   name="cancel"       size="20px" class="env-si-x" />
              <q-spinner v-else-if="statusWhats === 'sending'" size="20px" color="green-4" />
            </div>
          </div>

          <button class="env-fechar-btn" @click="mostrarModalEnvio = false">Fechar</button>

        </div>
      </div>
    </transition>

  </q-layout>
</template>

<script setup>
import { ref, computed, watch, onMounted, onUnmounted } from 'vue'
import { useRouter } from 'vue-router'
import JSZip from 'jszip'
import { useQuasar } from 'quasar'
import { jsPDF } from 'jspdf'
import autoTable from 'jspdf-autotable'
import * as XLSX from 'xlsx'
import { supabase, processoToDb, processoFromDb, historicoToDb, historicoFromDb, configToDb, configFromDb } from '../lib/supabase.js'
import { definirSuspensaoSistema, listarUsuariosAcesso, definirAcessoUsuario } from '../lib/sistema.js'
import { r2Upload, r2Delete, r2ViewUrl, r2DownloadUrl } from '../lib/r2.js'

const $q     = useQuasar()
const router = useRouter()

const currentUser = ref(null)
supabase.auth.getSession().then(({ data: { session } }) => {
  currentUser.value = session?.user ?? null
})
supabase.auth.onAuthStateChange((_event, session) => {
  currentUser.value = session?.user ?? null
})
const isAdmin          = computed(() => currentUser.value?.user_metadata?.admin === true || currentUser.value?.app_metadata?.admin === true)
const sistemaSuspenso  = ref(false)
const sistemaAcao      = ref(false)
const usuariosLista    = ref([])
const usuariosCarregando = ref(false)
const usuariosErro     = ref('')
const usuarioAcaoId    = ref(null)

const copiado = ref('')

// ── Painel de anotações fixo ─────────────────────────────────────────────────
const NOTAS_FIXAS_TEXTO = `WMS CONSULTORIA CONTÁBIL LTDA
CNPJ: 32197702000101
CRC: MA-001359/O-7
DATA DE EXPEDIÇÃO: 26/05/2023

WERBTH MAYKON SALAZAR
CPF: 00893621366
CRC: 013726/O-3
DATA DE EXPEDIÇÃO: 22/01/2016

ENDEREÇO PF/PJ: Avenida Daniel de La Touche, Nº 987, Cond: Res. da Ilha, Torre Comercial: 02, Andar 7, Sala: 701, Bairro: Maranhão Novo, São Luís/MA, CEP: 65.061-021.`

const notasTexto     = ref('')
const notasExpandido = ref(false)
const notasCopiado   = ref(false)
const notasPainelRef = ref(null)
let   _notasTimer    = null

async function carregarNotas(processoId) {
  if (!processoId) { notasTexto.value = ''; return }
  const { data } = await supabase
    .from('notas')
    .select('texto')
    .eq('processo_id', processoId)
    .single()
  notasTexto.value = data?.texto || ''
}

function salvarNotas() {
  clearTimeout(_notasTimer)
  _notasTimer = setTimeout(async () => {
    if (!regAberto.value) return
    await supabase.from('notas').upsert(
      { processo_id: regAberto.value, texto: notasTexto.value, updated_at: new Date().toISOString() },
      { onConflict: 'processo_id' }
    )
  }, 800)
}

function copiarNotas() {
  if (!notasTexto.value) return
  navigator.clipboard.writeText(notasTexto.value).then(() => {
    notasCopiado.value = true
    setTimeout(() => { notasCopiado.value = false }, 2000)
  })
}

function toggleNotas() {
  const el = notasPainelRef.value
  notasExpandido.value = !notasExpandido.value
  if (!notasExpandido.value && el) {
    // Ao ocultar, limpa tamanho manual para o header voltar ao tamanho natural
    el.style.width  = ''
    el.style.height = ''
  } else if (notasExpandido.value && el && !el.style.height) {
    // Ao abrir pela primeira vez sem resize, define tamanho padrão
    el.style.width  = '340px'
    el.style.height = '340px'
  }
}

function confirmarApagarNotas() {
  $q.dialog({
    title: 'Apagar anotações',
    message: 'Tem certeza que deseja apagar todas as anotações deste processo?',
    cancel: { label: 'Cancelar', flat: true },
    ok: { label: 'Apagar', color: 'negative' },
  }).onOk(async () => {
    notasTexto.value = ''
    if (!regAberto.value) return
    await supabase.from('notas').upsert(
      { processo_id: regAberto.value, texto: '', updated_at: new Date().toISOString() },
      { onConflict: 'processo_id' }
    )
  })
}

function iniciarResizeNotas(e) {
  const el = notasPainelRef.value
  if (!el) return
  const startX = e.clientX
  const startY = e.clientY
  const startW = el.offsetWidth
  const startH = el.offsetHeight

  function onMove(ev) {
    const dx = startX - ev.clientX  // painel ancorado à direita: arrastar à esq. aumenta largura
    const dy = startY - ev.clientY  // painel ancorado em baixo: arrastar p/ cima aumenta altura
    el.style.width  = Math.max(220, startW + dx) + 'px'
    el.style.height = Math.max(100, startH + dy) + 'px'
  }
  function onUp() {
    document.removeEventListener('mousemove', onMove)
    document.removeEventListener('mouseup', onUp)
  }
  document.addEventListener('mousemove', onMove)
  document.addEventListener('mouseup', onUp)
}

function copiarInfo(key) {
  // CNPJ não é etapa, vem do Resumo (docsEmpresa)
  const valor = key === 'cnpj' ? cnpjResumoAtual.value : etapaValor(key)
  if (!valor) return
  navigator.clipboard.writeText(valor).then(() => {
    copiado.value = key
    setTimeout(() => { copiado.value = '' }, 2000)
  })
}
const nomeUsuarioLogado = computed(() =>
  currentUser.value?.user_metadata?.nome
  || currentUser.value?.email?.split('@')[0]
  || ''
)
const drawer = ref(true)
const _navSalvo = JSON.parse(localStorage.getItem('wms_nav_state') || 'null')
const activeNav  = ref(_navSalvo?.activeNav  || 'Dashboard')
watch([activeNav, isAdmin], ([nav, admin]) => {
  if (nav === 'Preferências' && admin) carregarUsuarios()
}, { immediate: true })

const lightMode = ref(JSON.parse(localStorage.getItem('wms_light_mode') || 'false'))
watch(lightMode, v => localStorage.setItem('wms_light_mode', JSON.stringify(v)))

const activeStep = ref(0)
const regAberto       = ref(_navSalvo?.regAberto       || null)
const regAbertoSessao2 = ref(_navSalvo?.regAbertoSessao2 || null)
const dialogPrazo  = ref(false)
const ctrlSessao1  = ref(_navSalvo?.ctrlSessao1 || null)
const ctrlSessao2  = ref(_navSalvo?.ctrlSessao2 || null)
const ctrlSessao3  = ref(_navSalvo?.ctrlSessao3 || null)

function salvarNavState() {
  localStorage.setItem('wms_nav_state', JSON.stringify({
    activeNav:         activeNav.value,
    regAberto:         regAberto.value,
    regAbertoSessao2:  regAbertoSessao2.value,
    ctrlSessao1:       ctrlSessao1.value,
    ctrlSessao2:       ctrlSessao2.value,
    ctrlSessao3:       ctrlSessao3.value,
  }))
}
watch([activeNav, regAberto, regAbertoSessao2, ctrlSessao1, ctrlSessao2, ctrlSessao3], salvarNavState)

// Flush etapas no Supabase ao sair das sessões
watch(ctrlSessao1, (nova, anterior) => {
  if (anterior === 'Constituição' && nova !== 'Constituição') _flushEtapas()
})
watch(ctrlSessao2, (nova, anterior) => {
  if (anterior === 'Baixa' && nova !== 'Baixa') _flushEtapasBaixa()
})
const mostrarSugestoes   = ref(false)
const sugestoesFiltradas = ref([])

// ── Municípios do Brasil (IBGE, lazy-load) ──
const municipiosBrasil   = ref([])
const municipiosFiltrados = ref([])
const mostrarMunicipios  = ref(false)
let   _municipiosCarregados = false

async function carregarMunicipios() {
  if (_municipiosCarregados) return
  try {
    const res  = await fetch('https://servicodados.ibge.gov.br/api/v1/localidades/municipios?orderBy=nome')
    const data = await res.json()
    municipiosBrasil.value = data.map(m => {
      const uf = m.microrregiao?.mesorregiao?.UF?.sigla || ''
      return uf ? `${m.nome} - ${uf}` : m.nome
    })
    _municipiosCarregados = true
  } catch { /* usa campo livre se a API falhar */ }
}

async function filtrarMunicipios(val) {
  mostrarMunicipios.value = true
  const q = (val || '').trim().toLowerCase()
  if (!q || q.length < 2) { municipiosFiltrados.value = []; return }
  await carregarMunicipios()
  municipiosFiltrados.value = municipiosBrasil.value
    .filter(m => m.toLowerCase().includes(q))
    .slice(0, 10)
}

function fecharMunicipios() {
  setTimeout(() => { mostrarMunicipios.value = false }, 150)
}

function selecionarMunicipio(etapa, nome, saveFn) {
  etapa.valor = nome
  mostrarMunicipios.value = false
  saveFn()
}
const inputAnexoRef      = ref(null)
const catAnexoAtiva      = ref('')
const anexosExpandido    = ref(false)
const uploadAndo         = ref(false)
const docsAnexados       = ref({})
const outroNomeConstTemp = ref('')   // nome personalizado para documentos da categoria OUTROS
watch(regAberto, (id) => carregarDocsAnexados(id), { immediate: true })
watch(regAberto, (id) => carregarNotas(id), { immediate: true })

const totalAnexos = computed(() =>
  Object.values(docsAnexados.value).reduce((acc, arr) => acc + (arr?.length || 0), 0)
)

async function carregarDocsAnexados(processoId) {
  if (!processoId) { docsAnexados.value = {}; return }
  const { data } = await supabase.from('documentos').select('*').eq('processo_id', processoId).order('created_at')
  const grouped = {}
  for (const d of data || []) {
    if (!grouped[d.categoria]) grouped[d.categoria] = []
    grouped[d.categoria].push({ id: d.id, nome: d.nome, tamanho: d.tamanho, tipo: d.tipo, r2_key: d.r2_key, created_at: d.created_at })
  }
  docsAnexados.value = grouped
}

const categoriasDocs = [
  { key: 'relatorio',       label: 'RELATÓRIO GERAL' },
  { key: 'contrato_social', label: 'CONTRATO SOCIAL AUTENTICADO' },
  { key: 'cnpj',            label: 'CNPJ' },
  { key: 'qsa',             label: 'QSA' },
  { key: 'sintegra',        label: 'SINTEGRA' },
  { key: 'outros',          label: 'OUTROS' },
]

// ══ ETAPAS DA CONSTITUIÇÃO ══
const etapasPadrao = [
  { key: 'empresa',    titulo: 'Empresa',                     tipo: 'texto',  placeholder: 'Nome da empresa' },
  { key: 'processo',   titulo: 'Tipos de processos',          tipo: 'select', opcoes: ['Saiu', 'Baixa', 'Nova empresa', 'Abertura', 'Alteração', 'Transformação'] },
  { key: 'localizacao',titulo: 'Localização',                 tipo: 'texto',  placeholder: 'Município' },
  { key: 'assinatura', titulo: 'Tipo de Assinatura',          tipo: 'select', opcoes: ['GOV', 'Certificado'] },
  { key: 'protocolo',  titulo: 'Protocolo',                   tipo: 'texto',  placeholder: 'Número do protocolo' },
  { key: 'redesim',    titulo: 'REDE SIM',                    tipo: 'ok' },
  { key: 'dbe',        titulo: 'DBE',                         tipo: 'ok' },
  { key: 'fcn',        titulo: 'FCN',                         tipo: 'ok' },
  { key: 'taxa',       titulo: 'Taxa',                        tipo: 'ok' },
  { key: 'contrato',   titulo: 'Data do Contrato Autenticado',tipo: 'data' },
  { key: 'semfaz',     titulo: 'Senha SEMFAZ e Alvará',       tipo: 'texto',  placeholder: 'Senha SEMFAZ' },
  { key: 'nfse_senha', titulo: 'Senha NFS-e (Portal)',        tipo: 'texto',  placeholder: 'Senha de acesso ao portal NFS-e' },
  { key: 'estado',     titulo: 'Ativar no Estado',            tipo: 'toggle', opcoes: ['OK', 'NA'],
    subItens: [
      { key: 'requerimento', label: 'Requerimento',       temProtocolo: false },
      { key: 'extrato',      label: 'Extrato Bancário',   temProtocolo: false },
      { key: 'luz',          label: 'Conta de Luz',       temProtocolo: false },
      { key: 'aluguel',      label: 'Contrato de Aluguel',temProtocolo: false },
      { key: 'crc',          label: 'Certidão CRC',       temProtocolo: true  },
    ]
  },
  { key: 'sefaznet',   titulo: 'Senha SEFAZ NET',             tipo: 'texto',  placeholder: 'Senha SEFAZ NET' },
  { key: 'regime',     titulo: 'Regime',                      tipo: 'select', opcoes: ['Simples Nacional', 'Lucro Presumido', 'Lucro Real'] },
  { key: 'dominio',    titulo: 'Cadastro Domínio',            tipo: 'toggle', opcoes: ['OK', 'Falta'] },
  { key: 'veri',       titulo: 'Cadastro Veri',               tipo: 'toggle', opcoes: ['OK', 'Falta'] },
  { key: 'alv_bombeiro', titulo: 'Alvará Bombeiro',                        tipo: 'ok' },
  { key: 'alv_prefeit',  titulo: 'Alvará Prefeitura',                      tipo: 'ok' },
  { key: 'alv_vigilanc', titulo: 'Alvará da Vigilância Sanitária',         tipo: 'ok' },
  { key: 'alv_ambiente', titulo: 'Alvará do Meio Ambiente',                tipo: 'ok' },
  { key: 'proc_fisica',  titulo: 'Procuração Pessoa Física',               tipo: 'ok' },
  { key: 'proc_juridica',titulo: 'Procuração Pessoa Jurídica',             tipo: 'ok' },
  { key: 'sintegra_up',  titulo: 'Atualizar SINTEGRA',                     tipo: 'ok' },
  { key: 'regime_trib',  titulo: 'Atualizar Regime Tributário Município',  tipo: 'ok' },
  { key: 'contabilista', titulo: 'Verificar Contabilista',                 tipo: 'ok' },
]

const etapas = ref(carregarEtapas(_navSalvo?.regAberto || null, true))
const procSaiEntraAberto = ref(false)

// processoId=null → usa chave legada 'wms_constituicao'
// usarFallbackLegado=true → ao trocar de processo, não herda etapas de outro processo
function carregarEtapas(processoId, usarFallbackLegado = false) {
  let salvas = null
  if (processoId) {
    salvas = JSON.parse(localStorage.getItem(`wms_etapas_${processoId}`) || 'null')
    if (!salvas && usarFallbackLegado) {
      salvas = JSON.parse(localStorage.getItem('wms_constituicao') || 'null')
    }
  } else {
    salvas = JSON.parse(localStorage.getItem('wms_constituicao') || 'null')
  }
  return etapasPadrao.map(e => {
    const s = salvas?.find(x => x.key === e.key)
    const subStatus = { ...(s?.subStatus || {}) }
    if (e.subItens) {
      e.subItens.forEach(si => {
        if (!subStatus[si.key]) subStatus[si.key] = { status: '', protocolo: '' }
      })
    }
    let procItens = s?.procItens
    if (e.key === 'processo' && !Array.isArray(procItens)) {
      procItens = []
      if (s?.statusItens && Object.keys(s.statusItens).length > 0) {
        ;(e.opcoes || []).forEach(op => {
          if (s.statusItens[op]?.ativo) procItens.push({ tipo: op, desc: s.statusItens[op].desc || '' })
        })
      } else if (s?.valor) {
        s.valor.split(' / ').forEach(part => {
          const idx = part.indexOf(' + ')
          const tipo = idx !== -1 ? part.slice(0, idx).trim() : part.trim()
          const desc = idx !== -1 ? part.slice(idx + 3).trim() : ''
          const match = e.opcoes?.find(op => op.toUpperCase() === tipo.toUpperCase())
          if (match) procItens.push({ tipo: match, desc })
        })
      }
    }
    return { ...e, status: s?.status || '', obs: s?.obs || '', valor: s?.valor || '', concluidaEm: s?.concluidaEm || '', statusItens: s?.statusItens || {}, procItens: procItens || [], subStatus, saiItens: s?.saiItens || [], entraItens: s?.entraItens || [] }
  })
}

// Mapeia etapas salvas (banco) para o formato vivo, preservando a definição padrão.
function hidratarEtapas(etapasSalvas) {
  return etapasPadrao.map(e => {
    const salva = etapasSalvas.find(s => s.key === e.key)
    const subStatus = e.subItens
      ? Object.fromEntries(e.subItens.map(si => [si.key, salva?.subStatus?.[si.key] || { status: '', protocolo: '' }]))
      : (salva?.subStatus || {})
    if (!salva) return { ...e, status: '', obs: '', valor: '', concluidaEm: '', statusItens: {}, procItens: [], subStatus }
    let procItens = salva.procItens
    if (e.key === 'processo' && !Array.isArray(procItens)) {
      procItens = []
      // Migração: formato checkbox antigo (statusItens) → procItens
      if (salva.statusItens && Object.keys(salva.statusItens).length > 0) {
        ;(e.opcoes || []).forEach(op => {
          if (salva.statusItens[op]?.ativo) procItens.push({ tipo: op, desc: salva.statusItens[op].desc || '' })
        })
      } else if (salva.valor) {
        // Migração: formato string antigo → procItens
        salva.valor.split(' / ').forEach(part => {
          const idx = part.indexOf(' + ')
          const tipo = idx !== -1 ? part.slice(0, idx).trim() : part.trim()
          const desc = idx !== -1 ? part.slice(idx + 3).trim() : ''
          const match = e.opcoes?.find(op => op.toUpperCase() === tipo.toUpperCase())
          if (match) procItens.push({ tipo: match, desc })
        })
      }
    }
    return { ...e, ...salva, procItens: procItens || [], subStatus }
  })
}

// ── BAIXA ──
const etapasBaixaPadrao = [
  { key: 'empresa',           titulo: 'Empresa',                       tipo: 'texto',     placeholder: 'Nome da empresa' },
  { key: 'processo',          titulo: 'Tipos de processos',            tipo: 'select',    opcoes: ['Saiu', 'Baixa', 'Nova empresa', 'Abertura', 'Alteração', 'Transformação'] },
  { key: 'localizacao',       titulo: 'Localização',                   tipo: 'texto',     placeholder: 'Município' },
  { key: 'assinatura',        titulo: 'Tipo de Assinatura',            tipo: 'select',    opcoes: ['GOV', 'Certificado'] },
  { key: 'arquivamento',      titulo: 'Arquivamento de Informações',   tipo: 'checklist', itens: [
    'CNPJ', 'QSA', 'SINTEGRA', 'RELATÓRIO FISCAL',
    'FICHA CADASTRAL DO MUNICÍPIO', 'FICHA CADASTRAL DO ESTADO',
    'EXTRATO DE DEB MUNICÍPIO', 'EXTRATO DE DEB ESTADO', 'OUTROS'
  ]},
  { key: 'exclusao_contador', titulo: 'Exclusão do Contador',         tipo: 'ok' },
  { key: 'cancelamento_proc', titulo: 'Cancelamento da Procuração',   tipo: 'ok' },
  { key: 'exclusao_veri',     titulo: 'Exclusão do Veri',             tipo: 'ok' },
  { key: 'protocolo',         titulo: 'Protocolo',                    tipo: 'texto',     placeholder: 'Número do protocolo' },
  { key: 'redesim',           titulo: 'REDE SIM',                     tipo: 'ok' },
  { key: 'fcn',               titulo: 'FCN',                          tipo: 'ok' },
  { key: 'taxa',              titulo: 'Taxa',                         tipo: 'ok' },
  { key: 'contrato',          titulo: 'Data do Contrato Autenticado', tipo: 'data' },
]

function carregarEtapasBaixa() {
  const salvas = JSON.parse(localStorage.getItem('wms_baixa') || 'null')
  return etapasBaixaPadrao.map(e => {
    const s = salvas?.find(x => x.key === e.key)
    const statusItens = { ...(s?.statusItens || {}) }
    if (e.itens) e.itens.forEach(item => { if (!statusItens[item]) statusItens[item] = '' })
    let procItens = s?.procItens
    if (e.key === 'processo' && !Array.isArray(procItens)) {
      procItens = []
      if (s?.statusItens && Object.keys(s.statusItens).length > 0) {
        ;(e.opcoes || []).forEach(op => {
          if (s.statusItens[op]?.ativo) procItens.push({ tipo: op, desc: s.statusItens[op].desc || '' })
        })
      } else if (s?.valor) {
        s.valor.split(' / ').forEach(part => {
          const idx = part.indexOf(' + ')
          const tipo = idx !== -1 ? part.slice(0, idx).trim() : part.trim()
          const desc = idx !== -1 ? part.slice(idx + 3).trim() : ''
          const match = e.opcoes?.find(op => op.toUpperCase() === tipo.toUpperCase())
          if (match) procItens.push({ tipo: match, desc })
        })
      }
    }
    const procFinal = procItens || []
    const valorNorm = (e.key === 'processo' && procFinal.filter(i => i.tipo).length)
      ? procFinal.filter(i => i.tipo).map(i => i.desc?.trim() ? `${i.tipo.toUpperCase()} ${i.desc}` : i.tipo.toUpperCase()).join(' / ')
      : (s?.valor || '')
    return { ...e, status: s?.status || '', obs: s?.obs || '', valor: valorNorm, concluidaEm: s?.concluidaEm || '', statusItens, procItens: procFinal, saiItens: s?.saiItens || [], entraItens: s?.entraItens || [] }
  })
}

const etapasBaixa = ref(carregarEtapasBaixa())

function hidratarEtapasBaixa(etapasSalvas) {
  return etapasBaixaPadrao.map(e => {
    const salva = etapasSalvas.find(s => s.key === e.key)
    const statusItens = { ...(salva?.statusItens || {}) }
    if (e.itens) e.itens.forEach(item => { if (!statusItens[item]) statusItens[item] = '' })
    let procItens = salva?.procItens
    if (e.key === 'processo' && !Array.isArray(procItens)) {
      procItens = []
      if (salva?.statusItens && Object.keys(salva.statusItens).length > 0) {
        ;(e.opcoes || []).forEach(op => {
          if (salva.statusItens[op]?.ativo) procItens.push({ tipo: op, desc: salva.statusItens[op].desc || '' })
        })
      } else if (salva?.valor) {
        salva.valor.split(' / ').forEach(part => {
          const idx = part.indexOf(' + ')
          const tipo = idx !== -1 ? part.slice(0, idx).trim() : part.trim()
          const desc = idx !== -1 ? part.slice(idx + 3).trim() : ''
          const match = e.opcoes?.find(op => op.toUpperCase() === tipo.toUpperCase())
          if (match) procItens.push({ tipo: match, desc })
        })
      }
    }
    if (!salva) return { ...e, status: '', obs: '', valor: '', concluidaEm: '', statusItens, procItens: [] }
    const procFinal = procItens || []
    const valorNorm = (e.key === 'processo' && procFinal.filter(i => i.tipo).length)
      ? procFinal.filter(i => i.tipo).map(i => i.desc?.trim() ? `${i.tipo.toUpperCase()} ${i.desc}` : i.tipo.toUpperCase()).join(' / ')
      : (salva?.valor || '')
    return { ...e, ...salva, valor: valorNorm, statusItens, procItens: procFinal }
  })
}

let _syncEtapasBaixaTimer = null

function _etapasBaixaData() {
  return etapasBaixa.value.map(e => ({
    key: e.key, status: e.status, obs: e.obs, valor: e.valor,
    concluidaEm: e.concluidaEm || '', statusItens: e.statusItens, procItens: e.procItens || [],
    saiItens: e.saiItens || [], entraItens: e.entraItens || [],
  }))
}

function normEmpresa(s) {
  return (s || '').trim().toLowerCase()
}

async function _ensureProcessoBaixa() {
  const empAtual = etapasBaixa.value.find(x => x.key === 'empresa')?.valor?.trim() || ''
  if (!empAtual) return null
  const norm = normEmpresa(empAtual)

  // Idem constituição: processo aberto manda; não reponta por nome.
  if (regAbertoSessao2.value) {
    const reg = registros.value.find(r => r.id === regAbertoSessao2.value)
    if (reg) return regAbertoSessao2.value
  }

  const encontrado = registros.value.find(r => normEmpresa(r.razaoSocial) === norm)
  if (encontrado) {
    regAbertoSessao2.value = encontrado.id
    return encontrado.id
  }

  return _criarProcessoBaixa()
}

async function _criarProcessoGuia() {
  const agora = new Date()
  const venc  = new Date(agora); venc.setDate(venc.getDate() + 10)
  const razao = etapaValor('empresa')?.trim() || ''
  const etapasData = etapas.value.map(e => ({
    key: e.key, status: e.status, obs: e.obs, valor: e.valor, concluidaEm: e.concluidaEm || '',
    statusItens: e.statusItens || {}, subStatus: e.subStatus || {},
    saiItens: e.saiItens || [], entraItens: e.entraItens || [],
  }))
  const id  = Date.now()
  const reg = {
    id, prazo: 'normal',
    razaoSocial:       razao,
    dataISO:           agora.toISOString(),
    dataVencimento:    venc.toISOString(),
    dataFormatada:     new Intl.DateTimeFormat('pt-BR', { day:'2-digit', month:'2-digit', year:'numeric', hour:'2-digit', minute:'2-digit' }).format(agora),
    dataVencFormatada: new Intl.DateTimeFormat('pt-BR', { day:'2-digit', month:'2-digit', year:'numeric' }).format(venc),
    empresa: [], socio: [], taxas: [], observacao: '', etapas: etapasData,
  }
  registros.value.unshift(reg)
  regAberto.value = id
  await supabase.from('processos').insert(processoToDb(reg))
  return id
}

async function _ensureProcessoConst() {
  const empAtual = etapaValor('empresa')?.trim() || ''
  if (!empAtual) return null
  const norm = normEmpresa(empAtual)

  // Há processo aberto → ele É o registro da tela. Nunca repontar para outro pelo
  // nome: renomear a empresa na tela redirecionaria a gravação para o registro alheio.
  if (regAberto.value) {
    const reg = registros.value.find(r => r.id === regAberto.value)
    if (reg) return regAberto.value
  }

  const encontrado = registros.value.find(r => normEmpresa(r.razaoSocial) === norm && r.prazo !== 'baixa')
    || registros.value.find(r => normEmpresa(r.razaoSocial) === norm)
  if (encontrado) {
    regAberto.value = encontrado.id
    return encontrado.id
  }

  return _criarProcessoGuia()
}

function resolverProcessoIdConsultar(p) {
  if (p.processoId != null) return p.processoId
  if (p._reg?.id != null) return p._reg.id
  const norm = normEmpresa(p.empresa)
  if (!norm || norm === '—') return null
  const reg = registros.value.find(r => normEmpresa(r.razaoSocial) === norm)
  return reg?.id ?? null
}

async function _criarProcessoBaixa() {
  const agora = new Date()
  const venc  = new Date(agora); venc.setDate(venc.getDate() + 10)
  const bv    = key => etapasBaixa.value.find(e => e.key === key)?.valor || ''
  const id    = Date.now()
  const reg   = {
    id, prazo: 'baixa',
    razaoSocial:       bv('empresa'),
    dataISO:           agora.toISOString(),
    dataVencimento:    venc.toISOString(),
    dataFormatada:     new Intl.DateTimeFormat('pt-BR', { day:'2-digit', month:'2-digit', year:'numeric', hour:'2-digit', minute:'2-digit' }).format(agora),
    dataVencFormatada: new Intl.DateTimeFormat('pt-BR', { day:'2-digit', month:'2-digit', year:'numeric' }).format(venc),
    empresa: [], socio: [], taxas: [], observacao: '', etapas: _etapasBaixaData(),
  }
  registros.value.unshift(reg)
  regAbertoSessao2.value = id
  await supabase.from('processos').insert(processoToDb(reg))
  return id
}

function _flushEtapasBaixa() {
  if (!_syncEtapasBaixaTimer) return
  clearTimeout(_syncEtapasBaixaTimer)
  _syncEtapasBaixaTimer = null
  const id = regAbertoSessao2.value
  if (!id) return
  persistirEtapas(id, _etapasBaixaData(), true)
}

function salvarEtapasBaixa() {
  const data = _etapasBaixaData()
  localStorage.setItem('wms_baixa', JSON.stringify(data))
  if (_syncEtapasBaixaTimer) clearTimeout(_syncEtapasBaixaTimer)
  // Nome capturado AGORA, junto com `data` — não relido no disparo
  const razao = (etapasBaixa.value.find(e => e.key === 'empresa')?.valor || '').trim()
  _syncEtapasBaixaTimer = setTimeout(async () => {
    _syncEtapasBaixaTimer = null
    if (!razao) return
    const id = await _ensureProcessoBaixa()
    if (!id) return
    await persistirEtapas(id, data, true)
    if (razao) {
      const reg = registros.value.find(r => r.id === id)
      if (reg) reg.razaoSocial = razao
      supabase.from('processos').update({ razao_social: razao }).eq('id', id)
    }
  }, 1500)
}
function setStatusEtapaBaixa(etapa, status) {
  const novoStatus = etapa.status === status ? '' : status
  etapa.status = novoStatus
  etapa.concluidaEm = novoStatus === 'concluida'
    ? new Date().toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })
    : ''
  salvarEtapasBaixa()
}
function toggleCheckItemBaixa(etapa, item) {
  etapa.statusItens[item] = etapa.statusItens[item] === 'ok' ? '' : 'ok'
  salvarEtapasBaixa()
}

const etapasBaixaConcluidas = computed(() => contarEtapasResolvidas(etapasBaixa.value))
const progressoBaixa = computed(() => calcularProgressoEtapas(etapasBaixa.value))

// Anexos da Baixa
const docsAnexadosBaixa    = ref({})
const catAnexoBaixaAtiva   = ref('')
const anexosBaixaExpandido = ref(false)
const inputAnexoBaixaRef   = ref(null)
const uploadAndoBaixa      = ref(false)

const categoriasBaixaDocs = [
  { key: 'contrato_social', label: 'CONTRATO SOCIAL AUTENTICADO' },
  { key: 'cnpj',            label: 'CNPJ' },
  { key: 'qsa',             label: 'QSA' },
  { key: 'sintegra',        label: 'SINTEGRA' },
  { key: 'doc_socio',       label: 'DOCUMENTO DO SÓCIO' },
  { key: 'relatorio_indiv', label: 'RELATÓRIO INDIV' },
]

const totalAnexosBaixa = computed(() =>
  Object.values(docsAnexadosBaixa.value).reduce((acc, arr) => acc + (arr?.length || 0), 0)
)

function abrirAnexoBaixa(catKey) {
  catAnexoBaixaAtiva.value = catKey
  const el = Array.isArray(inputAnexoBaixaRef.value) ? inputAnexoBaixaRef.value[0] : inputAnexoBaixaRef.value
  el?.click()
}

async function onAnexoBaixaSelecionado(e) {
  const files = Array.from(e.target.files)
  if (!files.length) return
  const pid = await _ensureProcessoBaixa()
  if (!pid) {
    $q.notify({ icon: 'warning', color: 'warning', message: 'Preencha o nome da empresa antes de anexar documentos.', position: 'top', timeout: 4000 })
    e.target.value = ''
    return
  }
  uploadAndoBaixa.value = true
  const cat = catAnexoBaixaAtiva.value
  const catLabel = categoriasBaixaDocs.find(c => c.key === cat)?.label || cat
  const empresa = etapasBaixa.value.find(x => x.key === 'empresa')?.valor || ''
  for (const file of files) {
    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_')
    const key = `processos/${pid}/${cat}/${Date.now()}_${safeName}`
    try {
      await r2Upload(key, file)
      const { data, error } = await supabase.from('documentos').insert({
        processo_id: pid, empresa,
        categoria: cat, categoria_label: catLabel,
        nome: file.name, tamanho: file.size,
        tipo: file.type || 'application/octet-stream', r2_key: key,
      }).select().single()
      if (error) throw error
      if (!docsAnexadosBaixa.value[cat]) docsAnexadosBaixa.value[cat] = []
      docsAnexadosBaixa.value[cat].push({ id: data.id, nome: file.name, tamanho: file.size, tipo: file.type, r2_key: key, created_at: data.created_at })
    } catch (err) {
      $q.notify({ icon: 'error', color: 'negative', message: `Erro ao enviar ${file.name}: ${err.message}`, position: 'top', timeout: 5000 })
    }
  }
  uploadAndoBaixa.value = false
  e.target.value = ''
}

async function removerAnexoBaixa(catKey, id) {
  const arq = docsAnexadosBaixa.value[catKey]?.find(a => a.id === id)
  if (arq?.r2_key) await r2Delete(arq.r2_key)
  await supabase.from('documentos').delete().eq('id', id)
  docsAnexadosBaixa.value[catKey] = docsAnexadosBaixa.value[catKey].filter(a => a.id !== id)
}

async function carregarDocsBaixa(processoId) {
  if (!processoId) { docsAnexadosBaixa.value = {}; docsArquivamentoBaixa.value = {}; return }
  const { data } = await supabase.from('documentos').select('*')
    .eq('processo_id', processoId).neq('categoria', 'relatorio').order('created_at')
  const baixaCats = new Set(categoriasBaixaDocs.map(c => c.key))
  const baixaGrp = {}, arquivGrp = {}
  ;(data || []).forEach(d => {
    const obj = { id: d.id, nome: d.nome, tamanho: d.tamanho, tipo: d.tipo, r2_key: d.r2_key, created_at: d.created_at }
    if (baixaCats.has(d.categoria)) {
      if (!baixaGrp[d.categoria]) baixaGrp[d.categoria] = []
      baixaGrp[d.categoria].push(obj)
    } else {
      if (!arquivGrp[d.categoria]) arquivGrp[d.categoria] = []
      arquivGrp[d.categoria].push(obj)
    }
  })
  docsAnexadosBaixa.value = baixaGrp
  docsArquivamentoBaixa.value = arquivGrp
}

const emailsBaixa = [
  { nome: 'WMS GERENCIA',                          email: 'gerencia@wmsconsultoria.com.br' },
  { nome: 'WMS CONSULTORIA CONTABIL - FISCAL',     email: 'fiscal@wmsconsultoria.com.br' },
  { nome: 'WMS CONSULTORIA CONTABIL - CONTABIL',   email: 'contabil@wmsconsultoria.com.br' },
  { nome: 'WMS CONSULTORIA CONTABIL - DP',         email: 'pessoal@wmsconsultoria.com.br' },
]

const mostrarModalEnvio  = ref(false)
const empresaBaixaEnvio  = ref('')
const processoBaixaEnvio = ref('')
const protocoloEnvio     = ref('')
const senhaSemfazEnvio   = ref('')
const senhaSefazEnvio    = ref('')
const _docsAnexadosSnap  = ref([])

const todosAnexosBaixa = computed(() => {
  const lista = []
  Object.entries(docsAnexadosBaixa.value || {}).forEach(([cat, files]) => {
    ;(files || []).forEach(f => lista.push({ ...f, categoria: cat }))
  })
  Object.entries(docsArquivamentoBaixa.value || {}).forEach(([cat, files]) => {
    ;(files || []).forEach(f => lista.push({ ...f, categoria: cat }))
  })
  return lista
})

// ── Envio automático ──
// 'idle' | 'sending' | 'ok' | 'error'
const statusWhats = ref('idle')
const statusEmail = ref('idle')

function dataUrlParaBase64(dataUrl) {
  return String(dataUrl || '').split(',').pop()
}

async function anexosParaEnvio(relatorioSnap, docsSnap) {
  const lista = []
  if (relatorioSnap) {
    lista.push({ nome: relatorioSnap.nome, base64: relatorioSnap.base64 })
  }
  // Usa apenas o snapshot do envio atual — nunca o estado vivo da Baixa (evita docs de outra empresa)
  for (const f of docsSnap) {
    if (f.categoria === 'relatorio') continue
    if (f.r2_key) {
      try {
        const url = await r2ViewUrl(f.r2_key)
        const resp = await fetch(url)
        const blob = await resp.blob()
        lista.push({ nome: f.nome, base64: await blobParaBase64(blob) })
      } catch { /* ignora arquivo que falhou */ }
    } else if (f.data64 || f.dataUrl) {
      lista.push({ nome: f.nomeCustom || f.nome, base64: dataUrlParaBase64(f.data64 || f.dataUrl) })
    }
  }
  return lista
}

const _MIMES = {
  pdf:  'application/pdf',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  doc:  'application/msword',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  png:  'image/png',
  jpg:  'image/jpeg',
  jpeg: 'image/jpeg',
}

function _mimeDoNome(nomeArquivo) {
  const ext = (nomeArquivo.split('.').pop() || '').toLowerCase()
  return _MIMES[ext] || 'application/octet-stream'
}

function _base64ComMime(base64, nomeArquivo) {
  if (base64.startsWith('data:')) return base64
  return `data:${_mimeDoNome(nomeArquivo)};base64,${base64}`
}

function _base64Puro(base64) {
  // remove o prefixo "data:...;base64," caso exista
  return base64.startsWith('data:') ? base64.split(',').pop() : base64
}

// Envia um documento via WhatsApp
async function enviarWhatsAppDocumento(nomeArquivo, base64, legenda = '') {
  const cfg = configAPI.value
  if (cfg.provider === 'zapi') {
    const ext      = (nomeArquivo.split('.').pop() || 'pdf').toLowerCase()
    const document = _base64ComMime(base64, nomeArquivo)
    const res = await fetch(
      `https://api.z-api.io/instances/${cfg.zInstanceId}/token/${cfg.zToken}/send-document/${ext}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Client-Token': cfg.zClientToken || '' },
        body: JSON.stringify({ phone: cfg.telefone, document, fileName: nomeArquivo }),
      }
    )
    if (!res.ok) {
      const msg = await res.text().catch(() => res.status)
      throw new Error(`Z-API ${res.status}: ${msg}`)
    }
  } else {
    const { url, token, telefone, evolutionInstance } = cfg
    const instance = evolutionInstance || 'wms'
    const res = await fetch(`${url.replace(/\/$/, '')}/message/sendMedia/${instance}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'apikey': token },
      body: JSON.stringify({
        number:    telefone,
        mediatype: 'document',
        mimetype:  _mimeDoNome(nomeArquivo),
        fileName:  nomeArquivo,
        media:     _base64Puro(base64),
        caption:   legenda,
      }),
    })
    if (!res.ok) {
      const msg = await res.text().catch(() => res.status)
      throw new Error(`Evolution ${res.status}: ${msg}`)
    }
  }
}

async function enviarRelatorioWhatsApp(relatorioSnap, docsSnap) {
  const cfg = configAPI.value
  const pronto = cfg.provider === 'zapi'
    ? (cfg.zInstanceId && cfg.zToken && cfg.telefone)
    : (cfg.url && cfg.token && cfg.telefone)
  if (!pronto) {
    statusWhats.value = 'skip'
    return
  }
  statusWhats.value = 'sending'
  try {
    const linhasSenhas = [
      senhaSemfazEnvio.value  ? `🔑 *Senha SEMFAZ/Alvará:* ${senhaSemfazEnvio.value}`  : '',
      senhaSefazEnvio.value   ? `🔑 *Senha SEFAZ NET:* ${senhaSefazEnvio.value}`        : '',
    ].filter(Boolean).join('\n')

    const msgTexto = [
      `*${processoBaixaEnvio.value || 'Processo'}*`,
      `🏢 Empresa: *${empresaBaixaEnvio.value}*`,
      protocoloEnvio.value ? `📋 Protocolo: *${protocoloEnvio.value}*` : '',
      linhasSenhas,
      '',
      '📎 Enviando relatório e documentos...',
      '',
      '_WMS Consultoria_',
    ].filter(l => l !== null && l !== undefined).join('\n').replace(/\n{3,}/g, '\n\n')

    const ok = await enviarWhatsApp(msgTexto)
    if (!ok) throw new Error('Falha no envio da mensagem de texto')
    for (const anexo of await anexosParaEnvio(relatorioSnap, docsSnap)) {
      await enviarWhatsAppDocumento(anexo.nome, anexo.base64)
    }
    statusWhats.value = 'ok'
  } catch (err) {
    console.error('[WhatsApp] Falha no envio:', err?.message || err)
    statusWhats.value = 'error'
  }
}

// Envio via função serverless do Vercel (Gmail SMTP). As credenciais ficam
// em variáveis de ambiente do servidor — nunca expostas no navegador.
async function enviarRelatorioEmail(relatorioSnap, docsSnap) {
  // As funções serverless só existem em produção (Vercel); em dev (vite) não há /api.
  if (import.meta.env.DEV) {
    statusEmail.value = 'skip'
    return
  }
  statusEmail.value = 'sending'
  try {
    const tipo        = processoBaixaEnvio.value || 'Processo'
    const empresa     = empresaBaixaEnvio.value  || ''
    const todosAnexos = await anexosParaEnvio(relatorioSnap, docsSnap)
    const res = await fetch('/api/enviar-email', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        to:          emailsBaixa.map(e => e.email),
        subject:     `${tipo} – ${empresa}`,
        text:        `${tipo}\nEmpresa: ${empresa}\n\nSegue o relatório e documentos em anexo.\n\nAtenciosamente,\nWMS Consultoria`,
        attachments: todosAnexos.map(a => ({ filename: a.nome, content: a.base64 })),
      }),
    })
    if (!res.ok) {
      const msg = await res.text().catch(() => res.status)
      throw new Error(`Email ${res.status}: ${msg}`)
    }
    const info = await res.json().catch(() => ({}))
    console.log('[Email] Resposta do servidor:', info)
    statusEmail.value = 'ok'
  } catch (err) {
    console.error('[Email] Falha no envio:', err?.message || err)
    statusEmail.value = 'error'
  }
}

watch(mostrarModalEnvio, (val) => {
  if (!val) {
    _docsAnexadosSnap.value = []
    return
  }
  statusEmail.value = 'idle'
  statusWhats.value = 'idle'
  // Captura imediata dos snapshots (síncrona, antes de qualquer await) para evitar
  // race condition: processos seguintes podem sobrescrever essas refs globais enquanto
  // o envio assíncrono (fetch R2) ainda está em andamento.
  const relatorioSnap = ultimoRelatorio.value ? { ...ultimoRelatorio.value } : null
  const docsSnap = [..._docsAnexadosSnap.value]
  enviarRelatorioEmail(relatorioSnap, docsSnap)
  enviarRelatorioWhatsApp(relatorioSnap, docsSnap)
})

async function baixarAnexoBaixa(file) {
  if (file.r2_key) {
    const url = await r2DownloadUrl(file.r2_key, file.nome)
    if (url) { const a = document.createElement('a'); a.href = url; a.download = file.nome; a.click() }
  } else if (file.data64) {
    const a = document.createElement('a'); a.href = file.data64; a.download = file.nomeCustom || file.nome; a.click()
  }
}

const gerandoRelatorioBaixa = ref(false)

// ── Relatório Geral: preenchimento do template oficial (formulário WMS) ──
function xmlEscape(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
}
function xmlValorRelatorio(s) {
  // quebras de linha viram <w:br/> dentro do mesmo run
  return xmlEscape(s).replace(/\n/g, '</w:t><w:br/><w:t xml:space="preserve">')
}

function injetarQuadroSocietario(docXml, quadro) {
  if (!quadro || docXml.includes('{QUADRO}')) return docXml
  const linhas = quadro.split(/\r?\n/)
  const campos = ['F28', 'F29', 'F30', 'F31']
  let out = docXml
  for (let i = 0; i < campos.length; i++) {
    const re = new RegExp(
      '<w:r><w:rPr><w:b/><w:bCs/><w:lang w:val="pt-BR"/></w:rPr><w:fldChar w:fldCharType="begin"/></w:r>' +
      '<w:r><w:rPr><w:b/><w:bCs/><w:lang w:val="pt-BR"/></w:rPr><w:instrText xml:space="preserve"> MERGEFIELD ' + campos[i] + ' </w:instrText></w:r>' +
      '<w:r><w:rPr><w:b/><w:bCs/><w:lang w:val="pt-BR"/></w:rPr><w:fldChar w:fldCharType="end"/></w:r>',
      'g',
    )
    const run = '<w:r><w:rPr><w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman" w:cs="Times New Roman"/><w:lang w:val="pt-BR"/></w:rPr>' +
      '<w:t xml:space="preserve">' + xmlValorRelatorio(linhas[i] || '') + '</w:t></w:r>'
    out = out.replace(re, run)
  }
  return out
}

const ultimoRelatorio = ref(null) // { nome, base64 } — guardado para envio automático

function blobParaBase64(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload  = () => resolve(String(reader.result).split(',').pop())
    reader.onerror = reject
    reader.readAsDataURL(blob)
  })
}

async function preencherRelatorioGeral(valores, nomeArquivo) {
  await gerarRelatorioPDF(valores, nomeArquivo)
}

function quadroSocietarioTexto(soc) {
  return [
    soc('CPF')                          ? `CPF: ${soc('CPF')}`                            : '',
    soc('RG ou CNH')                    ? `RG / CNH: ${soc('RG ou CNH')}`                 : '',
    soc('Telefone')                     ? `TELEFONE: ${soc('Telefone')}`                  : '',
    soc('E-Mail')                       ? `E-MAIL: ${soc('E-Mail')}`                      : '',
    soc('Endereço pessoa física')       ? `ENDEREÇO: ${soc('Endereço pessoa física')}`   : '',
  ].filter(Boolean).join('\n')
}

function quadroSocietarioNomesLista() {
  // Sócios adicionais (2º em diante) — o 1º é o Sócio Administrador no relatório
  return sociosLista.value
    .slice(1)
    .map(s => s.campos.find(c => c.label === 'Nome do Sócio')?.valor?.trim())
    .filter(Boolean)
    .join('\n')
}

async function _executarRelatorioBaixa() {
  const bv  = key => etapasBaixa.value.find(e => e.key === key)?.valor  || ''
  const bs  = key => etapasBaixa.value.find(e => e.key === key)?.status || ''
  const bo  = key => etapasBaixa.value.find(e => e.key === key)?.obs    || ''

  const empresa     = bv('empresa')
  const localizacao = bv('localizacao')
  const _procEtapa  = etapasBaixa.value.find(e => e.key === 'processo')
  const processo    = montarProcessosTextoRelatorio(_procEtapa, bv('processo'), 'BAIXA')
  const processosTexto = processo
  const assinatura  = bv('assinatura')
  const protocolo   = bv('protocolo')

  const emp = label => docsEmpresa.value.find(d => d.label === label)?.valor || ''
  const soc = label => docsSocio.value.find(d => d.label === label)?.valor   || ''

  await preencherRelatorioGeral({
    RAZAO:       empresa,
    CNPJ:        '',
    ABERTURA:    '',
    CAPITAL:     emp('Capital Social'),
    MUN_EST:     localizacao,
    DONO:        '',
    INSC_EST:    '',
    INSC_MUN:    '',
    SOCIO:       '',
    CPF:         soc('CPF'),
    NIRE:        '',
    SEN_EST:     '',
    SEN_MUN:     '',
    CERTIFICADO: assinatura === 'Certificado' ? 'SIM' : assinatura ? 'NÃO' : '',
    NFSE1:       '',
    NFSE2:       '',
    SEGMENTO:    '',
    CUIDADOR:    '',
    REGIME:      '',
    DOMINIO:     '',
    PROCURACAO:  bs('cancelamento_proc') === 'concluida' ? 'CANCELADA' : '',
    VERI:        bs('exclusao_veri') === 'concluida' ? 'EXCLUÍDO' : '',
    GOVBR:       bo('assinatura') || soc('Senha do Gov.Br (Nível Ouro)'),
    QUADRO:      quadroSocietarioNomesLista(),
    PROCESSOS:   processosTexto,
  }, `Relatorio_Baixa_${empresa || 'Processo'}_${new Date().toLocaleDateString('pt-BR').replace(/\//g, '-')}.docx`)

  return { empresa, protocolo, localizacao, processo }
}

async function gerarRelatorioBaixa() {
  gerandoRelatorioBaixa.value = true
  try {
    await _executarRelatorioBaixa()
    $q.notify({ icon: 'download', color: 'positive', message: 'Relatório gerado com sucesso!', position: 'top', timeout: 3000 })
  } finally {
    gerandoRelatorioBaixa.value = false
  }
}

async function concluirBaixa() {
  gerandoRelatorioBaixa.value = true
  try {
    const { empresa, protocolo, localizacao, processo } = await _executarRelatorioBaixa()
    const id = await _ensureProcessoBaixa()
    if (!id) throw new Error('Empresa não informada')
    await salvarHistorico(empresa, protocolo, localizacao, { processoId: id, pct: 100 })
    // Marca processo como concluído no banco
    await supabase.from('processos').update({ concluido: true }).eq('id', id)
    const idx = registros.value.findIndex(r => String(r.id) === String(id))
    if (idx !== -1) registros.value[idx] = { ...registros.value[idx], concluido: true }
    _docsAnexadosSnap.value  = [...todosAnexosBaixa.value]
    empresaBaixaEnvio.value  = empresa
    processoBaixaEnvio.value = processo
    protocoloEnvio.value     = protocolo
    // Reseta a sessão de Baixa antes de abrir o modal (snapshot já guardado)
    localStorage.removeItem('wms_baixa')
    docsAnexadosBaixa.value    = {}
    docsArquivamentoBaixa.value = {}
    regAbertoSessao2.value = null
    etapasBaixa.value = carregarEtapasBaixa()
    ctrlSessao1.value = null
    ctrlSessao2.value = null
    ctrlSessao3.value = 'Consultar'
    mostrarModalEnvio.value  = true
  } finally {
    gerandoRelatorioBaixa.value = false
  }
}

// Arquivamento de Informações — upload por item
const docsArquivamentoBaixa  = ref({})
const catArquivAtiva         = ref('')
const inputArquivRef         = ref(null)
const arquivAberto           = ref({})
const outroNomeTemp          = ref('')
const arquivListaExpandida   = ref(false)

function toggleArquiv(item) {
  arquivAberto.value = { ...arquivAberto.value, [item]: !arquivAberto.value[item] }
}
function abrirArquivamento(item) {
  catArquivAtiva.value = item
  const el = Array.isArray(inputArquivRef.value) ? inputArquivRef.value[0] : inputArquivRef.value
  el?.click()
}
async function onArquivamentoSelecionado(e) {
  const files = Array.from(e.target.files)
  if (!files.length) return
  const pid = await _ensureProcessoBaixa()
  if (!pid) {
    $q.notify({ icon: 'warning', color: 'warning', message: 'Preencha o nome da empresa antes de anexar documentos.', position: 'top', timeout: 4000 })
    e.target.value = ''
    return
  }
  const isOutros = catArquivAtiva.value === 'OUTROS'
  const nomeCustom = isOutros ? outroNomeTemp.value.trim() : ''
  const cat = catArquivAtiva.value
  const empresa = etapasBaixa.value.find(x => x.key === 'empresa')?.valor || ''
  for (const file of files) {
    const nomeFinal = nomeCustom || file.name
    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_')
    const key = `processos/${pid}/arq/${cat}/${Date.now()}_${safeName}`
    try {
      await r2Upload(key, file)
      const { data, error } = await supabase.from('documentos').insert({
        processo_id: pid, empresa,
        categoria: cat, categoria_label: cat,
        nome: nomeFinal, tamanho: file.size,
        tipo: file.type || 'application/octet-stream', r2_key: key,
      }).select().single()
      if (error) throw error
      if (!docsArquivamentoBaixa.value[cat]) docsArquivamentoBaixa.value[cat] = []
      docsArquivamentoBaixa.value[cat].push({ id: data.id, nome: nomeFinal, tamanho: file.size, tipo: file.type, r2_key: key, created_at: data.created_at })
    } catch (err) {
      $q.notify({ icon: 'error', color: 'negative', message: `Erro ao enviar ${file.name}: ${err.message}`, position: 'top', timeout: 5000 })
    }
  }
  if (isOutros) outroNomeTemp.value = ''
  e.target.value = ''
}
async function removerArquivamento(item, id) {
  const arq = docsArquivamentoBaixa.value[item]?.find(a => a.id === id)
  if (arq?.r2_key) await r2Delete(arq.r2_key)
  await supabase.from('documentos').delete().eq('id', id)
  docsArquivamentoBaixa.value[item] = docsArquivamentoBaixa.value[item].filter(a => a.id !== id)
}

const consultarBusca        = ref('')
const consultarFiltroStatus = ref('todos')   // 'todos'|'andamento'|'nao_iniciado'|'concluido'|'aguardando'
const consultarFiltroMes    = ref(0)         // 0 = todos os meses, 1-12 = mês específico
const consultarFiltroAno    = ref(new Date().getFullYear())
const consultarFiltroEtapa  = ref('todos')   // 'todos' | key da etapa (parado nela = ainda não resolvida)
const atualizandoConsultar  = ref(false)
const lixeira               = ref([])
const lixeiraAberta         = ref(false)
const carregandoLixeira     = ref(false)

async function atualizarConsultar() {
  if (atualizandoConsultar.value) return
  atualizandoConsultar.value = true
  try {
    const [{ data: procs }, { data: hist }] = await Promise.all([
      supabase.from('processos').select('*').is('deleted_at', null).order('created_at', { ascending: false }),
      supabase.from('historico').select('*').order('id', { ascending: false }),
    ])
    if (procs) registros.value = procs.map(processoFromDb)
    if (hist)  historico.value = hist.map(historicoFromDb)
    $q.notify({ icon: 'check_circle', color: 'positive', message: 'Lista atualizada!', position: 'top', timeout: 1800 })
  } catch {
    $q.notify({ type: 'negative', message: 'Erro ao atualizar. Tente novamente.', position: 'top', timeout: 3000 })
  } finally {
    atualizandoConsultar.value = false
  }
}

// ── Relatórios ──
const rlMes     = ref(new Date().getMonth() + 1)
const rlAno     = ref(new Date().getFullYear())
const rlMesFim  = ref(new Date().getMonth() + 1)
const rlAnoFim  = ref(new Date().getFullYear())
const rlModo    = ref('mensal')   // 'mensal' | 'intervalo'
const rlFiltroStatus = ref('todos') // 'todos' | key do grupo
const rlMeses = ['Janeiro','Fevereiro','Março','Abril','Maio','Junho','Julho','Agosto','Setembro','Outubro','Novembro','Dezembro']
const rlAnos  = computed(() => {
  const a = new Date().getFullYear()
  return [a - 1, a, a + 1]
})

const rlPeriodoLabel = computed(() => {
  if (rlModo.value === 'mensal') return `${rlMeses[rlMes.value - 1]}/${rlAno.value}`
  const ini = `${rlMeses[rlMes.value - 1]}/${rlAno.value}`
  const fim = `${rlMeses[rlMesFim.value - 1]}/${rlAnoFim.value}`
  return ini === fim ? ini : `${ini} — ${fim}`
})

function toggleRlModo() {
  if (rlModo.value === 'mensal') {
    rlMesFim.value = rlMes.value
    rlAnoFim.value = rlAno.value
    rlModo.value = 'intervalo'
  } else {
    rlModo.value = 'mensal'
  }
}

const rlGrupos = computed(() => {
  const mesIni = rlMes.value
  const anoIni = rlAno.value
  const mesFim = rlModo.value === 'intervalo' ? rlMesFim.value : mesIni
  const anoFim = rlModo.value === 'intervalo' ? rlAnoFim.value : anoIni

  const inRange = (m, a) => {
    const k = a * 12 + m
    return k >= anoIni * 12 + mesIni && k <= anoFim * 12 + mesFim
  }

  const matchDMY = (str) => {
    if (!str) return false
    // ISO yyyy-mm-dd (armazenado pelo <input type="date">)
    const iso = /^(\d{4})-(\d{2})-(\d{2})/.exec(str)
    if (iso) return inRange(parseInt(iso[2]), parseInt(iso[1]))
    // Legado dd/mm/yyyy (digitado manualmente)
    const p = str.split('/')
    if (p.length < 3) return false
    return inRange(parseInt(p[1]), parseInt(p[2]))
  }
  const matchISO = (iso) => {
    if (!iso) return false
    const d = new Date(iso)
    return inRange(d.getMonth() + 1, d.getFullYear())
  }

  const chaveHistorico = (h) => {
    if (h.processoId != null) return `pid:${h.processoId}`
    const nome = (h.empresa || '').trim().toLowerCase()
    if (nome) return `nome:${nome}`
    return `hid:${h.id}`
  }
  const pctHistorico = (h) => Number(h?.pct ?? 0)

  // Mapa rápido id → registro (deve ficar antes de regMes/histMes)
  const regMap = new Map(registros.value.map(r => [String(r.id), r]))

  // Retorna a data dd/mm/yyyy da última etapa marcada como concluída no registro
  const ultimaConcluidaEmDMY = (reg) => {
    if (!reg?.etapas) return ''
    const concluidas = reg.etapas.filter(e => e.concluidaEm)
    if (!concluidas.length) return ''
    const parse = (s) => { const [dp, tp] = (s || '').split(', '); const [d, m, y] = (dp || '').split('/').map(Number); const [hh, mm] = (tp || '0:0').split(':').map(Number); return new Date(y, m - 1, d, hh, mm).getTime() }
    const last = concluidas.reduce((a, b) => parse(b.concluidaEm) > parse(a.concluidaEm) ? b : a)
    return last.concluidaEm.split(', ')[0] || ''
  }

  // Âncora principal: data do contrato. Fallback: data de criação do processo.
  const contratoOuCriacaoNoMes = (r) => {
    const cv = r?.etapas?.find(e => e.key === 'contrato')?.valor
    return cv ? matchDMY(cv) : matchISO(r.dataISO)
  }

  // Processos cujo contrato foi assinado no período (ou criados no período se sem contrato)
  const regMes = registros.value.filter(contratoOuCriacaoNoMes)
  const regMesIds = new Set(regMes.map(r => String(r.id)))

  // Histórico de todos os processos do período (status = maior pct já alcançado)
  const histMes = historico.value.filter(h => regMesIds.has(String(h.processoId)))

  // Maior pct do mês por processo (evita AND quando houve save posterior com pct menor)
  const aggMes = new Map()
  for (const h of histMes) {
    const key = chaveHistorico(h)
    const pct = pctHistorico(h)
    const prev = aggMes.get(key)
    if (!prev || pct > prev.maxPct) aggMes.set(key, { maxPct: pct, h })
  }

  // Helpers para etapas do registro
  // contrato vem do <input type="date"> em ISO (yyyy-mm-dd); formata pra dd/mm/yyyy
  // igual à coluna Conclusão. Mantém o valor bruto como fallback (ex.: legado
  // digitado manualmente em dd/mm/yyyy, que formatarDataEtapa não reconhece).
  const dataContrato = (r) => {
    const v = r?.etapas?.find(e => e.key === 'contrato')?.valor
    if (!v) return '—'
    return formatarDataEtapa(v) || v
  }
  const etapaVal     = (r, key) => r?.etapas?.find(e => e.key === key)?.valor || ''
  const cnpjDoRegistro = (r) => r?.empresa?.find(d => d.label === 'CNPJ')?.valor || ''

  // Monta objeto de item enriquecido com todos os campos do relatório
  const mkItem = (h, reg, extra = {}) => ({
    id:            h?.id,
    processoId:    h?.processoId ?? extra.processoId,
    empresa:       extra.empresa ?? (h ? nomeHistorico(h) : ''),
    dataInsercao:  reg?.dataFormatada || '—',
    dataStr:       dataContrato(reg),
    dataConc:      ultimaConcluidaEmDMY(reg) || h?.data || '—',
    tipoProcesso:  etapaVal(reg, 'processo') || '—',
    localizacao:   etapaVal(reg, 'localizacao') || h?.localizacao || '—',
    protocolo:     etapaVal(reg, 'protocolo') || h?.protocolo || '—',
    cnpj:          cnpjDoRegistro(reg) || '—',
    assinatura:    etapaVal(reg, 'assinatura') || '—',
  })

  // Retorna true se a data do contrato cai no mês/ano selecionado (ou se não há data preenchida)
  const contratoNoMes = (r) => {
    const val = r?.etapas?.find(e => e.key === 'contrato')?.valor
    if (!val) return true        // sem data preenchida → não bloqueia
    return matchDMY(val)         // bloqueia se a data é de outro mês
  }

  const conc = [], and = [], naoIniciados = []
  for (const [, { maxPct, h }] of aggMes) {
    const nome = nomeHistorico(h)
    if (!nome) continue
    const reg = regMap.get(String(h.processoId))
    // histMes já garante que o historico está no período — pct=100 aqui = CONC neste período,
    // independente de quando o contrato foi assinado.
    const item = mkItem(h, reg, { empresa: nome })
    if (maxPct >= 100)      conc.push(item)
    else if (maxPct > 0)    and.push(item)
    else                    naoIniciados.push(item)
  }

  // Processos marcados concluídos no banco → CONC (ex.: Baixa finalizada)
  for (const r of registros.value) {
    if (!r.concluido) continue
    // Âncora = data do contrato; fallback = data de criação
    if (!contratoOuCriacaoNoMes(r)) continue
    const pid = String(r.id)
    if (conc.some(c => String(c.processoId) === pid)) continue
    const andIdx = and.findIndex(c => String(c.processoId) === pid)
    if (andIdx !== -1) {
      conc.push(and.splice(andIdx, 1)[0])
      continue
    }
    // Usa historico do período se disponível; senão, qualquer historico do processo (para metadados)
    const hMes  = histMes.find(h => String(h.processoId) === pid)
    const hFallback = hMes || historico.value.find(h => String(h.processoId) === pid)
    const nome = nomeProcesso(r) || (hFallback ? nomeHistorico(hFallback) : '')
    if (!nome) continue
    conc.push(mkItem(hFallback, r, { empresa: nome, processoId: r.id }))
  }

  const classIds = new Set()
  for (const [key, { h }] of aggMes) {
    classIds.add(key)
    if (h.processoId != null) classIds.add(String(h.processoId))
  }
  for (const c of conc) {
    if (c.processoId != null) classIds.add(String(c.processoId))
  }

  // PEN — processos urgentes/priorizar/vencidos do mês, não já em AND/CONC
  const pen = regMes
    .filter(r => {
      const pid = String(r.id)
      if (classIds.has(pid) || classIds.has(`pid:${pid}`)) return false
      if (!nomeProcesso(r)) return false
      return r.prazo === 'urgente' || r.prazo === 'priorizar' || diasRestantes(r) < 0
    })
    .map(r => { classIds.add(String(r.id)); return mkItem(null, r, { empresa: nomeProcesso(r), processoId: r.id }) })

  // N/I — processos do mês não cobertos pelo histórico nem por PEN
  const niExtra = regMes
    .filter(r => {
      const pid = String(r.id)
      return !classIds.has(pid) && !classIds.has(`pid:${pid}`) && nomeProcesso(r)
    })
    .map(r => mkItem(null, r, { empresa: nomeProcesso(r), processoId: r.id }))

  naoIniciados.push(...niExtra)

  // SUSPENSOS — placeholder (sem campo de status suspenso ainda)
  const suspensos = []

  // Agrupa entradas com o mesmo nome de empresa dentro de cada categoria,
  // mantendo a data de inserção mais antiga e a data de contrato mais recente.
  // Chave inclui o CNPJ (só dígitos): duas empresas com nome igual/parecido mas
  // CNPJ diferente não podem virar um único card — é o problema que motivou
  // exibir o CNPJ no relatório.
  const agruparPorEmpresa = (items) => {
    const mapa = new Map()
    for (const item of items) {
      const cnpjNum = item.cnpj && item.cnpj !== '—' ? item.cnpj.replace(/\D/g, '') : ''
      const chave = `${(item.empresa || '').trim().toUpperCase()}|${cnpjNum}`
      if (!mapa.has(chave)) {
        mapa.set(chave, { ...item, _insercoes: [], _datas: [], _concs: [] })
      }
      const ex = mapa.get(chave)
      if (item.dataInsercao && item.dataInsercao !== '—') ex._insercoes.push(item.dataInsercao)
      if (item.dataStr && item.dataStr !== '—') ex._datas.push(item.dataStr)
      if (item.dataConc && item.dataConc !== '—') ex._concs.push(item.dataConc)
    }
    return Array.from(mapa.values()).map(({ _insercoes, _datas, _concs, ...item }) => ({
      ...item,
      dataInsercao: _insercoes.length ? _insercoes[0] : '—',
      dataStr:      _datas.length ? _datas[_datas.length - 1] : '—',
      dataConc:     _concs.length ? _concs[_concs.length - 1] : '—',
    }))
  }

  return [
    { key: 'conc', abbr: 'CONCLUÍDO',    cor: '#22c55e', corBg: 'rgba(34,197,94,0.12)',   items: agruparPorEmpresa(conc),         rawCount: conc.length },
    { key: 'and',  abbr: 'EM ANDAMENTO', cor: '#3b82f6', corBg: 'rgba(59,130,246,0.12)',  items: agruparPorEmpresa(and),          rawCount: and.length  },
    { key: 'pen',  abbr: 'PENDENTE',     cor: '#f59e0b', corBg: 'rgba(245,158,11,0.12)', items: agruparPorEmpresa(pen),          rawCount: pen.length  },
    { key: 'nao',  abbr: 'NÃO INICIADO', cor: '#94a3b8', corBg: 'rgba(148,163,184,0.1)', items: agruparPorEmpresa(naoIniciados), rawCount: naoIniciados.length },
    { key: 'sus',  abbr: 'SUSPENSO',     cor: '#ef4444', corBg: 'rgba(239,68,68,0.12)',  items: agruparPorEmpresa(suspensos),    rawCount: 0 },
  ]
})

const rlStats = computed(() => rlGrupos.value.map(g => ({
  key: g.key, abbr: g.abbr, count: g.items.length, cor: g.cor
})))

// Carrega logo como base64 para embed nos relatórios
async function rlLogoBase64() {
  return imgBase64('/logo.png')
}
async function imgBase64(path) {
  try {
    const res = await fetch(path)
    const blob = await res.blob()
    return await new Promise((resolve) => {
      const reader = new FileReader()
      reader.onload = () => resolve(reader.result)
      reader.readAsDataURL(blob)
    })
  } catch { return null }
}

// Endpoint de conversão DOCX → PDF (proxy no Cloudflare Worker → Gotenberg/LibreOffice)
const CONVERSOR_URL = import.meta.env.VITE_CONVERSOR_URL
  || 'https://wms-alertas.cgbconsultoria.workers.dev/converter'

// ── Relatório de Informações Cadastrais — preenche o modelo Word e converte em PDF ──
async function gerarRelatorioPDF(valores, nomeArquivo) {
  const baseNome = nomeArquivo.replace(/\.(docx|pdf)$/i, '')

  // 1. Preencher o modelo Word (layout 100% preservado)
  const resp = await fetch('/relatorio_template.docx')
  const buf  = await resp.arrayBuffer()
  const zip  = await JSZip.loadAsync(buf)
  let docXml = await zip.file('word/document.xml').async('string')
  if (valores.QUADRO) docXml = injetarQuadroSocietario(docXml, valores.QUADRO)
  // PROCESSOS: injetar XML colorido — SAI em vermelho, ENTRA em azul
  // Extrai rPr por posição (não regex multi-linha) para evitar capturar runs erradas
  if (valores.PROCESSOS !== undefined) {
    const _pidx = docXml.indexOf('{PROCESSOS}')
    let _rpr = ''
    if (_pidx !== -1) {
      const _rs = Math.max(docXml.lastIndexOf('<w:r>', _pidx), docXml.lastIndexOf('<w:r ', _pidx))
      const _re = docXml.indexOf('</w:r>', _pidx)
      if (_rs !== -1 && _re !== -1) {
        const _runStr = docXml.slice(_rs, _re + 6)
        _rpr = _runStr.match(/<w:rPr>[\s\S]*?<\/w:rPr>/)?.[0] || ''
      }
    }
    const _mkRpr = c => {
      const col = `<w:color w:val="${c}"/>`
      if (!_rpr) return `<w:rPr>${col}</w:rPr>`
      if (_rpr.includes('<w:color')) return _rpr.replace(/<w:color[^/]*\/>/, `<w:color w:val="${c}"/>`)
      for (const t of ['<w:lang', '<w:sz', '<w:highlight', '<w:u '])
        if (_rpr.includes(t)) return _rpr.replace(t, col + t)
      return _rpr.replace('</w:rPr>', col + '</w:rPr>')
    }
    // Largura do rótulo em twips (Tahoma/negrito ~11pt no template) — calibrado no PDF
    const _tabNomeTwips = lbl => {
      if (lbl.startsWith('ENTRA')) return 720
      return 480
    }
    const _rprI = _rpr.replace(/^<w:rPr>/, '').replace(/<\/w:rPr>$/, '')
    const _mkPPr = () => `<w:pPr><w:rPr>${_rprI}</w:rPr></w:pPr>`
    const _mkPPrTab = tab => `<w:pPr><w:tabs><w:tab w:val="left" w:pos="${tab}"/></w:tabs><w:rPr>${_rprI}</w:rPr></w:pPr>`
    const _plines = (valores.PROCESSOS || '').split('\n')
    let _procXml = ''
    let _openPar = true  // parágrafo do template começa aberto
    for (let _pi = 0; _pi < _plines.length; _pi++) {
      const _ln = _plines[_pi]
      if (_ln.startsWith('SAI: ') || _ln.startsWith('ENTRA: ')) {
        const _isSAI = _ln.startsWith('SAI: ')
        const _lblChave = _isSAI ? 'SAI: ' : 'ENTRA: '
        const _lblCurto = _isSAI ? 'SAI:' : 'ENTRA:'
        const _col = _isSAI ? 'FF0000' : '0070C0'
        const _nomes = _ln.slice(_lblChave.length).split('\r').map(n => n.trim()).filter(Boolean)
        const _tab = _tabNomeTwips(_lblChave)
        if (_nomes.length > 0) {
          // Todas as linhas de nomes usam a mesma tab → alinhadas entre si
          _procXml += (_openPar ? '</w:t></w:r></w:p>' : '')
            + `<w:p>${_mkPPrTab(_tab)}<w:r>${_rpr}<w:t xml:space="preserve">${xmlEscape(_lblCurto)}</w:t></w:r>`
            + `<w:r>${_rpr}<w:tab/></w:r>`
            + `<w:r>${_mkRpr(_col)}<w:t xml:space="preserve">${xmlEscape(_nomes[0])}</w:t></w:r></w:p>`
          for (let _ni = 1; _ni < _nomes.length; _ni++) {
            _procXml += `<w:p>${_mkPPrTab(_tab)}<w:r>${_rpr}<w:tab/></w:r>`
              + `<w:r>${_mkRpr(_col)}<w:t xml:space="preserve">${xmlEscape(_nomes[_ni])}</w:t></w:r></w:p>`
          }
        }
        _openPar = false
      } else {
        if (!_openPar) { _procXml += `<w:p>${_mkPPr()}<w:r>${_rpr}<w:t xml:space="preserve">`; _openPar = true }
        else if (_pi > 0) _procXml += '</w:t><w:br/><w:t xml:space="preserve">'
        _procXml += xmlEscape(_ln)
      }
    }
    if (!_openPar) _procXml += `<w:p>${_mkPPr()}<w:r>${_rpr}<w:t xml:space="preserve">`
    docXml = docXml.split('{PROCESSOS}').join(_procXml)
  }
  Object.entries(valores).forEach(([token, v]) => {
    if (token === 'PROCESSOS') return
    docXml = docXml.split(`{${token}}`).join(xmlValorRelatorio(v || ''))
  })
  zip.file('word/document.xml', docXml)
  const docxBlob = await zip.generateAsync({
    type: 'blob',
    mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  })

  // 2. Converter para PDF via serviço; se falhar, cai para o .docx
  let blob = docxBlob
  let ext  = 'docx'
  try {
    const fd = new FormData()
    fd.append('files', docxBlob, `${baseNome}.docx`)
    const res = await fetch(CONVERSOR_URL, { method: 'POST', body: fd })
    if (!res.ok) throw new Error(`Conversor respondeu ${res.status}`)
    blob = await res.blob()
    ext  = 'pdf'
  } catch (err) {
    $q.notify({
      icon: 'warning', color: 'warning', position: 'top', timeout: 6000,
      message: 'Não consegui converter para PDF (serviço indisponível). Baixando em Word.',
    })
  }

  const nomeFinal = `${baseNome}.${ext}`
  ultimoRelatorio.value = { nome: nomeFinal, base64: await blobParaBase64(blob) }

  // 3. Salvar — seletor de pasta nativo com fallback para download direto
  const _downloadDireto = () => {
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url; a.download = nomeFinal; a.click()
    URL.revokeObjectURL(url)
  }
  if (window.showSaveFilePicker) {
    const accept = ext === 'pdf'
      ? { 'application/pdf': ['.pdf'] }
      : { 'application/vnd.openxmlformats-officedocument.wordprocessingml.document': ['.docx'] }
    try {
      const handle = await window.showSaveFilePicker({
        suggestedName: nomeFinal,
        types: [{ description: ext.toUpperCase(), accept }],
      })
      const writable = await handle.createWritable()
      await writable.write(blob)
      await writable.close()
    } catch (err) {
      if (err.name === 'AbortError') return
      // showSaveFilePicker falhou (contexto de gesto expirou, etc.) — usa download direto
      _downloadDireto()
    }
  } else {
    _downloadDireto()
  }

  // 4. Anexar ao processo automaticamente (R2 + Supabase)
  if (regAberto.value) {
    try {
      const tipo    = ext === 'pdf' ? 'application/pdf' : 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
      const safeName = nomeFinal.replace(/[^a-zA-Z0-9._-]/g, '_')
      const r2Key  = `processos/${regAberto.value}/relatorio/${Date.now()}_${safeName}`
      await r2Upload(r2Key, blob)
      const { data, error } = await supabase.from('documentos').insert({
        processo_id:     regAberto.value,
        empresa:         etapaValor('empresa') || '',
        categoria:       'relatorio',
        categoria_label: 'RELATÓRIO GERAL',
        nome:            nomeFinal,
        tamanho:         blob.size,
        tipo,
        r2_key: r2Key,
      }).select().single()
      if (!error && data) {
        if (!docsAnexados.value.relatorio) docsAnexados.value.relatorio = []
        docsAnexados.value.relatorio.push({ id: data.id, nome: nomeFinal, tamanho: blob.size, tipo, r2_key: r2Key, created_at: data.created_at })
      }
    } catch { /* upload falhou silenciosamente — o arquivo local já foi salvo */ }
  }
}

// ── Exportar PDF ──
async function exportarPDF() {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' })
  const W = doc.internal.pageSize.getWidth()
  const mesLabel = rlPeriodoLabel.value
  const titulo   = `Relatório de Intensas — ${mesLabel}`

  // Logo — quadro escuro arredondado para destacar a marca
  const logoData = await rlLogoBase64()
  if (logoData) {
    doc.setFillColor(9, 22, 68)
    doc.roundedRect(12, 7, 32, 27, 3, 3, 'F')
    // logo proporcional (1141x927) centralizada no quadro
    doc.addImage(logoData, 'PNG', 15.5, 9.5, 25, 20.3)
  }

  // Cabeçalho empresa
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(16)
  doc.setTextColor(15, 23, 62)
  doc.text('WMS CONSULTORIA CONTÁBIL', logoData ? 50 : 14, 18)
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(10)
  doc.setTextColor(80, 100, 140)
  doc.text(titulo, logoData ? 50 : 14, 25)

  // Linha separadora
  doc.setDrawColor(90, 184, 46)
  doc.setLineWidth(0.8)
  doc.line(12, 38, W - 12, 38)

  // Resumo de contagens
  const corMap = { 'CONCLUÍDO': [34,197,94], 'EM ANDAMENTO': [59,130,246], 'PENDENTE': [245,158,11], 'NÃO INICIADO': [148,163,184], 'SUSPENSO': [239,68,68] }
  const stats  = rlStats.value
  const bw     = (W - 24) / stats.length
  stats.forEach((st, i) => {
    const x = 12 + i * bw
    const [r, g, b] = corMap[st.abbr] || [100,100,100]
    doc.setFillColor(r, g, b)
    doc.roundedRect(x + 1, 42, bw - 2, 18, 2, 2, 'F')
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(14)
    doc.setTextColor(255, 255, 255)
    doc.text(String(st.count), x + bw / 2, 51, { align: 'center' })
    doc.setFontSize(7)
    doc.text(st.abbr, x + bw / 2, 56, { align: 'center' })
  })

  // Tabelas por grupo
  let y = 66
  for (const grupo of rlGrupos.value) {
    const [r, g, b] = corMap[grupo.abbr] || [100,100,100]
    autoTable(doc, {
      startY: y,
      head: [[grupo.abbr, 'Tipo', 'CNPJ', 'Inserção', 'Contrato', 'Conclusão']],
      body: grupo.items.length
        ? grupo.items.map(p => [
            p.empresa || p.razaoSocial || '—',
            p.tipoProcesso && p.tipoProcesso !== '—' ? p.tipoProcesso : '',
            p.cnpj         && p.cnpj         !== '—' ? p.cnpj         : '',
            p.dataInsercao || '—',
            p.dataStr      || '—',
            p.dataConc     && p.dataConc     !== '—' ? p.dataConc     : '',
          ])
        : [['Nenhum processo nesta categoria', '', '', '', '', '']],
      headStyles: { fillColor: [r, g, b], textColor: 255, fontSize: 8, fontStyle: 'bold' },
      bodyStyles: { fontSize: 7.5, textColor: [30, 40, 60] },
      alternateRowStyles: { fillColor: [245, 247, 252] },
      columnStyles: {
        0: { cellWidth: 'auto' },
        1: { cellWidth: 26 },
        2: { cellWidth: 28 },
        3: { cellWidth: 20 },
        4: { cellWidth: 20 },
        5: { cellWidth: 20 },
      },
      margin: { left: 10, right: 10 },
      tableLineColor: [220, 225, 235],
      tableLineWidth: 0.2,
    })
    y = doc.lastAutoTable.finalY + 6
  }

  // Rodapé
  doc.setFontSize(7)
  doc.setTextColor(160, 170, 190)
  doc.text(`Gerado em ${new Date().toLocaleString('pt-BR')} · WMS Consultoria Contábil`, W / 2, doc.internal.pageSize.getHeight() - 8, { align: 'center' })

  const slug = mesLabel.replace(/\s/g, '_').replace(/\//g, '-').replace(/—/g, 'a')
  doc.save(`Relatorio_${slug}.pdf`)
}

// ── Exportar Excel ──
function exportarExcel() {
  const mesLabel = rlPeriodoLabel.value
  const wb = XLSX.utils.book_new()

  // Planilha Resumo
  const resumoData = [
    ['WMS CONSULTORIA CONTÁBIL'],
    [`Relatório de Intensas — ${mesLabel}`],
    [],
    ['Status', 'Quantidade'],
    ...rlGrupos.value.map(g => [g.abbr, g.items.length]),
    [],
    ['Total', '', rlGrupos.value.reduce((s, g) => s + g.items.length, 0)],
  ]
  const wsResumo = XLSX.utils.aoa_to_sheet(resumoData)
  wsResumo['!cols'] = [{ wch: 18 }, { wch: 12 }]
  XLSX.utils.book_append_sheet(wb, wsResumo, 'Resumo')

  // Planilha Detalhado
  const detalheRows = [
    ['WMS CONSULTORIA CONTÁBIL'],
    [`Relatório Detalhado — ${mesLabel}`],
    [],
    ['Status', 'Empresa / Razão Social', 'Tipo de Processo', 'CNPJ', 'Assinatura', 'Inserção no Sistema', 'Data do Contrato', 'Data de Conclusão'],
  ]
  for (const grupo of rlGrupos.value) {
    if (grupo.items.length === 0) continue
    for (const p of grupo.items) {
      detalheRows.push([
        grupo.abbr,
        p.empresa || p.razaoSocial || '—',
        p.tipoProcesso && p.tipoProcesso !== '—' ? p.tipoProcesso : '',
        p.cnpj         && p.cnpj         !== '—' ? p.cnpj         : '',
        p.assinatura   && p.assinatura   !== '—' ? p.assinatura   : '',
        p.dataInsercao || '—',
        p.dataStr      || '—',
        p.dataConc     && p.dataConc     !== '—' ? p.dataConc     : '',
      ])
    }
  }
  const wsDetalhe = XLSX.utils.aoa_to_sheet(detalheRows)
  wsDetalhe['!cols'] = [{ wch: 18 }, { wch: 36 }, { wch: 18 }, { wch: 20 }, { wch: 16 }, { wch: 18 }, { wch: 18 }, { wch: 18 }]
  XLSX.utils.book_append_sheet(wb, wsDetalhe, 'Detalhado')

  const slug = mesLabel.replace(/\s/g, '_').replace(/\//g, '-').replace(/—/g, 'a')
  XLSX.writeFile(wb, `Relatorio_${slug}.xlsx`)
}

// Etapa tratada = concluída ou marcada como não concluída (não aplicável ao processo)
function etapaResolvida(e) {
  return e.status === 'concluida' || e.status === 'nao_concluida'
}
function contarEtapasResolvidas(lista) {
  return lista.filter(etapaResolvida).length
}
function calcularProgressoEtapas(lista, totalOverride) {
  const total = totalOverride ?? lista.length
  if (!total) return 0
  return Math.round((contarEtapasResolvidas(lista) / total) * 100)
}

// Progresso real do registro — mesma fonte/prioridade que continuarProcesso usa
// (localStorage > reg.etapas). Garante que o badge na lista bata com a guia aberta,
// em vez de depender do snapshot congelado do histórico (h.pct).
function progressoDoRegistro(r) {
  // Processo aberto: usa o estado vivo das etapas em edição
  if (r.id === regAberto.value) {
    return calcularProgressoEtapas(etapas.value)
  }
  let ets = null
  const local = JSON.parse(localStorage.getItem(`wms_etapas_${r.id}`) || 'null')
  if (local && local.some(e => e.status || e.valor || e.obs)) ets = local
  else if (r.etapas && r.etapas.length) ets = r.etapas
  if (!ets) return null
  return calcularProgressoEtapas(ets, etapasPadrao.length)
}

function historicoRecentePorProcessoId() {
  const map = {}
  for (const h of historico.value) {
    if (h.processoId && !map[h.processoId]) map[h.processoId] = h
  }
  return map
}

function valorEtapaReg(reg, key) {
  if (reg?.id === regAberto.value) {
    const v = etapaValor(key)
    if (v) return v
  }
  return reg?.etapas?.find?.(e => e.key === key)?.valor || ''
}

function camposBuscaConsultar(reg, fallback = {}) {
  if (!reg) {
    return [fallback.empresa, fallback.protocolo, fallback.localizacao].filter(Boolean)
  }
  const h = historicoRecentePorProcessoId()[reg.id]
  const empresa = reg.razaoSocial
    || reg.empresa?.find?.(d => d.label === 'Razão social')?.valor
    || fallback.empresa
    || ''
  const protocolo = h?.protocolo || valorEtapaReg(reg, 'protocolo') || fallback.protocolo || ''
  const localizacao = h?.localizacao || valorEtapaReg(reg, 'localizacao') || fallback.localizacao || ''
  return [empresa, protocolo, localizacao, ...nomesSociosDoReg(reg)]
}

function processoMatchesBusca(reg, q, fallback = {}) {
  const termo = (q || '').trim().toLowerCase()
  if (!termo) return true
  return camposBuscaConsultar(reg, fallback)
    .map(s => (s || '').toLowerCase())
    .some(c => c.includes(termo))
}

const processosConsultar = computed(() => {
  // Mapeia processoId → entrada mais recente do histórico (já vem order by id desc)
  const latestByProcesso = {}
  for (const h of historico.value) {
    if (h.processoId && !latestByProcesso[h.processoId]) {
      latestByProcesso[h.processoId] = h
    }
  }

  // Processos ativos (não concluídos) — um por registro
  const ativos = registros.value
    .filter(r => !r.concluido)
    .map(r => {
      const h = latestByProcesso[r.id]
      // Progresso = maior valor entre as etapas (banco/local) e o histórico.
      // Usar o máximo evita que um processo apareça em 0% quando o update de
      // etapas falhou/não sincronizou mas o histórico registrou o avanço real.
      // Limita a 99: processo só vira "concluído" via histórico (relatório gerado),
      // evitando que um registro com todas as etapas marcadas suma da lista de ativos.
      const pe  = progressoDoRegistro(r)
      const pct = Math.min(Math.max(pe ?? 0, h?.pct ?? 0), 99)
      const nome = r.razaoSocial
        || r.empresa?.find?.(d => d.label === 'Razão social')?.valor
        || '—'
      const proto = h?.protocolo || valorEtapaReg(r, 'protocolo') || '—'
      const local = h?.localizacao || valorEtapaReg(r, 'localizacao') || '—'
      const dataContrato = valorEtapaReg(r, 'contrato')
      const data  = dataContrato ? formatarDataEtapa(dataContrato) : ''
      const tipo = r.prazo === 'baixa' ? 'baixa' : 'constituicao'
      return {
        id:          r.id,
        processoId:  r.id,
        empresa:     nome,
        protocolo:   proto,
        localizacao: local,
        data,
        pct,
        tipo,
        _reg:        r,
        status:      pct === 100 ? 'concluido' : pct > 0 ? 'andamento' : 'nao_iniciado',
      }
    })
    .filter(p => p.pct < 100) // 100% já aparece em concluidos via historico

  // Processos concluídos — do histórico (pct = 100).
  // Um processo pode gerar várias entradas de histórico (relatório reemitido,
  // duplo clique, etc.) — mantém só a mais recente por processo (chave = processoId,
  // ou nome normalizado da empresa quando não há processoId).
  const vistosConc = new Set()
  const concluidos = historico.value
    .filter(h => Number(h.pct ?? 0) >= 100)
    .map(h => {
      const reg  = registros.value.find(r => String(r.id) === String(h.processoId))
        || registros.value.find(r => normEmpresa(r.razaoSocial) === normEmpresa(h.empresa))
      const tipo = reg?.prazo === 'baixa' ? 'baixa' : 'constituicao'
      const dataContrato = valorEtapaReg(reg, 'contrato')
      // Data da última etapa concluída (concluidaEm = "dd/mm/yyyy, HH:MM")
      const concluidas = (reg?.etapas || []).filter(e => e.concluidaEm)
      const ultimaConcluidaEm = concluidas.length
        ? concluidas.reduce((a, b) => {
            const parse = (s) => { const [dp, tp] = (s || '').split(', '); const [d, m, y] = (dp || '').split('/').map(Number); const [hh, mm] = (tp || '0:0').split(':').map(Number); return new Date(y, m - 1, d, hh, mm).getTime() }
            return parse(b.concluidaEm) > parse(a.concluidaEm) ? b : a
          }).concluidaEm
        : ''
      return {
        id:           h.id,
        processoId:   h.processoId || reg?.id || null,
        empresa:      h.empresa || '—',
        protocolo:    h.protocolo || '—',
        localizacao:  h.localizacao || '—',
        data:             dataContrato ? formatarDataEtapa(dataContrato) : '',
        dataConcluidaEm:  ultimaConcluidaEm || '',
        pct:          100,
        tipo,
        _reg:         reg || null,
        _histData:    h.data || '',
        _contratoData: valorEtapaReg(reg, 'contrato') || '',
        status:       'concluido',
        concluidoPor: h.concluidoPor || '',
      }
    })
    .filter(p => {
      // historico.value já vem ordenado por id desc (mais recente primeiro),
      // então a primeira ocorrência da chave é a que fica.
      const chave = p.processoId != null ? `pid:${p.processoId}` : `nome:${normEmpresa(p.empresa)}`
      if (vistosConc.has(chave)) return false
      vistosConc.add(chave)
      return true
    })

  const todos = [...ativos, ...concluidos]

  // Filtro de status
  const fs = consultarFiltroStatus.value
  const statusOk = (p) => {
    if (fs === 'todos')      return true
    if (fs === 'aguardando') return !!p._reg?.aguardandoCliente
    return p.status === fs
  }

  // Filtro de mês — mesma lógica do Relatório
  const fm = consultarFiltroMes.value
  const fa = consultarFiltroAno.value
  const matchMesAno = (ddmmyyyy) => {
    if (!ddmmyyyy) return false
    const pts = ddmmyyyy.split('/')
    return pts.length >= 3 && parseInt(pts[1]) === fm && parseInt(pts[2]) === fa
  }
  const mesOk = (p) => {
    if (fm === 0) return true
    if (p.status === 'concluido') {
      // Âncora = data exibida no carimbo (última etapa concluída)
      if (p.dataConcluidaEm) return matchMesAno(p.dataConcluidaEm.split(', ')[0])
      // Fallback: data do histórico
      if (p._histData)       return matchMesAno(p._histData)
      return true
    }
    // Ativos: usa dataISO do registro (igual ao regMes do Relatório)
    if (p._reg?.dataISO) {
      const d = new Date(p._reg.dataISO)
      return d.getMonth() + 1 === fm && d.getFullYear() === fa
    }
    return false
  }

  // Filtro por etapa — "parado em X" = etapa X existe no processo e ainda não
  // foi resolvida (nem concluída, nem marcada como não aplicável).
  const fe = consultarFiltroEtapa.value
  const etapaOk = (p) => {
    if (fe === 'todos') return true
    const etapa = p._reg?.etapas?.find(e => e.key === fe)
    return !!etapa && !etapaResolvida(etapa)
  }

  const filtrados = todos.filter(p => statusOk(p) && mesOk(p) && etapaOk(p))

  const q = consultarBusca.value
  if (!q.trim()) return filtrados
  return filtrados.filter(p => processoMatchesBusca(p._reg, q, {
    empresa: p.empresa,
    protocolo: p.protocolo,
    localizacao: p.localizacao,
  }))
})

async function _excluirDocumentosDoProcesso(pid) {
  const { data: docs } = await supabase.from('documentos').select('id, r2_key').eq('processo_id', pid)
  if (docs?.length) {
    await Promise.all(docs.filter(d => d.r2_key).map(d => r2Delete(d.r2_key)))
    await supabase.from('documentos').delete().eq('processo_id', pid)
  }
}

function excluirProcessoConsultar(p) {
  $q.dialog({
    title: 'Mover para a lixeira?',
    message: `"${p.empresa || 'Sem nome'}" será movido para a lixeira. Você pode restaurá-lo depois.`,
    cancel: { label: 'Cancelar', flat: true, color: 'white' },
    ok:     { label: 'Mover para lixeira', flat: true, color: 'negative' },
    persistent: true,
    dark: true,
  }).onOk(async () => {
    const pid = p.processoId ?? p.id
    const pidStr = String(pid)
    const agora = new Date().toISOString()
    await supabase.from('processos').update({ deleted_at: agora }).eq('id', pid)
    registros.value = registros.value.filter(r => String(r.id) !== pidStr)
    if (String(regAberto.value) === pidStr) regAberto.value = null
    if (lixeiraAberta.value) carregarLixeira()
    $q.notify({ icon: 'delete_outline', color: 'grey-7', message: 'Processo movido para a lixeira.', actions: [{ label: 'Abrir lixeira', color: 'white', handler: () => { lixeiraAberta.value = true; carregarLixeira() } }], position: 'top', timeout: 4000 })
  })
}

async function continuarProcesso(p) {
  ctrlSessao3.value = null

  // Processos de Baixa abrem a sessão de Baixa, não Constituição
  const isBaixa = p.tipo === 'baixa' || p._reg?.prazo === 'baixa'
  if (isBaixa) {
    if (!p.processoId) return
    ctrlSessao1.value = null
    const { data: freshData } = await supabase.from('processos').select('*').eq('id', p.processoId).single()
    if (!freshData) return
    const reg = processoFromDb(freshData)
    const idx = registros.value.findIndex(r => String(r.id) === String(reg.id))
    if (idx !== -1) registros.value[idx] = reg
    else registros.value.push(reg)
    regAbertoSessao2.value = reg.id
    const temBanco = reg.etapas?.some(e => e.status || e.valor || e.obs)
    if (temBanco) {
      etapasBaixa.value = hidratarEtapasBaixa(reg.etapas)
      localStorage.setItem('wms_baixa', JSON.stringify(reg.etapas))
    }
    carregarDocsBaixa(reg.id)
    ctrlSessao2.value = 'Baixa'
    return
  }

  ctrlSessao1.value = 'Constituição'
  if (!p.processoId) return

  const mesmoProcesso = p.processoId === regAberto.value
  const telaTemDados  = etapas.value.some(e => e.status || e.valor || e.obs)
  // Já é o processo aberto E a tela está populada → nada a recarregar.
  // Se a tela estiver vazia (ex: reaberto em outro dispositivo), segue para buscar do banco.
  if (mesmoProcesso && telaTemDados) return

  // Persiste etapas do processo ativo no guia antes de trocar (só ao trocar de processo).
  // Flush imediato no banco para não perder uma edição com debounce pendente.
  if (regAberto.value && !mesmoProcesso) {
    salvarEtapas()
    _flushEtapas()
  }

  // Busca dados frescos do banco para o processo selecionado
  const { data: freshData } = await supabase.from('processos').select('*').eq('id', p.processoId).single()
  if (!freshData) return

  const reg = processoFromDb(freshData)
  // Atualiza o array em memória com os dados frescos
  const idx = registros.value.findIndex(r => String(r.id) === String(reg.id))
  if (idx !== -1) registros.value[idx] = reg
  else registros.value.push(reg)

  regAberto.value = reg.id
  // O Resumo (Relação de Documentos) é independente: NÃO é tocado por Consultar.

  // Carrega etapas: o banco é a FONTE DA VERDADE (multi-dispositivo). Se o banco
  // tem progresso, ele vence; só usa o rascunho local quando o banco está vazio.
  const temDadosBanco = reg.etapas?.some(e => e.status || e.valor || e.obs)
  if (temDadosBanco) {
    etapas.value = hidratarEtapas(reg.etapas)
    localStorage.setItem(`wms_etapas_${reg.id}`, JSON.stringify(reg.etapas))
  } else {
    etapas.value = carregarEtapas(reg.id, false)
  }
}

function abrirAnexo(catKey) {
  catAnexoAtiva.value = catKey
  const el = Array.isArray(inputAnexoRef.value) ? inputAnexoRef.value[0] : inputAnexoRef.value
  el?.click()
}
async function onAnexoSelecionado(e) {
  const files = Array.from(e.target.files)
  if (!files.length) return

  const pid = await _ensureProcessoConst()
  if (!pid) {
    $q.notify({ icon: 'warning', color: 'warning', message: 'Preencha o nome da empresa antes de anexar documentos.', position: 'top', timeout: 4000 })
    e.target.value = ''
    return
  }

  uploadAndo.value = true
  const cat        = catAnexoAtiva.value
  const catLabel   = categoriasDocs.find(c => c.key === cat)?.label || cat
  const isOutros   = cat === 'outros'
  const customBase = isOutros ? outroNomeConstTemp.value.trim() : ''
  for (const file of files) {
    // OUTROS: usa o nome digitado pelo usuário, preservando a extensão do arquivo
    let nomeFinal = file.name
    if (isOutros && customBase) {
      const ext = file.name.includes('.') ? '.' + file.name.split('.').pop() : ''
      nomeFinal = customBase.toLowerCase().endsWith(ext.toLowerCase()) ? customBase : customBase + ext
    }
    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_')
    const key = `processos/${pid}/${cat}/${Date.now()}_${safeName}`
    try {
      await r2Upload(key, file)
      const { data, error } = await supabase.from('documentos').insert({
        processo_id:     pid,
        empresa:         etapaValor('empresa') || '',
        categoria:       cat,
        categoria_label: catLabel,
        nome:            nomeFinal,
        tamanho:         file.size,
        tipo:            file.type || 'application/octet-stream',
        r2_key:          key,
      }).select().single()
      if (error) throw error
      if (!docsAnexados.value[cat]) docsAnexados.value[cat] = []
      docsAnexados.value[cat].push({ id: data.id, nome: nomeFinal, tamanho: file.size, tipo: file.type, r2_key: key, created_at: data.created_at })
    } catch (err) {
      $q.notify({ icon: 'error', color: 'negative', message: `Erro ao enviar ${file.name}: ${err.message}`, position: 'top', timeout: 5000 })
    }
  }
  if (isOutros) outroNomeConstTemp.value = ''
  uploadAndo.value = false
  e.target.value = ''
}
async function removerAnexo(catKey, id) {
  const arq = docsAnexados.value[catKey]?.find(a => a.id === id)
  if (arq?.r2_key) await r2Delete(arq.r2_key)
  await supabase.from('documentos').delete().eq('id', id)
  docsAnexados.value[catKey] = (docsAnexados.value[catKey] || []).filter(a => a.id !== id)
}

// ── SUB-DOCS (Ativar no Estado) ──
const inputSubAnexoRef = ref(null)
const subKeyAtivo      = ref('')
const subDocs          = ref(JSON.parse(localStorage.getItem('wms_estado_subdocs') || '{}'))

function abrirSubAnexo(subKey) {
  subKeyAtivo.value = subKey
  const el = Array.isArray(inputSubAnexoRef.value) ? inputSubAnexoRef.value[0] : inputSubAnexoRef.value
  el?.click()
}
function onSubAnexoSelecionado(e) {
  const files = Array.from(e.target.files)
  if (!files.length) return
  const key = subKeyAtivo.value
  if (!subDocs.value[key]) subDocs.value[key] = []
  files.forEach(file => {
    const reader = new FileReader()
    reader.onload = ev => {
      subDocs.value[key].push({ id: Date.now() + Math.random(), nome: file.name, tamanho: file.size, tipo: file.type, dataUrl: ev.target.result })
      localStorage.setItem('wms_estado_subdocs', JSON.stringify(subDocs.value))
    }
    reader.readAsDataURL(file)
  })
  e.target.value = ''
}
function removerSubDoc(subKey, id) {
  subDocs.value[subKey] = (subDocs.value[subKey] || []).filter(a => a.id !== id)
  localStorage.setItem('wms_estado_subdocs', JSON.stringify(subDocs.value))
}
function setSubStatus(etapa, subKey, status) {
  if (!etapa.subStatus[subKey]) etapa.subStatus[subKey] = { status: '', protocolo: '' }
  etapa.subStatus[subKey].status = etapa.subStatus[subKey].status === status ? '' : status
  salvarEtapas()
}
function abrirArquivo(arq) {
  const a = document.createElement('a')
  a.href = arq.dataUrl
  a.download = arq.nome
  a.click()
}
function formatarTamanho(bytes) {
  if (bytes < 1024) return bytes + ' B'
  if (bytes < 1048576) return (bytes / 1024).toFixed(0) + ' KB'
  return (bytes / 1048576).toFixed(1) + ' MB'
}
function formatarDataEtapa(iso) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso || '')
  return m ? `${m[3]}/${m[2]}/${m[1]}` : ''
}
function formatarDataUpload(iso) {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  return d.toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })
}
function iconeTipoArquivo(tipo) {
  if (!tipo) return 'insert_drive_file'
  if (tipo.includes('pdf')) return 'picture_as_pdf'
  if (tipo.includes('image')) return 'image'
  if (tipo.includes('word') || tipo.includes('document')) return 'description'
  if (tipo.includes('sheet') || tipo.includes('excel')) return 'table_chart'
  return 'insert_drive_file'
}

function filtrarSugestoes(val) {
  mostrarSugestoes.value = true
  const q = (val || '').trim().toLowerCase()
  const nomes = registros.value
    .map(r => r.razaoSocial)
    .filter(n => n && (!q || n.toLowerCase().includes(q)))
  sugestoesFiltradas.value = [...new Set(nomes)].slice(0, 8)
}
function fecharSugestoes() {
  setTimeout(() => { mostrarSugestoes.value = false }, 150)
}
function selecionarSugestao(etapa, nome) {
  etapa.valor = nome
  mostrarSugestoes.value = false
  salvarEtapas()
}

let _syncEtapasTimer = null
// Gravação pendente do debounce: { id, etapasData, razao }. O alvo é capturado
// JUNTO com o payload no agendamento — nunca relido na hora de disparar, senão
// uma troca de processo dentro da janela de 1,5s grava os dados de A em cima de B.
let _syncEtapasPend = null

async function _gravarPendenteEtapas() {
  const pend = _syncEtapasPend
  if (!pend) return
  _syncEtapasPend = null
  await persistirEtapas(pend.id, pend.etapasData, true)
  if (pend.razao) {
    const reg = registros.value.find(r => r.id === pend.id)
    if (reg && reg.razaoSocial !== pend.razao) {
      reg.razaoSocial = pend.razao
      await supabase.from('processos').update({ razao_social: pend.razao }).eq('id', pend.id)
    }
  }
}

// Persiste etapas no Supabase verificando erro E linhas afetadas.
// `silencioso=true` (autosave) não notifica em caso de erro para não poluir a tela;
// `silencioso=false` (concluir depois / flush) avisa o usuário se algo falhar.
async function persistirEtapas(id, etapasData, silencioso = true) {
  const { data, error } = await supabase
    .from('processos')
    .update({ etapas: etapasData })
    .eq('id', id)
    .select('id')

  if (error) {
    if (!silencioso) {
      $q.notify({ icon: 'error', color: 'negative', position: 'top', timeout: 7000,
        message: 'Não foi possível sincronizar o progresso: ' + error.message })
    }
    console.error('[persistirEtapas] erro:', error)
    return { ok: false, error }
  }
  if (!data || data.length === 0) {
    // Update sem erro mas 0 linhas: o processo aberto não existe no banco com esse ID.
    if (!silencioso) {
      $q.notify({ icon: 'warning', color: 'warning', position: 'top', timeout: 7000,
        message: 'Progresso salvo localmente, mas o processo não foi encontrado no banco. Recarregue e tente novamente.' })
    }
    console.warn('[persistirEtapas] 0 linhas afetadas — id não encontrado:', id)
    return { ok: false, naoEncontrado: true }
  }
  return { ok: true }
}

function salvarEtapas() {
  const etapasData = etapas.value.map(e => ({
    key: e.key, status: e.status, obs: e.obs, valor: e.valor, concluidaEm: e.concluidaEm || '',
    statusItens: e.statusItens || {}, subStatus: e.subStatus || {},
    saiItens: e.saiItens || [], entraItens: e.entraItens || [],
  }))
  const data = JSON.stringify(etapasData)
  if (regAberto.value) localStorage.setItem(`wms_etapas_${regAberto.value}`, data)
  localStorage.setItem('wms_constituicao', data)

  if (regAberto.value) {
    const alvoId = regAberto.value
    // Atualiza a memória IMEDIATAMENTE para o progresso refletir na lista (Consultar/Dashboard)
    // sem precisar recarregar a página.
    const reg = registros.value.find(r => r.id === alvoId)
    if (reg) reg.etapas = etapasData
    // Se havia pendência de OUTRO processo, grava antes de reagendar para não perdê-la
    if (_syncEtapasPend && _syncEtapasPend.id !== alvoId) {
      clearTimeout(_syncEtapasTimer)
      _syncEtapasTimer = null
      _gravarPendenteEtapas()
    }
    // Persiste no Supabase após 1,5s de inatividade
    _syncEtapasPend = { id: alvoId, etapasData, razao: etapaValor('empresa')?.trim() || '' }
    clearTimeout(_syncEtapasTimer)
    _syncEtapasTimer = setTimeout(() => {
      _syncEtapasTimer = null
      _gravarPendenteEtapas()
    }, 1500)
  }
}

function setStatusEtapa(etapa, status) {
  const novoStatus = etapa.status === status ? '' : status
  etapa.status = novoStatus
  etapa.concluidaEm = novoStatus === 'concluida'
    ? new Date().toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })
    : ''
  salvarEtapas()
}
function setStatusItemConst(etapa, item, status) {
  etapa.statusItens = { ...etapa.statusItens, [item]: etapa.statusItens[item] === status ? '' : status }
  salvarEtapas()
}

const etapasConcluidas = computed(() => contarEtapasResolvidas(etapas.value))
const progressoEtapas  = computed(() => calcularProgressoEtapas(etapas.value))
const dialogConfig = ref(false)
const configAPI = ref({
  provider: 'zapi',
  zInstanceId: '', zToken: '', zClientToken: '',
  url: '', token: '', evolutionInstance: 'wms', telefone: '',
  emailUrl: '', emailKey: '', emailFrom: '',
  responsavel: '',
})
const filtroUrgencia = ref('todos')
const filtroTempo    = ref('todos')
const prazosBusca    = ref('')

const ordemPrazo = { urgente: 0, priorizar: 1, normal: 2 }

const registrosAtivos    = computed(() => registros.value.filter(r => !r.concluido && !r.aguardandoCliente))
const registrosConcluidos = computed(() => registros.value.filter(r => r.concluido))
const registrosAguardandoCliente = computed(() => registros.value.filter(r => !r.concluido && r.aguardandoCliente))
const abaPrazos = ref('ativos') // 'ativos' | 'aguardando' | 'concluidos'

async function moverParaAguardandoCliente(reg) {
  reg.aguardandoCliente = true
  await supabase.from('processos').update({ aguardando_cliente: true }).eq('id', reg.id)
  $q.notify({ icon: 'hourglass_bottom', color: 'primary', message: `"${reg.razaoSocial || 'Processo'}" movido para Aguardando Cliente.`, position: 'top', timeout: 2500 })
}

async function retomarProcessoAtivo(reg) {
  reg.aguardandoCliente = false
  await supabase.from('processos').update({ aguardando_cliente: false }).eq('id', reg.id)
  $q.notify({ icon: 'pending_actions', color: 'primary', message: `"${reg.razaoSocial || 'Processo'}" retomado como ativo.`, position: 'top', timeout: 2500 })
}

const registrosFiltrados = computed(() => {
  let lista = registrosAtivos.value.map(r => ({ ...r, _dias: diasRestantes(r) }))

  if (filtroUrgencia.value !== 'todos')
    lista = lista.filter(r => (r.prazo || 'normal') === filtroUrgencia.value)

  if (filtroTempo.value === 'vencidos')
    lista = lista.filter(r => r._dias < 0)
  else if (filtroTempo.value === 'hoje')
    lista = lista.filter(r => r._dias === 0)
  else if (filtroTempo.value === 'proximos3')
    lista = lista.filter(r => r._dias >= 0 && r._dias <= 3)
  else if (filtroTempo.value === 'proximos7')
    lista = lista.filter(r => r._dias >= 0 && r._dias <= 7)

  if (prazosBusca.value.trim())
    lista = lista.filter(r => processoMatchesBusca(r, prazosBusca.value))

  lista.sort((a, b) => {
    const pA = ordemPrazo[a.prazo || 'normal']
    const pB = ordemPrazo[b.prazo || 'normal']
    return pA !== pB ? pA - pB : a._dias - b._dias
  })
  return lista
})

const registrosConcluidosFiltrados = computed(() => {
  let lista = registrosConcluidos.value
  if (prazosBusca.value.trim())
    lista = lista.filter(r => processoMatchesBusca(r, prazosBusca.value))
  return lista
})

const registrosAguardandoClienteFiltrados = computed(() => {
  let lista = registrosAguardandoCliente.value.map(r => ({ ...r, _dias: diasRestantes(r) }))
  if (prazosBusca.value.trim())
    lista = lista.filter(r => processoMatchesBusca(r, prazosBusca.value))
  return lista
})

const statsVencidos   = computed(() => registrosAtivos.value.filter(r => diasRestantes(r) < 0).length)
const statsUrgentes   = computed(() => registrosAtivos.value.filter(r => (r.prazo || 'normal') === 'urgente').length)
const statsProximos3  = computed(() => registrosAtivos.value.filter(r => { const d = diasRestantes(r); return d >= 0 && d <= 3 }).length)
const statsNormal     = computed(() => registrosAtivos.value.filter(r => (r.prazo || 'normal') === 'normal').length)
const statsPriorizar  = computed(() => registrosAtivos.value.filter(r => r.prazo === 'priorizar').length)
const registrosRecentes = computed(() => registros.value.slice(0, 5).map(r => ({ ...r, _dias: diasRestantes(r) })))

// ── Dashboard ──
const dbEmDia = computed(() => registrosAtivos.value.filter(r => diasRestantes(r) >= 0).length)
const dbAproveitamento = computed(() =>
  registrosAtivos.value.length ? Math.round(dbEmDia.value / registrosAtivos.value.length * 100) : 100
)
const dbVencendo7 = computed(() =>
  registrosAtivos.value.filter(r => { const d = diasRestantes(r); return d >= 0 && d <= 7 }).length
)
// SVG ring: circumference 2π×15 ≈ 94.25
const dbRingDash = computed(() => {
  const filled = (dbAproveitamento.value / 100) * 94.25
  return `${filled} 94.25`
})
// SVG semicircle gauge: π×58 ≈ 182.2
const dbGaugeDash = computed(() => {
  const filled = (dbAproveitamento.value / 100) * 182.2
  return `${filled} 182.2`
})
const dbProcessosCriticos = computed(() => {
  const lista = registrosAtivos.value
    .map(r => ({ ...r, _dias: diasRestantes(r) }))
    .filter(r => r._dias < 0 || r.prazo === 'urgente' || r.prazo === 'priorizar')
  lista.sort((a, b) => {
    if (a._dias < 0 && b._dias >= 0) return -1
    if (a._dias >= 0 && b._dias < 0) return 1
    if (a._dias < 0 && b._dias < 0) return a._dias - b._dias
    const nivelA = a.prazo === 'urgente' ? 0 : 1
    const nivelB = b.prazo === 'urgente' ? 0 : 1
    if (nivelA !== nivelB) return nivelA - nivelB
    return a._dias - b._dias
  })
  return lista
})
const dbTimeline = computed(() => {
  const buckets = [
    { label: 'Hoje',   min: 0,  max: 0,  cor: '#ef4444', count: 0 },
    { label: 'Amanhã', min: 1,  max: 1,  cor: '#ef4444', count: 0 },
    { label: 'Em 3d',  min: 2,  max: 3,  cor: '#f59e0b', count: 0 },
    { label: 'Em 5d',  min: 4,  max: 5,  cor: '#f59e0b', count: 0 },
    { label: 'Em 7d',  min: 6,  max: 7,  cor: '#fcd34d', count: 0 },
    { label: 'Em 10d', min: 8,  max: 10, cor: '#5ab82e', count: 0 },
    { label: 'Em 14d', min: 11, max: 14, cor: '#5ab82e', count: 0 },
  ]
  registrosAtivos.value.forEach(r => {
    const d = diasRestantes(r)
    for (const b of buckets) {
      if (d >= b.min && d <= b.max) { b.count++; break }
    }
  })
  return buckets
})
const dbTimelineMax = computed(() => Math.max(1, ...dbTimeline.value.map(b => b.count)))
const dbPendencias  = computed(() => registros.value.filter(r => !r.razaoSocial))

// ── Dashboard: classificação por estágio (não iniciado / andamento / concluído) ──
const dbProcessos = computed(() => {
  const latestByProcesso = {}
  for (const h of historico.value) {
    if (h.processoId && !latestByProcesso[h.processoId]) latestByProcesso[h.processoId] = h
  }
  return registros.value
    .filter(r => !r.concluido)
    .map(r => {
      const h = latestByProcesso[r.id]
      let pct = h?.pct ?? 0
      if (!h && r.id === regAberto.value) {
        pct = calcularProgressoEtapas(etapas.value)
      }
      const nome = r.razaoSocial
        || r.empresa?.find?.(d => d.label === 'Razão social')?.valor
        || 'Sem razão social'
      return {
        id:    r.id,
        nome,
        pct,
        status: pct >= 100 ? 'concluido' : pct > 0 ? 'andamento' : 'nao_iniciado',
        dias:  diasRestantes(r),
        venc:  r.dataVencFormatada || '—',
        prazo: r.prazo || 'normal',
        local: (r.id === regAberto.value ? etapaValor('localizacao') : '') || h?.localizacao || '',
      }
    })
})
const dbNaoIniciados = computed(() => dbProcessos.value.filter(p => p.status === 'nao_iniciado'))
const dbEmAndamento  = computed(() =>
  dbProcessos.value.filter(p => p.status === 'andamento').sort((a, b) => b.pct - a.pct)
)
const dbConcluidosCount = computed(() =>
  registros.value.filter(r => r.concluido).length +
  dbProcessos.value.filter(p => p.status === 'concluido').length
)
const dbProgressoMedio = computed(() => {
  const arr = dbEmAndamento.value
  if (!arr.length) return 0
  return Math.round(arr.reduce((s, p) => s + p.pct, 0) / arr.length)
})
const dbTotalEstagios = computed(() =>
  dbNaoIniciados.value.length + dbEmAndamento.value.length + dbConcluidosCount.value
)
function irParaConsultar() {
  activeNav.value = 'Controle'
  ctrlSessao1.value = null
  ctrlSessao2.value = null
  ctrlSessao3.value = 'Consultar'
}

const steps = [
  { key: 'empresa', label: 'Empresa', icon: 'business' },
  { key: 'socio',   label: 'Sócio',   icon: 'person'   },
]

const docsEmpresaOk  = computed(() => docsEmpresa.value.filter(d => d.valor).length)

function mascarar(v, tipo) {
  if (!v) return ''
  switch (tipo) {
    case 'cnpj': return v
    case 'cpf': {
      const d = v.replace(/\D/g, '').slice(0, 11)
      return d
        .replace(/(\d{3})(\d)/, '$1.$2')
        .replace(/(\d{3})(\d)/, '$1.$2')
        .replace(/(\d{3})(\d{1,2})$/, '$1-$2')
    }
    // Sócio pode ser pessoa jurídica — aceita CPF (11 dígitos) ou CNPJ (14),
    // decidindo o formato pela quantidade de dígitos já digitados.
    case 'cpf_cnpj': {
      const d = v.replace(/\D/g, '').slice(0, 14)
      if (d.length <= 11) {
        return d
          .replace(/(\d{3})(\d)/, '$1.$2')
          .replace(/(\d{3})(\d)/, '$1.$2')
          .replace(/(\d{3})(\d{1,2})$/, '$1-$2')
      }
      return d
        .replace(/(\d{2})(\d)/, '$1.$2')
        .replace(/(\d{3})(\d)/, '$1.$2')
        .replace(/(\d{3})(\d)/, '$1/$2')
        .replace(/(\d{4})(\d{1,2})$/, '$1-$2')
    }
    case 'telefone': {
      const d = v.replace(/\D/g, '').slice(0, 11)
      if (d.length <= 10)
        return d.replace(/^(\d{2})(\d)/, '($1) $2').replace(/(\d{4})(\d{1,4})$/, '$1-$2')
      return d.replace(/^(\d{2})(\d)/, '($1) $2').replace(/(\d{5})(\d{1,4})$/, '$1-$2')
    }
    case 'numero':
      return v.replace(/\D/g, '')
    case 'moeda': {
      const raw = v.replace(/[^\d,]/g, '')
      const parts = raw.split(',')
      const inteiro = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, '.')
      return parts.length > 1 ? inteiro + ',' + parts[1].slice(0, 2) : inteiro
    }
    case 'rg':
      return v.replace(/[^\dA-Za-z-]/g, '').toUpperCase()
    default:
      return v
  }
}

function campoValido(doc) {
  const v = doc.valor
  if (!v) return false
  switch (doc.tipo) {
    case 'cnpj':     return v.trim().length > 0
    case 'cpf':      return v.replace(/\D/g, '').length === 11
    case 'cpf_cnpj': { const n = v.replace(/\D/g, '').length; return n === 11 || n === 14 }
    case 'telefone': return v.replace(/\D/g, '').length >= 10
    case 'email':    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)
    default:         return true
  }
}

const PLACEHOLDER_CAMPO = {
  cnpj:     '00.000.000/0000-00',
  cpf:      '000.000.000-00',
  cpf_cnpj: 'CPF ou CNPJ',
  telefone: '(00) 00000-0000',
  email:    'nome@email.com',
  moeda:    '1.500,00',
  numero:   'Apenas números',
  rg:       'Ex: 0000000',
}
function placeholderCampo(doc) {
  return PLACEHOLDER_CAMPO[doc.tipo] || 'Digite aqui...'
}
function inputmodeCampo(doc) {
  return ['cpf','cpf_cnpj','telefone','numero','moeda','rg'].includes(doc.tipo) ? 'numeric' : 'text'
}

function onInputDoc(doc, event) {
  const raw = (doc.tipo !== 'email' && doc.tipo !== 'senha') ? event.target.value.toUpperCase() : event.target.value
  const masked = doc.tipo === 'textarea' ? raw : mascarar(raw, doc.tipo)
  doc.valor = masked
  if (event.target.value !== masked) event.target.value = masked
}

function onInputSocioCampo(doc, event) {
  onInputDoc(doc, event)
}

function aplicarEmpresaSalva(empresaSalva) {
  if (!empresaSalva?.length) return
  empresaSalva.forEach(s => {
    const d = docsEmpresa.value.find(x => x.label === s.label)
    if (!d) return
    d.valor = s.valor || ''
    if (d.tipo === 'moeda' && d.valor) d.valor = mascarar(d.valor, 'moeda')
  })
}

function aplicarTaxasSalvas(taxasSalvas) {
  if (!taxasSalvas?.length) return
  taxasSalvas.forEach(s => {
    const t = taxas.value.find(x => x.label === s.label)
    if (!t) return
    t.valor = s.valor || ''
    if (t.tipo === 'moeda' && t.valor) t.valor = mascarar(t.valor, 'moeda')
  })
}

const totalCampos = computed(() =>
  docsEmpresa.value.length + sociosLista.value.length * SOCIO_CAMPOS_PADRAO.length + taxas.value.length
)
const totalPreenchido = computed(() =>
  [
    ...docsEmpresa.value,
    ...sociosLista.value.flatMap(s => s.campos),
    ...taxas.value,
  ].filter(d => d.valor).length
)

const SOCIO_CAMPOS_PADRAO = [
  { label: 'Nome do Sócio',               valor: '', tipo: 'texto'   },
  { label: 'CPF',                         valor: '', tipo: 'cpf_cnpj' },
  { label: 'RG ou CNH',                   valor: '', tipo: 'rg'     },
  { label: 'Endereço pessoa física',      valor: '', tipo: 'texto'  },
  { label: 'Senha do Gov.Br (Nível Ouro)', valor: '', tipo: 'senha'  },
  { label: 'Telefone',                    valor: '', tipo: 'telefone'},
  { label: 'E-Mail',                      valor: '', tipo: 'email'  },
]

let _socioIdSeq = 0
function criarSocioVazio() {
  return { id: ++_socioIdSeq, campos: SOCIO_CAMPOS_PADRAO.map(c => ({ ...c })) }
}

function criarSocioDeCampos(campos) {
  return {
    id: ++_socioIdSeq,
    campos: SOCIO_CAMPOS_PADRAO.map(c => ({
      ...c,
      valor: campos.find(x => x.label === c.label)?.valor || '',
    })),
  }
}

const sociosLista = ref([criarSocioVazio()])

function serializarSocios() {
  return sociosLista.value.map(s => s.campos.map(c => ({ label: c.label, valor: c.valor })))
}

function camposSocioVisiveis(campos) {
  return (campos || []).filter(d => d.valor && d.label !== '_socios_extras' && d.label !== 'Quadro Societário')
}

function sociosExtrasDoReg(reg) {
  return (reg?.socios || []).slice(1)
}

function quadroNomesDoReg(reg) {
  return sociosExtrasDoReg(reg)
    .map(c => c.find(d => d.label === 'Nome do Sócio')?.valor?.trim())
    .filter(Boolean)
    .join('\n')
}

function acharProcessoPorRazao(razao) {
  const r = (razao || '').trim().toLowerCase()
  if (!r) return null
  return registros.value.find(x => (x.razaoSocial || '').trim().toLowerCase() === r && !x.concluido) || null
}

let _syncResumoDbTimer = null
function syncResumoAoProcesso() {
  const razao = docsEmpresa.value.find(d => d.label === 'Razão social')?.valor?.trim()
  if (!razao) return
  const reg = acharProcessoPorRazao(razao)
  if (!reg) return

  const updated = {
    ...reg,
    razaoSocial: razao,
    empresa:    docsEmpresa.value.map(d => ({ label: d.label, valor: d.valor })),
    socio:      docsSocio.value.map(d => ({ label: d.label, valor: d.valor })),
    socios:     serializarSocios(),
    taxas:      taxas.value.map(t => ({ label: t.label, valor: t.valor })),
    observacao: observacao.value || '',
  }
  const idx = registros.value.findIndex(r => r.id === reg.id)
  if (idx !== -1) registros.value[idx] = updated
  if (resumoProcessoReg.value?.id === reg.id) {
    resumoProcessoReg.value = { ...updated, observacao: updated.observacao || resumoProcessoReg.value.observacao }
  }

  clearTimeout(_syncResumoDbTimer)
  _syncResumoDbTimer = setTimeout(async () => {
    const packed = processoToDb(updated)
    const { error } = await supabase.from('processos').update({
      empresa:      packed.empresa,
      socio:        packed.socio,
      taxas:        packed.taxas,
      observacao:   packed.observacao,
      razao_social: packed.razao_social,
    }).eq('id', reg.id)
    if (error) console.error('[syncResumo]', error.message)
  }, 900)
}

function carregarSocios(socio, socios) {
  if (socios?.length) {
    sociosLista.value = socios.map(c => criarSocioDeCampos(c))
    return
  }
  if (socio?.length) {
    const limpo = socio.filter(d => d.label !== 'Quadro Societário')
    sociosLista.value = [criarSocioDeCampos(limpo)]
  } else {
    sociosLista.value = [criarSocioVazio()]
  }
}

function limparSocios() {
  _socioIdSeq = 0
  sociosLista.value = [criarSocioVazio()]
}

function adicionarSocio() {
  const base = sociosLista.value[sociosLista.value.length - 1]
  const copia = base.campos.map(c => ({
    ...c,
    valor: c.label === 'Nome do Sócio' ? '' : c.valor,
  }))
  sociosLista.value.push({ id: ++_socioIdSeq, campos: copia })
  $q.notify({
    icon: 'person_add', color: 'primary', position: 'top', timeout: 2500,
    message: 'Novo sócio adicionado. Preencha o nome — demais dados foram copiados.',
  })
}

function removerSocio(id) {
  if (sociosLista.value.length <= 1) return
  sociosLista.value = sociosLista.value.filter(s => s.id !== id)
}

const docsSocio             = computed(() => sociosLista.value[0]?.campos ?? [])
const docsSocioOk           = computed(() => docsSocio.value.filter(d => d.valor).length)
const docsSocioCount        = computed(() => SOCIO_CAMPOS_PADRAO.length)
const quadroSocietarioNomes = computed(() => quadroSocietarioNomesLista())

const progressPercent = computed(() =>
  totalCampos.value ? Math.round((totalPreenchido.value / totalCampos.value) * 100) : 0
)

const registros = ref([])

// Lista unificada para o filtro "parado na etapa" do Consultar: constituição
// e baixa têm listas de etapas diferentes, mas várias chaves são compartilhadas
// (protocolo, contrato, etc.) — dedup por key mantendo o primeiro título visto.
// Só entram etapas com pelo menos um processo ativo realmente parado nelas —
// senão o select fica poluído com opções que nunca retornam resultado.
const etapasFiltroOpcoes = computed(() => {
  const comPendente = new Set()
  for (const r of registros.value) {
    if (r.concluido) continue
    for (const e of (r.etapas || [])) {
      if (!etapaResolvida(e)) comPendente.add(e.key)
    }
  }
  const vistos = new Map()
  for (const e of [...etapasPadrao, ...etapasBaixaPadrao]) {
    if (comPendente.has(e.key) && !vistos.has(e.key)) vistos.set(e.key, e.titulo)
  }
  return Array.from(vistos, ([key, titulo]) => ({ key, titulo }))
})

// Se a etapa selecionada deixar de ter processos pendentes (ex.: o último
// foi resolvido), volta o filtro pra "todas" em vez de ficar num valor órfão.
watch(etapasFiltroOpcoes, (opcoes) => {
  if (consultarFiltroEtapa.value !== 'todos' && !opcoes.some(o => o.key === consultarFiltroEtapa.value)) {
    consultarFiltroEtapa.value = 'todos'
  }
})

// ── Resumo ──
const docsEmpresa = ref([
  { label: 'Razão social',        valor: '', tipo: 'texto'   },
  { label: 'CNPJ',                valor: '', tipo: 'cnpj'    },
  { label: 'Nome Fantasia',       valor: '', tipo: 'texto'   },
  { label: 'Capital Social',      valor: '', tipo: 'moeda'   },
  { label: 'Inscrição Estadual',  valor: '', tipo: 'numero'  },
  { label: 'Inscrição Municipal', valor: '', tipo: 'numero'  },
  { label: 'NIRE',                valor: '', tipo: 'numero'  },
  { label: 'Endereço',            valor: '', tipo: 'texto'   },
  { label: 'Telefone',            valor: '', tipo: 'telefone'},
  { label: 'E-Mail',              valor: '', tipo: 'email'   },
])

// CNPJ do processo atualmente aberto na Guia — usado no aviso de login do
// NFS-e e na caixa fixa Empresa/CNPJ/Protocolo.
// IMPORTANTE: não ler de docsEmpresa (Resumo). O Resumo é um rascunho único e
// compartilhado, só sincronizado com o processo em pontos específicos (ex.:
// ao gerar relatório) — ao navegar entre processos na Guia ele NÃO é recarregado,
// então usá-lo aqui mostrava sempre o último CNPJ carregado, igual pra todos os
// processos. A fonte correta é o próprio registro (reg.empresa), que reflete
// fielmente o processo aberto (regAberto).
const cnpjResumoAtual = computed(() => {
  const reg = registros.value.find(r => r.id === regAberto.value)
  return reg?.empresa?.find(d => d.label === 'CNPJ')?.valor || ''
})

function copiarTexto(texto, caption = '') {
  navigator.clipboard.writeText(texto).then(() => {
    $q.notify({
      icon: 'check_circle',
      color: 'positive',
      message: 'Copiado!',
      caption: caption || texto,
      position: 'top',
      timeout: 1800,
    })
  }).catch(() => {
    $q.notify({ type: 'negative', message: 'Não foi possível copiar.', position: 'top' })
  })
}

function copiarSecaoEmpresa() {
  const linhas = docsEmpresa.value
    .map(d => `▲ ${d.label}${d.valor ? ': ' + d.valor : ''}`)
    .join('\n')
  const texto = `🏢 *EMPRESA* — Fotos legíveis obrigatórias\n${linhas}`
  copiarTexto(texto, 'Seção Empresa')
}

function copiarSecaoSocio() {
  const blocos = sociosLista.value.map((s, i) => {
    const linhas = s.campos.map(d => `▲ ${d.label}${d.valor ? ': ' + d.valor : ''}`).join('\n')
    return sociosLista.value.length > 1 ? `👤 *SÓCIO ${i + 1}*\n${linhas}` : linhas
  })
  const quadro = quadroSocietarioNomesLista()
  const texto = sociosLista.value.length > 1
    ? `👤 *SÓCIOS*\n${blocos.join('\n\n')}${quadro ? `\n\n📋 *QUADRO SOCIETÁRIO*\n${quadro}` : ''}`
    : `👤 *SÓCIO*\n${blocos[0]}${quadro ? `\n\n📋 *QUADRO SOCIETÁRIO*\n${quadro}` : ''}`
  copiarTexto(texto, 'Seção Sócio')
}

function copiarTaxa(taxa) {
  const texto = `◆ ${taxa.label}: R$ ${taxa.valor || 'A definir'}`
  copiarTexto(texto, taxa.label)
}

function montarMensagem(prazo = 'normal') {
  const linhaEmpresa = docsEmpresa.value
    .map(d => `▲ ${d.label}${d.valor ? ': ' + d.valor : ''}`)
    .join('\n')
  const linhaSocio = sociosLista.value.map((s, i) => {
    const linhas = s.campos.map(d => `▲ ${d.label}${d.valor ? ': ' + d.valor : ''}`).join('\n')
    return sociosLista.value.length > 1 ? `Sócio ${i + 1}:\n${linhas}` : linhas
  }).join('\n\n')
  const linhaTaxas = taxas.value
    .map(t => `◆ ${t.label}: R$ ${t.valor || 'A definir'}`)
    .join('\n')
  const emoji = prazoEmoji(prazo)
  const label = prazoLabel(prazo).toUpperCase()
  return `${emoji} *PRAZO: ${label}*\n\n📋 *RESUMO GERAL*\n*RELAÇÃO DE DOCUMENTOS PARA ABERTURA DA EMPRESA LTDA UNIPESSOAL*\n\n🏢 *EMPRESA* — _Fotos legíveis obrigatórias_\n${linhaEmpresa}\n\n👤 *SÓCIO*\n${linhaSocio}\n\n💰 *TAXAS*\n${linhaTaxas}\n\n_Enviado via WMS Consultoria_`
}

// Números fixos que recebem alertas automáticos de prazo
const NUMEROS_ALERTA = ['5599981763453', '559882624491', '559888435550', '559885928114']

// Envia para um número específico (sem depender do configAPI.telefone)
async function enviarWhatsAppPara(numero, texto) {
  const cfg = configAPI.value
  if (!numero) return false
  try {
    if (cfg.provider === 'zapi') {
      if (!cfg.zInstanceId || !cfg.zToken) return false
      const res = await fetch(
        `https://api.z-api.io/instances/${cfg.zInstanceId}/token/${cfg.zToken}/send-text`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'Client-Token': cfg.zClientToken || '' },
          body: JSON.stringify({ phone: numero, message: texto }),
        }
      )
      return res.ok
    } else {
      const { url, token, evolutionInstance } = cfg
      if (!url || !token) return false
      const instance = evolutionInstance || 'wms'
      const res = await fetch(`${url.replace(/\/$/, '')}/message/sendText/${instance}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'apikey': token },
        body: JSON.stringify({ number: numero, text: texto }),
      })
      return res.ok
    }
  } catch { return false }
}

async function enviarWhatsApp(texto) {
  const cfg = configAPI.value
  const pronto = cfg.provider === 'zapi'
    ? (cfg.zInstanceId && cfg.zToken && cfg.telefone)
    : (cfg.url && cfg.token && cfg.telefone)
  if (!pronto) { dialogConfig.value = true; return false }
  return enviarWhatsAppPara(cfg.telefone, texto)
}

// ── Alertas automáticos de prazo ──
const HORARIOS_ALERTA = [{ h: 7, m: 50 }]
let alertaInterval = null

function agendarProximoAlerta() {
  const agora = new Date()
  const hoje  = new Date(agora.getFullYear(), agora.getMonth(), agora.getDate())
  let menorDiff = null
  let proximoSlot = HORARIOS_ALERTA[0]
  for (const slot of HORARIOS_ALERTA) {
    const alvo = new Date(hoje.getTime() + slot.h * 3600000 + slot.m * 60000)
    const diff = alvo - agora
    if (diff > 0 && (menorDiff === null || diff < menorDiff)) {
      menorDiff   = diff
      proximoSlot = slot
    }
  }
  // Se já passou de todos os horários de hoje, agenda para o primeiro de amanhã
  if (menorDiff === null) {
    const amanha = new Date(hoje.getTime() + 86400000)
    proximoSlot = HORARIOS_ALERTA[0]
    menorDiff   = new Date(amanha.getTime() + proximoSlot.h * 3600000 + proximoSlot.m * 60000) - agora
  }
  alertaInterval = setTimeout(async () => {
    await alertarPrazosWhatsApp(proximoSlot)
    agendarProximoAlerta()
  }, menorDiff)
}

function montarMensagemConsolidada(processos, hist = [], aguardando = []) {
  const hoje = new Date()
  const hojeStr = hoje.toLocaleDateString('pt-BR')

  // Dedup independente por seção — empresas podem aparecer em ativos E aguardando
  const makeDedupFn = () => {
    const vistos = new Set()
    return list => list.filter(r => {
      const k = (r.razaoSocial || '').trim().toUpperCase()
      if (vistos.has(k)) return false
      vistos.add(k)
      return true
    })
  }

  const dedupAtivos  = makeDedupFn()
  const dedupAguard  = makeDedupFn()

  const vencidos    = dedupAtivos(processos.filter(r => diasRestantes(r) < 0))
  const urgentes    = dedupAtivos(processos.filter(r => { const d = diasRestantes(r); return d >= 0 && ((r.prazo || 'normal') === 'urgente' || d === 0) }))
  const priorizar   = dedupAtivos(processos.filter(r => { const d = diasRestantes(r); return d > 0 && r.prazo !== 'urgente' && (r.prazo === 'priorizar' || d <= 3) }))

  // Aguardando cliente: apenas os VENCIDOS, seção separada com próprio dedup
  const aguardandoVencidos = dedupAguard(aguardando.filter(r => diasRestantes(r) < 0))

  if (!vencidos.length && !urgentes.length && !priorizar.length && !aguardandoVencidos.length) return null

  // Concluídos nos últimos 7 dias
  const seteAtras = new Date(hoje)
  seteAtras.setDate(seteAtras.getDate() - 7)
  const recentes = hist.filter(h => {
    if (!h.data) return false
    const [d, m, y] = h.data.split('/').map(Number)
    return new Date(y, m - 1, d) >= seteAtras
  })

  let msg = `⚠️ *WMS Consultoria — Resumo de Prazos*\n📅 ${hojeStr}\n`

  if (vencidos.length) {
    msg += `\n🔴 *VENCIDOS (${vencidos.length})*\n`
    vencidos.forEach(r => {
      const d = Math.abs(diasRestantes(r))
      msg += `• *${r.razaoSocial || 'Sem nome'}*`
      if (r.dataVencFormatada) msg += ` — prazo encerrou em ${r.dataVencFormatada}`
      msg += ` (${d} dia${d !== 1 ? 's' : ''} atrás)\n`
    })
  }

  if (urgentes.length) {
    msg += `\n🚨 *URGENTE (${urgentes.length})*\n`
    urgentes.forEach(r => {
      const d = diasRestantes(r)
      msg += `• *${r.razaoSocial || 'Sem nome'}*`
      if (r.dataVencFormatada) msg += ` — vence em ${r.dataVencFormatada}`
      msg += ` (${d === 0 ? 'hoje' : `${d} dia${d !== 1 ? 's' : ''}`})\n`
    })
  }

  if (priorizar.length) {
    msg += `\n🟡 *PRIORIZAR (${priorizar.length})*\n`
    priorizar.forEach(r => {
      const d = diasRestantes(r)
      msg += `• *${r.razaoSocial || 'Sem nome'}*`
      if (r.dataVencFormatada) msg += ` — vence em ${r.dataVencFormatada}`
      msg += ` (${d} dia${d !== 1 ? 's' : ''})\n`
    })
  }

  if (aguardandoVencidos.length) {
    msg += `\n🕓 *AGUARDANDO CLIENTE — VENCIDOS (${aguardandoVencidos.length})*\n`
    msg += `_Processos com prazo encerrado aguardando retorno do cliente_\n`
    aguardandoVencidos.forEach(r => {
      const d = Math.abs(diasRestantes(r))
      msg += `• *${r.razaoSocial || 'Sem nome'}*`
      if (r.dataVencFormatada) msg += ` — prazo encerrou em ${r.dataVencFormatada}`
      msg += ` (${d} dia${d !== 1 ? 's' : ''} atrás)\n`
    })
  }

  msg += `\n_WMS Consultoria Contábil_`
  return msg
}

async function alertarPrazosWhatsApp(slot = HORARIOS_ALERTA[0]) {
  const cfg = configAPI.value
  const pronto = cfg.provider === 'zapi' ? (cfg.zInstanceId && cfg.zToken) : (cfg.url && cfg.token)
  if (!pronto) return

  const hoje  = new Date().toDateString()
  const slotId = `${String(slot.h).padStart(2,'0')}h${String(slot.m).padStart(2,'0')}`

  // Lock atômico por slot/dia — padrão write-then-verify para múltiplas abas
  // Cada aba grava sua própria claim ID e relê para ver se "ganhou" a disputa
  const lockKey   = `wms_alerta_lock_${hoje}_${slotId}`
  const minhaClaim = `${Date.now()}_${Math.random().toString(36).slice(2)}`

  if (localStorage.getItem(lockKey)) return          // já enviado por outra aba

  localStorage.setItem(lockKey, minhaClaim)          // reivindica o lock
  await new Promise(r => setTimeout(r, 80 + Math.random() * 120))  // aguarda ~80-200ms
  if (localStorage.getItem(lockKey) !== minhaClaim) return  // outra aba ganhou a disputa

  const chave = `wms_alertas_${hoje}_${slotId}`
  const jaAlertados = new Set(JSON.parse(localStorage.getItem(chave) || '[]'))

  // Busca dados frescos do banco para evitar estado stale de outra aba/sessão
  try {
    const { data: procsFresc } = await supabase
      .from('processos').select('*').is('deleted_at', null).order('created_at', { ascending: false })
    if (procsFresc?.length) registros.value = procsFresc.map(processoFromDb)
  } catch { /* silencioso — usa dados em memória se falhar */ }

  const novos = registrosAtivos.value.filter(r => {
    if (jaAlertados.has(String(r.id))) return false
    const d = diasRestantes(r)
    return d < 0 || d <= 3 || (r.prazo || 'normal') === 'urgente'
  })

  const novosAguardando = registrosAguardandoCliente.value.filter(r => {
    if (jaAlertados.has(`ag_${r.id}`)) return false
    return diasRestantes(r) < 0
  })

  if (!novos.length && !novosAguardando.length) return

  const msg = montarMensagemConsolidada(novos, historico.value, novosAguardando)
  if (!msg) return

  await Promise.all(NUMEROS_ALERTA.map(num => enviarWhatsAppPara(num, msg)))
  novos.forEach(r => jaAlertados.add(String(r.id)))
  novosAguardando.forEach(r => jaAlertados.add(`ag_${r.id}`))
  localStorage.setItem(chave, JSON.stringify([...jaAlertados]))
}

async function testarAlertasAgora() {
  const cfg = configAPI.value
  const pronto = cfg.provider === 'zapi' ? (cfg.zInstanceId && cfg.zToken) : (cfg.url && cfg.token)
  if (!pronto) {
    dialogConfig.value = true
    $q.notify({ icon: 'warning', color: 'warning', message: 'Configure a API antes de testar.', position: 'top', timeout: 3000 })
    return
  }

  const processos = registrosAtivos.value.filter(r => {
    const d = diasRestantes(r)
    return d < 0 || d <= 3 || (r.prazo || 'normal') === 'urgente'
  })

  const aguardandoVencidos = registrosAguardandoCliente.value.filter(r => diasRestantes(r) < 0)

  if (!processos.length && !aguardandoVencidos.length) {
    $q.notify({ icon: 'info', color: 'info', message: 'Nenhum processo urgente ou vencido encontrado.', position: 'top', timeout: 3500 })
    return
  }

  $q.notify({ icon: 'hourglass_empty', color: 'primary', message: 'Enviando resumo...', position: 'top', timeout: 2000 })

  // Sincroniza dados com o servidor antes de testar
  await sincronizarServidor()

  const msg = montarMensagemConsolidada(processos, historico.value, aguardandoVencidos)
  if (!msg) {
    $q.notify({ icon: 'info', color: 'info', message: 'Nenhum processo urgente ou vencido encontrado.', position: 'top', timeout: 3500 })
    return
  }

  const results = await Promise.all(NUMEROS_ALERTA.map(num => enviarWhatsAppPara(num, msg)))

  if (results.some(ok => ok)) {
    $q.notify({ icon: 'check_circle', color: 'positive', message: `Resumo enviado para ${NUMEROS_ALERTA.length} número(s)!`, position: 'top', timeout: 4000 })
  } else {
    $q.notify({ icon: 'error', color: 'negative', message: 'Falha ao enviar. Verifique as credenciais da API.', position: 'top', timeout: 4000 })
  }
}

async function sincronizarServidor() {
  if (import.meta.env.DEV) return
  try {
    await fetch('/api/sync', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ registros: registros.value, config: configAPI.value }),
    })
  } catch { /* silencioso */ }
}

async function salvarConfig() {
  await supabase.from('configuracoes').upsert(configToDb(configAPI.value))
  dialogConfig.value = false
  $q.notify({ icon: 'check', color: 'positive', message: 'Configuração salva!', position: 'top', timeout: 2000 })
}

async function salvarRegistro(prazo = 'normal') {
  const razao = docsEmpresa.value.find(d => d.label === 'Razão social')?.valor?.trim()
  if (!razao) {
    $q.notify({
      icon: 'warning', color: 'warning', position: 'top', timeout: 4000,
      message: 'Preencha a Razão Social no Resumo antes de concluir.',
    })
    return
  }

  const agora = new Date()
  const vencimento = new Date(agora)
  vencimento.setDate(vencimento.getDate() + 10)

  const reg = {
    id: Date.now(),
    prazo,
    dataISO: agora.toISOString(),
    dataVencimento: vencimento.toISOString(),
    dataFormatada: new Intl.DateTimeFormat('pt-BR', {
      day: '2-digit', month: '2-digit', year: 'numeric',
      hour: '2-digit', minute: '2-digit'
    }).format(agora),
    dataVencFormatada: new Intl.DateTimeFormat('pt-BR', {
      day: '2-digit', month: '2-digit', year: 'numeric'
    }).format(vencimento),
    razaoSocial: razao,
    empresa:    docsEmpresa.value.map(d => ({ label: d.label, valor: d.valor })),
    socio:      docsSocio.value.map(d => ({ label: d.label, valor: d.valor })),
    socios:     serializarSocios(),
    taxas:      taxas.value.map(t => ({ label: t.label, valor: t.valor })),
    observacao: observacao.value || '',
  }
  registros.value.unshift(reg)
  regAberto.value = reg.id

  const { error } = await supabase.from('processos').insert(processoToDb(reg))
  if (error) {
    $q.notify({
      icon: 'error',
      color: 'negative',
      message: 'Erro ao salvar no banco: ' + error.message,
      position: 'top',
      timeout: 6000,
    })
  }
}

function nomeProcesso(reg) {
  if (!reg) return ''
  const razao = (reg.razaoSocial || '').trim()
  if (razao) return razao
  const fromJson = reg.empresa?.find(d => d.label === 'Razão social')?.valor?.trim()
  if (fromJson) return fromJson
  const fromEtapa = reg.etapas?.find(e => e.key === 'empresa')?.valor?.trim()
  if (fromEtapa) return fromEtapa
  return ''
}

function nomeHistorico(h) {
  if (!h) return ''
  // Prefere o nome atual do processo (pode ter sido corrigido após o save)
  if (h.processoId != null) {
    const reg = registros.value.find(r => String(r.id) === String(h.processoId))
    const nomeAtual = nomeProcesso(reg)
    if (nomeAtual) return nomeAtual
  }
  // Fallback: nome gravado no histórico (processo pode ter sido excluído)
  const emp = (h.empresa || '').trim()
  return (emp && emp !== '—') ? emp : ''
}

function localizacaoHistorico(h) {
  if (!h) return ''
  const loc = (h.localizacao || '').trim()
  if (loc && loc !== '—') return loc
  if (h.processoId != null) {
    const reg = registros.value.find(r => String(r.id) === String(h.processoId))
    return reg?.etapas?.find(e => e.key === 'localizacao')?.valor?.trim() || ''
  }
  return ''
}

async function repararHistorico() {
  for (const h of historico.value) {
    const nomeAtual = (h.empresa || '').trim()
    const nome = nomeAtual && nomeAtual !== '—' ? nomeAtual : nomeHistorico(h)
    const loc = localizacaoHistorico(h)
    const precisaNome = nome && nome !== nomeAtual
    const precisaLoc = loc && loc !== (h.localizacao || '').trim()
    if (!precisaNome && !precisaLoc) continue
    if (precisaNome) h.empresa = nome
    if (precisaLoc) h.localizacao = loc
    await supabase.from('historico').update({
      empresa:     h.empresa,
      localizacao: h.localizacao || '',
    }).eq('id', h.id)
  }
  localStorage.setItem('wms_historico', JSON.stringify(historico.value))
}

async function limparHistoricoSemNome() {
  const orfaos = historico.value.filter(h => !nomeHistorico(h))
  if (!orfaos.length) return
  historico.value = historico.value.filter(h => nomeHistorico(h))
  await Promise.all(orfaos.map(h => supabase.from('historico').delete().eq('id', h.id)))
  localStorage.setItem('wms_historico', JSON.stringify(historico.value))
}

const historicoComNome = computed(() => historico.value.filter(h => nomeHistorico(h)))
const historicoRecenteVisivel = computed(() => historicoComNome.value.slice(0, 5))

function nomesSociosDoReg(reg) {
  if (!reg) return []
  const nomes = []
  const push = (campos) => {
    const n = campos?.find(d => d.label === 'Nome do Sócio')?.valor?.trim()
    if (n) nomes.push(n)
  }
  if (reg.socios?.length) {
    reg.socios.forEach(s => push(s))
  } else if (reg.socio?.length) {
    push(reg.socio)
  }
  return nomes
}

function resolverNomeEmpresaGuia() {
  return etapaValor('empresa')?.trim()
    || docsEmpresa.value.find(d => d.label === 'Razão social')?.valor?.trim()
    || (regAberto.value ? nomeProcesso(registros.value.find(r => r.id === regAberto.value)) : '')
    || ''
}

function diasRestantes(reg) {
  if (!reg.dataVencimento) return 10
  const venc = new Date(reg.dataVencimento)
  const hoje = new Date()
  venc.setHours(0,0,0,0); hoje.setHours(0,0,0,0)
  return Math.round((venc - hoje) / 86400000)
}

function progressoDias(reg) {
  const dias = diasRestantes(reg)
  return Math.max(0, Math.min(100, ((10 - dias) / 10) * 100))
}

function corTempo(dias) {
  if (dias < 0)  return '#ef4444'
  if (dias <= 3) return '#ef4444'
  if (dias <= 7) return '#f59e0b'
  return '#22c55e'
}

// ══ NOTIFICAÇÕES ══
const notifPermissao = ref(typeof Notification !== 'undefined' ? Notification.permission : 'default')
let swReg = null
let notifInterval = null

const totalAlertas = computed(() =>
  registros.value.filter(r => {
    const d = diasRestantes(r)
    return (r.prazo || 'normal') === 'urgente' || d < 0 || d <= 3
  }).length
)

async function registrarSW() {
  if (!('serviceWorker' in navigator)) return
  try {
    swReg = await navigator.serviceWorker.register('/sw.js')
  } catch {}
}

async function solicitarPermissaoNotif() {
  if (!('Notification' in window)) return
  const perm = await Notification.requestPermission()
  notifPermissao.value = perm
  if (perm === 'granted') dispararNotificacoes()
}

function dispararNotificacoes() {
  if (notifPermissao.value !== 'granted' || !swReg?.active) return
  swReg.active.postMessage({ type: 'CHECK_PRAZOS', registros: JSON.parse(JSON.stringify(registros.value)) })
}

// ── GERADOR DE RELATÓRIO ──
const gerandoRelatorio   = ref(false)
const historico          = ref([])
const historicoExpandido = ref(false)
const dialogComplementar  = ref(false)
const dialogNovoProcesso  = ref(false)
const dialogImportarResumo      = ref(false)
const importarResumoParaGuia    = ref(false)
const dialogEditarResumo        = ref(false)
const resumoModalSnapshot       = ref(null)
const resumoModalProcessoId     = ref(null)
const salvandoEdicaoResumo      = ref(false)
const buscaImportarResumo       = ref('')
const regImportarSelecionado    = ref(null)

const processosParaImportar = computed(() => {
  const q = buscaImportarResumo.value.trim().toLowerCase()
  return registros.value
    .filter(r => r.empresa?.some(d => d.valor) || r.razaoSocial)
    .filter(r => !q || (r.razaoSocial || '').toLowerCase().includes(q))
    .slice(0, 30)
})

function abrirImportarResumo(paraGuia = false) {
  importarResumoParaGuia.value = paraGuia
  buscaImportarResumo.value = ''
  regImportarSelecionado.value = null

  if (paraGuia) {
    const nome = (etapaValor('empresa') || '').trim()
    if (nome) {
      const reg = registros.value.find(r =>
        (r.razaoSocial || '').trim().toLowerCase() === nome.toLowerCase() && !r.concluido,
      )
      if (reg) regImportarSelecionado.value = reg
    }
  }

  dialogImportarResumo.value = true
}

function fecharImportarResumo() {
  dialogImportarResumo.value = false
  importarResumoParaGuia.value = false
  buscaImportarResumo.value = ''
  regImportarSelecionado.value = null
}

function importarResumo(reg) {
  aplicarEmpresaSalva(reg.empresa)
  if (reg.socio?.length || reg.socios?.length) carregarSocios(reg.socio, reg.socios)
  aplicarTaxasSalvas(reg.taxas)
  if (reg.observacao) observacao.value = reg.observacao
  salvarResumo()

  if (importarResumoParaGuia.value) {
    const etapaProcesso = etapas.value.find(e => e.key === 'processo')
    if (etapaProcesso) {
      etapaProcesso.obs = reg.observacao || observacao.value || ''
      salvarEtapas()
    }
  }

  const msg = importarResumoParaGuia.value
    ? `Observação e resumo de "${reg.razaoSocial}" importados!`
    : `Resumo de "${reg.razaoSocial}" importado!`
  fecharImportarResumo()
  $q.notify({ icon: 'check', color: 'positive', message: msg, position: 'top', timeout: 2500 })
}

function editarResumo() {
  resumoModalSnapshot.value = clonarEstadoResumo()

  const idAberto = regAberto.value || regAbertoSessao2.value
  const porId = idAberto
    ? registros.value.find(r => r.id === idAberto)
    : null
  const nomeGuia = (etapaValor('empresa') || '').trim()
  const porNome = nomeGuia
    ? registros.value.find(r =>
        (r.razaoSocial || '').trim().toLowerCase() === nomeGuia.toLowerCase() && !r.concluido,
      )
    : null
  const reg = porId || porNome
  resumoModalProcessoId.value = reg?.id || null

  if (reg) {
    aplicarEmpresaSalva(reg.empresa)
    if (reg.socio?.length || reg.socios?.length) carregarSocios(reg.socio, reg.socios)
    aplicarTaxasSalvas(reg.taxas)
    observacao.value = reg.observacao
      || localStorage.getItem(`wms_obs_emp_${reg.razaoSocial}`)
      || observacao.value
      || ''
  }

  dialogEditarResumo.value = true
}

function clonarEstadoResumo() {
  return {
    empresa: docsEmpresa.value.map(d => ({ ...d })),
    socios: serializarSocios(),
    taxas: taxas.value.map(t => ({ ...t })),
    observacao: observacao.value,
  }
}

function restaurarEstadoResumo(snapshot) {
  if (!snapshot) return
  aplicarEmpresaSalva(snapshot.empresa)
  carregarSocios(snapshot.socios?.[0], snapshot.socios)
  aplicarTaxasSalvas(snapshot.taxas)
  observacao.value = snapshot.observacao || ''
}

function cancelarEdicaoResumoModal() {
  restaurarEstadoResumo(resumoModalSnapshot.value)
  salvarResumo()
  resumoModalSnapshot.value = null
  resumoModalProcessoId.value = null
  dialogEditarResumo.value = false
}

async function salvarEdicaoResumoModal() {
  if (salvandoEdicaoResumo.value) return
  salvandoEdicaoResumo.value = true
  try {
    salvarResumo()
    clearTimeout(_syncResumoDbTimer)

    const razao = docsEmpresa.value.find(d => d.label === 'Razão social')?.valor?.trim()
    const reg = resumoModalProcessoId.value
      ? registros.value.find(r => r.id === resumoModalProcessoId.value)
      : acharProcessoPorRazao(razao)

    if (reg) {
      const updated = {
        ...reg,
        razaoSocial: razao || reg.razaoSocial,
        empresa: docsEmpresa.value.map(d => ({ label: d.label, valor: d.valor })),
        socio: docsSocio.value.map(d => ({ label: d.label, valor: d.valor })),
        socios: serializarSocios(),
        taxas: taxas.value.map(t => ({ label: t.label, valor: t.valor })),
        observacao: observacao.value || '',
      }
      const idx = registros.value.findIndex(r => r.id === reg.id)
      if (idx !== -1) registros.value[idx] = updated
      if (resumoProcessoReg.value?.id === reg.id) {
        resumoProcessoReg.value = { ...updated }
      }

      const packed = processoToDb(updated)
      const { error } = await supabase.from('processos').update({
        empresa: packed.empresa,
        socio: packed.socio,
        taxas: packed.taxas,
        observacao: packed.observacao,
        razao_social: packed.razao_social,
      }).eq('id', reg.id)

      if (error) {
        $q.notify({ icon: 'error', color: 'negative', message: 'Erro ao salvar: ' + error.message, position: 'top', timeout: 5000 })
        return
      }
    }

    resumoModalSnapshot.value = null
    resumoModalProcessoId.value = null
    dialogEditarResumo.value = false
    $q.notify({ icon: 'check', color: 'positive', message: 'Resumo salvo!', position: 'top', timeout: 2500 })
  } finally {
    salvandoEdicaoResumo.value = false
  }
}

const resumoModalTitulo = computed(() =>
  docsEmpresa.value.find(d => d.label === 'Razão social')?.valor?.trim()
  || etapaValor('empresa')
  || '',
)
const dialogDocs           = ref(false)
const docsDialogEmpresa    = ref('')

// ── E-mail ──
const EMAIL_DESTINATARIOS = [
  { nome: 'WMS GERENCIA',                       email: 'gerencia@wmsconsultoria.com.br' },
  { nome: 'WMS CONSULTORIA CONTABIL - FISCAL',  email: 'fiscal@wmsconsultoria.com.br'   },
  { nome: 'WMS CONSULTORIA CONTABIL - CONTABIL',email: 'contabil@wmsconsultoria.com.br' },
  { nome: 'WMS CONSULTORIA CONTABIL - DP',      email: 'pessoal@wmsconsultoria.com.br'  },
]
const emailDestinatarios = ref([])
const emailNovoDest      = ref('')

function adicionarDestinatario() {
  const e = emailNovoDest.value.trim().replace(/[;,]+$/, '')
  if (!e) return
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)) {
    $q.notify({ type: 'warning', message: 'E-mail inválido.', position: 'top', timeout: 2500 })
    return
  }
  if (!emailDestinatarios.value.some(d => d.email.toLowerCase() === e.toLowerCase())) {
    emailDestinatarios.value.push({ nome: '', email: e })
  }
  emailNovoDest.value = ''
}

function removerDestinatario(i) {
  emailDestinatarios.value.splice(i, 1)
}

const dialogResumoProcesso = ref(false)
const resumoProcessoReg    = ref(null)
const editandoResumo       = ref(false)
const resumoEditData       = ref(null)

function abrirResumoProcesso(reg) {
  let base = registros.value.find(r => r.id === reg.id) || reg
  const razaoForm = docsEmpresa.value.find(d => d.label === 'Razão social')?.valor?.trim()
  if (razaoForm && (base.razaoSocial || '').trim().toLowerCase() === razaoForm.toLowerCase()) {
    const sociosForm = serializarSocios()
    if (sociosForm.length > (base.socios?.length || 0)) {
      base = {
        ...base,
        empresa:    docsEmpresa.value.map(d => ({ label: d.label, valor: d.valor })),
        socio:      docsSocio.value.map(d => ({ label: d.label, valor: d.valor })),
        socios:     sociosForm,
        taxas:      taxas.value.map(t => ({ label: t.label, valor: t.valor })),
        observacao: observacao.value || base.observacao,
      }
    }
  }
  const obs = base.observacao || localStorage.getItem(`wms_obs_emp_${base.razaoSocial}`) || ''
  resumoProcessoReg.value = { ...base, observacao: obs }
  editandoResumo.value = false
  resumoEditData.value = null
  dialogResumoProcesso.value = true
}

function iniciarEdicaoResumo() {
  const r = resumoProcessoReg.value
  resumoEditData.value = {
    empresa:    r.empresa?.map(d => ({ ...d })) || [],
    socio:      r.socio?.map(d => ({ ...d })) || [],
    socios:     r.socios?.map(s => s.map(d => ({ ...d }))) || [],
    taxas:      r.taxas?.map(d => ({ ...d })) || [],
    observacao: r.observacao || '',
  }
  editandoResumo.value = true
}

function cancelarEdicaoResumo() {
  editandoResumo.value = false
  resumoEditData.value = null
}

async function salvarEdicaoResumo() {
  const reg = resumoProcessoReg.value
  const novaRazao = resumoEditData.value.empresa.find(d => d.label === 'Razão social')?.valor?.trim() || reg.razaoSocial
  const payload = processoToDb({
    ...reg,
    razaoSocial: novaRazao,
    empresa:     resumoEditData.value.empresa,
    socio:       resumoEditData.value.socio,
    socios:      resumoEditData.value.socios?.length
      ? resumoEditData.value.socios
      : [resumoEditData.value.socio],
    taxas:       resumoEditData.value.taxas,
    observacao:  resumoEditData.value.observacao,
  })
  const { error } = await supabase.from('processos').update({
    empresa:      payload.empresa,
    socio:        payload.socio,
    taxas:        payload.taxas,
    observacao:   payload.observacao,
    razao_social: payload.razao_social,
  }).eq('id', reg.id)
  if (error) {
    $q.notify({ icon: 'error', color: 'negative', message: 'Erro ao salvar: ' + error.message, position: 'top', timeout: 5000 })
    return
  }
  const updated = {
    ...reg,
    empresa:     resumoEditData.value.empresa,
    socio:       resumoEditData.value.socio,
    socios:      resumoEditData.value.socios?.length ? resumoEditData.value.socios : [resumoEditData.value.socio],
    taxas:       resumoEditData.value.taxas,
    observacao:  resumoEditData.value.observacao,
    razaoSocial: novaRazao,
  }
  const idx = registros.value.findIndex(r => String(r.id) === String(reg.id))
  if (idx !== -1) registros.value[idx] = updated
  resumoProcessoReg.value = updated
  editandoResumo.value = false
  resumoEditData.value = null
  $q.notify({ icon: 'check', color: 'positive', message: 'Dados atualizados!', position: 'top', timeout: 2000 })
}

watch(dialogResumoProcesso, v => { if (!v) { editandoResumo.value = false; resumoEditData.value = null } })

const dialogEmail        = ref(false)
const emailDialogEmpresa = ref('')
const emailDialogProcessoId = ref(null)
const emailModo          = ref('agora')      // 'agora' | 'agendar'
const emailPara          = ref('')
const emailAssunto       = ref('')
const emailMensagem      = ref('')
const emailData          = ref('')
const emailHora          = ref('')
const emailEnviando      = ref(false)
const emailsAgendados    = ref([])
const emailsEnviadosProcessoIds = ref(new Set())
const emailHoje          = computed(() => new Date().toISOString().slice(0, 10))

// A fila de agendados vive no Supabase e quem envia é o cron do servidor
// (/api/processar-agendados). Antes ficava em localStorage com um setInterval
// no navegador — nada saía com o computador desligado.
function agendadoFromDb(row) {
  return {
    id:          row.id,
    processoId:  row.processo_id,
    empresa:     row.empresa   || '',
    para:        row.para      || '',
    assunto:     row.assunto   || '',
    mensagem:    row.mensagem  || '',
    dataHoraISO: row.data_hora,
    status:      row.status    || 'pendente',
    erro:        row.erro      || '',
  }
}

async function carregarEmailsAgendados() {
  const { data } = await supabase.from('emails_agendados')
    .select('*').in('status', ['pendente', 'erro']).order('data_hora')
  emailsAgendados.value = (data || []).map(agendadoFromDb)
}

// Sobe para o servidor o que ficou pendente no localStorage da versão antiga.
async function migrarAgendadosLocais() {
  const raw = localStorage.getItem('wms_emails_agendados')
  if (raw == null) return
  let antigos = []
  try { antigos = JSON.parse(raw) || [] } catch {}
  if (antigos.length) {
    const { error } = await supabase.from('emails_agendados').insert(
      antigos.map(ag => ({
        processo_id: ag.processoId ?? null,
        empresa:     ag.empresa  || '',
        para:        ag.para     || '',
        assunto:     ag.assunto  || '',
        mensagem:    ag.mensagem || '',
        data_hora:   ag.dataHoraISO,
      })),
    )
    if (error) return   // mantém o localStorage para tentar de novo no próximo load
  }
  localStorage.removeItem('wms_emails_agendados')
  localStorage.removeItem('wms_emails_lock')
}

const emailsAgendadosDoProcesso = computed(() =>
  emailsAgendados.value
    .filter(ag => String(ag.processoId) === String(emailDialogProcessoId.value))
    .map(ag => ({
      ...ag,
      dataHoraFormatada: new Date(ag.dataHoraISO).toLocaleString('pt-BR', { day:'2-digit', month:'2-digit', year:'numeric', hour:'2-digit', minute:'2-digit' })
    }))
)

function copiarInfoProcesso(p) {
  const texto = p.protocolo && p.protocolo !== '—' ? p.protocolo : p.empresa
  navigator.clipboard.writeText(texto)
  $q.notify({ icon: 'content_copy', color: 'positive', message: 'Copiado!', position: 'top', timeout: 1500 })
}

function temEmailAgendado(p) {
  const pid = p.processoId || p.id || null
  return pid != null && emailsAgendados.value.some(ag => String(ag.processoId) === String(pid))
}

function temEmailEnviado(p) {
  const pid = p.processoId || p.id || null
  return pid != null && emailsEnviadosProcessoIds.value.has(String(pid))
}

async function registrarEmailEnviado(processoId, empresa, para, assunto) {
  if (processoId == null) return
  await supabase.from('emails_enviados').insert({ processo_id: processoId, empresa: empresa || '', para: para || '', assunto: assunto || '' })
  emailsEnviadosProcessoIds.value.add(String(processoId))
}

function abrirDialogEmail(p) {
  const pid = resolverProcessoIdConsultar(p)
  const reg = pid ? registros.value.find(r => r.id === pid) : null
  const tipoProcesso = reg?.etapas?.find(e => e.key === 'processo')?.valor || ''
  const cnpj         = reg?.empresa?.find(e => e.label === 'CNPJ')?.valor || ''
  const nomeEmpresa  = p.empresa || ''
  emailDialogEmpresa.value    = nomeEmpresa
  emailDialogProcessoId.value = pid
  emailModo.value    = 'agora'
  emailPara.value    = ''
  emailDestinatarios.value = EMAIL_DESTINATARIOS.map(d => ({ ...d }))
  emailNovoDest.value = ''
  emailAssunto.value = [tipoProcesso, nomeEmpresa, cnpj].filter(Boolean).join(' - ')
  emailMensagem.value = ''
  emailData.value    = emailHoje.value
  emailHora.value    = ''
  dialogEmail.value  = true
}

// Busca os documentos do processo no Supabase/R2 e converte para base64 (formato da API de e-mail).
// Mesma consulta do dialog Documentos: todos os docs do processo, com fallback por empresa.
async function anexosEmailDoProcesso(processoId, empresa) {
  let docs = []
  if (processoId) {
    const { data } = await supabase.from('documentos').select('*').eq('processo_id', processoId).order('created_at')
    docs = data || []
  } else if (empresa && empresa !== '—') {
    const { data } = await supabase.from('documentos').select('*').ilike('empresa', empresa).order('created_at')
    docs = data || []
  }
  const attachments = []
  for (const doc of docs) {
    if (!doc.r2_key) continue
    try {
      const url = await r2ViewUrl(doc.r2_key)
      const blob = await fetch(url).then(r => r.blob())
      const base64 = await blobParaBase64(blob)
      attachments.push({ filename: doc.nome, content: base64 })
    } catch {}
  }
  return attachments
}

async function confirmarEmail() {
  if (!emailAssunto.value.trim()) {
    $q.notify({ type: 'warning', message: 'Preencha o Assunto.', position: 'top' })
    return
  }

  if (!emailDestinatarios.value.length) {
    $q.notify({ type: 'warning', message: 'Adicione ao menos um destinatário.', position: 'top' })
    return
  }
  const toList = emailDestinatarios.value.map(d => d.nome ? `"${d.nome}" <${d.email}>` : d.email)

  if (emailModo.value === 'agora') {
    emailEnviando.value = true
    try {
      const attachments = await anexosEmailDoProcesso(emailDialogProcessoId.value, emailDialogEmpresa.value)
      const res = await fetch('/api/enviar-email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ to: toList, subject: emailAssunto.value.trim(), text: emailMensagem.value.trim(), attachments }),
      })
      const json = await res.json()
      if (!res.ok) throw new Error(json.error || 'Erro ao enviar')
      await registrarEmailEnviado(emailDialogProcessoId.value, emailDialogEmpresa.value, toList.join(', '), emailAssunto.value.trim())
      $q.notify({ icon: 'mark_email_read', color: 'positive', message: 'E-mail enviado com sucesso!', position: 'top', timeout: 3500 })
      dialogEmail.value = false
    } catch (err) {
      $q.notify({ type: 'negative', message: err.message, position: 'top', timeout: 5000 })
    } finally {
      emailEnviando.value = false
    }
  } else {
    if (!emailData.value || !emailHora.value) {
      $q.notify({ type: 'warning', message: 'Selecione data e horário.', position: 'top' })
      return
    }
    const dataHoraISO = new Date(`${emailData.value}T${emailHora.value}`).toISOString()
    if (new Date(dataHoraISO) <= new Date()) {
      $q.notify({ type: 'warning', message: 'A data/hora deve ser no futuro.', position: 'top' })
      return
    }
    emailEnviando.value = true
    try {
      const { error } = await supabase.from('emails_agendados').insert({
        processo_id: emailDialogProcessoId.value ?? null,
        empresa:     emailDialogEmpresa.value || '',
        para:        toList.join(', '),
        assunto:     emailAssunto.value.trim(),
        mensagem:    emailMensagem.value.trim(),
        data_hora:   dataHoraISO,
      })
      if (error) throw new Error(error.message)
      await carregarEmailsAgendados()
      $q.notify({ icon: 'schedule_send', color: 'positive', message: 'E-mail agendado! Será enviado pelo servidor no horário.', position: 'top', timeout: 3500 })
      dialogEmail.value = false
    } catch (err) {
      $q.notify({ type: 'negative', message: 'Não foi possível agendar: ' + err.message, position: 'top', timeout: 5000 })
    } finally {
      emailEnviando.value = false
    }
  }
}

async function cancelarAgendamento(id) {
  const { error } = await supabase.from('emails_agendados').delete().eq('id', id)
  if (error) {
    $q.notify({ type: 'negative', message: 'Não foi possível cancelar: ' + error.message, position: 'top', timeout: 5000 })
    return
  }
  await carregarEmailsAgendados()
  $q.notify({ icon: 'event_busy', color: 'info', message: 'Agendamento cancelado.', position: 'top', timeout: 2000 })
}

let _emailCheckInterval = null

// O envio é do cron do servidor. Aqui só relemos a fila para a tela refletir
// o que já saiu (e mostrar os que falharam).
function iniciarVerificadorEmails() {
  if (_emailCheckInterval) return
  _emailCheckInterval = setInterval(carregarEmailsAgendados, 60000)
}
const docsDialogProcessoId = ref(null)
const docsDialogDocs       = ref([])
const docsDialogLoading    = ref(false)
const docsDialogUploading  = ref(false)
const docsDialogDragOver   = ref(false)
const docsDialogInputRef   = ref(null)

const docsDialogLista = computed(() => {
  const grouped = {}
  for (const d of docsDialogDocs.value) {
    if (!grouped[d.categoria]) grouped[d.categoria] = []
    grouped[d.categoria].push(d)
  }
  return grouped
})
const docsDialogTotal = computed(() => docsDialogDocs.value.length)

async function abrirDialogDocs(p, e) {
  e?.stopPropagation()
  docsDialogEmpresa.value    = p.empresa
  const pid = resolverProcessoIdConsultar(p)
  docsDialogProcessoId.value = pid
  docsDialogDocs.value       = []
  docsDialogLoading.value    = true
  dialogDocs.value           = true
  if (pid) {
    const { data } = await supabase.from('documentos').select('*').eq('processo_id', pid).order('created_at')
    docsDialogDocs.value = data || []
  } else if (p.empresa && p.empresa !== '—') {
    const { data } = await supabase.from('documentos').select('*').ilike('empresa', p.empresa).order('created_at')
    docsDialogDocs.value = data || []
  }
  docsDialogLoading.value = false
}

async function importarNoDialog(files) {
  if (!docsDialogProcessoId.value || !files?.length) return
  docsDialogUploading.value = true
  for (const file of Array.from(files)) {
    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_')
    const key = `processos/${docsDialogProcessoId.value}/outros/${Date.now()}_${safeName}`
    try {
      await r2Upload(key, file)
      const { data, error } = await supabase.from('documentos').insert({
        processo_id: docsDialogProcessoId.value,
        empresa: docsDialogEmpresa.value || '',
        categoria: 'outros', categoria_label: 'OUTROS',
        nome: file.name, tamanho: file.size,
        tipo: file.type || 'application/octet-stream', r2_key: key,
      }).select().single()
      if (error) throw error
      docsDialogDocs.value.push(data)
    } catch (err) {
      $q.notify({ icon: 'error', color: 'negative', message: `Erro ao enviar ${file.name}: ${err.message}`, position: 'top', timeout: 5000 })
    }
  }
  docsDialogUploading.value = false
}

function onDialogDrop(e) {
  e.preventDefault()
  docsDialogDragOver.value = false
  importarNoDialog(e.dataTransfer?.files)
}
function onDialogDragOver(e) { e.preventDefault(); docsDialogDragOver.value = true }
function onDialogDragLeave(e) {
  if (!e.currentTarget.contains(e.relatedTarget)) docsDialogDragOver.value = false
}

async function removerDocDialog(arq) {
  $q.dialog({
    title: 'Excluir documento',
    message: `Deseja excluir "${arq.nome}"?`,
    cancel: { label: 'Cancelar', flat: true },
    ok: { label: 'Excluir', color: 'negative' },
    dark: true,
  }).onOk(async () => {
    if (arq.r2_key) await r2Delete(arq.r2_key)
    await supabase.from('documentos').delete().eq('id', arq.id)
    docsDialogDocs.value = docsDialogDocs.value.filter(d => d.id !== arq.id)
    // Sincroniza docsAnexados se for o processo aberto
    if (arq.categoria && docsAnexados.value[arq.categoria]) {
      docsAnexados.value[arq.categoria] = docsAnexados.value[arq.categoria].filter(d => d.id !== arq.id)
    }
  })
}

async function verDoc(arq) {
  const url = await r2ViewUrl(arq.r2_key)
  window.open(url, '_blank')
}

async function baixarDoc(arq) {
  const url = await r2DownloadUrl(arq.r2_key, arq.nome)
  if (url) {
    const a = document.createElement('a')
    a.href = url; a.download = arq.nome; a.click()
  } else {
    const viewUrl = await r2ViewUrl(arq.r2_key)
    const resp = await fetch(viewUrl)
    const blob = await resp.blob()
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = arq.nome; a.click()
    URL.revokeObjectURL(a.href)
  }
}
const camposComplementar = ref([])
const _valoresPendentes  = ref(null)
const _nomePendente      = ref('')

const LABEL_CAMPO = {
  RAZAO:    'Razão Social',
  CNPJ:     'CNPJ',
  ABERTURA: 'Data de Abertura',
  CAPITAL:  'Capital Social',
  MUN_EST:  'Município / Estado',
  DONO:     'Responsável / Dono',
  INSC_EST: 'Inscrição Estadual',
  INSC_MUN: 'Inscrição Municipal',
  SOCIO:    'Sócio Administrador',
  CPF:      'CPF do Sócio',
  NIRE:     'NIRE',
  SEN_EST:  'Senha SEFAZ NET',
  SEN_MUN:  'Senha SEMFAZ',
  NFSE1:    'NFS-e (Usuário)',
  NFSE2:    'NFS-e (Senha)',
  SEGMENTO: 'Segmento',
  CUIDADOR: 'Cuidador',
  REGIME:   'Regime Tributário',
  DOMINIO:  'Domínio',
  VERI:     'VERI',
  GOVBR:    'Senha Gov.Br',
}

async function salvarHistorico(empresa, protocolo, localizacao, { processoId, pct } = {}) {
  const pid = processoId ?? regAberto.value ?? null
  const reg = pid != null ? registros.value.find(r => String(r.id) === String(pid)) : null
  const nome = (empresa || '').trim() || nomeProcesso(reg) || resolverNomeEmpresaGuia()
  if (!nome) return
  const loc = (localizacao || '').trim()
    || reg?.etapas?.find(e => e.key === 'localizacao')?.valor?.trim()
    || ''
  const h = {
    id:           Date.now(),
    processoId:   pid,
    empresa:      nome,
    protocolo:    protocolo || '',
    localizacao:  loc,
    pct:          pct ?? progressoEtapas.value,
    data:         new Date().toLocaleDateString('pt-BR'),
    hora:         new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }),
    concluidoPor: nomeUsuarioLogado.value,
  }
  historico.value.unshift(h)
  localStorage.setItem('wms_historico', JSON.stringify(historico.value))

  const { error } = await supabase.from('historico').insert(historicoToDb(h))
  if (error) {
    $q.notify({
      icon: 'error',
      color: 'negative',
      message: 'Erro ao salvar histórico: ' + error.message,
      position: 'top',
      timeout: 6000,
    })
  }

  if (regAberto.value) {
    const proxPasso = etapas.value.find(e => !etapaResolvida(e) && e.titulo)?.titulo || ''
    await supabase.from('processos').update({ proximo_passo: proxPasso }).eq('id', regAberto.value)
  }

  if (Number(h.pct) >= 100 && pid != null) {
    const original = registros.value.find(r => String(r.id) === String(pid))
    if (original) original.concluido = true
    await supabase.from('processos').update({ concluido: true }).eq('id', pid)
  }
}
function removerHistorico(id) {
  historico.value = historico.value.filter(h => h.id !== id)
  supabase.from('historico').delete().eq('id', id)
}

function computarValorProcesso(etapa) {
  etapa.valor = (etapa.procItens || [])
    .filter(i => i.tipo)
    .map(i => i.desc?.trim() ? `${i.tipo.toUpperCase()} ${i.desc}` : i.tipo.toUpperCase())
    .join(' / ')
}

function montarProcessosTextoRelatorio(procEtapa, fallbackValor = '', fallbackDefault = '') {
  const procItems = (procEtapa?.procItens || []).filter(i => i.tipo)
  const linhas = procItems.length
    ? procItems.map(i => i.desc?.trim() ? `${i.tipo.toUpperCase()} ${i.desc}` : i.tipo.toUpperCase())
    : fallbackValor
      ? [String(fallbackValor).toUpperCase().replace(/\s*\+\s*/g, ' ').split(/\s*\/\s*/).join('\n')]
      : fallbackDefault ? [fallbackDefault] : []
  const saiNomes = (procEtapa?.saiItens || []).map(i => i.nome?.trim()).filter(Boolean).map(n => n.toUpperCase())
  const entraNomes = (procEtapa?.entraItens || []).map(i => i.nome?.trim()).filter(Boolean).map(n => n.toUpperCase())
  if (saiNomes.length > 0)   linhas.push(`SAI: ${saiNomes.join('\r')}`)
  if (entraNomes.length > 0) linhas.push(`ENTRA: ${entraNomes.join('\r')}`)
  return linhas.filter(Boolean).join('\n')
}

function contagemSaiEntra(etapa) {
  const sai = (etapa.saiItens || []).filter(i => i.nome?.trim()).length
  const entra = (etapa.entraItens || []).filter(i => i.nome?.trim()).length
  return sai + entra
}

function adicionarProcessoItem(etapa) {
  if (!etapa.procItens) etapa.procItens = []
  etapa.procItens.push({ tipo: '', desc: '' })
  salvarEtapas()
}

function removerProcessoItem(etapa, idx) {
  etapa.procItens.splice(idx, 1)
  computarValorProcesso(etapa)
  salvarEtapas()
}

function adicionarProcessoItemBaixa(etapa) {
  if (!etapa.procItens) etapa.procItens = []
  etapa.procItens.push({ tipo: '', desc: '' })
  salvarEtapasBaixa()
}

function removerProcessoItemBaixa(etapa, idx) {
  etapa.procItens.splice(idx, 1)
  computarValorProcesso(etapa)
  salvarEtapasBaixa()
}

function etapaValor(key) {
  return etapas.value.find(e => e.key === key)?.valor || ''
}
function etapaStatus(key) {
  return etapas.value.find(e => e.key === key)?.status || ''
}

function _coletarValoresRelatorio() {
  const municipioEstado = etapaValor('localizacao')
  const dataAbertura    = etapaValor('contrato')
  const regimeVal       = etapaValor('regime')
  const dominioVal      = etapaValor('dominio')
  const veriVal         = etapaValor('veri')
  const assinaturaVal   = etapaValor('assinatura')
  const processoVal     = etapaValor('processo')
  const semfazVal       = etapaValor('semfaz')
  const sefaznetVal     = etapaValor('sefaznet')
  const nfseSenhaVal    = etapaValor('nfse_senha')
  const procStatus      = etapaStatus('proc_fisica') === 'concluida' || etapaStatus('proc_juridica') === 'concluida' ? 'SIM' : ''

  const emp = label => docsEmpresa.value.find(d => d.label === label)?.valor || ''
  // RAZAO: prefere o campo "Razão social" do Resumo; fallback no campo rápido da etapa
  const razaoSocial  = emp('Razão social') || etapaValor('empresa')
  const cnpj         = emp('CNPJ')
  const capitalSocial = emp('Capital Social')
  const inscEst      = emp('Inscrição Estadual')
  const inscMun      = emp('Inscrição Municipal')
  const nire         = emp('NIRE')

  const soc = label => docsSocio.value.find(d => d.label === label)?.valor || ''
  const nomeSocio      = soc('Nome do Sócio')
  const cpf            = soc('CPF')
  const rg             = soc('RG ou CNH')
  const senhaGov       = soc('Senha do Gov.Br (Nível Ouro)')
  const telefoneSocio  = soc('Telefone')
  const emailSocio     = soc('E-Mail')
  const enderecoSocio  = soc('Endereço pessoa física')

  const quadroTexto = [
    nomeSocio      ? nomeSocio                                           : '',
    cpf            ? `CPF: ${cpf}`                                       : '',
    rg             ? `RG / CNH: ${rg}`                                   : '',
    enderecoSocio  ? `ENDEREÇO: ${enderecoSocio}`                        : '',
    telefoneSocio  ? `TELEFONE: ${telefoneSocio}`                        : '',
    emailSocio     ? `E-MAIL: ${emailSocio}`                             : '',
  ].filter(Boolean).join('\n')

  const _procEtapaConst = etapas.value.find(e => e.key === 'processo')
  const processosTexto = montarProcessosTextoRelatorio(_procEtapaConst, processoVal, 'CONSTITUIÇÃO')

  return {
    valores: {
      RAZAO:       razaoSocial,
      CNPJ:        cnpj,
      ABERTURA:    dataAbertura,
      CAPITAL:     capitalSocial,
      MUN_EST:     municipioEstado,
      DONO:        '',
      INSC_EST:    inscEst,
      INSC_MUN:    inscMun,
      SOCIO:       nomeSocio,
      CPF:         cpf,
      NIRE:        nire,
      SEN_EST:     sefaznetVal,
      SEN_MUN:     semfazVal,
      CERTIFICADO: assinaturaVal === 'Certificado' ? 'SIM' : 'NÃO',
      // Login do NFS-e é sempre o CNPJ (já coletado do Resumo) — só a senha
      // vem da etapa própria, preenchida assim que o acesso é gerado no portal.
      NFSE1:       cnpj,
      NFSE2:       nfseSenhaVal,
      SEGMENTO:    '',
      CUIDADOR:    '',
      REGIME:      regimeVal,
      DOMINIO:     dominioVal,
      PROCURACAO:  procStatus,
      VERI:        veriVal,
      GOVBR:       senhaGov,
      QUADRO:      quadroSocietarioNomesLista(),
      PROCESSOS:   processosTexto,
    },
    nomeArquivo: `Relatorio_${razaoSocial || 'Constituicao'}_${new Date().toLocaleDateString('pt-BR').replace(/\//g, '-')}.docx`,
    razaoSocial,
    municipioEstado,
  }
}

async function gerarRelatorio() {
  // Se o Resumo está vazio, tenta carregar do processo salvo antes de montar os valores
  if (!docsEmpresa.value.some(d => d.valor)) {
    const nomeAtual = etapaValor('empresa')
    const reg = registros.value.find(r => r.id === regAberto.value)
      || (nomeAtual ? registros.value.find(r => r.razaoSocial === nomeAtual && r.empresa?.length) : null)
    if (reg) {
      aplicarEmpresaSalva(reg.empresa)
      carregarSocios(reg.socio, reg.socios)
      aplicarTaxasSalvas(reg.taxas)
    }
  }

  const { valores, nomeArquivo } = _coletarValoresRelatorio()

  // NFSE1 não entra: é sempre o CNPJ, e a ausência dele já é cobrada pelo
  // campo CNPJ acima. NFSE2 (senha) continua aqui como rede de segurança —
  // se o processo não tiver a senha preenchida ainda, ainda pergunta aqui.
  const COMPLEMENTAVEIS = ['RAZAO','CNPJ','ABERTURA','CAPITAL','MUN_EST','DONO',
    'INSC_EST','INSC_MUN','SOCIO','CPF','NIRE','SEN_EST','SEN_MUN',
    'NFSE2','SEGMENTO','CUIDADOR','REGIME','DOMINIO','VERI','GOVBR']

  const vazios = COMPLEMENTAVEIS.filter(k => !valores[k])
  if (vazios.length > 0) {
    camposComplementar.value = vazios.map(k => ({ token: k, label: LABEL_CAMPO[k] || k, valor: '' }))
    _valoresPendentes.value  = { valores, nomeArquivo, ..._coletarValoresRelatorio() }
    _nomePendente.value      = nomeArquivo
    dialogComplementar.value = true
    return
  }

  gerandoRelatorio.value = true
  try {
    await preencherRelatorioGeral(valores, nomeArquivo)
    $q.notify({ icon: 'download', color: 'positive', message: 'Relatório gerado com sucesso!', position: 'top', timeout: 3000 })
  } finally {
    gerandoRelatorio.value = false
  }
}

async function concluirProcesso() {
  const { valores, nomeArquivo, razaoSocial, municipioEstado } = _coletarValoresRelatorio()
  const idAoConcluir       = regAberto.value
  const protocoloAoConcluir = etapaValor('protocolo')
  gerandoRelatorio.value = true
  try {
    await preencherRelatorioGeral(valores, nomeArquivo)
    await salvarHistorico(razaoSocial, protocoloAoConcluir, municipioEstado, { processoId: idAoConcluir })
    _docsAnexadosSnap.value  = Object.values(docsAnexados.value).flat()
    docsAnexadosBaixa.value    = {}
    docsArquivamentoBaixa.value = {}
    empresaBaixaEnvio.value  = razaoSocial
    processoBaixaEnvio.value = etapaValor('processo') || 'Constituição'
    protocoloEnvio.value     = etapaValor('protocolo')
    senhaSemfazEnvio.value   = etapaValor('semfaz')
    senhaSefazEnvio.value    = etapaValor('sefaznet')
    mostrarModalEnvio.value  = true
    resetarFormConstituicao()
  } finally {
    gerandoRelatorio.value = false
  }
}

async function concluirDepois() {
  salvarEtapas()
  const id = regAberto.value
  if (id) {
    clearTimeout(_syncEtapasTimer)
    _syncEtapasTimer = null
    _syncEtapasPend = null   // gravado aqui de forma síncrona; evita reescrita stale depois
    const reg = registros.value.find(r => r.id === id)
    if (reg) await persistirEtapas(id, reg.etapas, false)
  }
  const empresa = resolverNomeEmpresaGuia()
  if (!empresa) {
    $q.notify({
      icon: 'warning', color: 'warning', position: 'top', timeout: 4000,
      message: 'Preencha o nome da empresa (etapa 1 ou Resumo) antes de concluir.',
    })
    return
  }
  if (id) {
    const reg = registros.value.find(r => r.id === id)
    if (reg && reg.razaoSocial !== empresa) {
      reg.razaoSocial = empresa
      await supabase.from('processos').update({ razao_social: empresa }).eq('id', id)
    }
  }
  const protocolo   = etapaValor('protocolo')   || ''
  const localizacao = etapaValor('localizacao') || ''
  await salvarHistorico(empresa, protocolo, localizacao, { processoId: id })
  $q.notify({ icon: 'schedule', color: 'primary', message: 'Progresso salvo. Você pode continuar depois.', position: 'top', timeout: 2500 })
  ctrlSessao3.value = 'Consultar'
  ctrlSessao1.value = null
}

async function concluirDepoisBaixa() {
  const data = _etapasBaixaData()
  localStorage.setItem('wms_baixa', JSON.stringify(data))
  if (_syncEtapasBaixaTimer) { clearTimeout(_syncEtapasBaixaTimer); _syncEtapasBaixaTimer = null }
  const bv = key => etapasBaixa.value.find(e => e.key === key)?.valor || ''
  const empresa = bv('empresa').trim()
  if (!empresa) {
    $q.notify({
      icon: 'warning', color: 'warning', position: 'top', timeout: 4000,
      message: 'Preencha o nome da empresa antes de concluir.',
    })
    return
  }
  const id = regAbertoSessao2.value || await _criarProcessoBaixa()
  await persistirEtapas(id, data, false)
  const reg = registros.value.find(r => r.id === id)
  if (reg) reg.razaoSocial = empresa
  await supabase.from('processos').update({ razao_social: empresa }).eq('id', id)
  await salvarHistorico(empresa, bv('protocolo'), bv('localizacao'), { processoId: id, pct: progressoBaixa.value })
  $q.notify({ icon: 'schedule', color: 'primary', message: 'Progresso salvo. Você pode continuar depois.', position: 'top', timeout: 2500 })
  ctrlSessao1.value = null
  ctrlSessao2.value = null
  ctrlSessao3.value = 'Consultar'
}

async function confirmarComplementar() {
  if (!_valoresPendentes.value) return
  dialogComplementar.value = false

  const { valores, nomeArquivo, razaoSocial, municipioEstado } = _valoresPendentes.value

  // Mapeamento token → campo do Resumo para persistência
  const TOKEN_EMPRESA = { RAZAO: 'Razão social', CNPJ: 'CNPJ', CAPITAL: 'Capital Social', INSC_EST: 'Inscrição Estadual', INSC_MUN: 'Inscrição Municipal', NIRE: 'NIRE' }
  const TOKEN_SOCIO   = { SOCIO: 'Nome do Sócio', CPF: 'CPF', GOVBR: 'Senha do Gov.Br (Nível Ouro)' }

  camposComplementar.value.forEach(c => {
    if (!c.valor) return
    valores[c.token] = c.valor
    const labelEmp = TOKEN_EMPRESA[c.token]
    const labelSoc = TOKEN_SOCIO[c.token]
    if (labelEmp) { const d = docsEmpresa.value.find(x => x.label === labelEmp); if (d) d.valor = c.valor }
    if (labelSoc) { const d = docsSocio.value.find(x => x.label === labelSoc);   if (d) d.valor = c.valor }
  })
  salvarResumo()

  gerandoRelatorio.value = true
  try {
    await preencherRelatorioGeral(valores, nomeArquivo)
    $q.notify({ icon: 'download', color: 'positive', message: 'Relatório gerado com sucesso!', position: 'top', timeout: 3000 })
  } finally {
    gerandoRelatorio.value = false
    _valoresPendentes.value = null
  }
}

function resetarFormConstituicao() {
  // Se o processo não está 100% concluído, só navega de volta sem apagar os dados
  if (progressoEtapas.value < 100) {
    ctrlSessao1.value = null
    $q.notify({
      icon: 'download',
      color: 'positive',
      message: 'Relatório gerado! Conclua as etapas restantes quando quiser.',
      position: 'top',
      timeout: 4000,
    })
    return
  }
  // Processo 100% concluído: salva etapas, marca concluído e limpa formulário
  if (regAberto.value) {
    const reg = registros.value.find(r => r.id === regAberto.value)
    if (reg) {
      const etapasSnapshot = etapas.value.map(e => ({
        key: e.key, status: e.status, obs: e.obs, valor: e.valor, concluidaEm: e.concluidaEm || '',
        statusItens: e.statusItens || {}, subStatus: e.subStatus || {},
      }))
      reg.concluido = true
      reg.etapas = etapasSnapshot
      supabase.from('processos').update({ concluido: true, etapas: etapasSnapshot }).eq('id', regAberto.value)
    }
  }
  _limparFormulario()
  ctrlSessao1.value = null
  $q.notify({
    icon: 'check_circle',
    color: 'positive',
    message: 'Processo concluído! Formulário reiniciado.',
    position: 'top',
    timeout: 3000,
  })
}

function _limparFormulario() {
  // Mantém wms_etapas_${id} para permitir visualizar o processo depois de concluído
  localStorage.removeItem('wms_constituicao')
  localStorage.removeItem('wms_resumo')
  regAberto.value = null
  etapas.value = etapasPadrao.map(e => ({
    ...e, status: '', obs: '', valor: '', concluidaEm: '', statusItens: {},
    subStatus: e.subItens ? Object.fromEntries(e.subItens.map(si => [si.key, { status: '', protocolo: '' }])) : {},
  }))
  docsEmpresa.value.forEach(d => { d.valor = '' })
  limparSocios()
  taxas.value.forEach(t => { t.valor = '' })
  observacao.value = ''
}

function novoProcesso() {
  dialogNovoProcesso.value = false
  _limparFormulario()
  $q.notify({ icon: 'add_circle', color: 'positive', message: 'Formulário limpo. Preencha os dados do novo processo.', position: 'top', timeout: 3000 })
}

function abrirNovaConstituicao() {
  _limparFormulario()
  ctrlSessao1.value = 'Constituição'
}

function abrirNovaBaixa() {
  localStorage.removeItem('wms_baixa')
  regAbertoSessao2.value = null
  ultimoRelatorio.value  = null
  docsAnexadosBaixa.value    = {}
  docsArquivamentoBaixa.value = {}
  ctrlSessao1.value = null
  ctrlSessao3.value = null
  etapasBaixa.value = carregarEtapasBaixa()
  ctrlSessao2.value = 'Baixa'
}

onMounted(async () => {
  await registrarSW()

  // Carrega dados do Supabase
  const [{ data: procs }, { data: hist }, { data: cfg }, { data: enviados }] = await Promise.all([
    supabase.from('processos').select('*').is('deleted_at', null).order('created_at', { ascending: false }),
    supabase.from('historico').select('*').order('id', { ascending: false }),
    supabase.from('configuracoes').select('*').eq('id', 1).single(),
    supabase.from('emails_enviados').select('processo_id'),
  ])
  if (enviados) emailsEnviadosProcessoIds.value = new Set(enviados.map(r => String(r.processo_id)))

  if (procs && procs.length > 0) {
    registros.value = procs.map(processoFromDb)

    // Repara processos antigos sem razao_social mas com nome nas etapas/resumo
    for (const reg of registros.value) {
      const nome = nomeProcesso(reg)
      if (nome && nome !== reg.razaoSocial) {
        reg.razaoSocial = nome
        supabase.from('processos').update({ razao_social: nome }).eq('id', reg.id)
      }
    }

    // Reconcilia regAberto com o ID real do Supabase (pode diferir do ID gerado no frontend)
    const nomeAtual = etapaValor('empresa')
    const reg = registros.value.find(r => r.id === regAberto.value)
      || (nomeAtual ? registros.value.find(r => r.razaoSocial === nomeAtual) : null)
    // Reconcilia apenas o regAberto (guia de etapas). O Resumo NÃO é restaurado do banco:
    // ele vive somente no localStorage (wms_resumo) como rascunho de novo cadastro.
    if (reg && reg.id !== regAberto.value) regAberto.value = reg.id

    // Hidrata as etapas do processo aberto. O Supabase é a FONTE DA VERDADE para
    // processos existentes (multi-dispositivo): se o banco tem progresso gravado,
    // ele vence sobre qualquer rascunho velho no localStorage deste navegador.
    // Sem isso, outra máquina mostraria seu cache local desatualizado (ex: 0%).
    if (reg) {
      const temBanco = reg.etapas?.some(e => e.status || e.valor || e.obs)
      if (temBanco) {
        etapas.value = hidratarEtapas(reg.etapas)
        localStorage.setItem(`wms_etapas_${reg.id}`, JSON.stringify(reg.etapas))
      } else {
        // Banco vazio: preserva o rascunho local (edição ainda não sincronizada)
        const local = carregarEtapas(reg.id, false)
        if (local.some(e => e.status || e.valor || e.obs)) etapas.value = local
      }
    }

    // Sync passivo: processos onde localStorage tem dados mais recentes que o Supabase
    const pendentes = registros.value.filter(r => {
      const local = JSON.parse(localStorage.getItem(`wms_etapas_${r.id}`) || 'null')
      return local && local.some(e => e.status || e.valor || e.obs) &&
             !(r.etapas && r.etapas.some(e => e.status || e.valor || e.obs))
    })
    if (pendentes.length > 0) {
      Promise.all(pendentes.map(r => {
        const local = JSON.parse(localStorage.getItem(`wms_etapas_${r.id}`))
        r.etapas = local
        return supabase.from('processos').update({ etapas: local }).eq('id', r.id)
      }))
    }
  } else {
    // Migra dados existentes do localStorage para Supabase (primeira vez)
    const local = JSON.parse(localStorage.getItem('wms_registros') || '[]')
    if (local.length > 0) {
      registros.value = local
      supabase.from('processos').insert(local.map(processoToDb)).then(() => {
        localStorage.removeItem('wms_registros')
      })
    }
  }

  if (hist && hist.length > 0) {
    historico.value = hist.map(historicoFromDb)
  } else {
    const localHist = JSON.parse(
      localStorage.getItem('wms_historico') ||
      localStorage.getItem('wms_historico_constituicao') ||
      '[]'
    )
    if (localHist.length > 0) {
      historico.value = localHist
      supabase.from('historico').insert(localHist.map(historicoToDb)).then(({ error }) => {
        if (!error) {
          localStorage.removeItem('wms_historico')
          localStorage.removeItem('wms_historico_constituicao')
        }
      })
    }
  }

  await repararHistorico()
  await limparHistoricoSemNome()

  if (cfg) {
    Object.assign(configAPI.value, configFromDb(cfg))
    sistemaSuspenso.value = !!cfg.sistema_suspenso
  }

  // Sincroniza sócios extras do rascunho (localStorage) com o processo ativo no banco
  syncResumoAoProcesso()

  if (Notification.permission === 'granted') {
    notifPermissao.value = 'granted'
    dispararNotificacoes()
  }
  notifInterval = setInterval(dispararNotificacoes, 30 * 60 * 1000)
  agendarProximoAlerta()
  await migrarAgendadosLocais()
  await carregarEmailsAgendados()
  iniciarVerificadorEmails()
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') dispararNotificacoes()
  })

  // Flush pendente ao fechar/recarregar a aba
  window.addEventListener('beforeunload', _flushEtapas)
  window.addEventListener('beforeunload', _flushEtapasBaixa)

  // Restaura etapas da Baixa do Supabase se houver sessão salva
  if (ctrlSessao2.value === 'Baixa') {
    const pid = await _ensureProcessoBaixa()
    if (pid) {
      const regBaixa = registros.value.find(r => String(r.id) === String(pid))
      if (regBaixa?.etapas?.some(e => e.status || e.valor || e.obs)) {
        etapasBaixa.value = hidratarEtapasBaixa(regBaixa.etapas)
        localStorage.setItem('wms_baixa', JSON.stringify(regBaixa.etapas))
      }
      carregarDocsBaixa(pid)
    }
  } else if (regAbertoSessao2.value) {
    carregarDocsBaixa(regAbertoSessao2.value)
  }
})

function _flushEtapas() {
  if (_syncEtapasTimer) {
    clearTimeout(_syncEtapasTimer)
    _syncEtapasTimer = null
  }
  // Grava o par id+payload capturado no agendamento (nunca o regAberto atual)
  _gravarPendenteEtapas()
}

onUnmounted(() => {
  clearInterval(notifInterval)
  clearTimeout(alertaInterval)
  clearInterval(_emailCheckInterval)
  _flushEtapas()
})

function limparFormulario() {
  localStorage.removeItem('wms_resumo')
  regAberto.value = null
  docsEmpresa.value.forEach(d => d.valor = '')
  limparSocios()
  taxas.value.forEach(t => t.valor = '')
  observacao.value = ''
  activeStep.value = 0
}

function concluir() {
  dialogPrazo.value = true
}

async function fazerLogout() {
  await supabase.auth.signOut()
  router.push({ name: 'login', params: { sector: 'gerenciamento' } })
}

function confirmarSuspensao() {
  if (sistemaSuspenso.value) {
    executarSuspensao('reativar')
    return
  }
  $q.dialog({
    title: 'Suspender o sistema?',
    message: 'Todos os usuários ativos serão desconectados agora. Enquanto estiver suspenso, só administradores conseguem entrar.',
    cancel: { label: 'Cancelar', flat: true, color: 'white' },
    ok: { label: 'Suspender e deslogar', flat: true, color: 'negative' },
    persistent: true,
    dark: true,
  }).onOk(() => executarSuspensao('suspender'))
}

async function executarSuspensao(acao) {
  sistemaAcao.value = true
  try {
    const resultado = await definirSuspensaoSistema(acao)
    sistemaSuspenso.value = acao === 'suspender'
    const sessoes = resultado.deslogados != null ? ` ${resultado.deslogados} sessão(ões) encerrada(s) no servidor.` : ''
    $q.notify({
      icon: acao === 'suspender' ? 'pause_circle' : 'play_circle',
      color: acao === 'suspender' ? 'warning' : 'positive',
      message: acao === 'suspender'
        ? `Sistema suspenso.${sessoes || ' Os usuários ativos serão desconectados.'}`
        : 'Sistema reativado. Os usuários já podem entrar.',
      position: 'top',
      timeout: 4000,
    })
  } catch (err) {
    $q.notify({ type: 'negative', message: err.message || 'Não foi possível alterar o sistema.', position: 'top', timeout: 6000 })
  } finally {
    sistemaAcao.value = false
  }
}

async function carregarUsuarios() {
  if (!isAdmin.value) return
  usuariosCarregando.value = true
  usuariosErro.value = ''
  try {
    const lista = await listarUsuariosAcesso()
    usuariosLista.value = [...lista].sort((a, b) =>
      Number(!!a.desativado) - Number(!!b.desativado)
      || String(a.nome || a.email).localeCompare(String(b.nome || b.email), 'pt')
    )
  } catch (err) {
    usuariosLista.value = []
    usuariosErro.value = err.message || 'Não foi possível carregar os usuários.'
  } finally {
    usuariosCarregando.value = false
  }
}

function confirmarAcessoUsuario(usuario) {
  if (!usuario.desativado) {
    const nome = usuario.nome || usuario.email || 'este usuário'
    $q.dialog({
      title: 'Desativar usuário?',
      message: `${nome} será desconectado e não conseguirá entrar até ser reativado. O sistema continua no ar para as outras pessoas.`,
      cancel: { label: 'Cancelar', flat: true, color: 'white' },
      ok: { label: 'Desativar', flat: true, color: 'negative' },
      persistent: true,
      dark: true,
    }).onOk(() => executarAcessoUsuario(usuario, 'desativar'))
    return
  }
  executarAcessoUsuario(usuario, 'reativar')
}

async function executarAcessoUsuario(usuario, acao) {
  usuarioAcaoId.value = usuario.user_id
  try {
    await definirAcessoUsuario(usuario.user_id, acao)
    usuario.desativado = acao === 'desativar'
    const nome = usuario.nome || usuario.email || 'Usuário'
    $q.notify({
      icon: acao === 'desativar' ? 'person_off' : 'how_to_reg',
      color: acao === 'desativar' ? 'warning' : 'positive',
      message: acao === 'desativar'
        ? `${nome} foi desativado e a sessão será encerrada.`
        : `${nome} pode entrar novamente.`,
      position: 'top',
    })
  } catch (err) {
    $q.notify({ type: 'negative', message: err.message || 'Não foi possível alterar o usuário.', position: 'top', timeout: 6000 })
  } finally {
    usuarioAcaoId.value = null
  }
}

async function selecionarPrazo(nivel) {
  dialogPrazo.value = false
  await salvarRegistro(nivel)
  _limparFormulario()
  $q.notify({
    icon: 'check_circle',
    color: 'positive',
    message: 'Processo salvo! Formulário pronto para novo processo.',
    position: 'top',
    timeout: 2500,
  })
}

function prazoLabel(prazo) {
  return { normal: 'Normal', priorizar: 'Priorizar', urgente: 'Urgente' }[prazo] || 'Normal'
}

function prazoEmoji(prazo) {
  return { normal: '🟢', priorizar: '🟡', urgente: '🔴' }[prazo] || '🟢'
}

function alterarPrazo(id, nivel) {
  const reg = registros.value.find(r => r.id === id)
  if (reg) {
    reg.prazo = nivel
    supabase.from('processos').update({ prazo: nivel }).eq('id', id)
  }
}

function reeniviarWhatsApp(reg) {
  const linhaEmpresa = reg.empresa.map(d => `▲ ${d.label}${d.valor ? ': ' + d.valor : ''}`).join('\n')
  const linhaSocio   = reg.socio.map(d => `▲ ${d.label}${d.valor ? ': ' + d.valor : ''}`).join('\n')
  const linhaTaxas   = reg.taxas.map(t => `◆ ${t.label}: R$ ${t.valor || 'A definir'}`).join('\n')
  const texto = `📋 *RESUMO GERAL*\n*RELAÇÃO DE DOCUMENTOS PARA ABERTURA DA EMPRESA LTDA UNIPESSOAL*\n\n🏢 *EMPRESA* — _Fotos legíveis obrigatórias_\n${linhaEmpresa}\n\n👤 *SÓCIO*\n${linhaSocio}\n\n💰 *TAXAS*\n${linhaTaxas}\n\n_Enviado via WMS Consultoria_`
  abrirWhatsApp(texto)
}

async function excluirRegistro(id) {
  const agora = new Date().toISOString()
  await supabase.from('processos').update({ deleted_at: agora }).eq('id', id)
  registros.value = registros.value.filter(r => r.id !== id)
  if (regAberto.value === id) regAberto.value = null
  if (lixeiraAberta.value) carregarLixeira()
}

function marcarConcluido(reg) {
  $q.dialog({
    title: 'Marcar como concluído?',
    message: `"${reg.razaoSocial || 'Sem nome'}" será movido para a aba Concluídos.`,
    cancel: { label: 'Cancelar', flat: true, color: 'white' },
    ok:     { label: 'Concluir', flat: true, color: 'positive' },
    persistent: true,
    dark: true,
  }).onOk(async () => {
    const { error } = await supabase.from('processos').update({ concluido: true }).eq('id', reg.id)
    if (error) {
      $q.notify({ type: 'negative', message: 'Erro ao salvar: ' + error.message, position: 'top', timeout: 5000 })
      return
    }
    const original = registros.value.find(r => r.id === reg.id)
    if (original) original.concluido = true
    $q.notify({ icon: 'check_circle', color: 'positive', message: 'Processo marcado como concluído.', position: 'top', timeout: 2500 })
  })
}

function confirmarExcluir(reg) {
  $q.dialog({
    title: 'Mover para a lixeira?',
    message: `"${reg.razaoSocial || 'Sem nome'}" será movido para a lixeira. Você pode restaurá-lo depois.`,
    cancel: { label: 'Cancelar', flat: true, color: 'white' },
    ok:     { label: 'Mover para lixeira', flat: true, color: 'negative' },
    persistent: true,
    dark: true,
  }).onOk(async () => {
    await excluirRegistro(reg.id)
    $q.notify({ icon: 'delete_outline', color: 'grey-7', message: 'Processo movido para a lixeira.', actions: [{ label: 'Abrir lixeira', color: 'white', handler: () => { lixeiraAberta.value = true; carregarLixeira() } }], position: 'top', timeout: 4000 })
  })
}

async function carregarLixeira() {
  carregandoLixeira.value = true
  const { data } = await supabase.from('processos').select('*').not('deleted_at', 'is', null).order('deleted_at', { ascending: false })
  lixeira.value = (data || []).map(processoFromDb)
  carregandoLixeira.value = false
}

async function restaurarProcesso(reg) {
  await supabase.from('processos').update({ deleted_at: null }).eq('id', reg.id)
  lixeira.value = lixeira.value.filter(r => r.id !== reg.id)
  const { data } = await supabase.from('processos').select('*').eq('id', reg.id).single()
  if (data) registros.value.unshift(processoFromDb(data))
  $q.notify({ icon: 'restore', color: 'positive', message: `"${reg.razaoSocial || 'Sem nome'}" restaurado.`, position: 'top', timeout: 2500 })
}

function excluirDefinitivamente(reg) {
  $q.dialog({
    title: 'Excluir permanentemente?',
    message: `"${reg.razaoSocial || 'Sem nome'}" será removido para sempre, incluindo todos os documentos. Esta ação não pode ser desfeita.`,
    cancel: { label: 'Cancelar', flat: true, color: 'white' },
    ok:     { label: 'Excluir para sempre', flat: true, color: 'negative' },
    persistent: true,
    dark: true,
  }).onOk(async () => {
    await _excluirDocumentosDoProcesso(reg.id)
    await supabase.from('historico').delete().eq('processo_id', reg.id)
    await supabase.from('notas').delete().eq('processo_id', reg.id)
    await supabase.from('emails_enviados').delete().eq('processo_id', reg.id)
    await supabase.from('processos').delete().eq('id', reg.id)
    lixeira.value = lixeira.value.filter(r => r.id !== reg.id)
    $q.notify({ icon: 'delete_forever', color: 'negative', message: 'Excluído permanentemente.', position: 'top', timeout: 2500 })
  })
}

function esvaziarLixeira() {
  if (!lixeira.value.length) return
  $q.dialog({
    title: 'Esvaziar lixeira?',
    message: `Todos os ${lixeira.value.length} processo(s) na lixeira serão removidos permanentemente. Esta ação não pode ser desfeita.`,
    cancel: { label: 'Cancelar', flat: true, color: 'white' },
    ok:     { label: 'Esvaziar', flat: true, color: 'negative' },
    persistent: true,
    dark: true,
  }).onOk(async () => {
    for (const reg of lixeira.value) {
      await _excluirDocumentosDoProcesso(reg.id)
      await supabase.from('historico').delete().eq('processo_id', reg.id)
      await supabase.from('notas').delete().eq('processo_id', reg.id)
      await supabase.from('emails_enviados').delete().eq('processo_id', reg.id)
      await supabase.from('processos').delete().eq('id', reg.id)
    }
    lixeira.value = []
    $q.notify({ icon: 'delete_forever', color: 'negative', message: 'Lixeira esvaziada.', position: 'top', timeout: 2500 })
  })
}

function limparHistorico() {
  registros.value = []
  localStorage.removeItem('wms_registros')
  regAberto.value = null
}

function copiarParaWhatsApp() {
  const texto = montarMensagem()
  navigator.clipboard.writeText(texto).then(() => {
    $q.notify({
      icon: 'check_circle',
      color: 'positive',
      message: 'Copiado para a área de transferência!',
      caption: 'Cole diretamente no WhatsApp.',
      position: 'top',
      timeout: 3000,
    })
  }).catch(() => {
    $q.notify({ type: 'negative', message: 'Não foi possível copiar.', position: 'top' })
  })
}

const taxas = ref([
  { label: 'Jucema',                        valor: '', tipo: 'moeda' },
  { label: 'Certificado digital da empresa', valor: '', tipo: 'simnom' },
  { label: 'Alvará da prefeitura',           valor: '', tipo: 'moeda' },
])

const observacao = ref('')

// Carrega valores salvos do Resumo (docsEmpresa / docsSocio / taxas / observacao)
;(() => {
  const salvo = JSON.parse(localStorage.getItem('wms_resumo') || 'null')
  if (!salvo) return
  salvo.empresa?.forEach(s => {
    const d = docsEmpresa.value.find(x => x.label === s.label)
    if (d) {
      d.valor = s.valor
      if (d.tipo === 'moeda' && d.valor) d.valor = mascarar(d.valor, 'moeda')
    }
  })
  carregarSocios(salvo.socio, salvo.socios)
  salvo.taxas?.forEach(s => {
    const t = taxas.value.find(x => x.label === s.label)
    if (t) {
      t.valor = s.valor
      if (t.tipo === 'moeda' && t.valor) t.valor = mascarar(t.valor, 'moeda')
    }
  })
  if (salvo.observacao) observacao.value = salvo.observacao
})()

function salvarResumo() {
  localStorage.setItem('wms_resumo', JSON.stringify({
    empresa:    docsEmpresa.value.map(d => ({ label: d.label, valor: d.valor })),
    socio:      docsSocio.value.map(d => ({ label: d.label, valor: d.valor })),
    socios:     serializarSocios(),
    taxas:      taxas.value.map(t => ({ label: t.label, valor: t.valor })),
    observacao: observacao.value,
  }))
  // Indexa observacao por razão social para o Guia de Constituição consultá-la
  const razao = docsEmpresa.value.find(d => d.label === 'Razão social')?.valor?.trim()
  if (razao) localStorage.setItem(`wms_obs_emp_${razao}`, observacao.value || '')
}


// Sincroniza rascunho do Resumo com o processo ativo (mesma razão social) no banco.
watch([docsEmpresa, sociosLista, taxas, observacao], () => {
  salvarResumo()
  syncResumoAoProcesso()
}, { deep: true })

const today = new Intl.DateTimeFormat('pt-BR', {
  weekday: 'long', day: '2-digit', month: 'long', year: 'numeric'
}).format(new Date())

const hour = new Date().getHours()
const greeting = hour < 12 ? 'Bom dia' : hour < 18 ? 'Boa tarde' : 'Boa noite'

const navItems = [
  { label: 'Dashboard',  icon: 'space_dashboard' },
  { label: 'Resumo',     icon: 'description' },
  { label: 'Controle',   icon: 'tune' },
  { label: 'Relatórios', icon: 'bar_chart' },
]

const kpis = [
  { label: 'Itens em Estoque',    value: '14.832', icon: 'inventory_2',   color: '#1a3fa0', up: true,  delta: '+2.4% hoje'  },
  { label: 'Entradas do Dia',     value: '127',    icon: 'download',      color: '#5ab82e', up: true,  delta: '+18 vs ontem' },
  { label: 'Saídas do Dia',       value: '94',     icon: 'upload',        color: '#f59e0b', up: false, delta: '-6 vs ontem'  },
  { label: 'Pedidos Pendentes',   value: '31',     icon: 'receipt_long',  color: '#7c3aed', up: false, delta: '8 em atraso'  },
]

const movements = [
  { id: 1, product: 'Caixa Papelão 50x30',  type: 'entrada', qty: 200, location: 'Rua A-12', time: 'há 10 min' },
  { id: 2, product: 'Pallet PVC Reforçado', type: 'saida',   qty: 50,  location: 'Rua B-04', time: 'há 25 min' },
  { id: 3, product: 'Fita Adesiva 50m',     type: 'entrada', qty: 500, location: 'Rua C-07', time: 'há 1h'     },
  { id: 4, product: 'Etiqueta Térmica',     type: 'saida',   qty: 120, location: 'Rua A-01', time: 'há 2h'     },
  { id: 5, product: 'Embalagem Plástica',   type: 'entrada', qty: 300, location: 'Rua D-09', time: 'há 3h'     },
]

const stockStatus = [
  { label: 'Setor A — Expedição',  used: 340, total: 400 },
  { label: 'Setor B — Recebimento', used: 210, total: 400 },
  { label: 'Setor C — Picking',    used: 370, total: 400 },
  { label: 'Setor D — Estoque Seco', used: 180, total: 400 },
]

const alerts = [
  { level: 'error',   icon: 'error',        msg: 'Setor C acima de 90% da capacidade' },
  { level: 'warning', icon: 'warning',      msg: '8 pedidos com prazo vencendo hoje'  },
  { level: 'warning', icon: 'warning',      msg: 'Inventário Setor A pendente'        },
  { level: 'info',    icon: 'info',         msg: 'Backup automático realizado às 6h'  },
]
</script>

<style scoped>
/* Layout */
.wms-header {
  background: linear-gradient(135deg, #020810 0%, #06122e 40%, #091e5a 100%);
  border-bottom: none;
  box-shadow: 0 4px 32px rgba(0,0,0,0.55);
}
.wms-header::after {
  content: '';
  position: absolute;
  bottom: 0; left: 0; right: 0;
  height: 2px;
  background: linear-gradient(90deg, transparent 0%, #5ab82e 30%, #3b82f6 60%, #5ab82e 80%, transparent 100%);
  opacity: 0.8;
}
.header-logo {
  width: 46px;
  height: 46px;
  object-fit: contain;
  filter: drop-shadow(0 0 10px rgba(59,130,246,0.45)) drop-shadow(0 2px 6px rgba(0,0,0,0.5));
}
.header-title {
  font-weight: 900;
  font-size: 0.78rem;
  letter-spacing: 0.08em;
  line-height: 1.1;
  background: linear-gradient(135deg, #ffffff 0%, #c7dcff 100%);
  -webkit-background-clip: text;
  -webkit-text-fill-color: transparent;
  background-clip: text;
}
.header-sub {
  color: #5ab82e;
  font-size: 0.58rem;
  font-weight: 700;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  text-shadow: 0 0 8px rgba(90,184,46,0.6);
  line-height: 1.2;
}
.header-brand-text { min-width: 0; }
/* Status dot */
.status-online {
  display: flex;
  align-items: center;
  gap: 7px;
  padding: 5px 12px;
  border-radius: 20px;
  background: rgba(90,184,46,0.1);
  border: 1px solid rgba(90,184,46,0.3);
}
.status-online-dot {
  width: 8px; height: 8px;
  border-radius: 50%;
  background: #5ab82e;
  box-shadow: 0 0 6px #5ab82e;
  animation: dot-pulse 2s ease-in-out infinite;
}
@keyframes dot-pulse {
  0%, 100% { opacity: 1; box-shadow: 0 0 6px #5ab82e; }
  50%       { opacity: 0.5; box-shadow: 0 0 14px #5ab82e; }
}
.status-online-txt {
  color: #a3e635;
  font-size: 0.72rem;
  font-weight: 700;
  letter-spacing: 0.08em;
}
/* ── Theme Toggle pill ── */
.theme-toggle {
  position: relative;
  width: 56px; height: 28px; border-radius: 14px;
  background: linear-gradient(135deg, #1e1b4b 0%, #1e3a8a 100%);
  border: 1.5px solid rgba(99,102,241,0.55);
  cursor: pointer; flex-shrink: 0;
  transition: border-color 0.4s, box-shadow 0.4s, background 0.4s, transform 0.18s;
  box-shadow: 0 0 12px rgba(99,102,241,0.3), inset 0 1px 1px rgba(255,255,255,0.06);
}
.theme-toggle:hover {
  border-color: rgba(99,102,241,0.85);
  box-shadow: 0 0 22px rgba(99,102,241,0.5), inset 0 1px 1px rgba(255,255,255,0.08);
  transform: scale(1.06);
}
.theme-toggle:active { transform: scale(0.96); }
.theme-toggle--light {
  background: linear-gradient(135deg, #fde68a 0%, #f59e0b 100%);
  border-color: rgba(245,158,11,0.7);
  box-shadow: 0 0 14px rgba(245,158,11,0.4), inset 0 1px 1px rgba(255,255,255,0.3);
}
.theme-toggle--light:hover {
  border-color: rgba(245,158,11,0.95);
  box-shadow: 0 0 24px rgba(245,158,11,0.55), inset 0 1px 1px rgba(255,255,255,0.35);
}
.theme-toggle-thumb {
  position: absolute;
  top: 4px; left: 4px;
  width: 20px; height: 20px; border-radius: 50%;
  background: rgba(255,255,255,0.95);
  color: #312e81;
  display: flex; align-items: center; justify-content: center;
  box-shadow: 0 2px 6px rgba(0,0,0,0.35);
  transition: transform 0.4s cubic-bezier(0.34,1.56,0.64,1),
              background 0.35s ease, color 0.35s ease, box-shadow 0.35s ease;
}
.theme-toggle--light .theme-toggle-thumb {
  transform: translateX(28px);
  background: #1e3a8a;
  color: #fde68a;
  box-shadow: 0 2px 10px rgba(245,158,11,0.45);
}
/* Icon spin inside thumb */
.t-icon-enter-active { animation: t-spin-in 0.32s cubic-bezier(0.34,1.56,0.64,1); }
.t-icon-leave-active { animation: t-spin-out 0.2s ease-in; position: absolute; }
@keyframes t-spin-in {
  from { transform: rotate(-100deg) scale(0.2); opacity: 0; }
  to   { transform: rotate(0deg)    scale(1);   opacity: 1; }
}
@keyframes t-spin-out {
  from { transform: rotate(0deg)   scale(1);   opacity: 1; }
  to   { transform: rotate(100deg) scale(0.2); opacity: 0; }
}
.user-avatar {
  background: rgba(255,255,255,0.08);
  border: 1.5px solid rgba(90,184,46,0.4);
  box-shadow: 0 0 10px rgba(90,184,46,0.15);
}

/* Drawer */
.wms-drawer {
  background: #080f2a !important;
  border-right: 1px solid rgba(255,255,255,0.06) !important;
}
.wms-drawer :deep(.q-drawer__content) {
  background: #080f2a;
}

.drawer-inner {
  background: #080f2a;
  height: 100%;
}

/* Brand */
.drawer-brand {
  padding: 20px 16px 16px;
}
.drawer-logo {
  width: 40px;
  height: 40px;
  object-fit: contain;
  filter: drop-shadow(0 2px 8px rgba(0,0,0,0.5));
}
.drawer-brand-title {
  color: white;
  font-weight: 900;
  font-size: 1rem;
  letter-spacing: 0.14em;
  line-height: 1;
}
.drawer-brand-sub {
  color: #5ab82e;
  font-size: 0.62rem;
  font-weight: 700;
  letter-spacing: 0.16em;
  text-transform: uppercase;
}

.drawer-divider {
  height: 1px;
  background: rgba(255,255,255,0.06);
  margin: 0 16px;
}

/* Scroll área */
.drawer-scroll {
  overflow-y: auto;
  overflow-x: hidden;
  padding: 4px 10px;
}
.drawer-scroll::-webkit-scrollbar { width: 4px; }
.drawer-scroll::-webkit-scrollbar-track { background: transparent; }
.drawer-scroll::-webkit-scrollbar-thumb { background: rgba(255,255,255,0.1); border-radius: 4px; }

/* Section labels */
.nav-section-label {
  color: rgba(255,255,255,0.28);
  font-size: 0.63rem;
  font-weight: 800;
  letter-spacing: 0.16em;
  text-transform: uppercase;
}

/* Nav items */
.nav-item {
  position: relative;
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 10px 12px;
  border-radius: 10px;
  cursor: pointer;
  color: rgba(255,255,255,0.5);
  transition: background 0.18s, color 0.18s;
  margin: 2px 0;
  user-select: none;
}
.nav-item:hover {
  background: rgba(255,255,255,0.06);
  color: rgba(255,255,255,0.85);
}
.nav-item--active {
  background: rgba(26,63,160,0.35);
  color: white;
}
.nav-item--active .nav-icon {
  color: #5ab82e;
}
.nav-item--danger:hover {
  background: rgba(239,68,68,0.1);
  color: #fca5a5;
}

/* Indicador lateral do item ativo */
.nav-indicator {
  position: absolute;
  left: 0;
  top: 50%;
  transform: translateY(-50%) scaleY(0);
  width: 3px;
  height: 20px;
  background: #5ab82e;
  border-radius: 0 3px 3px 0;
  transition: transform 0.2s cubic-bezier(0.34, 1.56, 0.64, 1);
}
.nav-item--active .nav-indicator {
  transform: translateY(-50%) scaleY(1);
}

.nav-icon {
  flex-shrink: 0;
  transition: color 0.18s;
}
.nav-label {
  font-size: 0.875rem;
  font-weight: 500;
  flex: 1;
  letter-spacing: 0.01em;
}
.nav-badge {
  font-size: 0.68rem;
  padding: 2px 6px;
}

/* Footer do drawer */
.drawer-footer {
  padding: 12px 16px 16px;
  border-top: 1px solid rgba(255,255,255,0.06);
}
.drawer-user {
  background: rgba(255,255,255,0.05);
  border-radius: 10px;
  padding: 10px 12px;
}
.drawer-avatar {
  width: 32px;
  height: 32px;
  border-radius: 8px;
  background: linear-gradient(135deg, #1a3fa0, #2563eb);
  flex-shrink: 0;
}
.drawer-user-name {
  color: white;
  font-size: 0.82rem;
  font-weight: 700;
  line-height: 1.1;
}
.drawer-user-role {
  color: #5ab82e;
  font-size: 0.68rem;
  font-weight: 600;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}

/* Page */
.dash-page {
  background: linear-gradient(160deg, #091644 0%, #0d1f5c 60%, #1a3fa0 100%);
  min-height: 100vh;
}
.page-title {
  color: white;
  font-size: 1.4rem;
  font-weight: 800;
}
.page-caption {
  color: rgba(255,255,255,0.55);
  font-size: 0.85rem;
}
.page-date {
  color: rgba(255,255,255,0.45);
  font-size: 0.8rem;
  text-transform: capitalize;
}

/* ══ DASHBOARD ══ */

/* KPI Cards */
/* ── Alerta ── */
.db-alert-bar {
  display: flex; align-items: center; gap: 10px;
  background: rgba(239,68,68,0.12);
  border: 1px solid rgba(239,68,68,0.3);
  border-radius: 12px; padding: 10px 14px;
  font-size: 0.82rem; color: #fca5a5;
}
.db-alert-bar strong { color: #fecaca; }
.db-alert-link {
  margin-left: auto; flex-shrink: 0;
  display: flex; align-items: center; gap: 2px;
  background: none; border: none; cursor: pointer;
  color: #fca5a5; font-size: 0.78rem; font-weight: 700;
  font-family: inherit; opacity: 0.75; transition: opacity 0.15s;
}
.db-alert-link:hover { opacity: 1; }

/* ── Cards de estágio ── */
.db-stages {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 12px;
}
@media (max-width: 700px) { .db-stages { grid-template-columns: 1fr; } }
.db-stage {
  position: relative; overflow: hidden;
  display: flex; flex-direction: column; gap: 4px;
  text-align: left; cursor: pointer; font-family: inherit;
  padding: 18px 20px; border-radius: 18px;
  background: rgba(255,255,255,0.05);
  border: 1px solid rgba(255,255,255,0.09);
  transition: transform 0.15s, border-color 0.2s, background 0.2s;
}
.db-stage::before {
  content: ''; position: absolute; inset: 0 0 auto 0; height: 3px;
}
.db-stage:hover { transform: translateY(-3px); background: rgba(255,255,255,0.07); }
.db-stage--nao:hover { border-color: rgba(148,163,184,0.4); }
.db-stage--and:hover { border-color: rgba(245,158,11,0.4); }
.db-stage--ok:hover  { border-color: rgba(90,184,46,0.4); }
.db-stage--nao::before { background: linear-gradient(90deg,#94a3b8,#64748b); }
.db-stage--and::before { background: linear-gradient(90deg,#fcd34d,#f59e0b); }
.db-stage--ok::before  { background: linear-gradient(90deg,#86efac,#5ab82e); }
.db-stage-top { display: flex; align-items: center; justify-content: space-between; margin-bottom: 4px; }
.db-stage-icon {
  display: flex; align-items: center; justify-content: center;
  width: 38px; height: 38px; border-radius: 11px;
}
.db-stage--nao .db-stage-icon { background: rgba(148,163,184,0.14); color: #cbd5e1; }
.db-stage--and .db-stage-icon { background: rgba(245,158,11,0.16); color: #fcd34d; }
.db-stage--ok  .db-stage-icon { background: rgba(90,184,46,0.16);  color: #86efac; }
.db-stage-pct { font-size: 0.72rem; font-weight: 700; color: rgba(255,255,255,0.4); }
.db-stage-num { font-size: 2.4rem; font-weight: 900; line-height: 1; }
.db-stage--nao .db-stage-num { color: #e2e8f0; }
.db-stage--and .db-stage-num { color: #fcd34d; }
.db-stage--ok  .db-stage-num { color: #86efac; }
.db-stage-label { color: rgba(255,255,255,0.55); font-size: 0.82rem; font-weight: 600; }
.db-stage-bar { margin-top: 10px; height: 5px; border-radius: 4px; background: rgba(255,255,255,0.08); overflow: hidden; }
.db-stage-fill { height: 100%; border-radius: 4px; transition: width 0.4s; }
.db-stage--nao .db-stage-fill { background: #94a3b8; }
.db-stage--and .db-stage-fill { background: #f59e0b; }
.db-stage--ok  .db-stage-fill { background: #5ab82e; }

/* ── Em andamento (lista) ── */
.db-head-count {
  background: rgba(245,158,11,0.18); color: #fcd34d;
  font-size: 0.7rem; font-weight: 800; padding: 1px 8px; border-radius: 20px;
}
.db-and-list { display: flex; flex-direction: column; gap: 8px; }
.db-and-row {
  display: flex; align-items: center; gap: 14px;
  padding: 10px 12px; border-radius: 12px; cursor: pointer;
  background: rgba(255,255,255,0.03);
  border: 1px solid rgba(255,255,255,0.06);
  transition: background 0.15s, border-color 0.15s;
}
.db-and-row:hover { background: rgba(245,158,11,0.08); border-color: rgba(245,158,11,0.2); }
.db-and-info { flex: 1; min-width: 0; }
.db-and-nome { font-size: 0.86rem; font-weight: 600; color: #fff; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.db-and-meta { font-size: 0.7rem; color: rgba(255,255,255,0.4); margin-top: 2px; }
.db-and-progress { display: flex; align-items: center; gap: 8px; flex-shrink: 0; width: 130px; }
.db-and-bar-bg { flex: 1; height: 6px; border-radius: 4px; background: rgba(255,255,255,0.1); overflow: hidden; }
.db-and-bar { height: 100%; border-radius: 4px; transition: width 0.4s; }
.db-and-pct { font-size: 0.78rem; font-weight: 800; min-width: 34px; text-align: right; }

/* ── KPI Cards ── */
.db-kpis {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 12px;
}
@media (max-width: 900px) { .db-kpis { grid-template-columns: repeat(2, 1fr); } }
.db-kpi-card {
  position: relative;
  display: flex; align-items: center; gap: 12px;
  background: rgba(255,255,255,0.05);
  border: 1px solid rgba(255,255,255,0.09);
  border-radius: 16px; padding: 16px 18px; overflow: hidden;
}
.db-kpi-accent { position: absolute; left: 0; top: 0; bottom: 0; width: 3px; border-radius: 4px 0 0 4px; }
.db-kpi-body { flex: 1; min-width: 0; }
.db-kpi-label { color: rgba(255,255,255,0.4); font-size: 0.7rem; font-weight: 700; text-transform: uppercase; letter-spacing: .05em; }
.db-kpi-val   { font-size: 1.75rem; font-weight: 900; line-height: 1.1; margin-top: 2px; }
.db-kpi-sub   { color: rgba(255,255,255,0.3); font-size: 0.7rem; margin-top: 3px; }
.db-kpi-ring  { flex-shrink: 0; }

/* ── Layout grid ── */
.db-grid {
  display: grid;
  grid-template-columns: 1fr 320px;
  gap: 12px; align-items: start;
}
@media (max-width: 1100px) { .db-grid { grid-template-columns: 1fr; } }
.db-col-main { display: flex; flex-direction: column; }
.db-col-side  { display: flex; flex-direction: column; gap: 12px; }

/* ── Panels ── */
.db-panel {
  background: rgba(255,255,255,0.05);
  border: 1px solid rgba(255,255,255,0.09);
  border-radius: 16px; padding: 18px 20px;
}
.db-panel-head {
  display: flex; align-items: center; gap: 8px;
  margin-bottom: 14px; padding-bottom: 10px;
  border-bottom: 1px solid rgba(255,255,255,0.07);
}
.db-panel-title { color: white; font-size: 0.88rem; font-weight: 700; flex: 1; }
.db-link-btn {
  display: flex; align-items: center; gap: 2px;
  background: none; border: none; cursor: pointer;
  color: #5ab82e; font-size: 0.75rem; font-weight: 700;
  font-family: inherit; padding: 0; transition: opacity 0.2s;
}
.db-link-btn:hover { opacity: 0.7; }

/* ── Prazos Críticos ── */
.db-criticos-list { display: flex; flex-direction: column; gap: 4px; }
.db-critico-row {
  display: flex; align-items: center; gap: 10px;
  padding: 10px 12px; border-radius: 10px; cursor: pointer;
  border: 1px solid transparent; transition: background 0.15s;
}
.db-critico-row--vencido  { background: rgba(239,68,68,0.07);  border-color: rgba(239,68,68,0.18); }
.db-critico-row--urgente  { background: rgba(239,68,68,0.05);  border-color: rgba(239,68,68,0.12); }
.db-critico-row--priorizar{ background: rgba(245,158,11,0.05); border-color: rgba(245,158,11,0.12); }
.db-critico-row:hover { filter: brightness(1.12); }
.db-critico-dot { width: 8px; height: 8px; border-radius: 50%; flex-shrink: 0; }
.db-critico-info { flex: 1; min-width: 0; }
.db-critico-nome { color: white; font-size: 0.86rem; font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.db-critico-meta { color: rgba(255,255,255,0.35); font-size: 0.7rem; margin-top: 1px; }
.db-critico-badge {
  font-size: 0.67rem; font-weight: 800; letter-spacing: .04em;
  padding: 3px 8px; border-radius: 20px; flex-shrink: 0;
}
.db-cb--vencido  { background: rgba(239,68,68,0.2);  color: #fca5a5; }
.db-cb--urgente  { background: rgba(239,68,68,0.15); color: #fca5a5; }
.db-cb--priorizar{ background: rgba(245,158,11,0.15);color: #fcd34d; }
.db-critico-dias { font-size: 0.72rem; font-weight: 700; flex-shrink: 0; min-width: 72px; text-align: right; }
.db-critico-aguarda-btn {
  background: rgba(255,255,255,0.06); border: 1px solid rgba(255,255,255,0.1);
  border-radius: 7px; cursor: pointer; flex-shrink: 0;
  display: flex; align-items: center; justify-content: center;
  width: 26px; height: 26px; color: rgba(255,255,255,0.55);
  transition: background 0.15s, color 0.15s;
}
.db-critico-aguarda-btn:hover { background: rgba(96,165,250,0.15); color: #93c5fd; border-color: rgba(96,165,250,0.3); }

/* ── Timeline ── */
.db-tl-list { display: flex; flex-direction: column; gap: 8px; }
.db-tl-row  { display: flex; align-items: center; gap: 10px; }
.db-tl-label { color: rgba(255,255,255,0.45); font-size: 0.75rem; min-width: 44px; flex-shrink: 0; }
.db-tl-bar-bg { flex: 1; height: 8px; background: rgba(255,255,255,0.07); border-radius: 4px; overflow: hidden; }
.db-tl-bar { height: 100%; border-radius: 4px; min-width: 3px; transition: width 0.5s ease; }
.db-tl-count { font-size: 0.75rem; font-weight: 700; min-width: 18px; text-align: right; flex-shrink: 0; }

/* ── Gauge ── */
.db-gauge-panel { text-align: center; padding-top: 14px; }
.db-gauge-panel svg { display: block; margin: 0 auto; }
.db-gauge-num   { font-size: 2rem; font-weight: 900; line-height: 1; margin-top: -8px; }
.db-gauge-label { color: rgba(255,255,255,0.55); font-size: 0.78rem; font-weight: 600; margin-top: 4px; }
.db-gauge-sub   { color: rgba(255,255,255,0.3); font-size: 0.68rem; margin-top: 2px; }

/* ── Distribuição ── */
.db-dist-list { display: flex; flex-direction: column; gap: 10px; }
.db-dist-row  { display: flex; align-items: center; gap: 8px; }
.db-dist-label { font-size: 0.75rem; font-weight: 600; width: 56px; flex-shrink: 0; }
.db-dist-bar-wrap { flex: 1; height: 6px; background: rgba(255,255,255,0.08); border-radius: 4px; overflow: hidden; }
.db-dist-bar  { height: 100%; border-radius: 4px; transition: width 0.5s ease; }
.db-dist-num  { font-size: 0.78rem; font-weight: 700; width: 18px; text-align: right; flex-shrink: 0; }

/* ── Pendências ── */
.db-pend-list { display: flex; flex-direction: column; gap: 4px; }
.db-pend-item {
  display: flex; align-items: center; gap: 7px;
  padding: 7px 10px; border-radius: 8px;
  background: rgba(245,158,11,0.06); border: 1px solid rgba(245,158,11,0.12);
}
.db-pend-name { flex: 1; min-width: 0; font-size: 0.78rem; color: rgba(255,255,255,0.7); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.db-pend-tag  { font-size: 0.65rem; padding: 2px 6px; border-radius: 10px; background: rgba(245,158,11,0.15); color: #fcd34d; flex-shrink: 0; }
.db-pend-more { font-size: 0.72rem; color: rgba(255,255,255,0.3); text-align: center; padding-top: 4px; }

/* ── Ações rápidas ── */
.db-actions { display: flex; flex-direction: column; gap: 8px; }
.db-action-btn {
  display: flex; align-items: center; justify-content: center; gap: 8px;
  width: 100%; padding: 10px; border-radius: 10px; border: none;
  font-family: inherit; font-size: 0.83rem; font-weight: 700;
  cursor: pointer; transition: opacity 0.2s, transform 0.15s;
}
.db-action-btn:hover { opacity: 0.85; transform: translateY(-1px); }
.db-action-btn--primary   { background: #5ab82e; color: white; }
.db-action-btn--secondary { background: rgba(255,255,255,0.07); color: rgba(255,255,255,0.75); border: 1px solid rgba(255,255,255,0.1); }

/* ── Empty state ── */
.db-empty {
  display: flex; flex-direction: column; align-items: center;
  gap: 8px; padding: 28px 16px;
  color: rgba(255,255,255,0.3); font-size: 0.83rem;
}

/* ══ RESUMO ══ */
.resumo-page { animation: card-in 0.3s ease both; }

/* Transição entre etapas */
.sec-fade-enter-active,
.sec-fade-leave-active {
  transition: opacity 0.2s ease, transform 0.2s ease;
}
.sec-fade-enter-from { opacity: 0; transform: translateX(16px); }
.sec-fade-leave-to  { opacity: 0; transform: translateX(-16px); }

/* Header */
.rp-header {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 24px;
  flex-wrap: wrap;
}
.rp-eyebrow {
  color: #5ab82e;
  font-size: 0.7rem;
  font-weight: 700;
  letter-spacing: 0.18em;
  text-transform: uppercase;
  gap: 8px !important;
}
.rp-eyebrow::before {
  content: '';
  display: inline-block;
  width: 18px;
  height: 2px;
  border-radius: 2px;
  background: linear-gradient(90deg, #5ab82e, #3b82f6);
  flex-shrink: 0;
}
.rp-title {
  font-size: 2.1rem;
  font-weight: 900;
  margin: 4px 0 0;
  line-height: 1.1;
  background: linear-gradient(135deg, #ffffff 0%, #b8d4ff 60%, #a3e635 100%);
  -webkit-background-clip: text;
  -webkit-text-fill-color: transparent;
  background-clip: text;
  filter: drop-shadow(0 2px 12px rgba(59,130,246,0.25));
}

/* Lado direito do header */
.rp-header-right {
  display: flex;
  flex-direction: row;
  align-items: center;
  gap: 16px;
}

/* Progress */
.rp-progress-box {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 6px;
  min-width: 180px;
}
.rp-progress-nums {
  display: flex;
  align-items: baseline;
  gap: 3px;
}
.rp-progress-val {
  color: white;
  font-size: 1.5rem;
  font-weight: 900;
  line-height: 1;
}
.rp-progress-of {
  color: rgba(255,255,255,0.4);
  font-size: 1rem;
  font-weight: 700;
}
.rp-progress-label {
  color: rgba(255,255,255,0.4);
  font-size: 0.75rem;
  margin-left: 4px;
}
.rp-progress-track {
  width: 100%;
  height: 6px;
  background: rgba(255,255,255,0.1);
  border-radius: 99px;
  overflow: hidden;
}
.rp-progress-fill {
  height: 100%;
  background: linear-gradient(90deg, #1a3fa0, #5ab82e);
  border-radius: 99px;
  transition: width 0.4s ease;
}
.rp-progress-pct {
  color: #5ab82e;
  font-size: 0.72rem;
  font-weight: 800;
}

/* Abas de seção */
/* ── Layout único do Resumo ── */
.rs-layout {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.rs-card {
  background: rgba(255,255,255,0.04);
  border: 1px solid rgba(255,255,255,0.09);
  border-radius: 20px;
  padding: 24px;
}
.rs-card--obs {
  border-color: rgba(99,102,241,0.2);
  background: rgba(99,102,241,0.04);
}
.rp-obs-textarea {
  width: 100%;
  background: rgba(255,255,255,0.05);
  border: 1px solid rgba(255,255,255,0.1);
  border-radius: 10px;
  color: #fff;
  font-size: 0.875rem;
  font-family: inherit;
  padding: 10px 14px;
  resize: vertical;
  outline: none;
  transition: border-color 0.2s;
  box-sizing: border-box;
}
.rp-obs-textarea::placeholder { color: rgba(255,255,255,0.3); }
.rp-obs-textarea:focus { border-color: rgba(129,140,248,0.6); }
.rp-field--full { grid-column: 1 / -1; }

.rs-card--taxas {
  border-color: rgba(245,158,11,0.2);
  background: rgba(245,158,11,0.04);
}

.rs-card-head {
  display: flex;
  align-items: center;
  gap: 14px;
  margin-bottom: 22px;
  padding-bottom: 18px;
  border-bottom: 1px solid rgba(255,255,255,0.07);
}
.rs-card-icon {
  width: 46px;
  height: 46px;
  border-radius: 13px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: var(--rc-color);
  flex-shrink: 0;
}
.rs-card-title {
  color: white;
  font-size: 1.05rem;
  font-weight: 800;
  line-height: 1;
  display: flex;
  align-items: center;
  gap: 8px;
}
.rs-card-sub {
  color: rgba(255,255,255,0.38);
  font-size: 0.75rem;
  margin-top: 4px;
}
.rs-obrig {
  font-size: 0.62rem;
  font-weight: 700;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  color: #ef4444;
  background: rgba(239,68,68,0.12);
  border: 1px solid rgba(239,68,68,0.25);
  border-radius: 6px;
  padding: 2px 7px;
}
.rs-card-count {
  margin-left: auto;
  font-size: 0.78rem;
  font-weight: 700;
  color: rgba(255,255,255,0.35);
}
.rs-card-count .rs-count--done {
  color: #5ab82e;
}

/* Foco amarelo nos campos de taxa */
.rp-field-wrap--taxa:focus-within {
  border-color: rgba(245,158,11,0.5) !important;
  box-shadow: 0 0 0 3px rgba(245,158,11,0.1) !important;
}

/* Botão copiar seção */
.sec-copy-btn {
  display: flex;
  align-items: center;
  gap: 5px;
  background: rgba(255,255,255,0.06);
  border: 1px solid rgba(255,255,255,0.12);
  border-radius: 8px;
  padding: 7px 12px;
  color: rgba(255,255,255,0.45);
  font-size: 0.75rem;
  font-weight: 600;
  font-family: inherit;
  cursor: pointer;
  flex-shrink: 0;
  transition: background 0.2s, color 0.2s, border-color 0.2s;
  white-space: nowrap;
}
.sec-copy-btn:hover {
  background: rgba(90,184,46,0.14);
  border-color: rgba(90,184,46,0.35);
  color: #a3e635;
}

/* Grid de campos */
.rp-fields {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 14px;
}
@media (max-width: 700px) { .rp-fields { grid-template-columns: 1fr; } }

.rs-socio-block { margin-bottom: 4px; }
.rs-socio-block--extra {
  margin-top: 10px;
  padding-top: 12px;
  border-top: 1px solid rgba(255,255,255,0.08);
}
.rs-socio-block-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 8px;
}
.rs-socio-block-title {
  font-size: 0.72rem;
  font-weight: 700;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: rgba(255,255,255,0.45);
}
.rs-socio-remove-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 24px; height: 24px;
  border-radius: 6px;
  border: 1px solid rgba(239,68,68,0.35);
  background: rgba(239,68,68,0.12);
  color: #f87171;
  cursor: pointer;
}
.rs-socio-add-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  margin-top: 8px;
  padding: 8px 14px;
  border-radius: 8px;
  border: 1px dashed rgba(129,140,248,0.45);
  background: rgba(99,102,241,0.08);
  color: #a5b4fc;
  font-size: 0.78rem;
  font-weight: 600;
  font-family: inherit;
  cursor: pointer;
  transition: background 0.15s, border-color 0.15s;
}
.rs-socio-add-btn:hover {
  background: rgba(99,102,241,0.16);
  border-color: rgba(129,140,248,0.7);
}
.rs-quadro-preview {
  margin-top: 12px;
  padding: 10px 12px;
  border-radius: 10px;
  border: 1px solid rgba(255,255,255,0.1);
  background: rgba(255,255,255,0.03);
}
.rs-quadro-preview-label {
  font-size: 0.68rem;
  font-weight: 700;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: rgba(255,255,255,0.35);
  margin-bottom: 6px;
}
.rs-quadro-preview-text {
  font-size: 0.82rem;
  font-weight: 700;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  color: rgba(255,255,255,0.85);
  white-space: pre-line;
  line-height: 1.5;
}

.rp-field { display: flex; flex-direction: column; gap: 6px; }

.rp-field-label {
  color: rgba(255,255,255,0.5);
  font-size: 0.76rem;
  font-weight: 700;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  padding-left: 2px;
}
.rp-field--filled .rp-field-label { color: rgba(255,255,255,0.7); }

.rp-field-wrap {
  display: flex;
  align-items: center;
  background: rgba(255,255,255,0.05);
  border: 1.5px solid rgba(255,255,255,0.1);
  border-radius: 12px;
  height: 48px;
  padding: 0 14px;
  gap: 8px;
  transition: border-color 0.2s, background 0.2s, box-shadow 0.2s;
}
.rp-field-wrap:focus-within {
  border-color: #1a3fa0;
  background: rgba(26,63,160,0.1);
  box-shadow: 0 0 0 3px rgba(26,63,160,0.18);
}
.rp-field--filled .rp-field-wrap {
  border-color: rgba(90,184,46,0.35);
}

.rp-field-input {
  flex: 1;
  background: transparent;
  border: none;
  outline: none;
  color: white;
  font-size: 0.9rem;
  font-weight: 500;
  font-family: inherit;
  min-width: 0;
}
.rp-field-input::placeholder { color: rgba(255,255,255,0.2); }
.rp-field-input:not([type="email"]):not([type="password"]) { text-transform: uppercase; }

.rp-field-ok  { color: #5ab82e; flex-shrink: 0; }
.rp-field-err { color: #ef4444; flex-shrink: 0; }

.rp-field--invalido .rp-field-input {
  border-color: rgba(239,68,68,0.45) !important;
}

.rp-simnom-wrap { display: flex; gap: 8px; margin-top: 2px; }
.rp-simnom-btn {
  flex: 1; padding: 8px 0; border-radius: 8px; font-size: 0.82rem; font-weight: 700;
  border: 1.5px solid rgba(255,255,255,0.12); background: rgba(255,255,255,0.05);
  color: rgba(255,255,255,0.45); cursor: pointer; font-family: inherit;
  transition: all 0.15s;
}
.rp-simnom-btn:hover { border-color: rgba(255,255,255,0.25); color: rgba(255,255,255,0.7); }
.rp-simnom-btn--sim { background: rgba(90,184,46,0.15); border-color: rgba(90,184,46,0.5); color: #5ab82e; }
.rp-simnom-btn--nom { background: rgba(239,68,68,0.12); border-color: rgba(239,68,68,0.4); color: #f87171; }

.rp-prefix {
  color: rgba(255,255,255,0.35);
  font-size: 0.85rem;
  font-weight: 700;
  flex-shrink: 0;
}

/* Barra de ação */
.rp-nav {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 10px;
  margin-top: 24px;
}

.rp-btn-concluir {
  display: flex;
  align-items: center;
  gap: 9px;
  background: linear-gradient(135deg, #16a34a, #15803d);
  border: none;
  border-radius: 12px;
  padding: 12px 28px;
  color: white;
  font-size: 0.95rem;
  font-weight: 800;
  font-family: inherit;
  cursor: pointer;
  box-shadow: 0 8px 24px rgba(22,163,74,0.35);
  transition: box-shadow 0.25s, transform 0.18s;
}
.rp-btn-concluir:hover { box-shadow: 0 12px 32px rgba(22,163,74,0.5); transform: translateY(-2px); }
.rp-btn-concluir:active { transform: translateY(0); }

/* Histórico */
.historico { border-top: 1px solid rgba(255,255,255,0.08); padding-top: 28px; }
.historico-header { margin-bottom: 14px; }
.historico-title {
  color: white;
  font-size: 1.05rem;
  font-weight: 800;
}
.clear-btn {
  display: flex;
  align-items: center;
  gap: 5px;
  background: rgba(239,68,68,0.1);
  border: 1px solid rgba(239,68,68,0.25);
  border-radius: 8px;
  padding: 6px 12px;
  color: #fca5a5;
  font-size: 0.75rem;
  font-weight: 600;
  font-family: inherit;
  cursor: pointer;
  transition: background 0.2s, border-color 0.2s;
}
.clear-btn:hover {
  background: rgba(239,68,68,0.2);
  border-color: rgba(239,68,68,0.45);
}
.clear-btn--reg { margin-left: auto; }

.reg-list { display: flex; flex-direction: column; gap: 10px; }

.reg-card {
  background: rgba(255,255,255,0.05);
  border: 1px solid rgba(255,255,255,0.09);
  border-radius: 14px;
  overflow: hidden;
  transition: border-color 0.2s;
}
.reg-card--open {
  border-color: rgba(90,184,46,0.3);
}
.reg-card-header {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 14px 18px;
  cursor: pointer;
  user-select: none;
}
.reg-card-header:hover { background: rgba(255,255,255,0.03); }
.reg-status-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: #5ab82e;
  flex-shrink: 0;
  box-shadow: 0 0 6px rgba(90,184,46,0.6);
}
.reg-razao {
  color: white;
  font-size: 0.9rem;
  font-weight: 700;
  line-height: 1.1;
}
.reg-data {
  color: rgba(255,255,255,0.4);
  font-size: 0.74rem;
  margin-top: 2px;
}
.reg-chevron { color: rgba(255,255,255,0.35); transition: color 0.2s; }
.reg-card--open .reg-chevron { color: #5ab82e; }

.reg-body {
  padding: 0 18px 16px;
  border-top: 1px solid rgba(255,255,255,0.06);
}
.reg-secao { margin-top: 14px; }
.reg-secao-title {
  display: flex;
  align-items: center;
  color: rgba(255,255,255,0.45);
  font-size: 0.72rem;
  font-weight: 800;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  margin-bottom: 8px;
}
.reg-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 5px 0;
  border-bottom: 1px solid rgba(255,255,255,0.04);
  gap: 12px;
}
.reg-row:last-child { border-bottom: none; }
.reg-label {
  color: rgba(255,255,255,0.5);
  font-size: 0.78rem;
  flex-shrink: 0;
}
.reg-valor {
  color: white;
  font-size: 0.82rem;
  font-weight: 600;
  text-align: right;
}
.reg-actions {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 14px;
  padding-top: 12px;
  border-top: 1px solid rgba(255,255,255,0.06);
}

/* Animação expand */
.reg-expand-enter-active,
.reg-expand-leave-active {
  transition: opacity 0.2s ease, max-height 0.25s ease;
  overflow: hidden;
  max-height: 600px;
}
.reg-expand-enter-from,
.reg-expand-leave-to {
  opacity: 0;
  max-height: 0;
}

/* Botão WhatsApp */
.whatsapp-btn {
  display: flex;
  align-items: center;
  gap: 9px;
  background: linear-gradient(135deg, #25d366, #128c7e);
  color: white;
  border: none;
  border-radius: 12px;
  padding: 11px 20px;
  font-size: 0.875rem;
  font-weight: 700;
  font-family: inherit;
  cursor: pointer;
  white-space: nowrap;
  flex-shrink: 0;
  box-shadow: 0 6px 20px rgba(37,211,102,0.3);
  transition: box-shadow 0.2s, transform 0.18s;
}
.whatsapp-btn:hover {
  box-shadow: 0 10px 28px rgba(37,211,102,0.45);
  transform: translateY(-1px);
}
.whatsapp-btn:active { transform: translateY(0); }
.whatsapp-icon {
  display: flex;
  align-items: center;
}

/* Botão Prazos na barra de ação */
.rp-btn-novo {
  display: inline-flex; align-items: center; gap: 6px;
  padding: 7px 16px; border-radius: 10px;
  background: rgba(90,184,46,0.15);
  border: 1px solid rgba(90,184,46,0.35);
  color: #5ab82e; font-size: 0.82rem; font-weight: 700;
  font-family: inherit; cursor: pointer;
  transition: background 0.2s, border-color 0.2s;
  letter-spacing: 0.04em; text-transform: uppercase;
}
.rp-btn-novo:hover { background: rgba(90,184,46,0.25); border-color: rgba(90,184,46,0.6); }

.prazos-nav-btn {
  display: flex;
  align-items: center;
  gap: 8px;
  position: relative;
  background: rgba(245,158,11,0.12);
  border: 1.5px solid rgba(245,158,11,0.35);
  border-radius: 12px;
  padding: 10px 20px;
  color: #fcd34d;
  font-size: 0.9rem;
  font-weight: 700;
  font-family: inherit;
  cursor: pointer;
  flex-shrink: 0;
  transition: background 0.2s, border-color 0.2s, box-shadow 0.2s;
}
.prazos-nav-btn:hover {
  background: rgba(245,158,11,0.2);
  border-color: rgba(245,158,11,0.6);
  box-shadow: 0 0 16px rgba(245,158,11,0.2);
}
.prazos-nav-dot {
  position: absolute;
  top: -5px; right: -5px;
  width: 11px; height: 11px;
  border-radius: 50%;
  border: 2px solid #091644;
  animation: pulse-dot 1.5s ease-in-out infinite;
}
.prazos-nav-dot--urgente   { background: #ef4444; }
.prazos-nav-dot--priorizar { background: #f59e0b; }
@keyframes pulse-dot {
  0%, 100% { transform: scale(1); opacity: 1; }
  50%       { transform: scale(1.3); opacity: 0.7; }
}

/* ══ PRAZOS VIEW ══ */
.prazos-page { animation: card-in 0.3s ease both; }

.rp-btn-back {
  display: inline-flex; align-items: center; gap: 6px;
  padding: 7px 14px; border-radius: 10px;
  background: rgba(255,255,255,0.07);
  border: 1px solid rgba(255,255,255,0.12);
  color: rgba(255,255,255,0.75); font-size: 0.82rem; font-weight: 600;
  font-family: inherit; cursor: pointer; flex-shrink: 0;
  transition: background 0.2s, color 0.2s;
}
.rp-btn-back:hover { background: rgba(255,255,255,0.13); color: white; }
.rp-btn-importar-resumo {
  display: inline-flex; align-items: center; gap: 6px;
  padding: 7px 14px; border-radius: 10px;
  background: rgba(96,165,250,0.1);
  border: 1px solid rgba(96,165,250,0.25);
  color: #60a5fa; font-size: 0.82rem; font-weight: 600;
  font-family: inherit; cursor: pointer; flex-shrink: 0;
  transition: background 0.2s, color 0.2s;
}
.rp-btn-importar-resumo:hover { background: rgba(96,165,250,0.2); color: #93c5fd; }
.rp-btn-editar-resumo {
  display: inline-flex; align-items: center; gap: 6px;
  padding: 7px 14px; border-radius: 10px;
  background: rgba(251,191,36,0.1);
  border: 1px solid rgba(251,191,36,0.28);
  color: #fbbf24; font-size: 0.82rem; font-weight: 600;
  font-family: inherit; cursor: pointer; flex-shrink: 0;
  transition: background 0.2s, color 0.2s;
}
.rp-btn-editar-resumo:hover { background: rgba(251,191,36,0.2); color: #fcd34d; }
.rp-btn-novo-proc {
  display: inline-flex; align-items: center; gap: 6px;
  padding: 7px 14px; border-radius: 10px;
  background: rgba(90,184,46,0.12);
  border: 1px solid rgba(90,184,46,0.3);
  color: #5ab82e; font-size: 0.82rem; font-weight: 600;
  font-family: inherit; cursor: pointer; flex-shrink: 0;
  transition: background 0.2s, color 0.2s;
}
.rp-btn-novo-proc:hover { background: rgba(90,184,46,0.22); color: #7fda52; }

/* ── Dialog Importar Resumo ── */
.imp-resumo-dialog {
  width: 860px; max-width: 96vw; max-height: 86vh;
  background: #0f1e3a; border-radius: 18px;
  border: 1px solid rgba(96,165,250,0.2);
  padding: 22px 24px 20px; display: flex; flex-direction: column; gap: 16px;
}
.imp-resumo-header {
  display: flex; align-items: center; gap: 10px; flex-shrink: 0;
}
.imp-resumo-title {
  flex: 1; font-size: 1rem; font-weight: 700; color: #e2e8f0;
}
.imp-resumo-close {
  background: none; border: none; color: rgba(255,255,255,0.4);
  cursor: pointer; padding: 4px; border-radius: 6px; transition: color 0.15s;
}
.imp-resumo-close:hover { color: white; }

.imp-resumo-body {
  display: grid; grid-template-columns: 280px 1fr; gap: 16px;
  min-height: 0; flex: 1; overflow: hidden;
}
.imp-resumo-col-lista {
  display: flex; flex-direction: column; gap: 10px; min-height: 0;
}
.imp-resumo-search-wrap {
  display: flex; align-items: center; gap: 8px; flex-shrink: 0;
  background: rgba(255,255,255,0.05); border: 1px solid rgba(255,255,255,0.1);
  border-radius: 10px; padding: 8px 12px;
}
.imp-resumo-search {
  flex: 1; background: none; border: none; outline: none;
  color: white; font-size: 0.85rem; font-family: inherit;
}
.imp-resumo-search::placeholder { color: rgba(255,255,255,0.3); }
.imp-resumo-list {
  display: flex; flex-direction: column; gap: 4px;
  overflow-y: auto; flex: 1;
}
.imp-resumo-item {
  display: flex; flex-direction: column; gap: 2px;
  padding: 9px 12px; border-radius: 10px;
  background: rgba(255,255,255,0.04); border: 1px solid rgba(255,255,255,0.07);
  cursor: pointer; transition: all 0.15s; flex-shrink: 0;
}
.imp-resumo-item:hover {
  background: rgba(96,165,250,0.1); border-color: rgba(96,165,250,0.25);
}
.imp-resumo-item--ativo {
  background: rgba(96,165,250,0.15) !important;
  border-color: rgba(96,165,250,0.5) !important;
}
.imp-resumo-item-nome {
  font-size: 0.82rem; font-weight: 600; color: #e2e8f0;
}
.imp-resumo-item-data {
  font-size: 0.7rem; color: rgba(255,255,255,0.35);
}
.imp-resumo-empty {
  text-align: center; color: rgba(255,255,255,0.3);
  font-size: 0.82rem; padding: 24px 0;
}

/* Preview */
.imp-resumo-col-preview {
  background: rgba(255,255,255,0.03); border: 1px solid rgba(255,255,255,0.08);
  border-radius: 12px; overflow-y: auto; padding: 16px;
}
.imp-resumo-preview-vazio {
  height: 100%; display: flex; flex-direction: column;
  align-items: center; justify-content: center; gap: 12px;
  color: rgba(255,255,255,0.3); font-size: 0.82rem; text-align: center;
}
.imp-resumo-preview { display: flex; flex-direction: column; gap: 4px; }
.imp-resumo-preview-nome {
  font-size: 0.95rem; font-weight: 700; color: #60a5fa;
  margin-bottom: 10px; padding-bottom: 10px;
  border-bottom: 1px solid rgba(255,255,255,0.08);
}
.imp-resumo-preview-secao {
  font-size: 0.68rem; font-weight: 700; letter-spacing: 0.08em;
  text-transform: uppercase; color: rgba(255,255,255,0.35);
  margin-top: 10px; margin-bottom: 4px;
}
.imp-resumo-preview-campo {
  display: flex; gap: 8px; align-items: baseline;
  padding: 5px 8px; border-radius: 7px; background: rgba(255,255,255,0.03);
}
.imp-resumo-preview-label {
  font-size: 0.72rem; color: rgba(255,255,255,0.4); white-space: nowrap; min-width: 110px;
}
.imp-resumo-preview-valor {
  font-size: 0.8rem; color: #e2e8f0; font-weight: 500; word-break: break-word;
}

/* Footer */
.imp-resumo-footer {
  display: flex; align-items: center; justify-content: flex-end; gap: 10px; flex-shrink: 0;
  padding-top: 12px; border-top: 1px solid rgba(255,255,255,0.07);
}
.imp-resumo-cancelar {
  padding: 8px 18px; border-radius: 9px;
  background: rgba(255,255,255,0.06); border: 1px solid rgba(255,255,255,0.1);
  color: rgba(255,255,255,0.6); font-size: 0.82rem; font-weight: 600;
  font-family: inherit; cursor: pointer; transition: all 0.15s;
}
.imp-resumo-cancelar:hover { background: rgba(255,255,255,0.1); color: white; }
.imp-resumo-confirmar {
  display: inline-flex; align-items: center; gap: 6px;
  padding: 8px 20px; border-radius: 9px;
  background: rgba(96,165,250,0.15); border: 1px solid rgba(96,165,250,0.35);
  color: #60a5fa; font-size: 0.82rem; font-weight: 700;
  font-family: inherit; cursor: pointer; transition: all 0.15s;
}
.imp-resumo-confirmar:hover:not(:disabled) {
  background: rgba(96,165,250,0.28); border-color: rgba(96,165,250,0.6); color: #93c5fd;
}
.imp-resumo-confirmar:disabled {
  opacity: 0.35; cursor: not-allowed;
}

/* ── Dialog Editar Resumo ── */
.edit-resumo-dialog {
  width: 720px; max-width: 96vw; max-height: 90vh;
  background: #0f1e3a; border-radius: 18px;
  border: 1px solid rgba(251,191,36,0.25);
  padding: 20px 22px 18px; display: flex; flex-direction: column; gap: 14px;
}
.edit-resumo-header {
  display: flex; align-items: center; gap: 10px; flex-shrink: 0;
}
.edit-resumo-header-text { flex: 1; display: flex; flex-direction: column; gap: 2px; min-width: 0; }
.edit-resumo-title { font-size: 1rem; font-weight: 700; color: #e2e8f0; }
.edit-resumo-sub {
  font-size: 0.78rem; color: rgba(251,191,36,0.85);
  white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
}
.edit-resumo-close {
  background: none; border: none; color: rgba(255,255,255,0.4);
  cursor: pointer; padding: 4px; border-radius: 6px; transition: color 0.15s;
}
.edit-resumo-close:hover { color: white; }
.edit-resumo-body {
  flex: 1; min-height: 0; overflow-y: auto;
  display: flex; flex-direction: column; gap: 14px;
  padding-right: 4px;
}
.edit-resumo-section {
  background: rgba(255,255,255,0.03);
  border: 1px solid rgba(255,255,255,0.08);
  border-radius: 12px; padding: 14px 16px;
}
.edit-resumo-section-title {
  display: flex; align-items: center; gap: 6px;
  font-size: 0.72rem; font-weight: 700; letter-spacing: 0.06em;
  text-transform: uppercase; color: rgba(255,255,255,0.45);
  margin-bottom: 12px;
}
.edit-resumo-grid {
  display: grid; grid-template-columns: 1fr 1fr; gap: 10px 12px;
}
@media (max-width: 560px) { .edit-resumo-grid { grid-template-columns: 1fr; } }
.edit-resumo-field { display: flex; flex-direction: column; gap: 4px; min-width: 0; }
.edit-resumo-label {
  font-size: 0.68rem; font-weight: 600; letter-spacing: 0.04em;
  text-transform: uppercase; color: rgba(255,255,255,0.38);
}
.edit-resumo-input {
  width: 100%; box-sizing: border-box;
  background: rgba(255,255,255,0.06); border: 1px solid rgba(255,255,255,0.12);
  border-radius: 8px; padding: 8px 10px;
  color: #e2e8f0; font-size: 0.85rem; font-family: inherit;
  outline: none; transition: border-color 0.15s;
}
.edit-resumo-input:focus { border-color: rgba(251,191,36,0.45); }
.edit-resumo-field--invalido .edit-resumo-input { border-color: rgba(239,68,68,0.5); }
.edit-resumo-input-wrap { display: flex; align-items: center; gap: 6px; }
.edit-resumo-prefix { color: rgba(255,255,255,0.4); font-size: 0.82rem; flex-shrink: 0; }
.edit-resumo-simnom { display: flex; gap: 6px; }
.edit-resumo-simnom-btn {
  flex: 1; padding: 7px 10px; border-radius: 8px;
  background: rgba(255,255,255,0.05); border: 1px solid rgba(255,255,255,0.12);
  color: rgba(255,255,255,0.55); font-size: 0.8rem; font-weight: 700;
  font-family: inherit; cursor: pointer; transition: all 0.15s;
}
.edit-resumo-simnom-btn--sim { background: rgba(34,197,94,0.15); border-color: rgba(34,197,94,0.4); color: #4ade80; }
.edit-resumo-simnom-btn--nom { background: rgba(239,68,68,0.12); border-color: rgba(239,68,68,0.35); color: #f87171; }
.edit-resumo-socio-block--extra {
  margin-top: 12px; padding-top: 12px;
  border-top: 1px dashed rgba(255,255,255,0.1);
}
.edit-resumo-socio-head {
  display: flex; align-items: center; justify-content: space-between;
  margin-bottom: 10px; font-size: 0.78rem; font-weight: 700; color: #c4b5fd;
}
.edit-resumo-socio-remove {
  background: rgba(239,68,68,0.12); border: 1px solid rgba(239,68,68,0.3);
  border-radius: 6px; color: #f87171; cursor: pointer; padding: 2px 5px;
}
.edit-resumo-add-socio {
  display: inline-flex; align-items: center; gap: 6px; margin-top: 12px;
  padding: 8px 14px; border-radius: 10px;
  background: transparent; border: 1px dashed rgba(255,255,255,0.18);
  color: rgba(255,255,255,0.55); font-size: 0.8rem; font-weight: 600;
  font-family: inherit; cursor: pointer; transition: all 0.15s;
}
.edit-resumo-add-socio:hover { border-color: rgba(251,191,36,0.4); color: #fbbf24; }
.edit-resumo-quadro {
  margin-top: 12px; padding: 10px 12px; border-radius: 10px;
  background: rgba(0,0,0,0.2); border: 1px solid rgba(255,255,255,0.08);
}
.edit-resumo-quadro-label {
  font-size: 0.65rem; font-weight: 700; letter-spacing: 0.06em;
  text-transform: uppercase; color: rgba(255,255,255,0.35); margin-bottom: 6px;
}
.edit-resumo-quadro-text { font-size: 0.88rem; font-weight: 700; color: #e2e8f0; white-space: pre-line; }
.edit-resumo-textarea {
  width: 100%; box-sizing: border-box; resize: vertical; min-height: 72px;
  background: rgba(255,255,255,0.06); border: 1px solid rgba(255,255,255,0.12);
  border-radius: 8px; padding: 10px 12px;
  color: #e2e8f0; font-size: 0.85rem; font-family: inherit; outline: none;
}
.edit-resumo-textarea:focus { border-color: rgba(251,191,36,0.45); }
.edit-resumo-footer {
  display: flex; justify-content: flex-end; gap: 10px; flex-shrink: 0;
  padding-top: 4px; border-top: 1px solid rgba(255,255,255,0.07);
}
.edit-resumo-btn {
  display: inline-flex; align-items: center; gap: 6px;
  padding: 9px 18px; border-radius: 10px; font-size: 0.85rem; font-weight: 700;
  font-family: inherit; cursor: pointer; transition: all 0.15s;
}
.edit-resumo-btn--cancel {
  background: rgba(255,255,255,0.06); border: 1px solid rgba(255,255,255,0.12);
  color: rgba(255,255,255,0.65);
}
.edit-resumo-btn--cancel:hover { background: rgba(255,255,255,0.1); color: white; }
.edit-resumo-btn--save {
  background: rgba(251,191,36,0.18); border: 1px solid rgba(251,191,36,0.4);
  color: #fcd34d;
}
.edit-resumo-btn--save:hover:not(:disabled) {
  background: rgba(251,191,36,0.28); border-color: rgba(251,191,36,0.6);
}
.edit-resumo-btn--save:disabled { opacity: 0.45; cursor: not-allowed; }

.prazos-legend { color: rgba(255,255,255,0.5); font-size: 0.78rem; font-weight: 600; }
.prazos-legend-item { display: flex; align-items: center; gap: 6px; }
.pl-dot {
  width: 10px; height: 10px; border-radius: 50%; flex-shrink: 0;
}
.pl-dot--normal    { background: #22c55e; box-shadow: 0 0 6px rgba(34,197,94,0.5); }
.pl-dot--priorizar { background: #f59e0b; box-shadow: 0 0 6px rgba(245,158,11,0.5); }
.pl-dot--urgente   { background: #ef4444; box-shadow: 0 0 6px rgba(239,68,68,0.5); }

.prazos-empty {
  display: flex; flex-direction: column; align-items: center; justify-content: center;
  gap: 12px; padding: 80px 20px;
  color: rgba(255,255,255,0.3); font-size: 0.9rem;
}

.prazos-list { display: flex; flex-direction: column; gap: 10px; }

.prazo-card {
  display: flex; align-items: center; gap: 16px;
  background: rgba(255,255,255,0.05);
  border: 1px solid rgba(255,255,255,0.09);
  border-radius: 14px; padding: 16px 20px;
  transition: border-color 0.2s, background 0.2s;
  position: relative; overflow: hidden;
}
.prazo-card--normal    { border-left-color: rgba(34,197,94,0.5); }
.prazo-card--priorizar { border-left-color: rgba(245,158,11,0.5); background: rgba(245,158,11,0.04); }
.prazo-card--urgente   { border-left-color: rgba(239,68,68,0.5);  background: rgba(239,68,68,0.04); }

.prazo-card-bar {
  position: absolute; left: 0; top: 0; bottom: 0; width: 4px; border-radius: 4px 0 0 4px;
}
.prazo-card--normal    .prazo-card-bar { background: #22c55e; }
.prazo-card--priorizar .prazo-card-bar { background: #f59e0b; }
.prazo-card--urgente   .prazo-card-bar { background: #ef4444; }

.prazo-card-body { flex: 1; min-width: 0; padding-left: 8px; }
.prazo-card-razao { color: white; font-size: 0.95rem; font-weight: 700; }

.prazo-badge {
  font-size: 0.7rem; font-weight: 800; letter-spacing: 0.1em;
  text-transform: uppercase; padding: 4px 10px; border-radius: 20px;
  flex-shrink: 0;
}
.prazo-badge--normal    { background: rgba(34,197,94,0.15);  color: #86efac; border: 1px solid rgba(34,197,94,0.3); }
.prazo-badge--priorizar { background: rgba(245,158,11,0.15); color: #fcd34d; border: 1px solid rgba(245,158,11,0.3); }
.prazo-badge--urgente   { background: rgba(239,68,68,0.15);  color: #fca5a5; border: 1px solid rgba(239,68,68,0.3); }

/* Botões de alteração de prazo */
.pd-btn {
  width: 14px; height: 14px; border-radius: 50%;
  border: 2px solid transparent; cursor: pointer;
  opacity: 0.4; transition: opacity 0.2s, transform 0.15s;
  flex-shrink: 0;
}
.pd-btn:hover { opacity: 1; transform: scale(1.2); }
.pd-btn.pd-active { opacity: 1; border-color: white; }
.pd-btn--normal    { background: #22c55e; }
.pd-btn--priorizar { background: #f59e0b; }
.pd-btn--urgente   { background: #ef4444; }

/* ══ PRAZOS: HEADER ══ */
.pz-header {
  display: flex; align-items: center; gap: 20px; flex-wrap: wrap;
}
.pz-header-info { flex: 1; min-width: 0; }
.pz-header-stats {
  display: flex; gap: 10px; flex-shrink: 0;
}
.pz-stat {
  display: flex; flex-direction: column; align-items: center;
  padding: 8px 16px; border-radius: 10px;
  border: 1px solid rgba(255,255,255,0.08);
  background: rgba(255,255,255,0.04);
  min-width: 72px;
}
.pz-stat-num   { font-size: 1.4rem; font-weight: 900; line-height: 1; }
.pz-stat-label { font-size: 0.65rem; color: rgba(255,255,255,0.4); margin-top: 2px; font-weight: 600; text-transform: uppercase; letter-spacing: 0.06em; }
.pz-stat--urgente  { border-color: rgba(239,68,68,0.25); background: rgba(239,68,68,0.06); }
.pz-stat--urgente  .pz-stat-num { color: #fca5a5; }
.pz-stat--priorizar { border-color: rgba(245,158,11,0.25); background: rgba(245,158,11,0.06); }
.pz-stat--priorizar .pz-stat-num { color: #fcd34d; }
.pz-stat--vencido  { border-color: rgba(239,68,68,0.18); }
.pz-stat--vencido  .pz-stat-num { color: #ef4444; }

/* ══ PRAZOS: TABS ══ */
.pz-tabs { display: flex; gap: 8px; }
.pz-tab {
  display: inline-flex; align-items: center; gap: 6px;
  padding: 8px 18px; border-radius: 10px; cursor: pointer; font-family: inherit;
  font-size: 0.83rem; font-weight: 600;
  background: rgba(255,255,255,0.05); border: 1px solid rgba(255,255,255,0.1);
  color: rgba(255,255,255,0.5); transition: all 0.15s;
}
.pz-tab:hover { background: rgba(255,255,255,0.09); color: rgba(255,255,255,0.8); }
.pz-tab--active { background: rgba(90,184,46,0.12); border-color: rgba(90,184,46,0.35); color: #5ab82e; }
.pz-tab-count {
  padding: 1px 7px; border-radius: 20px; font-size: 0.72rem; font-weight: 700;
  background: rgba(255,255,255,0.1); color: rgba(255,255,255,0.6);
}
.pz-tab-count--green { background: rgba(90,184,46,0.2); color: #5ab82e; }
.pz-tab-count--azul  { background: rgba(96,165,250,0.2); color: #60a5fa; }
.prazo-card--concluido-item { opacity: 0.85; }
.prazo-badge--concluido-item { background: rgba(34,197,94,0.15); color: #86efac; display:flex; align-items:center; gap:4px; }

/* ══ PRAZOS: FILTROS ══ */
.pz-filters {
  display: flex; flex-direction: column; gap: 10px;
  background: rgba(255,255,255,0.03);
  border: 1px solid rgba(255,255,255,0.08);
  border-radius: 14px; padding: 14px 16px;
}
.pz-filter-group { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; }
.pz-filter-label {
  font-size: 0.71rem; font-weight: 700; text-transform: uppercase;
  letter-spacing: 0.08em; color: rgba(255,255,255,0.35);
  width: 72px; flex-shrink: 0;
}
.pz-filter-btns { display: flex; gap: 6px; flex-wrap: wrap; }
.pz-filter-btn {
  padding: 5px 13px; border-radius: 20px; font-size: 0.78rem; font-weight: 600;
  font-family: inherit; cursor: pointer; border: 1px solid rgba(255,255,255,0.1);
  background: rgba(255,255,255,0.04); color: rgba(255,255,255,0.55);
  transition: background 0.2s, border-color 0.2s, color 0.2s;
}
.pz-filter-btn:hover { background: rgba(255,255,255,0.1); color: white; }
.pz-filter-btn--active {
  background: rgba(90,184,46,0.18); border-color: rgba(90,184,46,0.5);
  color: #86efac;
}
.pz-filter-btn--active.pz-filter-btn--urgente { background: rgba(239,68,68,0.18); border-color: rgba(239,68,68,0.5); color: #fca5a5; }
.pz-filter-btn--active.pz-filter-btn--priorizar { background: rgba(245,158,11,0.18); border-color: rgba(245,158,11,0.5); color: #fcd34d; }
.pz-filter-btn--active.pz-filter-btn--tempo { background: rgba(99,102,241,0.18); border-color: rgba(99,102,241,0.5); color: #a5b4fc; }

/* ══ PRAZOS: CARD REDESIGN ══ */
.prazo-card { align-items: stretch; }
.prazo-card-meta { color: rgba(255,255,255,0.38); font-size: 0.74rem; margin-top: 3px; }
.prazo-time-bar {
  height: 4px; background: rgba(255,255,255,0.1);
  border-radius: 4px; margin-top: 10px; overflow: hidden;
}
.prazo-time-fill { height: 100%; border-radius: 4px; transition: width 0.4s; }

.prazo-dias {
  text-align: center; flex-shrink: 0; width: 80px;
  display: flex; flex-direction: column; align-items: center; justify-content: center;
}
.prazo-dias-num   { font-size: 1.6rem; font-weight: 900; line-height: 1; }
.prazo-dias-label { font-size: 0.65rem; color: rgba(255,255,255,0.4); margin-top: 2px; text-align: center; }

.prazo-card-right {
  flex-shrink: 0; display: flex; flex-direction: column;
  align-items: center; justify-content: center; gap: 6px; padding-left: 8px;
}
.prazo-dots {
  display: flex; align-items: center; justify-content: center; gap: 6px;
}
.prazo-concluir-btn {
  display: flex; align-items: center; justify-content: center;
  width: 28px; height: 28px; border-radius: 8px;
  background: transparent; border: 1px solid transparent;
  color: rgba(255,255,255,0.2); cursor: pointer;
  transition: all 0.15s;
}
.prazo-concluir-btn:hover {
  background: rgba(90,184,46,0.12);
  border-color: rgba(90,184,46,0.35);
  color: #5ab82e;
}
.prazo-aguarda-btn {
  display: flex; align-items: center; justify-content: center;
  width: 28px; height: 28px; border-radius: 8px;
  background: transparent; border: 1px solid transparent;
  color: rgba(255,255,255,0.2); cursor: pointer;
  transition: all 0.15s;
}
.prazo-aguarda-btn:hover {
  background: rgba(96,165,250,0.12);
  border-color: rgba(96,165,250,0.35);
  color: #60a5fa;
}
.prazo-retomar-btn {
  display: flex; align-items: center; justify-content: center; gap: 4px;
  padding: 0 10px; height: 28px; border-radius: 8px;
  background: rgba(96,165,250,0.12); border: 1px solid rgba(96,165,250,0.3);
  color: #93c5fd; cursor: pointer; font-size: 0.72rem; font-weight: 700;
  transition: all 0.15s;
}
.prazo-retomar-btn:hover {
  background: rgba(96,165,250,0.22);
  border-color: rgba(96,165,250,0.5);
}
.prazo-excluir-btn {
  display: flex; align-items: center; justify-content: center;
  width: 28px; height: 28px; border-radius: 8px;
  background: transparent; border: 1px solid transparent;
  color: rgba(255,255,255,0.2); cursor: pointer;
  transition: all 0.15s;
}
.prazo-excluir-btn:hover {
  background: rgba(239,68,68,0.12);
  border-color: rgba(239,68,68,0.35);
  color: #f87171;
}

/* ══ DIALOG DE PRAZO ══ */
.prazo-dialog {
  background: linear-gradient(160deg, #0d1f3c, #0f2550);
  border: 1px solid rgba(255,255,255,0.1);
  border-radius: 20px;
  padding: 28px;
  width: 380px;
  max-width: 95vw;
}
.prazo-dialog-header {
  display: flex; align-items: center; gap: 12px; margin-bottom: 24px;
}
.prazo-dialog-title {
  color: white; font-size: 1.1rem; font-weight: 800; line-height: 1;
}
.prazo-dialog-sub {
  color: rgba(255,255,255,0.4); font-size: 0.78rem; margin-top: 3px;
}

.prazo-opts { display: flex; flex-direction: column; gap: 10px; margin-bottom: 16px; }

.prazo-opt {
  display: flex; align-items: center; gap: 14px;
  background: rgba(255,255,255,0.04);
  border: 1.5px solid rgba(255,255,255,0.1);
  border-radius: 14px; padding: 14px 16px;
  cursor: pointer; text-align: left; font-family: inherit;
  transition: background 0.2s, border-color 0.2s, transform 0.15s;
  width: 100%;
}
.prazo-opt:hover { transform: translateX(4px); }
.prazo-opt-indicator {
  width: 14px; height: 14px; border-radius: 50%; flex-shrink: 0;
}
.prazo-opt--normal    { border-color: rgba(34,197,94,0.25); }
.prazo-opt--normal:hover { background: rgba(34,197,94,0.1); border-color: rgba(34,197,94,0.5); }
.prazo-opt--normal    .prazo-opt-indicator { background: #22c55e; box-shadow: 0 0 8px rgba(34,197,94,0.6); }

.prazo-opt--priorizar { border-color: rgba(245,158,11,0.25); }
.prazo-opt--priorizar:hover { background: rgba(245,158,11,0.1); border-color: rgba(245,158,11,0.5); }
.prazo-opt--priorizar .prazo-opt-indicator { background: #f59e0b; box-shadow: 0 0 8px rgba(245,158,11,0.6); }

.prazo-opt--urgente { border-color: rgba(239,68,68,0.25); }
.prazo-opt--urgente:hover { background: rgba(239,68,68,0.1); border-color: rgba(239,68,68,0.5); }
.prazo-opt--urgente .prazo-opt-indicator { background: #ef4444; box-shadow: 0 0 8px rgba(239,68,68,0.6); }

.prazo-opt-label { color: white; font-size: 0.92rem; font-weight: 700; }
.prazo-opt-desc  { color: rgba(255,255,255,0.4); font-size: 0.75rem; margin-top: 2px; }
.prazo-opt-arrow { color: rgba(255,255,255,0.25); margin-left: auto; flex-shrink: 0; }

.prazo-cancel {
  width: 100%; padding: 10px; border-radius: 10px;
  background: transparent; border: 1px solid rgba(255,255,255,0.1);
  color: rgba(255,255,255,0.4); font-size: 0.82rem; font-weight: 600;
  font-family: inherit; cursor: pointer; transition: background 0.2s, color 0.2s;
}
.prazo-cancel:hover { background: rgba(255,255,255,0.06); color: white; }

/* ══ DIALOG COMPLEMENTAR ══ */
.compl-dialog {
  width: 520px; max-width: 95vw; max-height: 85vh;
  background: #0f1923;
  border: 1.5px solid rgba(255,255,255,0.1);
  border-radius: 20px; padding: 28px; display: flex; flex-direction: column; gap: 20px;
  overflow: hidden;
}
.compl-dialog-header {
  display: flex; align-items: flex-start; gap: 14px;
}
.compl-dialog-title { color: white; font-size: 1.1rem; font-weight: 800; }
.compl-dialog-sub   { color: rgba(255,255,255,0.45); font-size: 0.82rem; margin-top: 2px; }
.compl-fields {
  display: grid; grid-template-columns: 1fr 1fr;
  gap: 12px; overflow-y: auto; max-height: 50vh;
  padding-right: 4px;
}
@media (max-width: 520px) { .compl-fields { grid-template-columns: 1fr; } }
.compl-field { display: flex; flex-direction: column; gap: 5px; }
.compl-label {
  font-size: 0.75rem; font-weight: 700; text-transform: uppercase;
  letter-spacing: 0.04em; color: rgba(255,255,255,0.5);
}
.compl-input {
  background: rgba(255,255,255,0.06);
  border: 1.5px solid rgba(255,255,255,0.1);
  border-radius: 9px; padding: 9px 12px;
  color: white; font-size: 0.9rem; font-family: inherit;
  transition: border-color 0.2s;
}
.compl-input:focus { outline: none; border-color: #5ab82e; }
.compl-input::placeholder { color: rgba(255,255,255,0.25); }
.compl-actions {
  display: flex; gap: 10px; margin-top: 4px;
}
.compl-actions .prazo-cancel { width: auto; flex: 1; }
.compl-actions .rp-btn-concluir { flex: 2; }

/* ══ CONTROLE ══ */
.controle-page { animation: card-in 0.3s ease both; }

.ctrl-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 16px;
}
@media (max-width: 800px) { .ctrl-grid { grid-template-columns: 1fr; } }

.ctrl-card {
  display: flex; flex-direction: column; align-items: flex-start;
  gap: 10px; padding: 28px;
  background: rgba(255,255,255,0.04);
  border: 1.5px solid rgba(255,255,255,0.09);
  border-radius: 18px;
  cursor: pointer; text-align: left; font-family: inherit;
  transition: background 0.2s, border-color 0.2s, transform 0.2s, box-shadow 0.2s;
}
.ctrl-card:hover {
  background: rgba(90,184,46,0.06);
  border-color: rgba(90,184,46,0.45);
  transform: translateY(-3px);
  box-shadow: 0 12px 32px rgba(0,0,0,0.3);
}
.ctrl-card--baixa:hover {
  background: rgba(239,68,68,0.05);
  border-color: rgba(239,68,68,0.4);
}
.ctrl-card-icon {
  width: 58px; height: 58px; border-radius: 15px;
  display: flex; align-items: center; justify-content: center;
  margin-bottom: 4px;
}
.ctrl-card-label { color: white; font-size: 1.15rem; font-weight: 800; }
.ctrl-card-desc  { color: rgba(255,255,255,0.42); font-size: 0.82rem; line-height: 1.4; }
.ctrl-card-go {
  display: flex; align-items: center; gap: 6px;
  margin-top: 10px; color: #5ab82e;
  font-size: 0.82rem; font-weight: 700;
  transition: gap 0.2s;
}
.ctrl-card:hover .ctrl-card-go { gap: 10px; }
.ctrl-card-go--baixa { color: #ef4444; }

.ctrl-consultar-wrap { margin-top: 16px; }
.ctrl-btn--consultar {
  display: inline-flex; align-items: center; gap: 8px;
  padding: 10px 22px; border-radius: 10px;
  font-size: 0.88rem; font-weight: 700; font-family: inherit;
  cursor: pointer;
  background: rgba(59,130,246,0.08);
  border: 1.5px solid rgba(59,130,246,0.35);
  color: #3b82f6;
  transition: background 0.15s, border-color 0.15s, transform 0.15s;
}
.ctrl-btn--consultar:hover {
  background: rgba(59,130,246,0.16);
  border-color: rgba(59,130,246,0.6);
  transform: translateY(-1px);
}

.ctrl-selected {
  background: rgba(90,184,46,0.06);
  border: 1px solid rgba(90,184,46,0.2);
  border-radius: 14px; padding: 20px;
}
.ctrl-selected-title {
  display: flex; align-items: center; gap: 8px;
  color: rgba(255,255,255,0.7); font-size: 0.88rem;
}
.ctrl-selected-title strong { color: white; font-weight: 800; }

/* ══ GUIA DE ETAPAS ══ */
.et-guia-head {
  display: flex; align-items: center; justify-content: space-between;
  gap: 20px; flex-wrap: wrap; margin-bottom: 18px;
}

/* Caixa fixa empresa + protocolo */
/* ── Painel de anotações fixo ── */
.et-painel-direito {
  position: fixed;
  bottom: 24px;
  right: 24px;
  z-index: 99999;
  display: flex;
  flex-direction: column;
  gap: 8px;
  align-items: flex-end;
}
.notas-fixas {
  background: rgba(13, 31, 60, 0.95);
  border: 1px solid rgba(245, 158, 11, 0.35);
  border-radius: 12px;
  backdrop-filter: blur(10px);
  box-shadow: 0 8px 32px rgba(0,0,0,0.4);
  min-width: 220px;
  overflow: hidden;
  display: flex;
  flex-direction: column;
  transition: border-color 0.2s ease, box-shadow 0.2s ease;
}
.notas-fixas-header {
  display: flex; align-items: center; gap: 7px;
  padding: 10px 14px;
  cursor: pointer;
  user-select: none;
  flex-shrink: 0;
}
.notas-fixas-titulo {
  font-size: 0.75rem; font-weight: 700;
  color: rgba(255,255,255,0.75);
  flex: 1;
}
.notas-fixas-body {
  padding: 0 10px 10px;
  flex: 1;
  display: flex;
  flex-direction: column;
  min-height: 0;
}
.notas-fixas-textarea {
  width: 100%; box-sizing: border-box;
  flex: 1;
  min-height: 120px;
  background: rgba(255,255,255,0.05);
  border: 1px solid rgba(255,255,255,0.1);
  border-radius: 8px;
  color: #e2e8f0; font-size: 0.82rem; font-family: inherit;
  padding: 8px 10px; resize: none; outline: none;
  line-height: 1.5;
}
.notas-fixas-textarea:focus { border-color: rgba(245,158,11,0.5); }
.notas-fixas-textarea::placeholder { color: rgba(255,255,255,0.25); }
.notas-fixas-fixa {
  margin: 0 0 0 0;
  padding: 8px 10px;
  font-size: 0.78rem;
  font-family: inherit;
  line-height: 1.55;
  color: #cbd5e1;
  white-space: pre-wrap;
  word-break: break-word;
  user-select: text;
  pointer-events: none;
  flex-shrink: 0;
}
.notas-fixas-separador {
  height: 1px;
  background: rgba(245,158,11,0.2);
  margin: 0 10px 6px;
  flex-shrink: 0;
}
.notas-fixas-btn {
  background: none; border: none; cursor: pointer;
  display: flex; align-items: center; justify-content: center;
  padding: 3px; border-radius: 5px;
  transition: background 0.15s, color 0.15s;
  color: rgba(255,255,255,0.4);
}
.notas-fixas-btn:hover { background: rgba(255,255,255,0.08); }
.notas-fixas-btn--lixo:hover { color: #f87171; }
.notas-fixas-resize-handle {
  position: absolute;
  left: 0; bottom: 0;
  width: 20px; height: 20px;
  cursor: sw-resize;
  z-index: 1;
}
.notas-fixas-resize-handle::before {
  content: '';
  position: absolute;
  left: 4px; bottom: 4px;
  width: 10px; height: 10px;
  border-left: 2px solid rgba(245,158,11,0.4);
  border-bottom: 2px solid rgba(245,158,11,0.4);
  border-radius: 0 0 0 3px;
}

.et-info-fixa {
  background: rgba(13, 31, 60, 0.95);
  border: 1px solid rgba(90, 184, 46, 0.35);
  border-radius: 12px;
  padding: 12px 16px;
  display: flex;
  flex-direction: column;
  gap: 8px;
  backdrop-filter: blur(10px);
  box-shadow: 0 8px 32px rgba(0,0,0,0.4);
  min-width: 220px;
  max-width: 320px;
}
.et-info-fixa-item {
  display: flex;
  align-items: center;
  gap: 7px;
  min-width: 0;
}
.et-info-fixa-icon { color: #5ab82e; flex-shrink: 0; }
.et-info-fixa-label {
  font-size: 0.68rem;
  font-weight: 700;
  color: rgba(255,255,255,0.4);
  text-transform: uppercase;
  letter-spacing: 0.06em;
  flex-shrink: 0;
}
.et-info-fixa-valor {
  font-size: 0.82rem;
  font-weight: 700;
  color: #ffffff;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  flex: 1;
}
.et-info-fixa-copy {
  flex-shrink: 0;
  background: rgba(255,255,255,0.07);
  border: 1px solid rgba(255,255,255,0.12);
  border-radius: 6px;
  width: 26px; height: 26px;
  display: inline-flex; align-items: center; justify-content: center;
  cursor: pointer;
  transition: background 0.15s;
}
.et-info-fixa-copy:hover { background: rgba(90,184,46,0.2); }
.et-guia-title { color: white; font-size: 1.05rem; font-weight: 800; }
.et-guia-sub   { color: rgba(255,255,255,0.4); font-size: 0.78rem; margin-top: 2px; }
.et-guia-progress { display: flex; align-items: center; gap: 10px; min-width: 200px; }
.et-guia-track {
  flex: 1; height: 7px; border-radius: 4px;
  background: rgba(255,255,255,0.1); overflow: hidden;
}
.et-guia-fill {
  height: 100%; border-radius: 4px;
  background: linear-gradient(90deg, #5ab82e, #86efac);
  transition: width 0.4s ease;
}
.et-guia-fill--baixa {
  background: linear-gradient(90deg, #ef4444, #fca5a5);
}
.et-guia-pct { color: #5ab82e; font-size: 0.85rem; font-weight: 800; min-width: 38px; text-align: right; }

.et-list {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 12px;
}
@media (max-width: 1400px) { .et-list { grid-template-columns: repeat(2, 1fr); } }
@media (max-width: 800px)  { .et-list { grid-template-columns: 1fr; } }

.et-card {
  display: flex; flex-direction: column; gap: 10px;
  background: rgba(255,255,255,0.04);
  border: 1px solid rgba(255,255,255,0.08);
  border-radius: 14px; padding: 14px 16px;
  transition: border-color 0.2s, background 0.2s;
}
.et-card--concluida     { border-color: rgba(34,197,94,0.35);  background: rgba(34,197,94,0.05); }
.et-card--nao_concluida { border-color: rgba(239,68,68,0.35);  background: rgba(239,68,68,0.05); }

.et-card-top { display: flex; align-items: center; gap: 10px; }

.et-num {
  width: 30px; height: 30px; border-radius: 50%; flex-shrink: 0;
  display: flex; align-items: center; justify-content: center;
  background: rgba(255,255,255,0.08); border: 1px solid rgba(255,255,255,0.15);
  color: rgba(255,255,255,0.6); font-size: 0.78rem; font-weight: 800;
}
.et-num--concluida     { background: #22c55e; border-color: #22c55e; color: white; }
.et-num--nao_concluida { background: #ef4444; border-color: #ef4444; color: white; }
.et-num--pendente      { background: rgba(245,158,11,0.15); border-color: rgba(245,158,11,0.4); color: #fcd34d; }

.et-titulo-wrap { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 2px; }
.et-titulo { color: white; font-size: 0.86rem; font-weight: 700; line-height: 1.3; }
.et-concluida-em { display: flex; align-items: center; gap: 3px; font-size: 0.7rem; color: #5ab82e; opacity: 0.9; }

.et-campo { width: 100%; }
.et-autocomplete { position: relative; width: 100%; }
.et-sugest-list {
  position: absolute; top: calc(100% + 4px); left: 0; right: 0;
  background: #0f2040; border: 1px solid rgba(90,184,46,0.3);
  border-radius: 10px; z-index: 200;
  max-height: 220px; overflow-y: auto;
  box-shadow: 0 8px 24px rgba(0,0,0,0.5);
}
.et-sugest-item {
  display: flex; align-items: center; gap: 8px;
  width: 100%; text-align: left;
  padding: 8px 12px; background: none; border: none;
  color: rgba(255,255,255,0.85); font-size: 0.82rem; font-family: inherit;
  cursor: pointer; transition: background 0.15s;
}
.et-sugest-item:hover { background: rgba(90,184,46,0.12); color: white; }
.et-sugest-icon { color: rgba(90,184,46,0.6); flex-shrink: 0; }
.et-input, .et-select {
  width: 100%;
  background: rgba(255,255,255,0.06);
  border: 1px solid rgba(255,255,255,0.12);
  border-radius: 9px; padding: 8px 12px;
  color: white; font-size: 0.82rem; font-family: inherit;
  outline: none; transition: border-color 0.2s;
}
.et-input:focus, .et-select:focus { border-color: rgba(90,184,46,0.5); }
.et-nfse-wrap { display: flex; flex-direction: column; gap: 6px; }
.et-nfse-login {
  display: flex; align-items: center; gap: 5px;
  font-size: 0.75rem; color: rgba(255,255,255,0.45);
}
.et-nfse-login strong { color: #5ab82e; font-weight: 700; }
.et-toggle-btns { display: flex; gap: 6px; flex-wrap: wrap; }

/* ── Processo lista de itens ── */
.et-proc-multi { display: flex; flex-direction: column; gap: 5px; width: 100%; }
.et-proc-item-row { display: flex; align-items: center; gap: 5px; }
.et-proc-tipo-sel {
  flex-shrink: 0; width: 130px; padding: 7px 8px; border-radius: 8px; outline: none;
  background: #0f1e3a; border: 1px solid rgba(255,255,255,0.12);
  color: rgba(255,255,255,0.85); font-size: 0.8rem; font-family: inherit;
  cursor: pointer; transition: border-color 0.15s;
}
.et-proc-tipo-sel:focus { border-color: rgba(90,184,46,0.45); }
.et-proc-tipo-sel option { background: #0f1e3a; color: rgba(255,255,255,0.85); }
.et-proc-desc {
  padding: 7px 10px; border-radius: 8px; outline: none; min-width: 0;
  background: rgba(255,255,255,0.06); border: 1px solid rgba(255,255,255,0.12);
  color: rgba(255,255,255,0.9); font-size: 0.8rem; font-family: inherit;
  transition: border-color 0.15s;
}
.et-proc-desc:focus { border-color: rgba(90,184,46,0.45); }
.et-proc-del {
  flex-shrink: 0; display: flex; align-items: center; justify-content: center;
  width: 26px; height: 26px; border-radius: 6px; cursor: pointer;
  background: transparent; border: 1px solid rgba(239,68,68,0.2);
  color: rgba(239,68,68,0.4); transition: all 0.15s;
}
.et-proc-del:hover { background: rgba(239,68,68,0.12); border-color: rgba(239,68,68,0.5); color: #f87171; }
.et-proc-add {
  display: flex; align-items: center; gap: 6px; width: 100%;
  padding: 7px 12px; border-radius: 8px; cursor: pointer; font-family: inherit;
  background: rgba(90,184,46,0.06); border: 1px dashed rgba(90,184,46,0.25);
  color: rgba(90,184,46,0.6); font-size: 0.8rem; transition: all 0.15s;
}
.et-proc-add:hover { background: rgba(90,184,46,0.12); border-color: rgba(90,184,46,0.45); color: #7dd45a; }
.et-proc-preview {
  display: flex; align-items: flex-start; gap: 5px; margin-top: 2px;
  font-size: 0.72rem; color: rgba(255,255,255,0.3); padding: 0 2px;
  font-style: italic; word-break: break-word; line-height: 1.4;
}
.et-proc-sai-entra {
  display: flex; flex-direction: column; gap: 5px;
  padding: 4px 0 4px 4px; margin-bottom: 2px; margin-top: 4px;
  border-left: 2px solid rgba(255,255,255,0.08);
}
.et-proc-se-toggle {
  display: flex; align-items: center; gap: 6px; width: 100%;
  padding: 7px 12px; border-radius: 8px; cursor: pointer; font-family: inherit;
  background: rgba(255,255,255,0.04); border: 1px dashed rgba(255,255,255,0.12);
  color: rgba(255,255,255,0.5); font-size: 0.8rem; font-weight: 600;
  transition: all 0.15s; margin-top: 4px;
}
.et-proc-se-toggle:hover { background: rgba(255,255,255,0.07); color: rgba(255,255,255,0.75); }
.et-proc-se-badge {
  margin-left: auto; font-size: 0.68rem; font-weight: 700;
  padding: 1px 7px; border-radius: 999px;
  background: rgba(90,184,46,0.15); color: #7dd45a;
}
.et-proc-se-row {
  display: flex; align-items: center; gap: 8px;
}
.et-proc-se-label {
  font-size: 0.72rem; font-weight: 700; color: rgba(255,255,255,0.35);
  letter-spacing: 0.04em; width: 48px; flex-shrink: 0; text-align: right;
}
.et-proc-se-input {
  flex: 1; padding: 5px 9px; border-radius: 7px; outline: none; min-width: 0;
  background: rgba(255,255,255,0.04); border: 1px solid rgba(255,255,255,0.09);
  color: rgba(255,255,255,0.7); font-size: 0.8rem; font-family: inherit;
  transition: border-color 0.15s;
}
.et-proc-se-input:focus { border-color: rgba(90,184,46,0.4); }
.et-proc-se-add {
  display: inline-flex; align-items: center; gap: 4px; margin: 2px 0;
  padding: 4px 10px; border-radius: 7px; cursor: pointer; font-family: inherit;
  font-size: 0.78rem; color: rgba(255,255,255,0.4);
  background: rgba(255,255,255,0.04); border: 1px dashed rgba(255,255,255,0.12);
  transition: all 0.15s;
}
.et-proc-se-add:hover { background: rgba(90,184,46,0.08); border-color: rgba(90,184,46,0.3); color: rgba(90,184,46,0.8); }
.et-carimbo {
  display: flex; align-items: center; gap: 8px;
  padding: 8px 12px; border-radius: 9px; width: 100%;
  background: rgba(90,184,46,0.1); border: 1px solid rgba(90,184,46,0.35);
  color: #5ab82e; font-size: 0.82rem; font-weight: 600;
}
.et-carimbo--vazio {
  background: rgba(255,255,255,0.04); border-color: rgba(255,255,255,0.1);
  color: rgba(255,255,255,0.3); font-weight: 400;
}
.et-toggle-btn {
  padding: 5px 14px; border-radius: 8px; font-size: 0.8rem; font-weight: 700;
  font-family: inherit; cursor: pointer; letter-spacing: 0.03em;
  background: rgba(255,255,255,0.05); border: 1px solid rgba(255,255,255,0.12);
  color: rgba(255,255,255,0.45); transition: all 0.15s;
}
.et-toggle-btn:hover { background: rgba(255,255,255,0.1); color: white; }
.et-toggle-btn--ativo { background: rgba(90,184,46,0.18); border-color: rgba(90,184,46,0.5); color: #86efac; }
.et-input::placeholder { color: rgba(255,255,255,0.22); }
.et-select { cursor: pointer; appearance: auto; }
.et-select option { background: #0d1f3c; color: white; }
.et-input[type="date"] { color-scheme: dark; }

.et-status-btns { display: flex; gap: 5px; flex-shrink: 0; }
.et-st-btn {
  width: 30px; height: 30px; border-radius: 8px;
  display: flex; align-items: center; justify-content: center;
  font-family: inherit;
  background: rgba(255,255,255,0.04);
  border: 1px solid rgba(255,255,255,0.1);
  color: rgba(255,255,255,0.4); cursor: pointer;
  transition: background 0.2s, border-color 0.2s, color 0.2s;
}
.et-st-btn:hover { color: white; background: rgba(255,255,255,0.1); }
.et-st-btn--ok.et-st-active   { background: rgba(34,197,94,0.18);  border-color: rgba(34,197,94,0.5);  color: #86efac; }
.et-st-btn--nao.et-st-active  { background: rgba(239,68,68,0.18);  border-color: rgba(239,68,68,0.5);  color: #fca5a5; }
.et-st-btn--pend.et-st-active { background: rgba(245,158,11,0.18); border-color: rgba(245,158,11,0.5); color: #fcd34d; }

.et-obs {
  display: flex; align-items: center; gap: 8px;
  margin-top: auto; padding-top: 8px;
  border-top: 1px dashed rgba(255,255,255,0.08);
}
.et-obs-icon { color: rgba(255,255,255,0.25); flex-shrink: 0; }
.et-obs-input {
  flex: 1; background: transparent; border: none; outline: none;
  color: rgba(255,255,255,0.8); font-size: 0.8rem; font-family: inherit;
}
.et-obs-input::placeholder { color: rgba(255,255,255,0.2); }
.et-obs-pull-btn {
  flex: 1; display: flex; align-items: center; gap: 6px;
  background: rgba(99,102,241,0.12); border: 1px dashed rgba(99,102,241,0.4);
  border-radius: 7px; padding: 5px 10px;
  color: rgba(129,140,248,0.9); font-size: 0.78rem; font-family: inherit;
  cursor: pointer; transition: all 0.2s;
}
.et-obs-pull-btn:hover:not(:disabled) { background: rgba(99,102,241,0.22); border-color: rgba(129,140,248,0.7); }
.et-obs-pull-btn:disabled { opacity: 0.35; cursor: not-allowed; }
.et-obs-pulled {
  flex: 1; display: flex; align-items: flex-start; gap: 6px;
  background: rgba(99,102,241,0.08); border-radius: 7px; padding: 5px 8px;
}
.et-obs-pulled-text { flex: 1; font-size: 0.78rem; color: rgba(255,255,255,0.75); line-height: 1.4; white-space: pre-wrap; }
.et-obs-clear-btn {
  flex-shrink: 0; background: none; border: none; color: rgba(255,255,255,0.3);
  cursor: pointer; padding: 0; line-height: 1; transition: color 0.2s;
}
.et-obs-clear-btn:hover { color: rgba(255,100,100,0.8); }

/* ══ ANEXOS DE DOCUMENTOS ══ */
.et-anexos {
  margin-top: 10px;
  border: 1px solid rgba(255,255,255,0.08);
  border-radius: 10px;
  overflow: hidden;
}
.et-anx-titulo {
  display: flex; align-items: center; gap: 6px;
  padding: 7px 12px;
  background: rgba(255,255,255,0.04);
  font-size: 0.75rem; font-weight: 700; letter-spacing: 0.04em;
  color: rgba(255,255,255,0.5); text-transform: uppercase;
  border-bottom: 1px solid rgba(255,255,255,0.06);
}
.et-anx-cats { display: flex; flex-direction: column; }
.et-anx-contador {
  font-size: 0.7rem; font-weight: 700;
  background: rgba(90,184,46,0.2); color: #5ab82e;
  border-radius: 10px; padding: 1px 7px; margin-left: 6px;
}
.et-anx-cat {
  border-bottom: 1px solid rgba(255,255,255,0.05);
  padding: 7px 12px;
}
.et-anx-cat:last-child { border-bottom: none; }
.et-anx-cat-head {
  display: flex; align-items: center; justify-content: space-between;
  margin-bottom: 4px;
}
.et-anx-cat-label {
  font-size: 0.72rem; font-weight: 700; letter-spacing: 0.03em;
  color: rgba(255,255,255,0.55);
}
.et-anx-add-btn {
  width: 22px; height: 22px; border-radius: 6px;
  display: flex; align-items: center; justify-content: center;
  background: rgba(90,184,46,0.12); border: 1px solid rgba(90,184,46,0.25);
  color: #5ab82e; cursor: pointer; transition: background 0.15s;
}
.et-anx-add-btn:hover { background: rgba(90,184,46,0.25); }
.et-anx-files { display: flex; flex-direction: column; gap: 3px; }
.et-anx-file {
  display: flex; align-items: center; gap: 6px;
  padding: 4px 7px; border-radius: 6px;
  background: rgba(255,255,255,0.04);
}
.et-anx-file-icon { color: rgba(90,184,46,0.7); flex-shrink: 0; }
.et-anx-file-nome {
  flex: 1; min-width: 0;
  font-size: 0.76rem; color: rgba(255,255,255,0.8);
  white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
  cursor: pointer;
}
.et-anx-file-nome:hover { color: #5ab82e; text-decoration: underline; }
.et-anx-file-size {
  font-size: 0.68rem; color: rgba(255,255,255,0.3); flex-shrink: 0;
}
.et-anx-del-btn {
  width: 18px; height: 18px; border-radius: 4px;
  display: flex; align-items: center; justify-content: center;
  background: none; border: none;
  color: rgba(255,255,255,0.25); cursor: pointer; transition: color 0.15s;
}
.et-anx-del-btn:hover { color: #ef4444; }
.et-anx-empty {
  font-size: 0.72rem; color: rgba(255,255,255,0.2); padding: 2px 0;
  font-style: italic;
}

/* ══ VIEW: CONSULTAR ══ */
.cons-page { width: 100%; }

.cons-search-row {
  display: flex; align-items: center; gap: 10px;
}

/* Filtros de status + mês */
.cons-filtros {
  display: flex; align-items: center; flex-wrap: wrap; gap: 10px; justify-content: space-between;
}
.cons-filtros-status { display: flex; flex-wrap: wrap; gap: 6px; }
.cons-filtro-chip {
  padding: 5px 14px; border-radius: 20px; border: 1px solid rgba(255,255,255,0.12);
  background: rgba(255,255,255,0.05); color: rgba(255,255,255,0.5);
  font-size: 0.75rem; font-weight: 600; cursor: pointer; transition: all 0.15s;
}
.cons-filtro-chip:hover { background: rgba(255,255,255,0.09); color: rgba(255,255,255,0.75); }
.cons-filtro-chip--ativo {
  background: rgba(90,184,46,0.15); border-color: rgba(90,184,46,0.4);
  color: #5ab82e;
}
.cons-filtros-mes { display: flex; gap: 8px; align-items: center; }
.cons-filtro-select {
  background: rgba(255,255,255,0.06); border: 1px solid rgba(255,255,255,0.12);
  border-radius: 10px; padding: 5px 12px; color: rgba(255,255,255,0.75);
  font-size: 0.75rem; cursor: pointer; outline: none;
}
.cons-filtro-select option { background: #0d1f5c; color: white; }
.cons-search-wrap {
  flex: 1;
  display: flex; align-items: center; gap: 10px;
  background: rgba(255,255,255,0.05);
  border: 1px solid rgba(255,255,255,0.1);
  border-radius: 12px; padding: 10px 14px;
  transition: border-color 0.2s;
}
.cons-search-wrap:focus-within { border-color: rgba(90,184,46,0.4); }
.cons-refresh-btn {
  flex-shrink: 0;
  display: flex; align-items: center; justify-content: center;
  width: 44px; height: 44px;
  background: rgba(255,255,255,0.05);
  border: 1px solid rgba(255,255,255,0.1);
  border-radius: 12px; color: rgba(255,255,255,0.6);
  cursor: pointer; transition: all 0.2s;
}
.cons-refresh-btn:hover:not(:disabled) { background: rgba(90,184,46,0.15); border-color: rgba(90,184,46,0.4); color: #5ab82e; }
.cons-refresh-btn:disabled { opacity: 0.5; cursor: not-allowed; }
@keyframes cons-spin { to { transform: rotate(360deg); } }
.cons-refresh-spin { animation: cons-spin 0.8s linear infinite; display: block; }
.cons-search-icon { color: rgba(255,255,255,0.3); flex-shrink: 0; }
.cons-search-input {
  flex: 1; background: none; border: none; outline: none;
  color: white; font-size: 0.88rem; font-family: inherit;
}
.cons-search-input::placeholder { color: rgba(255,255,255,0.25); }
.cons-search-clear {
  background: none; border: none; color: rgba(255,255,255,0.3);
  cursor: pointer; padding: 0; line-height: 1;
}
.cons-search-clear:hover { color: white; }

.cons-list { display: flex; flex-direction: column; gap: 10px; }
.cons-card {
  display: flex; align-items: center; justify-content: space-between; gap: 16px;
  padding: 14px 18px; border-radius: 14px;
  background: rgba(255,255,255,0.04);
  border: 1px solid rgba(255,255,255,0.08);
  transition: background 0.15s;
}
.cons-card:hover { background: rgba(255,255,255,0.07); }
.cons-card--clicavel { cursor: pointer; }
.cons-card--clicavel:hover { background: rgba(90,184,46,0.07); border-color: rgba(90,184,46,0.25); }
.cons-card--concluido  { border-left: 3px solid rgba(34,197,94,0.6); }
.cons-card--andamento  { border-left: 3px solid rgba(251,191,36,0.6); }
.cons-card--nao_iniciado { border-left: 3px solid rgba(255,255,255,0.15); }
.cons-continuar-btn {
  display: flex; align-items: center; gap: 4px; margin-top: 6px;
  padding: 4px 10px; border-radius: 7px;
  background: rgba(90,184,46,0.15); color: #5ab82e;
  font-size: 0.72rem; font-weight: 700;
}
.cons-continuar-btn--ver {
  background: rgba(96,165,250,0.12); color: #60a5fa;
}
.cons-docs-btn {
  display: flex; align-items: center; gap: 5px;
  padding: 5px 12px; border-radius: 8px;
  background: rgba(99,179,237,0.1); border: 1px solid rgba(99,179,237,0.2);
  color: rgba(99,179,237,0.85); font-size: 0.72rem; font-weight: 600;
  cursor: pointer; transition: all 0.15s; white-space: nowrap;
}
.cons-docs-btn:hover {
  background: rgba(99,179,237,0.2); border-color: rgba(99,179,237,0.45);
  color: #63b3ed;
}
.cons-email-btn {
  position: relative;
  display: flex; align-items: center; gap: 5px;
  padding: 5px 12px; border-radius: 8px;
  background: rgba(96,165,250,0.1); border: 1px solid rgba(96,165,250,0.2);
  color: rgba(96,165,250,0.85); font-size: 0.72rem; font-weight: 600;
  cursor: pointer; transition: all 0.15s; white-space: nowrap;
}
.cons-email-btn:hover {
  background: rgba(96,165,250,0.2); border-color: rgba(96,165,250,0.45);
  color: #60a5fa;
}
.cons-email-btn--enviado {
  background: rgba(90,184,46,0.12);
  border-color: rgba(90,184,46,0.3);
  color: #5ab82e;
}
.cons-email-btn--enviado:hover {
  background: rgba(90,184,46,0.22);
  border-color: rgba(90,184,46,0.5);
  color: #86efac;
}
.cons-email-badge {
  position: absolute; top: -4px; right: -4px;
  width: 8px; height: 8px; border-radius: 50%;
  background: #5ab82e;
  border: 1.5px solid #0d1b3e;
}
.cons-tipo-badge {
  display: inline-flex; align-items: center;
  padding: 2px 8px; border-radius: 5px;
  font-size: 0.62rem; font-weight: 700; letter-spacing: 0.04em;
  text-transform: uppercase; white-space: nowrap; flex-shrink: 0;
  margin-right: 6px;
}
.cons-tipo-badge--constituicao {
  background: rgba(96,165,250,0.15); border: 1px solid rgba(96,165,250,0.3);
  color: #60a5fa;
}
.cons-tipo-badge--baixa {
  background: rgba(251,191,36,0.15); border: 1px solid rgba(251,191,36,0.3);
  color: #fbbf24;
}
.cons-editar-btn {
  display: flex; align-items: center; gap: 5px;
  padding: 5px 12px; border-radius: 8px;
  background: rgba(167,139,250,0.1); border: 1px solid rgba(167,139,250,0.2);
  color: rgba(167,139,250,0.85); font-size: 0.72rem; font-weight: 600;
  cursor: pointer; transition: all 0.15s; white-space: nowrap;
}
.cons-editar-btn:hover {
  background: rgba(167,139,250,0.2); border-color: rgba(167,139,250,0.5);
  color: #a78bfa;
}
.cons-excluir-btn {
  display: flex; align-items: center; justify-content: center;
  width: 30px; height: 30px; border-radius: 7px;
  background: transparent; border: 1px solid rgba(239,68,68,0.25);
  color: rgba(239,68,68,0.5); cursor: pointer; transition: all 0.15s;
  flex-shrink: 0;
}
.cons-excluir-btn:hover {
  background: rgba(239,68,68,0.12); border-color: rgba(239,68,68,0.5);
  color: #ef4444;
}

/* ── Dialog E-mail ── */
.resumo-proc-dialog {
  width: 560px; max-width: 96vw; max-height: 85vh;
  background: #0f1e3a; border-radius: 18px;
  border: 1px solid rgba(255,255,255,0.08);
  box-shadow: 0 24px 60px rgba(0,0,0,0.55);
  display: flex; flex-direction: column; overflow: hidden;
}
.resumo-proc-header {
  display: flex; align-items: flex-start; justify-content: space-between;
  gap: 12px; padding: 20px 20px 16px;
  border-bottom: 1px solid rgba(255,255,255,0.07);
}
.resumo-proc-title { font-size: 1rem; font-weight: 700; color: #fff; }
.resumo-proc-sub { font-size: 0.75rem; color: rgba(255,255,255,0.4); margin-top: 2px; }
.resumo-proc-close {
  background: none; border: none; color: rgba(255,255,255,0.4);
  cursor: pointer; padding: 2px; transition: color 0.2s; flex-shrink: 0;
}
.resumo-proc-close:hover { color: #fff; }
.resumo-proc-body { overflow-y: auto; padding: 16px 20px 20px; display: flex; flex-direction: column; gap: 18px; }
.resumo-proc-section { display: flex; flex-direction: column; gap: 8px; }
.resumo-proc-section-title {
  display: flex; align-items: center; gap: 6px;
  font-size: 0.7rem; font-weight: 700; text-transform: uppercase;
  letter-spacing: 0.06em; color: rgba(255,255,255,0.35);
}
.resumo-proc-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
.resumo-proc-field {
  background: rgba(255,255,255,0.04); border-radius: 8px;
  padding: 8px 12px; display: flex; flex-direction: column; gap: 2px;
}
.resumo-proc-label { font-size: 0.68rem; color: rgba(255,255,255,0.35); text-transform: uppercase; letter-spacing: 0.04em; }
.resumo-proc-valor { font-size: 0.85rem; color: rgba(255,255,255,0.85); font-weight: 500; word-break: break-word; }
.resumo-proc-empty { text-align: center; padding: 32px 0; color: rgba(255,255,255,0.3); font-size: 0.85rem; display: flex; flex-direction: column; align-items: center; gap: 8px; }
.prazo-card--clicavel { cursor: pointer; }
.prazo-card--clicavel:hover { border-color: rgba(255,255,255,0.15); }

.resumo-proc-btn {
  display: flex; align-items: center; gap: 5px;
  padding: 6px 12px; border-radius: 8px;
  font-size: 0.78rem; font-weight: 600; cursor: pointer;
  border: 1px solid transparent; transition: all 0.15s; font-family: inherit;
}
.resumo-proc-btn--edit {
  background: rgba(255,255,255,0.05); border-color: rgba(255,255,255,0.12);
  color: rgba(255,255,255,0.55);
}
.resumo-proc-btn--edit:hover { background: rgba(255,255,255,0.09); color: rgba(255,255,255,0.9); }
.resumo-proc-btn--save {
  background: rgba(90,184,46,0.14); border-color: rgba(90,184,46,0.4); color: #5ab82e;
}
.resumo-proc-btn--save:hover { background: rgba(90,184,46,0.24); }
.resumo-proc-btn--cancel {
  background: transparent; border-color: rgba(255,255,255,0.1); color: rgba(255,255,255,0.4);
}
.resumo-proc-btn--cancel:hover { background: rgba(255,255,255,0.05); color: rgba(255,255,255,0.7); }

.resumo-proc-edit-input {
  background: rgba(255,255,255,0.06); border: 1px solid rgba(255,255,255,0.12);
  border-radius: 6px; color: rgba(255,255,255,0.9); font-size: 0.85rem; font-weight: 500;
  padding: 5px 8px; width: 100%; outline: none; transition: border-color 0.15s; font-family: inherit;
}
.resumo-proc-edit-input:focus { border-color: rgba(90,184,46,0.5); background: rgba(255,255,255,0.09); }
.resumo-proc-edit-textarea { resize: vertical; min-height: 72px; }
.resumo-proc-footer {
  display: flex; gap: 8px; justify-content: flex-end;
  padding: 12px 20px 16px; border-top: 1px solid rgba(255,255,255,0.07);
  flex-shrink: 0;
}

.email-dialog {
  width: 480px; max-width: 96vw;
  background: #0f1e3a; border-radius: 18px;
  border: 1px solid rgba(255,255,255,0.08);
  box-shadow: 0 24px 60px rgba(0,0,0,0.55);
  overflow: hidden;
}
.email-dialog-header {
  display: flex; align-items: center; gap: 8px;
  padding: 16px 18px 12px;
  border-bottom: 1px solid rgba(255,255,255,0.07);
}
.email-dialog-title { color: #fff; font-size: 0.95rem; font-weight: 700; }
.email-dialog-sub   { color: rgba(255,255,255,0.4); font-size: 0.8rem; }
.email-tabs {
  display: flex; gap: 0;
  border-bottom: 1px solid rgba(255,255,255,0.07);
}
.email-tab {
  flex: 1; display: flex; align-items: center; justify-content: center; gap: 6px;
  padding: 10px; background: none; border: none; cursor: pointer;
  color: rgba(255,255,255,0.4); font-size: 0.78rem; font-weight: 600;
  transition: all 0.15s; font-family: inherit;
}
.email-tab:hover { color: rgba(255,255,255,0.7); background: rgba(255,255,255,0.04); }
.email-tab--active { color: #60a5fa; border-bottom: 2px solid #60a5fa; }
.email-form { padding: 16px 18px; display: flex; flex-direction: column; gap: 12px; }
.email-field { display: flex; flex-direction: column; gap: 5px; }
.email-field--half { flex: 1; }
.email-label { color: rgba(255,255,255,0.55); font-size: 0.75rem; font-weight: 600; }
.email-destinatarios {
  display: flex; flex-wrap: wrap; gap: 6px;
  background: rgba(255,255,255,0.04); border: 1.5px solid rgba(255,255,255,0.1);
  border-radius: 9px; padding: 8px 10px;
}
.email-dest-chip {
  font-size: 0.72rem; font-weight: 600;
  color: rgba(255,255,255,0.65);
  background: rgba(96,165,250,0.1); border: 1px solid rgba(96,165,250,0.2);
  border-radius: 20px; padding: 2px 8px;
  white-space: nowrap;
  display: inline-flex; align-items: center; gap: 4px;
}
.email-dest-del {
  display: inline-flex; align-items: center; justify-content: center;
  background: none; border: none; cursor: pointer; padding: 0;
  color: rgba(255,255,255,0.45); border-radius: 50%;
  transition: color 0.15s;
}
.email-dest-del:hover { color: #f87171; }
.email-dest-input {
  flex: 1; min-width: 140px;
  background: none; border: none; outline: none;
  color: #fff; font-size: 0.75rem; font-family: inherit;
  padding: 2px 4px;
}
.email-dest-input::placeholder { color: rgba(255,255,255,0.3); }
.email-input {
  background: rgba(255,255,255,0.05); border: 1.5px solid rgba(255,255,255,0.1);
  border-radius: 9px; padding: 9px 12px; color: #fff; font-size: 0.85rem;
  font-family: inherit; outline: none; transition: border-color 0.15s;
  color-scheme: dark;
}
.email-input:focus { border-color: #3b82f6; }
.email-textarea {
  background: rgba(255,255,255,0.05); border: 1.5px solid rgba(255,255,255,0.1);
  border-radius: 9px; padding: 9px 12px; color: #fff; font-size: 0.85rem;
  font-family: inherit; outline: none; resize: vertical; min-height: 90px;
  transition: border-color 0.15s;
}
.email-textarea:focus { border-color: #3b82f6; }
.email-schedule-row { display: flex; gap: 10px; }
.email-agendados { margin-top: 4px; padding: 10px 12px; background: rgba(255,255,255,0.04); border-radius: 9px; }
.email-agendados-title { color: rgba(255,255,255,0.4); font-size: 0.7rem; font-weight: 700; margin-bottom: 6px; text-transform: uppercase; letter-spacing: 0.04em; }
.email-ag-item { display: flex; align-items: center; gap: 8px; padding: 4px 0; }
.email-ag-info { flex: 1; display: flex; flex-direction: column; gap: 1px; }
.email-ag-para { color: rgba(255,255,255,0.75); font-size: 0.78rem; }
.email-ag-data { color: rgba(255,255,255,0.35); font-size: 0.7rem; }
.email-ag-erro { color: #f87171; font-size: 0.7rem; display: flex; align-items: center; gap: 4px; margin-top: 2px; }
.email-ag-del { background: none; border: none; cursor: pointer; color: rgba(239,68,68,0.5); display: flex; align-items: center; padding: 2px; }
.email-ag-del:hover { color: #ef4444; }
.email-dialog-footer {
  display: flex; align-items: center; justify-content: flex-end; gap: 10px;
  padding: 12px 18px 16px;
  border-top: 1px solid rgba(255,255,255,0.07);
}
.email-cancel-btn {
  background: none; border: none; cursor: pointer; color: rgba(255,255,255,0.4);
  font-size: 0.82rem; font-family: inherit; padding: 6px 12px; border-radius: 8px;
  transition: color 0.15s;
}
.email-cancel-btn:hover { color: rgba(255,255,255,0.75); }
.email-send-btn {
  display: flex; align-items: center; gap: 6px;
  background: linear-gradient(135deg, #1a3fa0, #2563eb); border: none;
  color: #fff; font-size: 0.82rem; font-weight: 700; font-family: inherit;
  padding: 8px 18px; border-radius: 9px; cursor: pointer;
  transition: box-shadow 0.2s; box-shadow: 0 4px 12px rgba(37,99,235,0.35);
}
.email-send-btn:hover:not(:disabled) { box-shadow: 0 6px 18px rgba(37,99,235,0.5); }
.email-send-btn:disabled { opacity: 0.6; cursor: not-allowed; }

/* ── Dialog Documentos ── */
.docs-dialog {
  background: #1a2035; border-radius: 16px;
  padding: 24px; min-width: 480px; max-width: 620px; width: 100%;
  box-shadow: 0 20px 60px rgba(0,0,0,0.6);
}
.docs-dialog-header {
  display: flex; align-items: center; gap: 12px; margin-bottom: 20px;
  padding-bottom: 16px; border-bottom: 1px solid rgba(255,255,255,0.06);
}
.docs-dialog-empresa { font-size: 1rem; font-weight: 700; color: #fff; }
.docs-dialog-sub { font-size: 0.75rem; color: rgba(255,255,255,0.4); margin-top: 2px; }
.docs-dialog-titulo { flex: 1; }
.docs-empty {
  display: flex; flex-direction: column; align-items: center; gap: 10px;
  padding: 40px 0; color: rgba(255,255,255,0.3); font-size: 0.85rem; text-align: center;
}
.docs-empty p { margin: 0; }
.docs-cats { display: flex; flex-direction: column; gap: 16px; }
.docs-cat-label {
  font-size: 0.68rem; font-weight: 700; letter-spacing: 0.06em;
  color: rgba(255,255,255,0.3); text-transform: uppercase; margin-bottom: 8px;
}
.docs-cat-files { display: flex; flex-direction: column; gap: 6px; }
.docs-file {
  display: flex; align-items: center; gap: 12px;
  padding: 10px 12px; border-radius: 10px;
  background: rgba(255,255,255,0.04); border: 1px solid rgba(255,255,255,0.06);
}
.docs-file-icon { color: rgba(255,255,255,0.4); flex-shrink: 0; }
.docs-file-info { flex: 1; min-width: 0; }
.docs-file-nome { font-size: 0.82rem; color: #fff; font-weight: 500; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.docs-file-meta {
  display: flex; flex-wrap: wrap; align-items: center; gap: 4px;
  font-size: 0.7rem; color: rgba(255,255,255,0.3); margin-top: 2px;
}
.docs-file-data { color: rgba(255,255,255,0.35); }
.docs-file-acoes { display: flex; gap: 6px; flex-shrink: 0; }
.docs-btn-ver, .docs-btn-baixar, .docs-btn-del {
  display: flex; align-items: center; justify-content: center;
  width: 30px; height: 30px; border-radius: 8px;
  background: rgba(255,255,255,0.06); border: 1px solid rgba(255,255,255,0.08);
  color: rgba(255,255,255,0.5); cursor: pointer; transition: all 0.15s;
}
.docs-btn-ver:hover { background: rgba(99,179,237,0.15); border-color: rgba(99,179,237,0.3); color: #63b3ed; }
.docs-btn-baixar:hover { background: rgba(90,184,46,0.15); border-color: rgba(90,184,46,0.3); color: #5ab82e; }
.docs-btn-del:hover { background: rgba(239,68,68,0.15); border-color: rgba(239,68,68,0.3); color: #ef4444; }

.docs-btn-importar {
  display: flex; align-items: center; gap: 6px;
  padding: 6px 14px; border-radius: 8px; font-size: 0.78rem; font-weight: 600;
  background: rgba(90,184,46,0.15); border: 1px solid rgba(90,184,46,0.3);
  color: #5ab82e; cursor: pointer; transition: all 0.15s; white-space: nowrap;
}
.docs-btn-importar:hover:not(:disabled) { background: rgba(90,184,46,0.25); border-color: rgba(90,184,46,0.5); }
.docs-btn-importar:disabled { opacity: 0.5; cursor: not-allowed; }

.docs-dialog { position: relative; }
.docs-dialog--dragover { outline: 2px dashed rgba(90,184,46,0.6); outline-offset: -3px; }
.docs-drop-overlay {
  position: absolute; inset: 0; z-index: 10; border-radius: 16px;
  background: rgba(90,184,46,0.1); backdrop-filter: blur(2px);
  display: flex; flex-direction: column; align-items: center; justify-content: center;
  gap: 10px; color: #5ab82e; font-size: 1.1rem; font-weight: 700;
  pointer-events: none;
}
.docs-dropzone {
  display: flex; align-items: center; justify-content: center; gap: 8px;
  margin-top: 14px; padding: 12px; border-radius: 10px; cursor: pointer;
  border: 1.5px dashed rgba(255,255,255,0.1); color: rgba(255,255,255,0.3);
  font-size: 0.78rem; transition: all 0.15s;
}
.docs-dropzone:hover { border-color: rgba(90,184,46,0.4); color: rgba(90,184,46,0.7); background: rgba(90,184,46,0.05); }

.cons-card-left { display: flex; align-items: center; gap: 14px; flex: 1; min-width: 0; }
.cons-status-dot {
  width: 10px; height: 10px; border-radius: 50%; flex-shrink: 0;
}
.cons-dot--concluido   { background: #22c55e; box-shadow: 0 0 6px rgba(34,197,94,0.6); }
.cons-dot--andamento   { background: #fbbf24; box-shadow: 0 0 6px rgba(251,191,36,0.5); }
.cons-dot--nao_iniciado { background: rgba(255,255,255,0.2); }

.cons-info { min-width: 0; }
.cons-empresa {
  font-size: 0.92rem; font-weight: 700; color: white;
  white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
  margin-bottom: 4px; display: flex; align-items: center; gap: 8px;
}
.cons-empresa-proto {
  font-size: 0.72rem; font-weight: 600;
  color: rgba(255,255,255,0.35);
  letter-spacing: 0.02em; flex-shrink: 0;
}
.cons-copiar-btn {
  display: flex; align-items: center; justify-content: center;
  width: 20px; height: 20px; border-radius: 5px; flex-shrink: 0;
  background: transparent; border: none;
  color: rgba(255,255,255,0.25); cursor: pointer;
  transition: color 0.15s, background 0.15s;
}
.cons-copiar-btn:hover { color: rgba(255,255,255,0.7); background: rgba(255,255,255,0.08); }
.cons-meta { display: flex; align-items: center; gap: 14px; flex-wrap: wrap; }
.cons-meta-item {
  display: flex; align-items: center; gap: 4px;
  font-size: 0.75rem; color: rgba(255,255,255,0.45);
}
.cons-data { color: rgba(255,255,255,0.3); }

.cons-card-right { display: flex; align-items: center; gap: 14px; flex-shrink: 0; }
.cons-pct-wrap { position: relative; width: 44px; height: 44px; }
.cons-ring { width: 44px; height: 44px; transform: rotate(-90deg); }
.cons-ring-bg  { fill: none; stroke: rgba(255,255,255,0.08); stroke-width: 3.8; }
.cons-ring-fill { fill: none; stroke-width: 3.8; stroke-linecap: round; transition: stroke-dasharray 0.4s; }
.cons-ring--concluido   { stroke: #22c55e; }
.cons-ring--andamento   { stroke: #fbbf24; }
.cons-ring--nao_iniciado { stroke: rgba(255,255,255,0.2); }
.cons-pct-num {
  position: absolute; inset: 0;
  display: flex; align-items: center; justify-content: center;
  font-size: 0.62rem; font-weight: 700; color: white;
}
.cons-badge-wrap { display: flex; flex-direction: column; align-items: flex-end; gap: 4px; }
.cons-badge {
  padding: 4px 10px; border-radius: 20px;
  font-size: 0.72rem; font-weight: 700; letter-spacing: 0.03em;
}
.cons-carimbo {
  border: 1px solid rgba(34,197,94,0.35);
  border-radius: 6px;
  padding: 5px 10px;
  background: rgba(34,197,94,0.06);
  display: flex; flex-direction: column; align-items: center; gap: 2px;
}
.cons-carimbo-nome {
  display: flex; align-items: center; gap: 4px;
  font-size: 0.68rem; font-weight: 700; color: #86efac;
  white-space: nowrap; letter-spacing: 0.02em;
}
.cons-carimbo-data {
  font-size: 0.6rem; color: rgba(134,239,172,0.6);
  white-space: nowrap; letter-spacing: 0.01em;
}
.cons-badge--concluido   { background: rgba(34,197,94,0.15);  color: #86efac; }
.cons-badge--andamento   { background: rgba(251,191,36,0.15); color: #fde68a; }
.cons-badge--nao_iniciado { background: rgba(255,255,255,0.06); color: rgba(255,255,255,0.4); }

.cons-empty {
  display: flex; flex-direction: column; align-items: center;
  gap: 12px; padding: 60px 0;
  color: rgba(255,255,255,0.25); font-size: 0.88rem;
}

/* ══ LIXEIRA ══ */
.lixeira-section {
  margin-top: 20px;
  border-top: 1px solid rgba(255,255,255,0.06);
  padding-top: 8px;
}
.lixeira-toggle {
  display: inline-flex; align-items: center; gap: 7px;
  background: transparent; border: 1px solid rgba(239,68,68,0.18);
  border-radius: 8px; cursor: pointer;
  color: rgba(255,255,255,0.35); font-size: 0.82rem; padding: 6px 14px;
  transition: all 0.15s;
}
.lixeira-toggle:hover { color: rgba(239,68,68,0.8); border-color: rgba(239,68,68,0.35); background: rgba(239,68,68,0.06); }
.lixeira-count {
  display: inline-flex; align-items: center; justify-content: center;
  background: rgba(239,68,68,0.15); color: rgba(239,68,68,0.8);
  border-radius: 10px; min-width: 18px; height: 18px; padding: 0 5px;
  font-size: 0.75rem; font-weight: 600;
}
/* Modal overlay */
.lixeira-overlay {
  position: fixed; inset: 0; z-index: 9100;
  background: rgba(0,0,0,0.55); backdrop-filter: blur(4px);
  display: flex; align-items: center; justify-content: center; padding: 24px;
}
.lixeira-modal {
  background: #0f1b35; border: 1px solid rgba(255,255,255,0.1);
  border-radius: 16px; width: 100%; max-width: 620px;
  max-height: 80vh; display: flex; flex-direction: column;
  box-shadow: 0 24px 60px rgba(0,0,0,0.5);
}
.lixeira-modal-header {
  display: flex; align-items: center; justify-content: space-between;
  padding: 18px 20px 14px; border-bottom: 1px solid rgba(255,255,255,0.07);
  flex-shrink: 0;
}
.lixeira-modal-title {
  display: flex; align-items: center; gap: 8px;
  font-size: 1rem; font-weight: 600; color: rgba(255,255,255,0.85);
}
.lixeira-fechar-btn {
  display: flex; align-items: center; justify-content: center;
  width: 32px; height: 32px; border-radius: 8px;
  background: rgba(255,255,255,0.05); border: 1px solid rgba(255,255,255,0.08);
  color: rgba(255,255,255,0.4); cursor: pointer; transition: all 0.15s;
}
.lixeira-fechar-btn:hover { background: rgba(255,255,255,0.1); color: rgba(255,255,255,0.8); }
.lixeira-modal-body {
  overflow-y: auto; padding: 16px 20px; flex: 1;
}
.lixeira-empty {
  display: flex; flex-direction: column; align-items: center; gap: 10px;
  padding: 40px 0; color: rgba(255,255,255,0.2); font-size: 0.88rem;
}
.lixeira-esvaziar-btn {
  display: flex; align-items: center; gap: 4px;
  background: transparent; border: 1px solid rgba(239,68,68,0.25);
  color: rgba(239,68,68,0.6); border-radius: 7px;
  padding: 5px 12px; font-size: 0.78rem; cursor: pointer; transition: all 0.15s;
}
.lixeira-esvaziar-btn:hover { background: rgba(239,68,68,0.1); color: rgba(239,68,68,0.9); }
.lixeira-row {
  display: flex; align-items: center; justify-content: space-between;
  padding: 11px 12px; border-radius: 10px; margin-bottom: 6px;
  background: rgba(239,68,68,0.04); border: 1px solid rgba(239,68,68,0.09);
  gap: 12px;
}
.lixeira-row-info { display: flex; flex-direction: column; gap: 3px; min-width: 0; }
.lixeira-nome { font-size: 0.88rem; color: rgba(255,255,255,0.65); font-weight: 500; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.lixeira-data { font-size: 0.74rem; color: rgba(255,255,255,0.25); }
.lixeira-row-actions { display: flex; align-items: center; gap: 6px; flex-shrink: 0; }
.lixeira-restaurar-btn {
  display: flex; align-items: center; gap: 5px;
  background: rgba(34,197,94,0.08); border: 1px solid rgba(34,197,94,0.2);
  color: rgba(34,197,94,0.8); border-radius: 8px;
  padding: 6px 14px; font-size: 0.8rem; cursor: pointer; transition: all 0.15s; white-space: nowrap;
}
.lixeira-restaurar-btn:hover { background: rgba(34,197,94,0.15); color: #86efac; }
.lixeira-del-btn {
  display: flex; align-items: center; justify-content: center;
  width: 32px; height: 32px; border-radius: 8px;
  background: transparent; border: 1px solid rgba(239,68,68,0.2);
  color: rgba(239,68,68,0.45); cursor: pointer; transition: all 0.15s; flex-shrink: 0;
}
.lixeira-del-btn:hover { background: rgba(239,68,68,0.12); color: #f87171; border-color: rgba(239,68,68,0.4); }
/* Transição do modal */
.lx-fade-enter-active, .lx-fade-leave-active { transition: opacity 0.2s, transform 0.2s; }
.lx-fade-enter-from, .lx-fade-leave-to { opacity: 0; }
.lx-fade-enter-from .lixeira-modal, .lx-fade-leave-to .lixeira-modal { transform: scale(0.95); }

/* ══ HISTÓRICO DE CONCLUSÕES ══ */
.hist-wrap {
  margin-top: 16px;
  border: 1px solid rgba(255,255,255,0.08);
  border-radius: 12px; overflow: hidden;
}
.hist-header {
  display: flex; align-items: center; justify-content: space-between;
  padding: 10px 14px; cursor: pointer; user-select: none;
  background: rgba(255,255,255,0.04);
  transition: background 0.15s;
}
.hist-header:hover { background: rgba(255,255,255,0.07); }
.hist-header-left { display: flex; align-items: center; gap: 8px; font-size: 0.82rem; font-weight: 700; color: rgba(255,255,255,0.6); }
.hist-badge {
  background: rgba(90,184,46,0.2); color: #5ab82e;
  font-size: 0.7rem; font-weight: 700;
  padding: 1px 7px; border-radius: 10px;
}
.hist-list { display: flex; flex-direction: column; }
.hist-item {
  display: flex; align-items: flex-start; justify-content: space-between; gap: 12px;
  padding: 10px 14px;
  border-top: 1px solid rgba(255,255,255,0.05);
  transition: background 0.15s;
}
.hist-item:hover { background: rgba(255,255,255,0.03); }
.hist-item-main { display: flex; flex-direction: column; gap: 4px; flex: 1; min-width: 0; }
.hist-empresa { font-size: 0.86rem; font-weight: 700; color: white; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.hist-meta { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; }
.hist-protocolo, .hist-local {
  display: flex; align-items: center; gap: 3px;
  font-size: 0.74rem; color: rgba(255,255,255,0.45);
}
.hist-protocolo { color: rgba(90,184,46,0.7); }
.hist-item-right { display: flex; align-items: center; gap: 8px; flex-shrink: 0; }
.hist-data { font-size: 0.72rem; color: rgba(255,255,255,0.3); white-space: nowrap; }
.hist-del-btn {
  width: 18px; height: 18px; border-radius: 4px;
  display: flex; align-items: center; justify-content: center;
  background: none; border: none; color: rgba(255,255,255,0.2);
  cursor: pointer; transition: color 0.15s;
}
.hist-del-btn:hover { color: #ef4444; }

/* ══ BOTÃO CONCLUIR GUIA ══ */
.et-concluir-wrap {
  display: flex; justify-content: center; align-items: center;
  gap: 14px; flex-wrap: wrap;
  padding: 32px 0 16px;
}
.et-concluir-btn {
  display: flex; align-items: center; gap: 10px;
  padding: 14px 36px; border-radius: 14px;
  background: linear-gradient(135deg, #5ab82e, #3d8a1e);
  border: none; color: white; font-size: 1rem; font-weight: 700;
  font-family: inherit; letter-spacing: 0.04em; cursor: pointer;
  box-shadow: 0 4px 20px rgba(90,184,46,0.35);
  transition: opacity 0.2s, transform 0.15s;
}
.et-concluir-btn:hover:not(:disabled) { opacity: 0.9; transform: translateY(-2px); }
.et-concluir-btn:disabled { opacity: 0.5; cursor: not-allowed; }
.et-concluir-btn--depois {
  display: flex; align-items: center; gap: 10px;
  padding: 14px 28px; border-radius: 14px;
  background: transparent;
  border: 2px solid rgba(255,255,255,0.2); color: rgba(255,255,255,0.7);
  font-size: 1rem; font-weight: 600;
  font-family: inherit; letter-spacing: 0.04em; cursor: pointer;
  transition: border-color 0.2s, color 0.2s, transform 0.15s;
}
.et-concluir-btn--depois:hover:not(:disabled) { border-color: rgba(255,255,255,0.5); color: #fff; transform: translateY(-2px); }
.et-concluir-btn--depois:disabled { opacity: 0.4; cursor: not-allowed; }
.et-concluir-btn--relatorio {
  display: flex; align-items: center; gap: 10px;
  padding: 14px 28px; border-radius: 14px;
  background: rgba(59,130,246,0.15);
  border: 2px solid rgba(59,130,246,0.5); color: #93c5fd;
  font-size: 1rem; font-weight: 600;
  font-family: inherit; letter-spacing: 0.04em; cursor: pointer;
  transition: all 0.2s;
}
.et-concluir-btn--relatorio:hover:not(:disabled) { background: rgba(59,130,246,0.25); border-color: #93c5fd; color: #fff; transform: translateY(-2px); }
.et-concluir-btn--relatorio:disabled { opacity: 0.4; cursor: not-allowed; }

/* ══ ARQUIVAMENTO DE INFORMAÇÕES — dropdown com upload ══ */
.et-arquiv {
  display: flex;
  flex-direction: column;
  gap: 5px;
  margin-top: 4px;
}
.et-arquiv-lista-toggle {
  display: flex;
  align-items: center;
  gap: 7px;
  width: 100%;
  padding: 8px 12px;
  border-radius: 8px;
  border: 1px solid rgba(255,255,255,0.1);
  background: rgba(255,255,255,0.04);
  color: rgba(255,255,255,0.6);
  font-family: inherit;
  font-size: 0.78rem;
  font-weight: 700;
  cursor: pointer;
  transition: background 0.15s, border-color 0.15s, color 0.15s;
  text-align: left;
}
.et-arquiv-lista-toggle:hover {
  background: rgba(255,255,255,0.08);
  border-color: rgba(255,255,255,0.18);
  color: white;
}
.et-arquiv-item {
  border-radius: 9px;
  border: 1px solid rgba(255,255,255,0.08);
  overflow: hidden;
  transition: border-color 0.15s;
}
.et-arquiv-item--hasfiles {
  border-color: rgba(90,184,46,0.3);
}
.et-arquiv-head {
  display: flex;
  align-items: center;
  gap: 9px;
  padding: 9px 12px;
  background: rgba(255,255,255,0.03);
}
.et-arquiv-toggle-btn {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 4px 10px;
  border-radius: 7px;
  font-family: inherit;
  font-size: 0.7rem;
  font-weight: 700;
  letter-spacing: 0.05em;
  cursor: pointer;
  background: rgba(255,255,255,0.06);
  border: 1px solid rgba(255,255,255,0.12);
  color: rgba(255,255,255,0.55);
  transition: background 0.15s, border-color 0.15s, color 0.15s;
  white-space: nowrap;
}
.et-arquiv-toggle-btn:hover {
  background: rgba(255,255,255,0.12);
  color: white;
}
.et-arquiv-toggle-btn--open {
  background: rgba(59,130,246,0.15);
  border-color: rgba(59,130,246,0.35);
  color: #60a5fa;
}
.et-arquiv-dot {
  width: 7px; height: 7px;
  border-radius: 50%;
  background: rgba(255,255,255,0.18);
  flex-shrink: 0;
  transition: background 0.2s, box-shadow 0.2s;
}
.et-arquiv-dot--done {
  background: #5ab82e;
  box-shadow: 0 0 6px rgba(90,184,46,0.55);
}
.et-arquiv-label {
  flex: 1;
  font-size: 0.75rem;
  font-weight: 700;
  color: rgba(255,255,255,0.7);
  letter-spacing: 0.04em;
}
.et-arquiv-badge {
  font-size: 0.62rem;
  font-weight: 800;
  background: #5ab82e;
  color: #fff;
  border-radius: 10px;
  padding: 1px 7px;
}
.et-arquiv-body {
  padding: 10px 12px;
  background: rgba(0,0,0,0.18);
}
.et-arquiv-upload-btn {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  margin-top: 8px;
  padding: 5px 14px;
  border-radius: 7px;
  font-family: inherit;
  font-size: 0.72rem;
  font-weight: 700;
  background: rgba(59,130,246,0.12);
  border: 1px solid rgba(59,130,246,0.28);
  color: #60a5fa;
  cursor: pointer;
  transition: background 0.15s;
}
.et-arquiv-upload-btn:hover { background: rgba(59,130,246,0.22); }
.et-arquiv-upload-btn--disabled { opacity: 0.4; cursor: not-allowed; }

.et-arquiv-outros-row {
  display: flex;
  gap: 8px;
  margin-top: 8px;
  align-items: center;
}
.et-arquiv-outros-input {
  flex: 1;
  background: rgba(255,255,255,0.05);
  border: 1px solid rgba(255,255,255,0.12);
  border-radius: 7px;
  padding: 6px 10px;
  font-size: 0.75rem;
  font-family: inherit;
  color: white;
  outline: none;
  transition: border-color 0.15s;
}
.et-arquiv-outros-input::placeholder { color: rgba(255,255,255,0.3); }
.et-arquiv-outros-input:focus { border-color: rgba(59,130,246,0.5); }

/* ══ EMAILS DA BAIXA ══ */
.et-emails {
  margin-top: 10px;
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.et-email-item {
  display: flex;
  align-items: center;
  gap: 9px;
  padding: 8px 10px;
  border-radius: 8px;
  background: rgba(59,130,246,0.07);
  border: 1px solid rgba(59,130,246,0.18);
}
.et-email-icon { color: #60a5fa; flex-shrink: 0; }
.et-email-info {
  display: flex;
  flex-direction: column;
  gap: 1px;
  flex: 1;
  min-width: 0;
}
.et-email-nome {
  font-size: 0.72rem;
  font-weight: 700;
  color: rgba(255,255,255,0.75);
}
.et-email-addr {
  font-size: 0.68rem;
  color: #60a5fa;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.et-email-copy {
  background: rgba(59,130,246,0.15);
  border: 1px solid rgba(59,130,246,0.25);
  border-radius: 6px;
  color: #60a5fa;
  padding: 4px 6px;
  cursor: pointer;
  flex-shrink: 0;
  transition: background 0.15s;
}
.et-email-copy:hover { background: rgba(59,130,246,0.28); }

/* ══ SUB-ITENS: ATIVAR NO ESTADO ══ */
.et-estado-subs {
  margin-top: 10px;
  border: 1px solid rgba(255,255,255,0.08);
  border-radius: 10px; overflow: hidden;
}
.et-sub-titulo {
  display: flex; align-items: center; gap: 6px;
  padding: 7px 12px;
  background: rgba(255,255,255,0.04);
  font-size: 0.72rem; font-weight: 700; letter-spacing: 0.04em;
  color: rgba(255,255,255,0.45); text-transform: uppercase;
  border-bottom: 1px solid rgba(255,255,255,0.06);
}
.et-sub-item {
  padding: 8px 12px;
  border-bottom: 1px solid rgba(255,255,255,0.05);
  display: flex; flex-direction: column; gap: 6px;
}
.et-sub-item:last-child { border-bottom: none; }
.et-sub-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
.et-sub-label { font-size: 0.78rem; font-weight: 600; color: rgba(255,255,255,0.7); flex: 1; }
.et-sub-acoes { display: flex; align-items: center; gap: 5px; flex-shrink: 0; }
.et-sub-btn {
  padding: 3px 8px; border-radius: 6px; font-size: 0.7rem; font-weight: 700;
  font-family: inherit; cursor: pointer; border: 1px solid rgba(255,255,255,0.1);
  background: rgba(255,255,255,0.04); color: rgba(255,255,255,0.4);
  transition: background 0.15s, color 0.15s, border-color 0.15s;
}
.et-sub-sim.et-sub-btn--ativo     { background: rgba(34,197,94,0.18); border-color: rgba(34,197,94,0.5); color: #86efac; }
.et-sub-nao.et-sub-btn--ativo-nao { background: rgba(239,68,68,0.18); border-color: rgba(239,68,68,0.5); color: #fca5a5; }
.et-sub-arq { display: flex; align-items: center; gap: 3px; }
.et-sub-arq:hover { background: rgba(90,184,46,0.12); border-color: rgba(90,184,46,0.3); color: #5ab82e; }
.et-sub-files { display: flex; flex-direction: column; gap: 3px; padding-left: 4px; }
.et-sub-file {
  display: flex; align-items: center; gap: 6px;
  padding: 3px 6px; border-radius: 5px;
  background: rgba(255,255,255,0.03);
}
.et-sub-file-nome {
  flex: 1; min-width: 0; font-size: 0.74rem; color: rgba(255,255,255,0.75);
  white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
  cursor: pointer;
}
.et-sub-file-nome:hover { color: #5ab82e; text-decoration: underline; }
.et-sub-proto { margin-top: 2px; font-size: 0.78rem; }

/* ══ BAIXA: lista de documentos ══ */
.bx-docs-lista { display: flex; flex-direction: column; gap: 5px; margin-top: 4px; }
.bx-doc-item {
  display: flex; align-items: center; justify-content: space-between; gap: 8px;
  padding: 5px 8px; border-radius: 7px;
  background: rgba(255,255,255,0.04);
  border: 1px solid rgba(255,255,255,0.06);
}
.bx-doc-nome { font-size: 0.78rem; color: rgba(255,255,255,0.75); flex: 1; }
.bx-doc-btns { display: flex; gap: 4px; flex-shrink: 0; }
.bx-doc-btn {
  width: 24px; height: 24px; border-radius: 6px;
  display: flex; align-items: center; justify-content: center;
  background: rgba(255,255,255,0.04); border: 1px solid rgba(255,255,255,0.1);
  color: rgba(255,255,255,0.35); cursor: pointer; transition: background 0.15s, color 0.15s;
}
.bx-doc-btn--ok.et-st-active  { background: rgba(34,197,94,0.18); border-color: rgba(34,197,94,0.5); color: #86efac; }
.bx-doc-btn--falta.et-st-active { background: rgba(239,68,68,0.18); border-color: rgba(239,68,68,0.5); color: #fca5a5; }

/* ══ PAINEL DE NOTIFICAÇÕES ══ */
.notif-panel {
  background: linear-gradient(160deg, #0d1f3c, #0f2550);
  border: 1px solid rgba(255,255,255,0.1);
  border-radius: 14px;
  width: 320px;
  overflow: hidden;
}
.notif-panel-head {
  display: flex; align-items: center; justify-content: space-between;
  padding: 14px 16px 10px;
  border-bottom: 1px solid rgba(255,255,255,0.07);
}
.notif-panel-title {
  color: white; font-size: 0.9rem; font-weight: 800;
}
.notif-ativar-btn {
  font-size: 0.72rem; font-weight: 700; padding: 4px 10px; border-radius: 20px;
  background: rgba(90,184,46,0.15); border: 1px solid rgba(90,184,46,0.4);
  color: #5ab82e; cursor: pointer; font-family: inherit;
  transition: background 0.2s;
}
.notif-ativar-btn:hover { background: rgba(90,184,46,0.25); }

.notif-empty {
  display: flex; flex-direction: column; align-items: center; gap: 6px;
  padding: 28px 16px;
  color: rgba(255,255,255,0.4); font-size: 0.82rem;
}

.notif-list { max-height: 320px; overflow-y: auto; }
.notif-item {
  display: flex; align-items: center; gap: 10px;
  padding: 10px 16px; cursor: pointer;
  border-bottom: 1px solid rgba(255,255,255,0.05);
  transition: background 0.15s;
}
.notif-item:hover { background: rgba(255,255,255,0.05); }
.notif-item:last-child { border-bottom: none; }

.notif-item-icon {
  width: 30px; height: 30px; border-radius: 8px; flex-shrink: 0;
  display: flex; align-items: center; justify-content: center;
}
.notif-item--urgente .notif-item-icon { background: rgba(239,68,68,0.15); color: #ef4444; }
.notif-item--aviso   .notif-item-icon { background: rgba(245,158,11,0.15); color: #f59e0b; }

.notif-item-body { flex: 1; min-width: 0; }
.notif-item-nome { color: white; font-size: 0.82rem; font-weight: 700; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.notif-item-desc { color: rgba(255,255,255,0.45); font-size: 0.72rem; margin-top: 1px; }

.notif-item-badge { font-size: 1rem; flex-shrink: 0; }

.notif-panel-foot {
  padding: 10px 16px;
  border-top: 1px solid rgba(255,255,255,0.07);
}
.notif-ver-btn {
  display: flex; align-items: center; gap: 2px; width: 100%;
  justify-content: center; background: none; border: none;
  color: #5ab82e; font-size: 0.78rem; font-weight: 700;
  cursor: pointer; font-family: inherit; transition: opacity 0.2s;
}
.notif-ver-btn:hover { opacity: 0.7; }

/* ══ CONFIG BTN ══ */
.rp-btn-config {
  width: 40px; height: 40px; border-radius: 10px; flex-shrink: 0;
  background: rgba(255,255,255,0.06);
  border: 1px solid rgba(255,255,255,0.1);
  color: rgba(255,255,255,0.5); cursor: pointer;
  display: flex; align-items: center; justify-content: center;
  transition: background 0.2s, color 0.2s;
}
.rp-btn-config:hover { background: rgba(255,255,255,0.12); color: white; }

/* ══ CONFIG DIALOG ══ */
.cfg-dialog {
  background: linear-gradient(160deg, #0d1f3c, #0f2550);
  border: 1px solid rgba(255,255,255,0.1);
  border-radius: 20px; padding: 28px;
  width: 420px; max-width: 95vw;
}
.cfg-dialog-head {
  display: flex; align-items: center; gap: 12px; margin-bottom: 24px;
}
.cfg-dialog-title { color: white; font-size: 1.05rem; font-weight: 800; }
.cfg-dialog-sub   { color: rgba(255,255,255,0.4); font-size: 0.76rem; margin-top: 2px; }

.cfg-fields { display: flex; flex-direction: column; gap: 14px; margin-bottom: 20px; }
.cfg-field  { display: flex; flex-direction: column; gap: 5px; }
.cfg-label  { color: rgba(255,255,255,0.55); font-size: 0.72rem; font-weight: 700; text-transform: uppercase; letter-spacing: 0.07em; }
.cfg-input {
  background: rgba(255,255,255,0.06);
  border: 1px solid rgba(255,255,255,0.12);
  border-radius: 10px; padding: 10px 14px;
  color: white; font-size: 0.88rem; font-family: inherit;
  outline: none; transition: border-color 0.2s;
}
.cfg-input:focus  { border-color: rgba(90,184,46,0.5); }
.cfg-input::placeholder { color: rgba(255,255,255,0.2); }
.cfg-hint { color: rgba(255,255,255,0.3); font-size: 0.7rem; }
.cfg-info-box {
  display: flex; gap: 8px; align-items: flex-start;
  background: rgba(90,184,46,0.08); border: 1px solid rgba(90,184,46,0.25);
  border-radius: 10px; padding: 10px 12px;
  font-size: 0.78rem; line-height: 1.45; color: rgba(255,255,255,0.7);
}
.cfg-info-box code {
  background: rgba(255,255,255,0.1); border-radius: 4px;
  padding: 1px 5px; font-size: 0.72rem; color: #a3e635;
}
.cfg-provider-row { display: flex; gap: 8px; margin-bottom: 12px; }
.cfg-provider-btn {
  flex: 1; display: flex; align-items: center; gap: 7px;
  padding: 9px 12px; border-radius: 8px; border: 1.5px solid rgba(255,255,255,0.1);
  background: rgba(255,255,255,0.04); color: rgba(255,255,255,0.6);
  font-size: 0.8rem; font-weight: 600; cursor: pointer; transition: all 0.18s;
}
.cfg-provider-btn:hover { border-color: rgba(255,255,255,0.25); color: #fff; }
.cfg-provider-btn--active { border-color: #25d366; background: rgba(37,211,102,0.1); color: #fff; }
.cfg-provider-dot { width: 8px; height: 8px; border-radius: 50%; flex-shrink: 0; }
.cfg-provider-tag {
  margin-left: 4px; font-size: 0.62rem; background: #25d366; color: #000;
  border-radius: 4px; padding: 1px 5px; font-weight: 700;
}
.cfg-section-label {
  display: flex; align-items: center; gap: 6px;
  font-size: 0.68rem; font-weight: 800; letter-spacing: 0.1em;
  text-transform: uppercase; color: #5ab82e;
  padding-bottom: 2px; border-bottom: 1px solid rgba(90,184,46,0.2);
}

/* ══ MODAL: ENVIO RELATÓRIO BAIXA ══ */
.modal-fade-enter-active, .modal-fade-leave-active { transition: opacity 0.22s ease; }
.modal-fade-enter-from, .modal-fade-leave-to { opacity: 0; }

.env-overlay {
  position: fixed; inset: 0; z-index: 9999;
  background: rgba(0,0,0,0.72);
  display: flex; align-items: center; justify-content: center;
  padding: 16px;
}
.env-modal {
  background: linear-gradient(160deg, #0d1f3c 0%, #091530 100%);
  border: 1px solid rgba(255,255,255,0.1);
  border-radius: 18px;
  padding: 24px;
  width: 100%; max-width: 400px;
  box-shadow: 0 24px 60px rgba(0,0,0,0.6);
}
.env-modal-head {
  display: flex; align-items: center; gap: 14px;
  margin-bottom: 24px;
}
.env-check-icon {
  width: 48px; height: 48px; border-radius: 14px;
  background: linear-gradient(135deg, #5ab82e, #3d8a1e);
  display: flex; align-items: center; justify-content: center;
  flex-shrink: 0; box-shadow: 0 4px 16px rgba(90,184,46,0.35);
}
.env-modal-title {
  font-size: 1rem; font-weight: 800; color: white; line-height: 1.2;
}
.env-modal-sub {
  font-size: 0.75rem; color: rgba(255,255,255,0.45); margin-top: 2px;
}
.env-close-btn {
  margin-left: auto; flex-shrink: 0;
  width: 28px; height: 28px; border-radius: 8px;
  background: rgba(255,255,255,0.05); border: 1px solid rgba(255,255,255,0.1);
  color: rgba(255,255,255,0.4); cursor: pointer;
  display: flex; align-items: center; justify-content: center;
  transition: background 0.15s, color 0.15s;
}
.env-close-btn:hover { background: rgba(255,255,255,0.12); color: white; }

/* ── Status list ── */
.env-status-list {
  display: flex; flex-direction: column; gap: 10px;
  margin-bottom: 24px;
}
.env-status-item {
  display: flex; align-items: center; gap: 12px;
  padding: 14px 16px; border-radius: 12px;
  border: 1px solid rgba(255,255,255,0.07);
  background: rgba(255,255,255,0.03);
  transition: background 0.2s, border-color 0.2s;
}
.env-status-item--ok {
  background: rgba(90,184,46,0.08);
  border-color: rgba(90,184,46,0.3);
}
.env-status-item--error {
  background: rgba(239,68,68,0.08);
  border-color: rgba(239,68,68,0.25);
}
.env-status-item--skip {
  background: rgba(255,255,255,0.03);
  border-color: rgba(255,255,255,0.08);
  opacity: 0.6;
}
.env-status-item--sending {
  background: rgba(59,130,246,0.06);
  border-color: rgba(59,130,246,0.2);
}
.env-status-icon {
  width: 34px; height: 34px; border-radius: 10px;
  display: flex; align-items: center; justify-content: center;
  flex-shrink: 0;
}
.env-si--ok      { background: rgba(90,184,46,0.2);  color: #86efac; }
.env-si--error   { background: rgba(239,68,68,0.2);  color: #fca5a5; }
.env-si--sending { background: rgba(59,130,246,0.2); color: #93c5fd; }
.env-si--idle    { background: rgba(255,255,255,0.06); color: rgba(255,255,255,0.3); }
.env-status-label {
  flex: 1; font-size: 0.88rem; font-weight: 700; color: rgba(255,255,255,0.85);
}
.env-status-hint {
  font-size: 0.78rem; font-weight: 400; color: rgba(255,255,255,0.35); margin-left: 4px;
}
.env-si-check { color: #86efac; margin-left: auto; flex-shrink: 0; }
.env-si-x     { color: #fca5a5; margin-left: auto; flex-shrink: 0; }

/* ── Botão Fechar ── */
.env-fechar-btn {
  width: 100%; padding: 12px;
  border-radius: 10px; border: 1px solid rgba(255,255,255,0.12);
  background: rgba(255,255,255,0.05); color: rgba(255,255,255,0.6);
  font-family: inherit; font-size: 0.85rem; font-weight: 700;
  cursor: pointer; transition: background 0.15s, color 0.15s;
}
.env-fechar-btn:hover { background: rgba(255,255,255,0.1); color: white; }

/* ══════════════════════════════════════
   LIGHT MODE OVERRIDES
   ══════════════════════════════════════ */

/* Fundo da página */
.wms-app--light .dash-page {
  background: linear-gradient(160deg, #dce8f7 0%, #e4edf8 50%, #d0dff2 100%) !important;
}

/* Textos principais */
.wms-app--light .page-title,
.wms-app--light .page-subtitle,
.wms-app--light .page-caption { color: #0f172a !important; }

/* Header mantém escuro */
.wms-app--light .wms-header { filter: none; }

/* ── Dashboard ── */
.wms-app--light .db-panel,
.wms-app--light .db-kpi-card,
.wms-app--light .db-stage {
  background: rgba(255,255,255,0.78) !important;
  border-color: rgba(15,23,42,0.09) !important;
  backdrop-filter: blur(8px);
}
.wms-app--light .db-stage-label { color: rgba(15,23,42,0.55) !important; }
.wms-app--light .db-stage-pct { color: rgba(15,23,42,0.45) !important; }
.wms-app--light .db-stage--nao .db-stage-num { color: #334155 !important; }
.wms-app--light .db-stage-bar { background: rgba(15,23,42,0.09) !important; }
.wms-app--light .db-and-row {
  background: rgba(15,23,42,0.03) !important;
  border-color: rgba(15,23,42,0.08) !important;
}
.wms-app--light .db-and-nome { color: #0f172a !important; }
.wms-app--light .db-and-meta { color: rgba(15,23,42,0.45) !important; }
.wms-app--light .db-and-bar-bg { background: rgba(15,23,42,0.1) !important; }
.wms-app--light .db-panel-head {
  border-bottom-color: rgba(15,23,42,0.07) !important;
}
.wms-app--light .db-panel-title,
.wms-app--light .db-critico-nome,
.wms-app--light .db-gauge-label,
.wms-app--light .db-pend-name { color: #0f172a !important; }
.wms-app--light .db-kpi-label { color: rgba(15,23,42,0.5) !important; }
.wms-app--light .db-kpi-sub,
.wms-app--light .db-critico-meta,
.wms-app--light .db-gauge-sub,
.wms-app--light .db-tl-label,
.wms-app--light .db-dist-label { color: rgba(15,23,42,0.45) !important; }
.wms-app--light .db-tl-bar-bg,
.wms-app--light .db-dist-bar-wrap { background: rgba(15,23,42,0.09) !important; }
.wms-app--light .db-action-btn--secondary {
  background: rgba(15,23,42,0.06) !important;
  color: rgba(15,23,42,0.75) !important;
  border-color: rgba(15,23,42,0.12) !important;
}
.wms-app--light .db-empty { color: rgba(15,23,42,0.35) !important; }
.wms-app--light .db-pend-more { color: rgba(15,23,42,0.35) !important; }

/* Alerta de prazo */
.wms-app--light .db-alert-bar {
  background: rgba(239,68,68,0.1) !important;
  border-color: rgba(239,68,68,0.25) !important;
}

/* Linhas críticas */
.wms-app--light .db-critico-row {
  border-color: rgba(15,23,42,0.07) !important;
}
.wms-app--light .db-critico-row--vencido {
  background: rgba(239,68,68,0.06) !important;
  border-color: rgba(239,68,68,0.15) !important;
}
.wms-app--light .db-critico-row--urgente {
  background: rgba(239,68,68,0.04) !important;
  border-color: rgba(239,68,68,0.1) !important;
}
.wms-app--light .db-critico-row--priorizar {
  background: rgba(245,158,11,0.05) !important;
  border-color: rgba(245,158,11,0.1) !important;
}

/* ── Preferências ── */
.pref-page { animation: card-in 0.25s ease both; }
.pref-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(360px, 1fr));
  gap: 20px;
  align-items: start;
}
.pref-section-label {
  font-size: 0.68rem; font-weight: 800; letter-spacing: 0.12em;
  text-transform: uppercase; color: rgba(255,255,255,0.35);
  margin-bottom: 10px;
}
.pref-card {
  background: rgba(255,255,255,0.05);
  border: 1px solid rgba(255,255,255,0.09);
  border-radius: 16px; padding: 20px;
}
.pref-card--muted { opacity: 0.7; }
.pref-divider { height: 1px; background: rgba(255,255,255,0.07); margin: 14px 0; }
.pref-row {
  display: flex; align-items: center; gap: 14px;
}
.pref-row-left {
  display: flex; align-items: center; gap: 12px; flex: 1; min-width: 0;
}
.pref-row-icon-wrap {
  width: 36px; height: 36px; border-radius: 10px; flex-shrink: 0;
  display: flex; align-items: center; justify-content: center;
}
.pref-row-label {
  color: white; font-size: 0.88rem; font-weight: 700;
}
.pref-row-desc {
  color: rgba(255,255,255,0.4); font-size: 0.73rem; margin-top: 1px;
}

/* Toggle escuro/claro */
.pref-theme-toggle {
  display: flex; background: rgba(255,255,255,0.07);
  border-radius: 10px; padding: 3px; gap: 2px; flex-shrink: 0;
}
.pref-theme-btn {
  display: flex; align-items: center; gap: 5px;
  padding: 6px 14px; border-radius: 8px; border: none;
  font-family: inherit; font-size: 0.78rem; font-weight: 700;
  cursor: pointer; transition: background 0.18s, color 0.18s;
  background: transparent; color: rgba(255,255,255,0.4);
}
.pref-theme-btn--active {
  background: #1e3a6e !important; color: white !important;
  box-shadow: 0 2px 8px rgba(0,0,0,0.3);
}
.pref-theme-btn--light {
  background: #ffffff !important; color: #0f172a !important;
  box-shadow: 0 2px 8px rgba(0,0,0,0.15);
}

/* Preview miniatura */
.pref-preview-wrap { margin-top: 16px; }
.pref-preview {
  display: flex; height: 90px; border-radius: 10px; overflow: hidden;
  border: 1px solid rgba(255,255,255,0.1);
  transition: all 0.35s ease;
}
.pref-preview--light { border-color: rgba(15,23,42,0.12); }
.pref-preview-sidebar {
  width: 28px; padding: 6px 5px; display: flex; flex-direction: column; gap: 5px;
  background: #080f2a; flex-shrink: 0;
}
.pref-preview-brand {
  height: 7px; border-radius: 3px; background: #5ab82e; margin-bottom: 3px;
}
.pref-preview-nav {
  height: 5px; border-radius: 3px; background: rgba(255,255,255,0.35);
}
.pref-preview-main { flex: 1; display: flex; flex-direction: column; gap: 5px; padding: 6px; transition: background 0.35s; }
.pref-preview:not(.pref-preview--light) .pref-preview-main { background: #0d1f5c; }
.pref-preview--light .pref-preview-main { background: #dce8f7; }
.pref-preview-topbar {
  height: 8px; border-radius: 3px; transition: background 0.35s;
}
.pref-preview:not(.pref-preview--light) .pref-preview-topbar { background: rgba(255,255,255,0.12); }
.pref-preview--light .pref-preview-topbar { background: rgba(255,255,255,0.7); }
.pref-preview-cards { display: flex; gap: 4px; }
.pref-preview-card {
  flex: 1; height: 20px; border-radius: 4px; transition: background 0.35s, border-color 0.35s;
  border: 1px solid;
}
.pref-preview:not(.pref-preview--light) .pref-preview-card { background: rgba(255,255,255,0.07); border-color: rgba(255,255,255,0.1); }
.pref-preview--light .pref-preview-card { background: rgba(255,255,255,0.82); border-color: rgba(15,23,42,0.1); }
.pref-preview-panel {
  flex: 1; border-radius: 4px; border: 1px solid; transition: background 0.35s, border-color 0.35s;
}
.pref-preview:not(.pref-preview--light) .pref-preview-panel { background: rgba(255,255,255,0.05); border-color: rgba(255,255,255,0.08); }
.pref-preview--light .pref-preview-panel { background: rgba(255,255,255,0.78); border-color: rgba(15,23,42,0.09); }
.pref-preview-label {
  font-size: 0.7rem; color: rgba(255,255,255,0.35); margin-top: 6px; text-align: center;
}
.pref-tag-soon {
  font-size: 0.65rem; font-weight: 800; padding: 3px 9px; border-radius: 20px;
  background: rgba(255,255,255,0.07); color: rgba(255,255,255,0.35); flex-shrink: 0;
}

.pref-card-head {
  display: flex; align-items: flex-start; gap: 12px;
}
.pref-alerta-row {
  display: flex; align-items: center; gap: 10px;
  padding: 8px 0; border-bottom: 1px solid rgba(255,255,255,0.05);
}
.pref-alerta-num { font-size: 0.82rem; font-weight: 600; color: rgba(255,255,255,0.75); flex: 1; font-family: monospace; }
.pref-alerta-badge {
  font-size: 0.62rem; font-weight: 800; padding: 2px 8px; border-radius: 20px;
  background: rgba(37,211,102,0.15); color: #25d366; border: 1px solid rgba(37,211,102,0.3);
}
.pref-alerta-test-btn {
  display: flex; align-items: center; gap: 6px;
  padding: 7px 14px; border-radius: 9px;
  background: rgba(37,211,102,0.12); color: #25d366;
  font-size: 0.78rem; font-weight: 700; font-family: inherit; cursor: pointer;
  border: 1px solid rgba(37,211,102,0.25); transition: background 0.18s;
}
.pref-alerta-test-btn:hover { background: rgba(37,211,102,0.22); }
.pref-alerta-cfg-btn {
  display: flex; align-items: center; gap: 5px;
  padding: 7px 12px; border-radius: 9px;
  background: rgba(255,255,255,0.06); color: rgba(255,255,255,0.55);
  font-size: 0.75rem; font-weight: 600; font-family: inherit; cursor: pointer;
  border: 1px solid rgba(255,255,255,0.1); transition: all 0.18s;
}
.pref-alerta-cfg-btn:hover { background: rgba(255,255,255,0.1); color: #fff; }

.pref-card--suspenso { border-color: rgba(248,113,113,0.35); }
.pref-sistema-badge {
  font-size: 0.62rem; font-weight: 800; padding: 3px 9px; border-radius: 20px;
  flex-shrink: 0; letter-spacing: 0.04em; text-transform: uppercase;
}
.pref-sistema-badge--on {
  background: rgba(90,184,46,0.15); color: #5ab82e; border: 1px solid rgba(90,184,46,0.35);
}
.pref-sistema-badge--off {
  background: rgba(239,68,68,0.15); color: #f87171; border: 1px solid rgba(248,113,113,0.35);
}
.pref-sistema-actions {
  display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap;
}
.pref-sistema-btn {
  display: inline-flex; align-items: center; gap: 6px;
  padding: 8px 14px; border-radius: 9px;
  font-size: 0.78rem; font-weight: 700; font-family: inherit; cursor: pointer;
  border: 1px solid transparent; transition: background 0.18s;
}
.pref-sistema-btn:disabled { opacity: 0.6; cursor: default; }
.pref-sistema-btn--off {
  background: rgba(239,68,68,0.14); color: #f87171; border-color: rgba(248,113,113,0.35);
}
.pref-sistema-btn--off:hover:not(:disabled) { background: rgba(239,68,68,0.24); }
.pref-sistema-btn--on {
  background: rgba(90,184,46,0.14); color: #5ab82e; border-color: rgba(90,184,46,0.35);
}
.pref-sistema-btn--on:hover:not(:disabled) { background: rgba(90,184,46,0.24); }
.pref-section--wide { grid-column: 1 / -1; }
.pref-usuarios { display: flex; flex-direction: column; }
.pref-usuario {
  display: flex; align-items: center; gap: 12px; flex-wrap: wrap;
  padding: 10px 0; border-bottom: 1px solid rgba(255,255,255,0.06);
}
.pref-usuario:last-child { border-bottom: none; }
.pref-usuario-dados { flex: 1; min-width: 0; }
.pref-usuario-nome {
  color: white; font-size: 0.86rem; font-weight: 700;
  display: flex; align-items: center; gap: 8px;
}
.pref-usuario-email {
  color: rgba(255,255,255,0.45); font-size: 0.74rem;
  overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
}
.pref-usuario-voce {
  font-size: 0.6rem; font-weight: 800; letter-spacing: 0.04em; text-transform: uppercase;
  padding: 2px 7px; border-radius: 20px;
  background: rgba(147,197,253,0.15); color: #93c5fd; border: 1px solid rgba(147,197,253,0.35);
}
.pref-usuarios-vazio, .pref-usuarios-erro {
  display: flex; align-items: center; gap: 8px;
  color: rgba(255,255,255,0.45); font-size: 0.78rem;
}
.pref-usuarios-erro { color: #fca5a5; }

/* ══ RELATÓRIOS ══ */
.rl-page { animation: card-in 0.25s ease both; }

.rl-header {
  display: flex; align-items: flex-end; justify-content: space-between;
  gap: 20px; flex-wrap: wrap;
}
.rl-title {
  font-size: 2rem; font-weight: 900; margin: 4px 0 2px; line-height: 1.1;
  background: linear-gradient(135deg, #ffffff 0%, #b8d4ff 60%, #a3e635 100%);
  -webkit-background-clip: text; -webkit-text-fill-color: transparent; background-clip: text;
}
.rl-subtitle { color: rgba(255,255,255,0.4); font-size: 0.85rem; margin: 0; font-weight: 600; }

.rl-controls { display: flex; gap: 10px; align-items: center; flex-shrink: 0; }
.rl-select {
  background: rgba(255,255,255,0.06); border: 1px solid rgba(255,255,255,0.12);
  border-radius: 10px; padding: 8px 14px; color: rgba(255,255,255,0.8);
  font-size: 0.82rem; font-weight: 600; font-family: inherit; cursor: pointer;
  outline: none; transition: border-color 0.18s;
}
.rl-select:focus { border-color: #5ab82e; }
.rl-select option { background: #0d1f5c; color: white; }

.rl-modo-btn {
  display: flex; align-items: center; gap: 5px;
  padding: 7px 13px; border-radius: 10px; border: 1px solid rgba(255,255,255,0.18);
  background: rgba(255,255,255,0.07); color: rgba(255,255,255,0.75);
  font-size: 0.75rem; font-weight: 700; cursor: pointer; letter-spacing: 0.03em;
  transition: all 0.18s; flex-shrink: 0;
}
.rl-modo-btn:hover { background: rgba(255,255,255,0.12); border-color: rgba(255,255,255,0.3); }
.rl-ate { font-size: 0.75rem; color: rgba(255,255,255,0.4); font-style: italic; flex-shrink: 0; }

.rl-export-btn {
  display: flex; align-items: center; gap: 6px;
  padding: 8px 16px; border-radius: 10px; border: none;
  font-size: 0.8rem; font-weight: 700; font-family: inherit;
  cursor: pointer; transition: opacity 0.18s, transform 0.15s;
  flex-shrink: 0;
}
.rl-export-btn:hover { opacity: 0.85; transform: translateY(-1px); }
.rl-export-btn--pdf   { background: #dc2626; color: #fff; }
.rl-export-btn--excel { background: #16a34a; color: #fff; }

/* Stats bar */
.rl-stats {
  display: grid;
  grid-template-columns: repeat(5, 1fr);
  gap: 12px;
}
@media (max-width: 800px) { .rl-stats { grid-template-columns: repeat(3, 1fr); } }
.rl-stat-card {
  background: rgba(255,255,255,0.04); border: 1px solid rgba(255,255,255,0.09);
  border-radius: 14px; padding: 16px 18px; position: relative; overflow: hidden;
  border-top: 3px solid var(--st-cor);
}
.rl-stat-num   { font-size: 2rem; font-weight: 900; color: white; line-height: 1; }
.rl-stat-abbr  { font-size: 0.72rem; font-weight: 800; letter-spacing: 0.1em; color: var(--st-cor); margin-top: 4px; }
.rl-stat-label { font-size: 0.7rem; color: rgba(255,255,255,0.35); margin-top: 2px; }

/* Seção */
.rl-section {
  background: rgba(255,255,255,0.04); border: 1px solid rgba(255,255,255,0.08);
  border-radius: 14px; overflow: hidden;
}
.rl-section-head {
  display: flex; align-items: center; gap: 10px;
  padding: 14px 20px; border-bottom: 1px solid rgba(255,255,255,0.06);
  background: rgba(255,255,255,0.02);
}
.rl-section-dot { width: 10px; height: 10px; border-radius: 50%; flex-shrink: 0; }
.rl-section-title { font-size: 0.78rem; font-weight: 900; letter-spacing: 0.1em; color: white; }
.rl-section-label-full { font-size: 0.75rem; color: rgba(255,255,255,0.4); font-weight: 600; flex: 1; }
.rl-section-count {
  font-size: 0.72rem; font-weight: 800; background: rgba(255,255,255,0.08);
  color: rgba(255,255,255,0.5); border-radius: 20px; padding: 2px 10px;
}
.rl-empty {
  display: flex; align-items: center; gap: 8px; padding: 24px 20px;
  color: rgba(255,255,255,0.25); font-size: 0.82rem;
}
.rl-rows { display: flex; flex-direction: column; }
.rl-row {
  display: flex; flex-direction: column; gap: 0;
  padding: 14px 20px 12px; border-bottom: 1px solid rgba(255,255,255,0.05);
  transition: background 0.15s;
}
.rl-row:last-child { border-bottom: none; }
.rl-row:hover { background: rgba(255,255,255,0.025); }

/* linha 1: nome + actions */
.rl-row-top {
  display: flex; align-items: center; justify-content: space-between; gap: 12px;
  margin-bottom: 8px;
}
.rl-row-nome { font-size: 0.9rem; font-weight: 700; color: white; line-height: 1.3; flex: 1; min-width: 0; }
.rl-row-actions { display: flex; align-items: center; gap: 8px; flex-shrink: 0; }

/* linha 2: chips de atributos */
.rl-chips { display: flex; flex-wrap: wrap; gap: 6px; margin-bottom: 10px; }
.rl-chip {
  display: inline-flex; align-items: center; gap: 4px;
  padding: 3px 10px; border-radius: 20px;
  background: rgba(255,255,255,0.07); border: 1px solid rgba(255,255,255,0.1);
  font-size: 0.72rem; color: rgba(255,255,255,0.6); white-space: nowrap;
}
.rl-chip--tipo  { background: rgba(255,255,255,0.1); color: rgba(255,255,255,0.9); font-weight: 700; border-color: rgba(255,255,255,0.18); }
.rl-chip--assin { border-color: rgba(90,184,46,0.3); color: rgba(90,184,46,0.85); background: rgba(90,184,46,0.07); }

/* linha 3: colunas de datas */
.rl-datecols {
  display: flex; gap: 0; border-top: 1px solid rgba(255,255,255,0.05);
  padding-top: 10px;
}
.rl-datecol { display: flex; flex-direction: column; gap: 3px; padding-right: 24px; }
.rl-datecol:not(:first-child) { padding-left: 24px; border-left: 1px solid rgba(255,255,255,0.06); }
.rl-datecol-label { font-size: 0.6rem; text-transform: uppercase; letter-spacing: 0.09em; color: rgba(255,255,255,0.28); font-weight: 700; }
.rl-datecol-val { font-size: 0.78rem; font-weight: 600; }
.rl-datecol-ins  { color: rgba(255,255,255,0.4); }
.rl-datecol-contr{ color: #5ab82e; }
.rl-datecol-conc { color: #60a5fa; }

/* mantidos por compatibilidade com código legado */
.rl-row-sem-proto { font-size: 0.7rem; color: rgba(255,255,255,0.2); font-style: italic; }
.rl-row-data { font-size: 0.7rem; color: rgba(255,255,255,0.3); }
.rl-row-right { display: flex; align-items: center; gap: 8px; flex-shrink: 0; margin-left: auto; }
.rl-row-badge {
  font-size: 0.65rem; font-weight: 900; letter-spacing: 0.1em;
  padding: 3px 9px; border-radius: 20px; flex-shrink: 0;
}
.rl-del-btn {
  display: flex; align-items: center; justify-content: center;
  width: 26px; height: 26px; border-radius: 7px; flex-shrink: 0;
  background: transparent; border: none;
  color: rgba(255,255,255,0.2); cursor: pointer;
  transition: color 0.15s, background 0.15s;
}
.rl-del-btn:hover { color: #f87171; background: rgba(248,113,113,0.1); }

/* ── Light mode: Relatórios ── */
.wms-app--light .rl-title {
  background: linear-gradient(135deg, #0f172a 0%, #1e40af 60%, #16a34a 100%);
  -webkit-background-clip: text; -webkit-text-fill-color: transparent; background-clip: text;
}
.wms-app--light .rl-subtitle { color: rgba(15,23,42,0.45) !important; }
.wms-app--light .rl-modo-btn {
  background: rgba(15,23,42,0.06) !important;
  border-color: rgba(15,23,42,0.18) !important;
  color: rgba(15,23,42,0.7) !important;
}
.wms-app--light .rl-modo-btn:hover { background: rgba(15,23,42,0.1) !important; }
.wms-app--light .rl-ate { color: rgba(15,23,42,0.4) !important; }
.wms-app--light .rl-select {
  background: rgba(255,255,255,0.85) !important;
  border-color: rgba(15,23,42,0.15) !important;
  color: #0f172a !important;
}
.wms-app--light .rl-select option { background: #ffffff !important; color: #0f172a !important; }
.wms-app--light .rl-stat-card {
  background: rgba(255,255,255,0.85) !important;
  border-color: rgba(15,23,42,0.1) !important;
}
.wms-app--light .rl-stat-num { color: #0f172a !important; }
.wms-app--light .rl-stat-label { color: rgba(15,23,42,0.4) !important; }
.wms-app--light .rl-section {
  background: rgba(255,255,255,0.8) !important;
  border-color: rgba(15,23,42,0.09) !important;
}
.wms-app--light .rl-section-head {
  background: rgba(15,23,42,0.02) !important;
  border-bottom-color: rgba(15,23,42,0.07) !important;
}
.wms-app--light .rl-section-title { color: #0f172a !important; }
.wms-app--light .rl-section-label-full { color: rgba(15,23,42,0.45) !important; }
.wms-app--light .rl-section-count {
  background: rgba(15,23,42,0.07) !important;
  color: rgba(15,23,42,0.45) !important;
}
.wms-app--light .rl-empty { color: rgba(15,23,42,0.35) !important; }
.wms-app--light .rl-row { border-bottom-color: rgba(15,23,42,0.05) !important; }
.wms-app--light .rl-row:hover { background: rgba(15,23,42,0.02) !important; }
.wms-app--light .rl-row-nome { color: #0f172a !important; }
.wms-app--light .rl-row-nome { color: #0f172a !important; }
.wms-app--light .rl-chip { background: rgba(15,23,42,0.06) !important; border-color: rgba(15,23,42,0.12) !important; color: rgba(15,23,42,0.6) !important; }
.wms-app--light .rl-chip--tipo { background: rgba(15,23,42,0.1) !important; color: rgba(15,23,42,0.88) !important; border-color: rgba(15,23,42,0.2) !important; }
.wms-app--light .rl-chip--assin { border-color: rgba(40,120,10,0.3) !important; color: rgba(40,120,10,0.9) !important; background: rgba(40,120,10,0.07) !important; }
.wms-app--light .rl-datecols { border-top-color: rgba(15,23,42,0.08) !important; }
.wms-app--light .rl-datecol:not(:first-child) { border-left-color: rgba(15,23,42,0.08) !important; }
.wms-app--light .rl-datecol-label { color: rgba(15,23,42,0.35) !important; }
.wms-app--light .rl-datecol-ins   { color: rgba(15,23,42,0.4) !important; }
.wms-app--light .rl-datecol-contr { color: #3a8a10 !important; }
.wms-app--light .rl-datecol-conc  { color: #2563eb !important; }
.wms-app--light .rl-row-sem-proto { color: rgba(15,23,42,0.3) !important; }
.wms-app--light .rl-row-data { color: rgba(15,23,42,0.35) !important; }
.wms-app--light .rl-del-btn { color: rgba(15,23,42,0.25) !important; }

/* Light mode: Preferências */
.wms-app--light .pref-section-label { color: rgba(15,23,42,0.4) !important; }
.wms-app--light .pref-card {
  background: rgba(255,255,255,0.78) !important;
  border-color: rgba(15,23,42,0.09) !important;
}
.wms-app--light .pref-divider { background: rgba(15,23,42,0.07) !important; }
.wms-app--light .pref-row-label { color: #0f172a !important; }
.wms-app--light .pref-row-desc { color: rgba(15,23,42,0.45) !important; }
.wms-app--light .pref-theme-toggle { background: rgba(15,23,42,0.07) !important; }
.wms-app--light .pref-theme-btn { color: rgba(15,23,42,0.4) !important; }
.wms-app--light .pref-preview-label { color: rgba(15,23,42,0.4) !important; }
.wms-app--light .pref-tag-soon {
  background: rgba(15,23,42,0.07) !important; color: rgba(15,23,42,0.35) !important;
}
.wms-app--light .pref-card--suspenso { border-color: rgba(220,38,38,0.28) !important; }
.wms-app--light .pref-sistema-badge--off { color: #dc2626 !important; background: rgba(220,38,38,0.08) !important; }
.wms-app--light .pref-sistema-btn--off { color: #dc2626 !important; background: rgba(220,38,38,0.08) !important; }
.wms-app--light .pref-usuario { border-bottom-color: rgba(15,23,42,0.06) !important; }
.wms-app--light .pref-usuario-nome { color: #0f172a !important; }
.wms-app--light .pref-usuario-email, .wms-app--light .pref-usuarios-vazio { color: rgba(15,23,42,0.5) !important; }

/* ── Light mode: Resumo ── */
.wms-app--light .rp-title {
  background: linear-gradient(135deg, #0f172a 0%, #1a3fa0 60%, #5ab82e 100%) !important;
  -webkit-background-clip: text !important;
  -webkit-text-fill-color: transparent !important;
  background-clip: text !important;
  filter: none !important;
}
.wms-app--light .rp-progress-val { color: #0f172a !important; }
.wms-app--light .rp-progress-of,
.wms-app--light .rp-progress-label { color: rgba(15,23,42,0.45) !important; }
.wms-app--light .rp-progress-track { background: rgba(15,23,42,0.1) !important; }
.wms-app--light .rp-btn-back {
  background: rgba(15,23,42,0.06) !important;
  border-color: rgba(15,23,42,0.12) !important;
  color: rgba(15,23,42,0.65) !important;
}
.wms-app--light .rp-btn-back:hover { background: rgba(15,23,42,0.1) !important; color: #0f172a !important; }
/* Cards do Resumo */
.wms-app--light .rs-card {
  background: rgba(255,255,255,0.8) !important;
  border-color: rgba(15,23,42,0.09) !important;
}
.wms-app--light .rs-card-head { border-bottom-color: rgba(15,23,42,0.07) !important; }
.wms-app--light .rs-card-title { color: #0f172a !important; }
.wms-app--light .rs-card-sub { color: rgba(15,23,42,0.45) !important; }
.wms-app--light .rs-card-count { color: rgba(15,23,42,0.4) !important; }
/* Campos do Resumo */
.wms-app--light .rp-field-label { color: rgba(15,23,42,0.5) !important; }
.wms-app--light .rp-field--filled .rp-field-label { color: rgba(15,23,42,0.7) !important; }
.wms-app--light .rp-field-wrap {
  background: rgba(255,255,255,0.85) !important;
  border-color: rgba(15,23,42,0.15) !important;
}
.wms-app--light .rp-field-wrap:focus-within {
  background: #fff !important;
  border-color: #1a3fa0 !important;
  box-shadow: 0 0 0 3px rgba(26,63,160,0.12) !important;
}
.wms-app--light .rp-field--filled .rp-field-wrap { border-color: rgba(90,184,46,0.4) !important; }
.wms-app--light .rp-field-input { color: #0f172a !important; }
.wms-app--light .rp-field-input::placeholder { color: rgba(15,23,42,0.3) !important; }
.wms-app--light .sec-copy-btn {
  background: rgba(15,23,42,0.05) !important;
  border-color: rgba(15,23,42,0.12) !important;
  color: rgba(15,23,42,0.5) !important;
}
/* Registros lista */
.wms-app--light .reg-card {
  background: rgba(255,255,255,0.8) !important;
  border-color: rgba(15,23,42,0.08) !important;
}
.wms-app--light .reg-card-header:hover { background: rgba(15,23,42,0.03) !important; }
.wms-app--light .reg-razao { color: #0f172a !important; }
.wms-app--light .reg-meta,
.wms-app--light .reg-chevron { color: rgba(15,23,42,0.4) !important; }
.wms-app--light .reg-cnpj,
.wms-app--light .reg-endereco { color: rgba(15,23,42,0.55) !important; }

/* ── Light mode: Prazos ── */
.wms-app--light .prazos-legend { color: rgba(15,23,42,0.5) !important; }
.wms-app--light .prazos-empty { color: rgba(15,23,42,0.35) !important; }
.wms-app--light .prazo-card {
  background: rgba(255,255,255,0.8) !important;
  border-color: rgba(15,23,42,0.09) !important;
}
.wms-app--light .prazo-card--priorizar { background: rgba(245,158,11,0.06) !important; }
.wms-app--light .prazo-card--urgente   { background: rgba(239,68,68,0.06) !important; }
.wms-app--light .prazo-card-razao { color: #0f172a !important; }
.wms-app--light .prazo-card-meta { color: rgba(15,23,42,0.45) !important; }
.wms-app--light .prazo-dias-label { color: rgba(15,23,42,0.45) !important; }
.wms-app--light .pz-stat-label { color: rgba(15,23,42,0.45) !important; }
.wms-app--light .pz-filter-btn {
  background: rgba(15,23,42,0.05) !important;
  color: rgba(15,23,42,0.55) !important;
}
.wms-app--light .pz-filter-btn:hover { background: rgba(15,23,42,0.1) !important; color: #0f172a !important; }
.wms-app--light .pz-filter-btn--active { background: #1a3fa0 !important; color: #fff !important; }
.wms-app--light .prazo-opt-label { color: #0f172a !important; }
.wms-app--light .prazo-opt-desc  { color: rgba(15,23,42,0.45) !important; }
.wms-app--light .prazo-opt-arrow { color: rgba(15,23,42,0.3) !important; }
.wms-app--light .prazo-cancel { color: rgba(15,23,42,0.45) !important; }
.wms-app--light .prazo-cancel:hover { background: rgba(15,23,42,0.06) !important; color: #0f172a !important; }

/* ── Light mode: Dialog Complementar ── */
.wms-app--light .compl-dialog {
  background: #f8fafc !important;
  border-color: rgba(15,23,42,0.1) !important;
}
.wms-app--light .compl-dialog-title { color: #0f172a !important; }
.wms-app--light .compl-dialog-sub   { color: rgba(15,23,42,0.5) !important; }
.wms-app--light .compl-label        { color: rgba(15,23,42,0.5) !important; }
.wms-app--light .compl-input {
  background: white !important;
  border-color: rgba(15,23,42,0.15) !important;
  color: #0f172a !important;
}
.wms-app--light .compl-input::placeholder { color: rgba(15,23,42,0.3) !important; }

/* ── Light mode: Controle ── */
.wms-app--light .ctrl-card {
  background: rgba(255,255,255,0.8) !important;
  border-color: rgba(15,23,42,0.09) !important;
}
.wms-app--light .ctrl-card:hover {
  background: rgba(90,184,46,0.06) !important;
  box-shadow: 0 12px 32px rgba(0,0,0,0.12) !important;
}
.wms-app--light .ctrl-card--baixa:hover { background: rgba(239,68,68,0.05) !important; }
.wms-app--light .ctrl-card-label { color: #0f172a !important; }
.wms-app--light .ctrl-card-desc  { color: rgba(15,23,42,0.5) !important; }
.wms-app--light .ctrl-selected {
  background: rgba(90,184,46,0.06) !important;
  border-color: rgba(90,184,46,0.2) !important;
}
.wms-app--light .ctrl-selected-title { color: rgba(15,23,42,0.7) !important; }
.wms-app--light .ctrl-selected-title strong { color: #0f172a !important; }

/* ── Light mode: Etapas/Guia ── */
.wms-app--light .et-guia-title { color: #0f172a !important; }
.wms-app--light .et-guia-sub   { color: rgba(15,23,42,0.45) !important; }
.wms-app--light .et-titulo { color: #0f172a !important; }
.wms-app--light .et-num {
  background: rgba(15,23,42,0.08) !important;
  border-color: rgba(15,23,42,0.12) !important;
  color: rgba(15,23,42,0.5) !important;
}
.wms-app--light .et-num--concluida     { background: #22c55e !important; border-color: #22c55e !important; color: #fff !important; }
.wms-app--light .et-num--nao_concluida { background: #ef4444 !important; border-color: #ef4444 !important; color: #fff !important; }
.wms-app--light .et-item {
  background: rgba(255,255,255,0.8) !important;
  border-color: rgba(15,23,42,0.08) !important;
}
.wms-app--light .et-sugest-item {
  background: rgba(15,23,42,0.04) !important;
  color: rgba(15,23,42,0.75) !important;
}
.wms-app--light .et-sugest-item:hover { background: rgba(90,184,46,0.08) !important; color: #0f172a !important; }
.wms-app--light .et-input,
.wms-app--light .et-select {
  background: rgba(255,255,255,0.85) !important;
  border-color: rgba(15,23,42,0.15) !important;
  color: #0f172a !important;
}
.wms-app--light .et-nfse-login { color: rgba(15,23,42,0.5) !important; }
.wms-app--light .et-input::placeholder { color: rgba(15,23,42,0.3) !important; }
.wms-app--light .et-select option { background: #fff !important; color: #0f172a !important; }
.wms-app--light .et-toggle-btn { color: rgba(15,23,42,0.45) !important; }
.wms-app--light .et-toggle-btn:hover { background: rgba(15,23,42,0.08) !important; color: #0f172a !important; }
.wms-app--light .et-obs-icon { color: rgba(15,23,42,0.3) !important; }
.wms-app--light .et-obs-input { color: rgba(15,23,42,0.8) !important; }
.wms-app--light .et-obs-input::placeholder { color: rgba(15,23,42,0.25) !important; }
.wms-app--light .et-st-btn { color: rgba(15,23,42,0.45) !important; }
.wms-app--light .et-st-btn:hover { color: #0f172a !important; background: rgba(15,23,42,0.08) !important; }
.wms-app--light .et-section-label { color: rgba(15,23,42,0.4) !important; }
.wms-app--light .et-arquiv-label { color: rgba(15,23,42,0.55) !important; }
.wms-app--light .et-sub-label { color: rgba(15,23,42,0.65) !important; }
.wms-app--light .et-sub-btn {
  background: rgba(15,23,42,0.05) !important;
  color: rgba(15,23,42,0.45) !important;
}
.wms-app--light .et-doc-item { background: rgba(15,23,42,0.04) !important; }
.wms-app--light .et-doc-nome,
.wms-app--light .bx-doc-nome { color: rgba(15,23,42,0.75) !important; }
.wms-app--light .et-arquiv-outros-input {
  background: rgba(255,255,255,0.85) !important;
  border-color: rgba(15,23,42,0.15) !important;
  color: #0f172a !important;
}
.wms-app--light .et-arquiv-outros-input::placeholder { color: rgba(15,23,42,0.3) !important; }
.wms-app--light .bx-section-label { color: rgba(15,23,42,0.5) !important; }
.wms-app--light .bx-item {
  background: rgba(15,23,42,0.04) !important;
  border-color: rgba(15,23,42,0.08) !important;
}
.wms-app--light .bx-item-label { color: rgba(15,23,42,0.75) !important; }
.wms-app--light .bx-remove-btn { color: rgba(15,23,42,0.3) !important; }

/* ── Light mode: Histórico ── */
.wms-app--light .hist-header {
  background: rgba(255,255,255,0.8) !important;
  border-color: rgba(15,23,42,0.08) !important;
}
.wms-app--light .hist-header:hover { background: rgba(255,255,255,0.95) !important; }
.wms-app--light .hist-item:hover { background: rgba(15,23,42,0.03) !important; }
.wms-app--light .hist-header-left { color: rgba(15,23,42,0.6) !important; }
.wms-app--light .hist-empresa { color: #0f172a !important; }
.wms-app--light .hist-meta { color: rgba(15,23,42,0.5) !important; }
.wms-app--light .hist-data { color: rgba(15,23,42,0.35) !important; }
.wms-app--light .hist-expand-btn { color: rgba(15,23,42,0.25) !important; }
.wms-app--light .hist-detail {
  background: rgba(15,23,42,0.03) !important;
  border-top-color: rgba(15,23,42,0.07) !important;
}

/* ── Light mode: Consultar ── */
.wms-app--light .cons-filtro-chip {
  background: rgba(15,23,42,0.05) !important; border-color: rgba(15,23,42,0.14) !important;
  color: rgba(15,23,42,0.5) !important;
}
.wms-app--light .cons-filtro-chip:hover { background: rgba(15,23,42,0.09) !important; color: rgba(15,23,42,0.75) !important; }
.wms-app--light .cons-filtro-chip--ativo { background: rgba(40,120,10,0.1) !important; border-color: rgba(40,120,10,0.35) !important; color: #2d8010 !important; }
.wms-app--light .cons-filtro-select { background: rgba(255,255,255,0.85) !important; border-color: rgba(15,23,42,0.15) !important; color: #0f172a !important; }
.wms-app--light .cons-filtro-select option { background: #fff !important; color: #0f172a !important; }
.wms-app--light .cons-search-wrap {
  background: rgba(255,255,255,0.85) !important;
  border-color: rgba(15,23,42,0.14) !important;
}
.wms-app--light .cons-search-icon { color: rgba(15,23,42,0.35) !important; }
.wms-app--light .cons-search-input { color: #0f172a !important; }
.wms-app--light .cons-search-input::placeholder { color: rgba(15,23,42,0.3) !important; }
.wms-app--light .cons-search-clear { color: rgba(15,23,42,0.35) !important; }
.wms-app--light .cons-search-clear:hover { color: #0f172a !important; }
.wms-app--light .cons-card {
  background: rgba(255,255,255,0.8) !important;
  border-color: rgba(15,23,42,0.08) !important;
}
.wms-app--light .cons-card:hover { background: rgba(255,255,255,0.95) !important; }
.wms-app--light .cons-empresa { color: #0f172a !important; }
.wms-app--light .cons-empresa-proto { color: rgba(15,23,42,0.4) !important; }
.wms-app--light .cons-copiar-btn { color: rgba(15,23,42,0.3) !important; }
.wms-app--light .cons-copiar-btn:hover { color: #0f172a !important; background: rgba(15,23,42,0.07) !important; }
.wms-app--light .cons-meta { color: rgba(15,23,42,0.5) !important; }
.wms-app--light .cons-meta-item { color: rgba(15,23,42,0.5) !important; }
.wms-app--light .cons-data { color: rgba(15,23,42,0.35) !important; }
.wms-app--light .cons-ring-bg { stroke: rgba(15,23,42,0.1) !important; }
.wms-app--light .cons-ring--nao_iniciado { stroke: rgba(15,23,42,0.18) !important; }
.wms-app--light .cons-pct-num { color: #0f172a !important; }
.wms-app--light .cons-badge--concluido { background: rgba(34,197,94,0.12) !important; color: #16a34a !important; }
.wms-app--light .cons-badge--andamento { background: rgba(251,191,36,0.15) !important; color: #b45309 !important; }
.wms-app--light .cons-badge--nao_iniciado { background: rgba(15,23,42,0.07) !important; color: rgba(15,23,42,0.45) !important; }
.wms-app--light .cons-dot--nao_iniciado { background: rgba(15,23,42,0.18) !important; box-shadow: none !important; }
.wms-app--light .cons-empty { color: rgba(15,23,42,0.35) !important; }

/* ── Light mode: Notificações ── */
.wms-app--light .notif-wrap {
  background: rgba(255,255,255,0.85) !important;
  border-color: rgba(15,23,42,0.1) !important;
}
.wms-app--light .notif-header { border-bottom-color: rgba(15,23,42,0.07) !important; }
.wms-app--light .notif-title { color: #0f172a !important; }
.wms-app--light .notif-item:hover { background: rgba(15,23,42,0.03) !important; }
.wms-app--light .notif-item-nome { color: #0f172a !important; }
.wms-app--light .notif-item-desc { color: rgba(15,23,42,0.5) !important; }
.wms-app--light .notif-empty { color: rgba(15,23,42,0.4) !important; }

/* ── Light mode: Config dialog ── */
.wms-app--light .cfg-dialog-title { color: #0f172a !important; }
.wms-app--light .cfg-dialog-sub   { color: rgba(15,23,42,0.45) !important; }
.wms-app--light .cfg-label        { color: rgba(15,23,42,0.55) !important; }
.wms-app--light .cfg-input {
  background: rgba(255,255,255,0.85) !important;
  border-color: rgba(15,23,42,0.15) !important;
  color: #0f172a !important;
}
.wms-app--light .cfg-input::placeholder { color: rgba(15,23,42,0.3) !important; }
.wms-app--light .cfg-hint { color: rgba(15,23,42,0.35) !important; }
.wms-app--light .rp-btn-config { color: rgba(15,23,42,0.5) !important; }
.wms-app--light .rp-btn-config:hover { background: rgba(15,23,42,0.1) !important; color: #0f172a !important; }

/* ── Light mode: Modal de Envio ── */
.wms-app--light .env-modal-inner {
  background: rgba(255,255,255,0.96) !important;
  border-color: rgba(15,23,42,0.1) !important;
  box-shadow: 0 24px 60px rgba(0,0,0,0.15) !important;
}
.wms-app--light .env-modal-head { border-bottom-color: rgba(15,23,42,0.07) !important; }
.wms-app--light .env-modal-title { color: #0f172a !important; }
.wms-app--light .env-modal-sub   { color: rgba(15,23,42,0.45) !important; }
.wms-app--light .env-close-btn   { color: rgba(15,23,42,0.4) !important; }
.wms-app--light .env-close-btn:hover { background: rgba(15,23,42,0.08) !important; color: #0f172a !important; }
.wms-app--light .env-status-label { color: rgba(15,23,42,0.8) !important; }
.wms-app--light .env-si--idle { background: rgba(15,23,42,0.07) !important; color: rgba(15,23,42,0.35) !important; }
.wms-app--light .env-fechar-btn {
  background: rgba(15,23,42,0.06) !important;
  color: rgba(15,23,42,0.6) !important;
}
.wms-app--light .env-fechar-btn:hover { background: rgba(15,23,42,0.1) !important; color: #0f172a !important; }
</style>
