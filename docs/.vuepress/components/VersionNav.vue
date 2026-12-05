<script setup lang="ts">
import VPMenuLink from '@vuepress/theme-default/dist/client/theme-default/components/VPMenuLink.vue';
import VPNavMenuGroup from '@vuepress/theme-default/dist/client/theme-default/components/VPNavMenuGroup.vue';
import VPNavMenuLink from '@vuepress/theme-default/dist/client/theme-default/components/VPNavMenuLink.vue';
import { computed } from 'vue';

import { useVersionPaths } from '../composables/useVersionPaths';

defineProps<{ github?: boolean; screenMenu?: boolean; menu?: boolean }>();

const { isV2, v2Path, v3Path } = useVersionPaths();
const versions = computed(() => ({
  text: `Version: ${isV2.value ? '2.x' : '3.x'}`,
  items: [
    { text: 'v3 prerelease', link: v3Path.value },
    { text: 'v2 stable', link: v2Path.value },
  ],
}));
const githubLink = computed(() => ({
  text: 'GitHub',
  link: `https://github.com/microsoft/beachball${isV2.value ? '/tree/v2' : ''}`,
}));
</script>

<template>
  <VPMenuLink v-if="github && menu" :item="githubLink" />
  <VPNavMenuLink v-else-if="github" :item="githubLink" :screen="screenMenu" />
  <VPNavMenuGroup v-else :item="versions" :screen="screenMenu" :menu="menu" />
</template>
