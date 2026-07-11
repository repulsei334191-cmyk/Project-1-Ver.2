import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import fs from 'fs';
import {defineConfig} from 'vite';

// Automatically generate assets list based on files in assets/3d assets
const generateAssetsList = () => {
  const dirPath = path.resolve(process.cwd(), 'assets/3d assets');
  let files: string[] = [];
  if (fs.existsSync(dirPath)) {
    files = fs.readdirSync(dirPath).filter(f => f.endsWith('.fbx'));
  }
  const outputPath = path.resolve(process.cwd(), 'src/assetsList.json');
  fs.writeFileSync(outputPath, JSON.stringify({ files }, null, 2));
};
generateAssetsList();

// Custom plugin to serve assets statically in dev and copy to dist/assets on build
const serveAssetsPlugin = () => {
  return {
    name: 'serve-assets-plugin',
    configureServer(server: any) {
      server.middlewares.use((req: any, res: any, next: any) => {
        if (req.url && req.url.startsWith('/assets/')) {
          const decodedUrl = decodeURIComponent(req.url);
          const filePath = path.join(process.cwd(), decodedUrl);
          if (fs.existsSync(filePath) && fs.statSync(filePath).isFile()) {
            res.setHeader('Content-Type', 'application/octet-stream');
            fs.createReadStream(filePath).pipe(res);
            return;
          }
        }
        next();
      });
    },
    closeBundle() {
      const srcDir = path.resolve(process.cwd(), 'assets');
      const destDir = path.resolve(process.cwd(), 'dist/assets');
      
      const copyDir = (src: string, dest: string) => {
        if (!fs.existsSync(src)) return;
        fs.mkdirSync(dest, { recursive: true });
        const entries = fs.readdirSync(src, { withFileTypes: true });
        for (const entry of entries) {
          const srcPath = path.join(src, entry.name);
          const destPath = path.join(dest, entry.name);
          if (entry.isDirectory()) {
            copyDir(srcPath, destPath);
          } else {
            fs.copyFileSync(srcPath, destPath);
          }
        }
      };
      
      copyDir(srcDir, destDir);
    }
  };
};

export default defineConfig(() => {
  return {
    plugins: [react(), tailwindcss(), serveAssetsPlugin()],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modifyâfile watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
