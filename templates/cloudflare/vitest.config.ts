import { cloudflareTest } from '@cloudflare/vitest-plugin';
import { defineConfig } from 'vite-plus';

// Tests laufen im echten Workers-Runtime (workerd) mit lokaler D1 —
// die Bindings kommen aus cloudflare.config.ts.
export default defineConfig({
  plugins: [cloudflareTest({ config: true })],
  test: {
    include: ['test/**/*.test.ts'],
  },
});
