// 컷신: three painted scenes with a line of story, shown each time the army first enters a chapter (one set per realm).
// Click goes to the next scene at once, Esc skips the whole set. A realm with no scenes shows nothing.
import type { Realm } from './data.ts';

export interface Scene { img: string; text: string }

/** The scenes per realm, in order. img is a file in public/assets/story/. */
export const STORIES: Record<Realm, Scene[]> = {
  dead: [
    { img: 'dead-1.webp', text: '왕국은 긴 전쟁 끝에 무너졌다.\n왕의 깃발은 떨어졌고, 병사들은 뿔뿔이 흩어졌다.' },
    { img: 'dead-2.webp', text: '우리는 폐허 속에서 살아남은 병사들이었다.\n섬길 왕도, 돌아갈 고향도 없이 하나의 깃발 아래 다시 모였다.' },
    { img: 'dead-3.webp', text: '새로운 삶을 찾아 도착한 이름 모를 군도.\n그러나 이곳에는 죽어서도 전쟁을 멈추지 못한 자들이 있었다.' },
  ],
  north: [
    { img: 'north-1.webp', text: '우리는 군도를 떠나 차가운 북쪽 해안에 도착했다. 새로운 터전을 찾기에는 척박한 땅이었지만, 적어도 다시 시작할 기회는 있어 보였다.' },
    { img: 'north-2.webp', text: '그러나 해안 너머에서 거대한 함대가 모습을 드러냈다. 얼음과 강철로 무장한 북방의 전사들이 남쪽으로 내려오고 있었다.' },
    { img: 'north-3.webp', text: '그들은 이 땅을 차지하기 위해 마을과 요새를 공격하기 시작했다. 우리가 정착하려던 땅은 순식간에 전쟁터로 변했다.' },
  ],
  south: [
    { img: 'south-1.webp', text: '우리는 군도를 떠나 따뜻한 남쪽 땅에 도착했다.\n넓은 평원과 풍부한 교역로가 이어진 곳. 새로운 삶을 시작하기에 나쁘지 않은 땅이었다.' },
    { img: 'south-2.webp', text: '그러나 이 지역의 교역로와 도시들은 이미 남방 붉은 모래 연맹의 영향력 아래 있었다.\n그들은 자신들의 영역에 들어온 낯선 무리를 달가워하지 않았다.' },
    { img: 'south-3.webp', text: '붉은 연맹의 전사들이 빠른 기병과 투창을 앞세워 우리를 공격했다.\n새로운 터전을 마련하려던 계획은 또다시 전쟁으로 뒤덮였다.' },
  ],
  white: [
    { img: 'west-1.webp', text: '산간 교역로 너머에 왕국의 옛 길이 남아 있었다.\n우리는 몰락한 땅으로 되돌아갈 길을 찾았다.' },
    { img: 'west-1.webp', text: '백십자 용병연맹이 고갯길과 마을을 점령했다.\n그들은 긴 장창과 미늘창으로 길을 틀어막았다.' },
    { img: 'west-1.webp', text: '더는 돌아갈 길이 없었다.\n우리는 그들의 방진을 넘어 산맥 너머로 나아가야 했다.' },
  ],
  west: [
    { img: 'west-1.webp', text: '우리는 군도를 떠나 대륙 서쪽의 산악지대에 도착했다.\n험준한 산맥과 오래된 요새가 이어진 땅. 척박하지만 외부의 위협을 막기에는 적합해 보였다.' },
    { img: 'west-2.webp', text: '그러나 이 지역은 잿빛 철왕국의 영토 확장 계획에 포함되어 있었다.\n철갑을 두른 군대가 국경을 넘어오며 주변의 마을과 요새를 장악하기 시작했다.' },
    { img: 'west-3.webp', text: '철왕국의 군대는 방패벽과 쇠뇌를 앞세워 우리의 거점을 압박했다.\n우리는 또다시 무기를 들어야 했다. 이번에는 물러설 곳을 만들기 위해서였다.' },
  ],
};

export function playStory(realm: Realm): Promise<void> {
  const scenes = STORIES[realm] ?? [];
  if (!scenes.length) return Promise.resolve();
  const base = import.meta.env.BASE_URL;
  for (const s of scenes) new Image().src = `${base}assets/story/${s.img}`; // warm the cache so clicks never wait
  return new Promise((resolve) => {
    const root = document.createElement('div');
    root.className = 'story';
    root.setAttribute('role', 'dialog');
    root.setAttribute('aria-modal', 'true');
    const pic = document.createElement('div'); pic.className = 'story-pic';
    const text = document.createElement('p'); text.className = 'story-text';
    const dots = document.createElement('div'); dots.className = 'story-dots';
    const skip = document.createElement('button'); skip.type = 'button'; skip.className = 'story-skip'; skip.textContent = 'ESC 건너뛰기';
    dots.append(...scenes.map(() => document.createElement('i')));
    root.append(pic, text, dots, skip);
    let i = -1;
    const end = () => { document.removeEventListener('keydown', key, true); root.remove(); resolve(); };
    const next = () => {
      if (++i >= scenes.length) return end();
      const s = scenes[i];
      pic.style.backgroundImage = `url("${base}assets/story/${s.img}")`;
      pic.classList.remove('go'); void pic.offsetWidth; pic.classList.add('go'); // restart the slow push-in
      text.textContent = s.text;
      [...dots.children].forEach((d, k) => d.classList.toggle('on', k === i));
    };
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); end(); }
      else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); next(); }
    };
    root.addEventListener('click', (e) => { if (e.target !== skip) next(); }); // click, not pointerdown: the last one must not fall through to the map under it
    skip.onclick = end;
    document.addEventListener('keydown', key, true);
    document.body.append(root);
    next();
  });
}
