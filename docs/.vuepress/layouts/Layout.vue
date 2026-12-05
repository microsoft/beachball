<script setup lang="ts">
import theme from '@vuepress/theme-default/client';

import VersionBanner from '../components/VersionBanner.vue';

const DefaultLayout = theme.Layout;
</script>

<template>
  <DefaultLayout>
    <template #page-top>
      <VersionBanner />
    </template>
    <template #doc-before>
      <VersionBanner />
    </template>
  </DefaultLayout>
</template>
