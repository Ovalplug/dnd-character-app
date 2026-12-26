<template>
  <main class="dg-page">
    <header class="dg-header">
      <button type="button" class="dg-link" @click="router.push('/create')">
        ← Create &amp; Manage
      </button>
      <h1>{{ title }}</h1>
      <p>{{ subtitle }}</p>
    </header>
    <slot />
  </main>
</template>

<script setup lang="ts">
  import { useRouter } from 'vue-router';
  import './dungeonTools.css';

  defineProps<{ title: string; subtitle: string }>();
  const router = useRouter();
</script>
