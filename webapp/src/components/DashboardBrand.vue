<script setup>
import pixelMugLogo from "../../assets/pixelmug-logo.svg";
import homeAssistantLogo from "../../assets/home-assistant-logo.svg";
</script>

<template>
  <div class="dashboard-brand">
    <span><img :src="pixelMugLogo" alt="" />PixelMug</span>
    <span class="brand-cross" aria-hidden="true">×</span>
    <span><img :src="homeAssistantLogo" alt="" />Home Assistant</span>
  </div>
</template>
