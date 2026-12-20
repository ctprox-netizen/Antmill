import { writeFileSync } from 'node:fs';
import { makeChapter4Coast } from '../../src/chapter4Coast.ts';
const d = makeChapter4Coast();
writeFileSync(new URL('coast.json', import.meta.url), JSON.stringify({...d, island: {...d.island, tiles: [...d.island.tiles.values()]}}));
