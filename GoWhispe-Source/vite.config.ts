import { defineConfig } from 'vite';

const GLB_FILES = [
  'desk_props.glb',
  'room_environment.glb',
  'track_coaster.glb',
];

const GSTATIC_MODELS_PATH = '/aistudio/starter-apps/desk-racer/models';

// Only proxy the known GLB files. Rejects path traversal ('..', encoded
// '%2e%2e' / '%2f', backslashes) and drops query strings by construction.
function safeModelsRewrite(prefix: RegExp) {
  return (reqPath: string) => {
    const rest = reqPath.replace(prefix, '').split('?')[0].split('#')[0];
    let file = '';
    try {
      file = decodeURIComponent(rest).replace(/^\/+/, '');
    } catch {
      file = '';
    }
    if (!GLB_FILES.includes(file)) {
      return `${GSTATIC_MODELS_PATH}/__not_found__.glb`;
    }
    return `${GSTATIC_MODELS_PATH}/${file}`;
  };
}

const gstaticModelsProxy = {
  '/api/gstatic-models': {
    target: 'https://www.gstatic.com',
    changeOrigin: true,
    rewrite: safeModelsRewrite(/^\/api\/gstatic-models/),
  },
};

export default defineConfig({
  server: {
    port: 3000,
    host: '0.0.0.0',
    proxy: gstaticModelsProxy,
  },
  preview: {
    port: 3000,
    host: '0.0.0.0',
    proxy: gstaticModelsProxy,
  },
});
