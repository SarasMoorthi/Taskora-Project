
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
        emptyOutDir: true,

        // Include all Taskora HTML pages
        rollupOptions: {
            input: {
                index: resolve(projectRoot, 'frontend/index.html'),
                login: resolve(projectRoot, 'frontend/login.html'),
                signup: resolve(projectRoot, 'frontend/signup.html'),
                dashboard: resolve(projectRoot, 'frontend/dashboard.html'),
                forgotPassword: resolve(projectRoot, 'frontend/forgot-password.html'),
                resetPassword: resolve(projectRoot, 'frontend/reset-password.html')
            }
        }
    }
});
