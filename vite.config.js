import {defineConfig} from 'vite';
import {clubApi} from './scripts/club-api.js';
export default defineConfig({
  server:{host:'127.0.0.1',port:5182,strictPort:true},
  optimizeDeps:{noDiscovery:true,include:[]},
  plugins:[{
    name:'club-local-access',
    apply:'serve',
    configureServer(server){server.middlewares.use('/__club',clubApi());}
  }]
});