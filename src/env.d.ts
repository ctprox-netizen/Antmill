declare const __VERSION__: string; // package.json version, set by vite.config.ts
declare const __EQ_ART__: string[]; // equipment pictures present in public/assets/equipment (<id>.webp), set by vite.config.ts
declare const __BUILT__: string; // build date, YYYY-MM-DD

/// <reference types="vite-plugin-pwa/client" />

declare module 'virtual:pwa-register' {
  export interface RegisterSWOptions {
    immediate?: boolean;
    onNeedRefresh?: () => void;
    onOfflineReady?: () => void;
    onRegisteredSW?: (swScriptUrl: string, registration: ServiceWorkerRegistration | undefined) => void;
    onRegisterError?: (error: unknown) => void;
  }
  export function registerSW(options?: RegisterSWOptions): (reloadPage?: boolean) => Promise<void>;
}
declare const __EV_ART__: string[]; // event pictures present in public/assets/ui (ev-<id>.webp), set by vite.config.ts
