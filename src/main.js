import { createApp } from 'vue'
import { createRouter, createWebHistory } from 'vue-router'
import '@fontsource-variable/manrope'
import './styles/base.styl'
import App from './App.vue'
import CalendarPage from './calendar/CalendarPage.vue'

const router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: '/', name: 'calendar', component: CalendarPage },
    { path: '/clients', name: 'clients', component: () => import('./directory/ClientsPage.vue') },
    { path: '/team', name: 'team', component: () => import('./directory/TeamPage.vue') },
    { path: '/tasks', name: 'tasks', component: () => import('./tasks/TasksPage.vue') },
    { path: '/:pathMatch(.*)*', redirect: '/' },
  ],
})

createApp(App).use(router).mount('#app')
