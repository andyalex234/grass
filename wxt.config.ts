import { defineConfig } from 'wxt';

export default defineConfig({
  modules: ['@wxt-dev/module-react'],
  manifest: {
    name: 'Grass',
    description: "A pause that asks why you're here, checks back when time's up, and hands the job to AI when it can.",
    permissions: ['storage', 'tabs', 'unlimitedStorage'],
    action: { default_title: 'Grass' },
    web_accessible_resources: [{ resources: ['fonts/*'], matches: ['<all_urls>'] }],
  },
});
