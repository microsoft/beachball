<script setup lang="ts">
import DefaultLayout from '@vuepress/theme-classic/layouts/Layout.vue';

import VersionBanner from '../components/VersionBanner.vue';
</script>

<template>
  <DefaultLayout>
    <template #page-top>
      <VersionBanner />
    </template>
  </DefaultLayout>
</template>
