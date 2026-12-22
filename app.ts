// Entry point of the single-file Airfly desktop app.
// scripts/build-desktop.ts generates build/assets.gen.ts (the built web app,
// embedded into the executable) and compiles this file with Bun.
import { assets } from './build/assets.gen';

(globalThis as { __AIRFLY_ASSETS__?: Record<string, string> }).__AIRFLY_ASSETS__ = assets;
process.env.NODE_ENV = 'production';

await import('./server');
