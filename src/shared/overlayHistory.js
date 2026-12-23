import { onUnmounted } from 'vue'

const marker = 'tuttiOverlay'

export function useOverlayHistory(router, dialog, dismissDialog) {
  const history = router.options.history
  const popovers = new Set()
  let returning = null
  let restoring = false
  let timer

  function topPopover() {
    return [...popovers].findLast(element => element.isConnected && element.matches(':popover-open'))
  }

  function sync() {
    if (returning || restoring) return
    const active = dialog() || topPopover()
    const current = window.history.state?.[marker]
    if (active && !current) {
      history.push(history.location, { [marker]: true })
    } else if (!active && current) {
      returning = Promise.withResolvers()
      history.go(-1)
    }
  }

  function scheduleSync() {
    clearTimeout(timer)
    timer = setTimeout(sync, 0)
  }

  function toggle(event) {
    const element = event.target
    if (!(element instanceof HTMLElement) || !element.hasAttribute('popover')) return
    if (event.newState === 'open') popovers.add(element)
    else popovers.delete(element)
    scheduleSync()
  }

  function back(event) {
    if (returning) {
      const { resolve } = returning
      returning = null
      resolve()
      scheduleSync()
      return
    }
    if (event.state?.[marker]) return
    const popover = topPopover()
    if (!popover && !dialog()) return

    restoring = true
    if (popover) popover.hidePopover()
    else dismissDialog()
    // Let Vue Router finish processing the duplicate history entry before rearming.
    setTimeout(() => {
      restoring = false
      sync()
    }, 0)
  }

  document.addEventListener('beforetoggle', toggle, true)
  window.addEventListener('popstate', back)
  onUnmounted(() => {
    clearTimeout(timer)
    document.removeEventListener('beforetoggle', toggle, true)
    window.removeEventListener('popstate', back)
  })

  async function settle() {
    sync()
    if (returning) await returning.promise
  }

  return { sync, settle }
}
