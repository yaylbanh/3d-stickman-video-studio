import { defineConfig } from 'vite';
import { sceneDirectorPlugin } from './server/scene-director-api.mjs';
export default defineConfig({plugins:[sceneDirectorPlugin()]});
