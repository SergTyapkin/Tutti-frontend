import { createApp } from 'vue'
import { createRouter, createWebHistory } from 'vue-router'
import '@fontsource-variable/manrope'
import './styles/base.styl'
import App from './App.vue'
import CalendarPage from './calendar/CalendarPage.vue'

const financePage = () => import('./finance/FinancePage.vue')
const router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: '/', name: 'calendar', component: CalendarPage },
    { path: '/clients', name: 'clients', component: () => import('./directory/ClientsPage.vue') },
    { path: '/leads', name: 'leads', component: () => import('./directory/LeadsPage.vue') },
    { path: '/team', name: 'team', component: () => import('./directory/TeamPage.vue') },
    { path: '/finance', name: 'finance', component: financePage },
    { path: '/finance/payroll', name: 'payroll', component: financePage, meta: { page: 'finance' } },
    { path: '/payroll', redirect: to => ({ path: '/finance/payroll', query: to.query }) },
    { path: '/tasks', redirect: '/' },
    { path: '/invite', name: 'invite', component: () => import('./account/InvitePage.vue') },
    { path: '/settings', name: 'settings', component: () => import('./account/SettingsPage.vue') },
    { path: '/settings/bots', name: 'bots', component: () => import('./account/BotSettings.vue') },
    { path: '/account', name: 'account', component: () => import('./account/ProfilePage.vue') },
    { path: '/cabinet', name: 'cabinet', meta: { client: true }, component: () => import('./client/ClientHome.vue') },
    { path: '/cabinet/book', name: 'client-book', meta: { client: true }, component: () => import('./client/ClientBook.vue') },
    { path: '/cabinet/profile', name: 'client-profile', meta: { client: true }, component: () => import('./account/ProfilePage.vue') },
    { path: '/positions', name: 'positions', component: () => import('./directory/PositionsPage.vue') },
    { path: '/:pathMatch(.*)*', redirect: '/' },
  ],
})

createApp(App).use(router).mount('#app')
