import Phaser from 'phaser';

// Top-down ants, head up. o outline, b body, h highlight, l legs/antennae, m mandible, w wing.
const SPRITES: Record<string, { body: string; hi: string; rows: string[] }> = {
  queen: { body: '#e8a33d', hi: '#ffd98a', rows: [
    '....l.....l....', '.....l...l.....', '......ooo......', '.....obhbo.....', '.....obbbo.....',
    '....l.ooo.l....', '....lobbbol....', 'www.lobhbol.www', 'wwww.obbbo.wwww', '.ww..ooooo..ww.',
    '...lobbbbbol...', '...obbhbbbbo...', '..obbhhbbbbbo..', '..obbbbbbbbbo..', '..obbbbbbbbbo..',
    '...obbbbbbbo...', '....obbbbbo....', '.....ooooo.....'] },
  worker: { body: '#b5652b', hi: '#e09050', rows: [
    '...l.....l...', '....l...l....', '.....ooo.....', '....obhbo....', '....obbbo....', '.....ooo.....',
    '...l.obo.l...', '....lobol....', '...lloboll...', '...l.obo.l...', '..l.ooooo.l..',
    '...obbbbbo...', '...obhbbbo...', '...obbbbbo...', '....obbbo....', '.....ooo.....'] },
  soldier: { body: '#8f3a22', hi: '#c8603c', rows: [
    '...m.....m...', '...mm...mm...', '....mooom....', '...obbbbbo...', '...obhbbbo...', '...obbbbbo...',
    '....ooooo....', '...l.obo.l...', '....lobol....', '...lloboll...', '...l.obo.l...', '..l.ooooo.l..',
    '...obbbbbo...', '...obhbbbo...', '....obbbo....', '.....ooo.....'] },
  beetle: { body: '#55602e', hi: '#8a9a4a', rows: [
    '..l.......l..', '...l.....l...', '....ooooo....', '...obbbbbo...', 'l.obhhbbbbo.l', '.lobhbbbbbol.',
    '..obbbobbbo..', '.lobbbobbbol.', 'l.obbbobbbo.l', '..obbbobbbo..', '...obbobbo...', '....ooooo....'] },
  flag: { body: '#e8a33d', hi: '#ffd98a', rows: [
    'ohhhhhh.', 'obbbbbbh', 'obbbbbb.', 'obbbb...', 'o.......', 'o.......', 'o.......', 'oo......'] },
};

// The rival colony: same ants, blue-black shell. Texture keys get an 'r' prefix.
const RIVAL = { queen: ['#3d4a6b', '#7d93c8'], worker: ['#46557a', '#7d93c8'], soldier: ['#2f3a58', '#6a7fb0'] };

export function makeSpriteTextures(scene: Phaser.Scene) {
  const all = Object.entries(SPRITES).concat(
    Object.entries(RIVAL).map(([k, [body, hi]]) => ['r' + k, { ...SPRITES[k], body, hi }]),
  );
  for (const [key, s] of all) {
    const pal: Record<string, string> = {
      o: '#1b130c', b: s.body, h: s.hi, l: '#8a5e3a', m: '#ecc98e', w: 'rgba(230,222,205,.55)',
    };
    const tex = scene.textures.createCanvas(key, s.rows[0].length, s.rows.length)!;
    const ctx = tex.getContext();
    s.rows.forEach((r, y) => [...r].forEach((c, x) => {
      if (pal[c]) { ctx.fillStyle = pal[c]; ctx.fillRect(x, y, 1, 1); }
    }));
    tex.refresh();
  }
}
