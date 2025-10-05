import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [
    // Make the React plugin process both .jsx and .js in src/
    react({
      jsxRuntime: 'automatic',
      include: ['src/**/*.{jsx,js,tsx,ts}'],
      exclude: [/node_modules/],
    }),
  ],

  // During dependency pre-bundling, force esbuild to treat .js as JSX
  optimizeDeps: {
    esbuildOptions: {
      loader: {
        '.js': 'jsx',
      },
    },
  },

  // During normal transforms, also allow JSX in .js under src/
  esbuild: {
    include: /src\/.*\.(jsx?|tsx?)$/,
    // (you do not need to set a global loader string here; the plugin + optimizeDeps mapping above is enough)
  },

  resolve: {
    extensions: ['.mjs', '.js', '.ts', '.jsx', '.tsx', '.json'],
  },
});
