import { viteBundler } from '@vuepress/bundler-vite';
import { markdownChartPlugin } from '@vuepress/plugin-markdown-chart';
import { redirectPlugin } from '@vuepress/plugin-redirect';
import { searchPlugin } from '@vuepress/plugin-search';
import { classicTheme } from '@vuepress/theme-classic';
import path from 'node:path';
import { defineUserConfig } from 'vuepress';

/** The docs were restructured for v3. Preserve redirects for old paths. */
const pageMoves = {
  '/overview/getting-started': '/overview',
  '/overview/installation': '/guides/installation',
  '/overview/configuration': '/reference/configuration',
  '/overview/v3-migration': '/upgrading-to-v3',
  '/concepts/change-files': '/guides/change-files',
  '/concepts/ai-integration': '/guides/ai-integration',
  '/concepts/ci-integration': '/guides/publishing',
  '/concepts/large-repos': '/guides/large-repos',
  '/concepts/ci-integration/auth-helper': '/reference/auth-helper',
  '/cli/options': '/reference/cli/',
  '/cli/bump': '/reference/cli/bump',
  '/cli/change': '/reference/cli/change',
  '/cli/check': '/reference/cli/check',
  '/cli/config': '/reference/cli/config',
  '/cli/migrate': '/reference/cli/migrate',
  '/cli/publish': '/reference/cli/publish',
  '/cli/sync': '/reference/cli/sync',
};

/** Work around classic rc.142 skipping headings for string or non-canonical links. */
const sidebarPages = (links: string[]) => links.map(link => ({ link: `${link}.html` }));

export default defineUserConfig({
  title: 'beachball',
  description: 'The Sunniest Semantic Version Bumper',
  base: '/beachball/',
  bundler: viteBundler({
    viteOptions: {
      // Bundle the helper so Vite resolves its generated @temp sidebar import during SSR.
      ssr: { noExternal: ['@vuepress/theme-helper'] },
      optimizeDeps: {
        include: ['mermaid'],
      },
    },
  }),
  theme: classicTheme({
    contributors: false, // don't show contributors on each page
    themePlugins: {
      backToTop: false, // was causing jumping
    },
    navbar: [
      {
        text: 'Versions',
        children: [
          { text: 'v3 prerelease', link: '/' },
          { text: 'v2 stable', link: '/v2/' },
        ],
      },
      { text: 'GitHub', link: 'https://github.com/microsoft/beachball' },
    ],
    sidebar: {
      '/v2/': [
        {
          text: 'Overview',
          collapsible: false,
          children: sidebarPages([
            '/v2/overview/getting-started',
            '/v2/overview/installation',
            '/v2/overview/configuration',
          ]),
        },
        {
          text: 'Concepts',
          collapsible: false,
          children: sidebarPages([
            '/v2/concepts/bump-algorithm',
            '/v2/concepts/change-files',
            '/v2/concepts/change-types',
            '/v2/concepts/groups',
            '/v2/concepts/ci-integration',
            '/v2/concepts/ai-integration',
            '/v2/concepts/large-repos',
          ]),
        },
        {
          text: 'CLI commands',
          collapsible: false,
          children: sidebarPages([
            '/v2/cli/options',
            '/v2/cli/bump',
            '/v2/cli/change',
            '/v2/cli/check',
            '/v2/cli/config',
            '/v2/cli/publish',
            '/v2/cli/sync',
          ]),
        },
      ],
      '/': [
        { link: '/overview.html' },
        {
          text: 'Guides',
          collapsible: true,
          children: sidebarPages([
            '/guides/installation',
            '/guides/change-files',
            '/guides/pr-validation',
            '/guides/publishing',
            '/guides/publish-recovery',
            '/guides/large-repos',
            '/guides/ai-integration',
          ]),
        },
        {
          text: 'Concepts',
          collapsible: true,
          children: sidebarPages([
            '/concepts/change-types',
            '/concepts/groups',
            '/concepts/bump-algorithm',
            '/concepts/publish-algorithm',
          ]),
        },
        {
          text: 'Reference',
          collapsible: true,
          children: [
            { link: '/reference/configuration.html' },
            {
              text: 'CLI commands',
              link: '/reference/cli/',
              children: sidebarPages([
                '/reference/cli/bump',
                '/reference/cli/change',
                '/reference/cli/check',
                '/reference/cli/config',
                '/reference/cli/migrate',
                '/reference/cli/publish',
                '/reference/cli/sync',
              ]),
            },
            { link: '/reference/auth-helper.html' },
          ],
        },
        { link: '/upgrading-to-v3.html' },
      ],
    },
  }),
  plugins: [
    {
      name: 'version-aware-navbar',
      define: {
        __V3_PAGE_PATHS__: Object.fromEntries(
          Object.entries(pageMoves).map(([previousPath, currentPath]) => [
            `${previousPath}.html`,
            currentPath.endsWith('/') ? currentPath : `${currentPath}.html`,
          ])
        ),
        __V3_ONLY_PATHS__: [
          '/upgrading-to-v3.html',
          '/reference/cli/migrate.html',
          '/reference/auth-helper.html',
          '/concepts/publish-algorithm.html',
          '/guides/pr-validation.html',
          '/guides/publish-recovery.html',
        ],
      },
      alias: {
        '@theme/useNavbarConfig': path.resolve(import.meta.dirname, 'composables/useNavbarConfig.ts'),
      },
    },
    markdownChartPlugin({
      mermaid: true,
    }),
    redirectPlugin({
      config: {
        ...pageMoves,
        '/getting-started/overview': '/overview',
        '/getting-started/installation': '/guides/installation',
        '/making-changes/change-files': '/guides/change-files',
        '/making-changes/change-types': '/concepts/change-types',
        '/making-changes/ai-integration': '/guides/ai-integration',
        '/releasing-packages/versioning': '/concepts/bump-algorithm',
        '/releasing-packages/groups': '/concepts/groups',
        '/releasing-packages/ci-integration': '/guides/publishing',
        '/releasing-packages/performance': '/guides/large-repos',
        '/guides/upgrading-to-v3': '/upgrading-to-v3',
        '/reference/cli/options': '/reference/cli/',
        '/guides/configuration': '/reference/configuration',
        // convenience redirects
        '/cli': '/reference/cli/',
        '/config': '/reference/configuration',
        '/overview/config': '/reference/configuration',
      },
    }),
    searchPlugin({
      isSearchable: page => !page.path.startsWith('/v2/'),
    }),
  ],
});
