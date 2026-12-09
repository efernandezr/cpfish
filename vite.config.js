import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

const page = (file) => fileURLToPath(new URL(file, import.meta.url));

export default defineConfig({
  build: {
    target: 'es2022',
    // Three pages (Plan 4): the game, the team page and the admin page. Vite 8 builds with
    // rolldown, so the entries go under rolldownOptions (rollupOptions is its deprecated alias).
    rolldownOptions: {
      input: { main: page('./index.html'), team: page('./team.html'), admin: page('./admin.html') },
    },
  },
  test: {
    environment: 'node',
    include: ['tests/**/*.test.js'],
  },
});
