// 컷신: three painted scenes with a line of story, shown each time the army first enters a chapter (one set per realm).
// Click goes to the next scene at once, Esc skips the whole set. A realm with no scenes shows nothing.
import type { Realm } from './data.ts';

export interface Scene { img: string; text: string; optional?: true } // optional: a picture still to come; the scene is left out till its file is there

/** The scenes per realm, in order. img is a file in public/assets/story/. */
// The chapter-3 stories: 백십자, 황금사자, 푸른늑대.
export type StoryId = Realm | 'bandits' | 'pirates' | 'lion' | 'wolf' | 'crown' | 'clash' | 'prologue' | 'ending' | 'home' | 'convoy' | 'street' | 'throne';
export const STORIES: Record<StoryId, Scene[]> = {
  convoy: [ // 4장 2번 노드: the forest road with the siege train
    { img: 'crown-convoy.webp', text: '공성 자재를 실은 수레가 숲길로 들어섰다.\n나무 사이 어딘가에서 검은왕관의 매복이 우리를 지켜보고 있었다.' },
  ],
  street: [ // 4장 4번 노드: inside the broken gate
    { img: 'crown-street.webp', text: '부서진 성문 너머로 옛 왕도의 거리가 펼쳐졌다.\n골목마다 바리케이드가 쌓였고, 감옥에는 붙잡힌 동포들이 갇혀 있었다.' },
  ],
  throne: [ // 4장 5번 노드: before the palace
    { img: 'crown-palace.webp', text: '마침내 왕궁의 계단 아래에 섰다.\n저 대문 너머, 검은왕관의 왕이 왕좌에 앉아 우리를 기다리고 있었다.' },
  ],
  home: [ // 3장에서 여정을 마무리: the plain ending, the old capital left to the Black Crown
    { img: 'home-1.webp', text: '우리는 되찾은 옛 국경의 항구에 닻을 내렸다.\n검을 벽에 걸고, 무너진 집들에 다시 지붕을 올렸다.' },
    { img: 'home-2.webp', text: '저녁이면 바다 건너 옛 왕도 쪽으로 검은 깃발이 보였다.\n왕좌는 여전히 그들의 것이었지만, 우리는 더 이상 떠돌이가 아니었다.' },
    { img: 'home-3.webp', text: '몇 해가 지나, 아이들은 전쟁을 모른 채 자랐다.\n우리의 깃발은 이제 싸움이 아니라 집을 가리켰다.' },
  ],
  ending: [ // 4장 왕궁 결전, won: the end of the voyage
    { img: 'crown-throne.webp', text: '검은왕관의 왕 모르반이 왕좌 아래에 쓰러졌다.\n알현실을 지키던 근위대는 무기를 내려놓았다.' },
    { img: 'crown-fallen.webp', text: '검은 왕관이 대리석 바닥을 굴러 멈췄다.\n바다를 떠돌던 병사들은 텅 빈 왕좌를 오래도록 바라보았다.' },
    { img: 'crown-dawn.webp', text: '새벽, 우리는 검은 왕관을 바다에 던졌다.\n이제 이 바다엔 왕좌가 없다. 누구도 다시 떠돌지 않아도 된다.' },
  ],
  prologue: [ // a new run, before the first voyage: how the band came to be
    { img: 'dead-1.webp', text: '왕국은 긴 전쟁 끝에 무너졌다.\n왕의 깃발은 떨어졌고, 병사들은 뿔뿔이 흩어졌다.' },
    { img: 'dead-2.webp', text: '섬길 왕도, 돌아갈 고향도 없는 병사들이 하나의 깃발 아래 다시 모였다.\n우리는 폐허가 된 항구를 떠나 이름 모를 바다로 나아갔다.' },
  ],
  clash: [ // 4장 3번 노드: the ridge before the gate
    { img: 'crown-clash.webp', text: '왕도를 가로막은 검은왕관의 성벽 앞에서 연합군이 공성을 시작했다.\n망루를 빼앗고 충차를 지켜 성문을 부숴야 한다.' },
  ],
  bandits: [
    { img: 'bandits-1.webp', text: '긴 항해 끝에 안개가 걷히고, 숲 아래 작은 어촌이 보였다.\n산골짜기에 연기가 올랐다. 누군가 아침밥을 짓는 줄 알았다.' },
    { img: 'bandits-2.webp', text: '곡간은 비었고, 초가지붕이 타고 있었다.\n대문에 걸린 방패에는 검은 발톱이 금화 한 닢을 움켜쥐고 있었다.' },
    { img: 'bandits-3.webp', text: '곡식을 실어 간 수레 자국을 좇자 숲 양쪽에서 활시위가 당겨졌다.\n길을 막은 검은까마귀 도적단의 방패에도 그 발톱이 새겨져 있었다.' },
  ],
  pirates: [
    { img: 'pirates-1.webp', text: '긴 항해 끝에 섬과 섬 사이로 돛단배들이 오가는 게 보였다.\n우리는 식량을 구하려고 그 배들이 지나온 물길을 따라갔다.' },
    { img: 'pirates-2.webp', text: '포구에는 불붙은 상선들이 떠 있었다.\n부두에 선 노인이 바다를 가리키며 외쳤다. “붉은 돛이 돌아온다!”' },
    { img: 'pirates-3.webp', text: '붉은돛 해적단이 포구를 가로막고 뭍으로 밀려들었다.\n우리는 달아나는 마을 사람들을 등지고 부둣가에 방패를 세웠다.' },
  ],
  dead: [ // 1장: what the band finds once the voyage is over (the past is told before it, in the prologue)
    { img: 'dead-arrive.webp', text: '긴 항해 끝의 새벽, 안개 속에서 낯선 군도가 모습을 드러냈다.\n절벽 위에는 주인 잃은 망루만이 바다를 내려다보고 있었다.' },
    { img: 'dead-shore.webp', text: '해안 마을은 텅 비어 있었다.\n무너진 집과 부두 곁에는 무덤과 녹슨 무기만이 남아 있었다.' },
    { img: 'dead-3.webp', text: '밤이 오자 묻혀 있던 자들이 무덤에서 일어났다.\n이 섬의 망자들은 죽어서도 전쟁을 멈추지 못하고 있었다.' },
  ],
  north: [
    { img: 'north-1.webp', text: '우리는 군도를 떠나 북쪽 바다의 얼어붙은 섬에 도착했다.\n척박한 땅이었지만, 다시 시작할 기회는 있어 보였다.' },
    { img: 'north-2.webp', text: '그러나 해안 너머에서 거대한 함대가 모습을 드러냈다.\n얼음과 강철로 무장한 북방의 전사들이 내려오고 있었다.' },
    { img: 'north-3.webp', text: '그들은 이 땅을 차지하려 마을과 요새를 공격하기 시작했다.\n우리가 정착하려던 땅은 순식간에 전쟁터로 변했다.' },
  ],
  south: [
    { img: 'south-1.webp', text: '우리는 군도를 떠나 남쪽 바다의 따뜻한 섬에 도착했다.\n오아시스와 교역로가 이어진, 새 삶을 시작하기 좋은 땅이었다.' },
    { img: 'south-2.webp', text: '그러나 이곳의 교역로와 도시들은 붉은 모래 연맹의 손아래 있었다.\n그들은 자신들의 영역에 들어온 낯선 무리를 달가워하지 않았다.' },
    { img: 'south-3.webp', text: '붉은 연맹의 전사들이 빠른 기병과 투창을 앞세워 우리를 공격했다.\n새로운 터전을 마련하려던 계획은 또다시 전쟁으로 뒤덮였다.' },
  ],
  white: [
    { img: 'white-1.webp', text: '새로운 터전을 찾던 우리는 옛 왕국의 뱃길 지도를 손에 넣었다.\n고향으로 이어지는 그 뱃길의 첫 기항지는 눈 덮인 산맥의 섬이었다.' },
    { img: 'white-2.webp', text: '고갯길은 백십자 용병연맹이 장악하고 있었다.\n그들은 장창과 미늘창을 앞세워 우리의 길을 막았다.' },
    { img: 'white-3.webp', text: '고개 너머 항구에서는 옛 왕도로 가는 뱃길이 열려 있었다.\n우리는 더 이상 물러서지 않기로 했다.' },
  ],
  lion: [
    { img: 'lion-1.webp', text: '오랜 방랑 끝에 우리는 익숙한 풍경을 마주했다.\n한때 우리 왕국의 섬이었던 들판에는 낯선 깃발이 나부끼고 있었다.' },
    { img: 'lion-2.webp', text: '황금사자 왕가가 옛 성채와 마을을 차지하고 있었다.\n우리의 옛 깃발은 내려지고, 그들의 군대가 길목을 지켰다.' },
    { img: 'lion-3.webp', text: '황금사자의 기사들이 우리 앞에 진을 쳤다.\n그 너머의 옛 왕도에 닿기 위해서는 다시 검을 들어야 했다.' },
  ],
  wolf: [
    { img: 'wolf-1.webp', text: '초원으로 뒤덮인 섬에 옛 왕국의 국경 표석이 남아 있었다.\n우리는 마침내 고향의 바다에 들어섰다.' },
    { img: 'wolf-2.webp', text: '초원을 지배하는 푸른늑대 칸국이 우리의 행군을 알아차렸다.\n그들의 기마군이 푸른 깃발 아래 모여들었다.' },
    { img: 'wolf-3.webp', text: '말발굽 소리와 함께 기마군이 사방에서 몰려왔다.\n포위망 너머에는 옛 왕도로 가는 뱃길이 있었다.' },
  ],
  crown: [ // 4장 검은왕관의 해안
    { img: 'crown-1.webp', text: '옛 왕도로 가는 마지막 바다를 건넜다.\n그러나 해안은 검은왕관의 깃발로 뒤덮여 있었다.' },
    { img: 'crown-2.webp', text: '그들은 계단식 고지 위에 목책과 성벽을 겹겹이 쌓았다.\n관문을 뚫지 못하면 왕도로 가는 길은 없었다.' },
    { img: 'crown-3.webp', text: '배는 하나둘 해변에 닿았다.\n우리는 다시 깃발을 들고 첫 관문으로 향했다.' },
  ],
  west: [
    { img: 'west-1.webp', text: '우리는 다시 바다를 건너 서쪽의 넓은 섬에 닿았다.\n평원과 오래된 요새가 이어진, 척박하지만 지키기 좋은 땅이었다.' },
    { img: 'west-2.webp', text: '그러나 이 땅은 잿빛 철왕국이 노리던 곳이었다.\n철갑을 두른 군대가 국경을 넘어 마을과 요새를 장악하기 시작했다.' },
    { img: 'west-3.webp', text: '철왕국의 군대는 방패벽과 쇠뇌를 앞세워 우리의 거점을 압박했다.\n우리는 또다시 무기를 들었다. 이번에는 물러설 곳을 지키기 위해.' },
  ],
};

/** Whether a picture loads (an optional scene's file may not be there yet). */
const loads = (src: string) => new Promise<boolean>((done) => { const im = new Image(); im.onload = () => done(im.naturalWidth > 0); im.onerror = () => done(false); im.src = src; });
export async function playStory(realm: StoryId): Promise<void> {
  const base = import.meta.env.BASE_URL, all = STORIES[realm] ?? [];
  const here = all.some((s) => s.optional) ? await Promise.all(all.map((s) => (s.optional ? loads(`${base}assets/story/${s.img}`) : Promise.resolve(true)))) : all.map(() => true);
  const scenes = all.filter((_, i) => here[i]);
  if (!scenes.length) return;
  return showStory(scenes, base);
}
function showStory(scenes: Scene[], base: string): Promise<void> {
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
    // two lines, never wrapped: a line too wide for the screen shrinks the text until it fits
    const fitText = () => {
      text.style.fontSize = '';
      if (!text.isConnected) return;
      let px = parseFloat(getComputedStyle(text).fontSize);
      while (text.scrollWidth > text.clientWidth + 1 && px > 11) text.style.fontSize = `${(px *= 0.94)}px`;
    };
    const onResize = () => fitText();
    addEventListener('resize', onResize);
    const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const dissolveMs = reducedMotion ? 150 : 700;
    const blackoutMs = reducedMotion ? 100 : 450;
    let ending = false;
    let transitionUntil = 0;
    const end = () => {
      if (ending) return;
      ending = true;
      removeEventListener('resize', onResize);
      document.removeEventListener('keydown', key, true);
      const curtain = document.createElement('div');
      curtain.className = 'story-curtain';
      curtain.setAttribute('aria-hidden', 'true');
      document.body.append(curtain);
      void curtain.offsetWidth;
      curtain.classList.add('black');
      window.setTimeout(() => {
        root.remove();
        resolve(); // mount the destination beneath the fully black curtain
        requestAnimationFrame(() => requestAnimationFrame(() => {
          curtain.classList.remove('black');
          window.setTimeout(() => curtain.remove(), blackoutMs + 50);
        }));
      }, blackoutMs);
    };
    const next = () => {
      if (ending || performance.now() < transitionUntil) return;
      if (++i >= scenes.length) return end();
      const s = scenes[i];
      if (i > 0) {
        // Keep the outgoing painting opaque at its current scale; dissolve it over the new painting.
        const old = pic.cloneNode() as HTMLDivElement;
        old.className = 'story-pic story-dissolve';
        old.style.transform = getComputedStyle(pic).transform;
        pic.after(old);
        old.addEventListener('animationend', () => old.remove(), { once: true });
        window.setTimeout(() => old.remove(), dissolveMs + 50);
        transitionUntil = performance.now() + dissolveMs;
        text.classList.remove('fresh'); void text.offsetWidth; text.classList.add('fresh');
      }
      pic.style.backgroundImage = `url("${base}assets/story/${s.img}")`;
      pic.classList.remove('go', 'first'); void pic.offsetWidth; pic.classList.add('go'); if (i === 0) pic.classList.add('first'); // restart the slow push-in
      text.textContent = s.text; fitText();
      [...dots.children].forEach((d, k) => d.classList.toggle('on', k === i));
    };
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); end(); }
      else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); if (!e.repeat) next(); }
    };
    root.addEventListener('click', (e) => { if (e.target !== skip) next(); }); // click, not pointerdown: the last one must not fall through to the map under it
    skip.onclick = end;
    document.addEventListener('keydown', key, true);
    document.body.append(root);
    next();
  });
}
