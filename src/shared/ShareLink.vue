<script setup>
import { onMounted, ref, useTemplateRef } from 'vue'
import { Check, Copy } from '@lucide/vue'
import QRCode from 'qrcode'

const props = defineProps({ url: { type: String, required: true } })
const canvas = useTemplateRef('canvas')
const input = useTemplateRef('input')
const copied = ref(false)
const manual = ref(false)

onMounted(() => QRCode.toCanvas(canvas.value, props.url, { width: 218, margin: 3 }))

async function copy() {
  try {
    await navigator.clipboard.writeText(props.url)
    copied.value = true
  } catch {
    input.value.select()
    manual.value = true
  }
}
</script>

<template>
  <div class="form share-link">
    <canvas ref="canvas" aria-label="QR-код приглашения" />
    <input
      ref="input"
      :value="url"
      aria-label="Ссылка на приглашение"
      readonly
      @focus="$event.target.select()"
    >
    <button class="secondary" type="button" @click="copy">
      <Check v-if="copied" /><Copy v-else />{{ copied ? 'Ссылка скопирована' : 'Скопировать ссылку' }}
    </button>
    <p v-if="manual" class="muted">Нажмите Ctrl+C, чтобы скопировать ссылку.</p>
    <p v-if="url.includes('127.0.0.1') || url.includes('localhost')" class="muted">
      Локальный адрес доступен только на этом компьютере. Для входа с телефона нужен доступный ему адрес Tutti.
    </p>
  </div>
</template>
