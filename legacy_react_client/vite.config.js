import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
// allowedHosts: the dev server may also be opened through an ngrok tunnel (Vite refuses unknown host names).
export default defineConfig({plugins:[react()],server:{port:5173,allowedHosts:['.ngrok-free.dev','.ngrok-free.app','.ngrok.app'],proxy:{'/api':'http://127.0.0.1:8000'}},build:{outDir:'dist'}});
