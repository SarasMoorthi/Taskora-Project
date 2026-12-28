
import { defineConfig } from 'vite';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

const projectRoot = dirname(fileURLToPath(import.meta.url));

export default defineConfig({
    root: resolve(projectRoot, 'frontend'),

    // Keep loading .env from the main Taskora folder
    envDir: projectRoot,

    build: {
        outDir: resolve(projectRoot, 'dist'),
        emptyOutDir: true
    }
});
