<script setup>
defineProps({
  phase: { type: String, required: true },
  error: { type: String, default: "" },
  config: { type: Object, required: true },
  deviceName: { type: String, default: "" },
});
defineEmits(["install", "enter"]);

const phaseText = {
  idle: "Ready to prepare your PixelMug",
  finding: "Finding your bound PixelMug...",
  requesting: "Sending the app to PixelMug...",
  preparing: "Installing the app on PixelMug...",
  switching: "Switching to the Home Assistant app...",
  ready: "PixelMug is ready",
  failed: "PixelMug setup needs attention",
};
</script>

<template>
  <main class="install-landing">
    <section class="install-card" aria-live="polite">
      <div class="install-brand" aria-hidden="true">
        <span class="install-home-roof"></span>
        <span class="install-screen"><i></i><i></i><i></i><i></i></span>
      </div>
      <div class="install-copy">
        <p class="install-kicker">HOME ASSISTANT &middot; PIXELMUG</p>
        <h1>Home, at a glance.</h1>
        <p>Install the lightweight state board, then open your Home Assistant dashboard.</p>
      </div>

      <div class="install-status" :class="{ failed: phase === 'failed', ready: phase === 'ready' }">
        <span class="install-status-icon" :class="{ spinning: !['idle', 'ready', 'failed'].includes(phase) }">{{ phase === 'ready' ? '\u2713' : phase === 'failed' ? '!' : '' }}</span>
        <div>
          <strong>{{ phaseText[phase] || phaseText.idle }}</strong>
          <small v-if="error">{{ error }}</small>
          <small v-else-if="deviceName">{{ deviceName }}</small>
          <small v-else>MPS {{ config.id || 'not configured' }} &middot; {{ config.version || 'no version' }}</small>
        </div>
      </div>

      <button v-if="phase === 'ready'" class="install-primary" type="button" @click="$emit('enter')">Open dashboard</button>
      <button v-else class="install-primary" type="button" :disabled="!['idle', 'failed'].includes(phase)" @click="$emit('install')">{{ phase === 'failed' ? 'Try again' : phase === 'idle' ? 'Install on PixelMug' : 'Preparing...' }}</button>
      <p class="install-help">Installation uses the PixelMug device channel bound to this chat.</p>
    </section>
  </main>
</template>
