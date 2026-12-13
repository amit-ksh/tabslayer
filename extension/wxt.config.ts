import { defineConfig } from 'wxt';
import tailwindcss from '@tailwindcss/vite';

// See https://wxt.dev/api/reference/wxt/interfaces/inlineconfig.html
export default defineConfig({
  modules: ['@wxt-dev/module-react'],
  vite: () => ({
    plugins: [tailwindcss()],
  }),
  manifest: {
    name: 'TABSLAYER',
    description: 'Your tabs become monsters. Clean up your browser by playing an RPG.',
    minimum_chrome_version: '121',
    permissions: ['tabs', 'tabGroups', 'bookmarks', 'storage', 'sidePanel'],
    action: { default_title: 'Enter the Dungeon' },
  },
});
