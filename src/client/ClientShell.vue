<script setup>
import { useRoute } from 'vue-router'
import { CalendarDays, House, LogOut, UserRound } from '@lucide/vue'
import { useWorkspace } from '../workspace.js'
import AppDialogs from '../shell/AppDialogs.vue'

const route = useRoute()
const state = useWorkspace()
</script>

<template>
  <div class="client-shell">
    <header class="client-header">
      <RouterLink class="brand" to="/cabinet"><img src="/tutti.svg" alt="">Tutti</RouterLink>
      <span>{{ state.session.organization }}</span>
      <button class="icon" aria-label="Выйти" @click="state.logout()"><LogOut /></button>
    </header>
    <main>
      <p v-if="state.error" class="alert" role="alert">{{ state.error }}</p>
      <RouterView v-if="route.meta.client" v-slot="{ Component }">
        <Transition name="page" mode="out-in"><component :is="Component" :key="route.name" /></Transition>
      </RouterView>
      <RouterLink v-else class="link" to="/cabinet">Открыть кабинет</RouterLink>
    </main>
    <nav class="client-nav" aria-label="Кабинет клиента">
      <RouterLink to="/cabinet"><House :size="19" /> Главная</RouterLink>
      <RouterLink to="/cabinet/book"><CalendarDays :size="19" /> Записаться</RouterLink>
      <RouterLink to="/cabinet/profile"><UserRound :size="19" /> Профиль</RouterLink>
    </nav>
    <Transition name="modal">
      <AppDialogs v-if="state.modal" :key="state.modal.key" />
    </Transition>
  </div>
</template>

<style lang="stylus" scoped>
.client-shell
  max-width 1120px
  min-height 100dvh
  margin-inline auto
  padding-inline clamp(14px, 4vw, 36px)
  padding-bottom 82px

.client-header
  min-height 66px
  display flex
  align-items center
  gap 12px
  border-bottom 1px solid var(--line)

  > span
    color var(--muted)
    margin-left auto
    text-align right
    font-size 13px

  .brand
    color var(--ink)
    padding 0

.client-nav
  display flex
  justify-content center
  gap 10px
  position fixed
  inset auto 0 0
  z-index 4
  padding 8px 10px calc(8px + env(safe-area-inset-bottom, 0px))
  background var(--panel)
  border-top 1px solid var(--line)

  a
    display grid
    place-items center
    gap 3px
    min-width 82px
    padding 5px
    font-size 12px
    color var(--muted)

    &.router-link-exact-active
      color var(--accent-ink)
</style>
