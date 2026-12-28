// 번역할 문장 목록 뽑기: 코드와 index.html에 적힌 한국어 문장을 모아 docs/i18n/strings-ko.json 으로 쓴다.
// 문장 → 나오는 곳(파일:줄). `${...}`가 들어간 문장은 {0}, {1} 자리표로 바꿔 패턴 번역 후보로 따로 모은다.
// 쓰는 법: node tools/i18n-extract.cjs   (번역 방법은 docs/i18n.md)
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');
const skip = new Set(['patchnotes.ts', 'i18n.ts']); // 패치 노트는 번역하지 않는다
const files = fs.readdirSync(path.join(root, 'src')).filter((f) => f.endsWith('.ts') && !f.endsWith('.test.ts') && !skip.has(f)).map((f) => path.join('src', f));
files.push('index.html');
const exact = {}, patterns = {};
const hangul = /[가-힣]/;
const put = (bag, text, where) => { (bag[text] ??= []).push(where); };
for (const file of files) {
  const lines = fs.readFileSync(path.join(root, file), 'utf8').split('\n');
  lines.forEach((line, i) => {
    const where = `${file}:${i + 1}`;
    if (/^\s*(\/\/|\*|\/\*)/.test(line)) return; // 주석
    const code = line.replace(/\/\/ .*$/, '');
    if (file.endsWith('.html')) {
      for (const m of code.matchAll(/>([^<>]*[가-힣][^<>]*)</g)) put(exact, m[1].trim(), where);
      for (const m of code.matchAll(/(?:title|aria-label|placeholder|alt)="([^"]*[가-힣][^"]*)"/g)) put(exact, m[1].trim(), where);
      return;
    }
    for (const m of code.matchAll(/'((?:[^'\\]|\\.)*)'|"((?:[^"\\]|\\.)*)"|`((?:[^`\\]|\\.)*)`/g)) {
      const raw = m[1] ?? m[2] ?? m[3];
      if (!raw || !hangul.test(raw)) continue;
      if (m[3] !== undefined && raw.includes('${')) { let n = 0; put(patterns, raw.replace(/\$\{[^}]*\}/g, () => `{${n++}}`), where); }
      else put(exact, raw, where);
    }
  });
}
const out = path.join(root, 'docs', 'i18n');
fs.mkdirSync(out, { recursive: true });
const sort = (o) => Object.fromEntries(Object.keys(o).sort().map((k) => [k, o[k]]));
fs.writeFileSync(path.join(out, 'strings-ko.json'), JSON.stringify({ exact: sort(exact), patterns: sort(patterns) }, null, 1) + '\n');
console.log(`문장 ${Object.keys(exact).length}개, 패턴 ${Object.keys(patterns).length}개 → docs/i18n/strings-ko.json`);
