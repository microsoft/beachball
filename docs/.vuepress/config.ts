import { viteBundler } from '@vuepress/bundler-vite';
import { markdownChartPlugin } from '@vuepress/plugin-markdown-chart';
import { redirectPlugin } from '@vuepress/plugin-redirect';
import { searchPlugin } from '@vuepress/plugin-search';
import { defaultTheme } from '@vuepress/theme-default';
import { defineUserConfig } from 'vuepress';

const pages = (...links: string[]) => links.map(link => ({ link }));

export default defineUserConfig({
  title: 'beachball',
  description: 'The Sunniest Semantic Version Bumper',
  base: '/beachball/',
  bundler: viteBundler({
    viteOptions: {
      ssr: {
        // The theme helper imports VuePress-generated @temp modules that Node cannot resolve directly.
        noExternal: ['@vuepress/theme-helper'],
      },
      optimizeDeps: {
        include: ['mermaid'],
      },
    },
  }),
  theme: defaultTheme({
    contributors: false, // don't show contributors on each page
    nav: [{ component: 'VersionNav' }, { component: 'VersionNav', props: { github: true } }],
    sidebar: {
      '/v2/': [
        {
          text: 'Overview',
          items: pages('/v2/overview/getting-started', '/v2/overview/installation', '/v2/overview/configuration'),
        },
        {
          text: 'Concepts',
          items: pages(
            '/v2/concepts/bump-algorithm',
            '/v2/concepts/change-files',
            '/v2/concepts/change-types',
            '/v2/concepts/groups',
            '/v2/concepts/ci-integration',
            '/v2/concepts/ai-integration',
            '/v2/concepts/large-repos',
          ),
        },
        {
          text: 'CLI commands',
          items: pages(
            '/v2/cli/options',
            '/v2/cli/bump',
            '/v2/cli/change',
            '/v2/cli/check',
            '/v2/cli/config',
            '/v2/cli/publish',
            '/v2/cli/sync',
          ),
        },
      ],
      '/': [
        {
          text: 'Overview',
          items: pages(
            '/overview/getting-started',
            '/overview/installation',
            '/overview/configuration',
            '/overview/v3-migration',
          ),
        },
        {
          text: 'Concepts',
          items: [
            ...pages('/concepts/bump-algorithm', '/concepts/change-files', '/concepts/change-types', '/concepts/groups'),
            {
              text: 'CI integration',
              link: '/concepts/ci-integration',
              collapsed: false,
              items: pages('/concepts/ci-integration/auth-helper'),
            },
            ...pages('/concepts/ai-integration', '/concepts/large-repos'),
          ],
        },
        {
          text: 'CLI commands',
          items: pages(
            '/cli/options',
            '/cli/bump',
            '/cli/change',
            '/cli/check',
            '/cli/config',
            '/cli/migrate',
            '/cli/publish',
            '/cli/sync',
          ),
        },
      ],
    },
  }),
  plugins: [
    {
      name: 'version-aware-navbar',
      define: {
        __V3_ONLY_PATHS__: [
          '/overview/v3-migration.html',
          '/cli/migrate.html',
          '/concepts/ci-integration/auth-helper.html',
        ],
      },
    },
    markdownChartPlugin({
      mermaid: true,
    }),
    redirectPlugin({
      config: {
        // convenience redirects
        '/cli': '/cli/options',
        '/config': '/overview/configuration',
        '/overview/config': '/overview/configuration',
      },
    }),
    searchPlugin({
      isSearchable: page => !page.path.startsWith('/v2/'),
    }),
  ],
});
