import { copyFileSync, mkdirSync } from 'node:fs';

// Keep the source media at the repository root, but copy it into Vite's public
// directory before both web and desktop builds.
mkdirSync('public/assets/ui', { recursive: true });
copyFileSync('main_menu.webp', 'public/assets/ui/main_menu.webp');
