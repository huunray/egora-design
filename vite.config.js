import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// GH_PAGES=1 builds for https://huunray.github.io/egora-design/ ; Vercel and localhost stay at /
export default defineConfig({ base: process.env.GH_PAGES ? '/egora-design/' : '/', plugins: [react()] });
