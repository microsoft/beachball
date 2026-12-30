import { computed } from 'vue';
import { useRoute } from 'vuepress/client';

// This is from a define option in config.ts
declare const __V3_ONLY_PATHS__: readonly string[];
declare const __V3_PAGE_PATHS__: Readonly<Record<string, string>>;

const v3OnlyPaths = new Set(__V3_ONLY_PATHS__);
const v2PagePaths = Object.fromEntries(
  Object.entries(__V3_PAGE_PATHS__).map(([previousPath, currentPath]) => [currentPath, previousPath])
);

export const useVersionPaths = () => {
  const route = useRoute();
  const isV2 = computed(() => route.path.startsWith('/v2/'));
  const v3Path = computed(() => {
    const pagePath = (isV2.value ? route.path.replace(/^\/v2/, '') || '/' : route.path).replace(/\/index\.html$/, '/');
    return __V3_PAGE_PATHS__[pagePath] ?? pagePath;
  });
  const v2Path = computed(() =>
    isV2.value ? route.path : v3OnlyPaths.has(v3Path.value) ? '/v2/' : `/v2${v2PagePaths[v3Path.value] ?? v3Path.value}`
  );
  const counterpartPath = computed(() => (isV2.value ? v3Path.value : v2Path.value));

  return { counterpartPath, isV2, v2Path, v3Path };
};
