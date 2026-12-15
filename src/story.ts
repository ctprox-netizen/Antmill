// 컷신: three painted scenes with a line of story, shown each time the army first enters a chapter (one set per realm).
// Click goes to the next scene at once, Esc skips the whole set. A realm with no scenes shows nothing.
import type { Realm } from './data.ts';

export interface Scene { img: string; text: string }

/** The scenes per realm, in order. img is a file in public/assets/story/. */
export const STORIES: Record<Realm, Scene[]> = {
  dead: [
    { img: 'dead-1.webp', text: '왕국은 긴 전쟁 끝에 무너졌다.\n왕의 깃발은 떨어졌고, 병사들은 뿔뿔이 흩어졌다.' },
    { img: 'dead-2.webp', text: '우리는 폐허 속에서 살아남은 병사들이었다.\n섬길 왕도, 돌아갈 고향도 없이 하나의 깃발 아래 다시 모였다.' },
    { img: 'dead-3.webp', text: '새로운 일거리를 찾아 도착한 이름 모를 군도.\n그러나 이곳에는 죽어서도 전쟁을 멈추지 못한 자들이 있었다.' },
  ],
  north: [
    { img: 'north-1.webp', text: '망자들과의 전쟁이 끝나고, 군도에는 잠시 평화가 찾아왔다.\n우리는 무너진 거점을 수습하며 새로운 삶을 준비했다.' },
    { img: 'north-2.webp', text: '그러나 평화는 오래가지 못했다.\n북쪽 바다에서 정체를 알 수 없는 군대가 모습을 드러냈다.' },
    { img: 'north-3.webp', text: '그들은 얼음과 강철로 무장한 침략자들이었다.\n군도를 차지하려는 그들과의 전쟁이 시작되었다.' },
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
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); end(); }
      else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); next(); }
    };
    root.addEventListener('click', (e) => { if (e.target !== skip) next(); }); // click, not pointerdown: the last one must not fall through to the map under it
    skip.onclick = end;
    document.addEventListener('keydown', key, true);
    document.body.append(root);
    next();
  });
}
