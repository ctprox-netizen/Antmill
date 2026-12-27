#!/usr/bin/env python3
"""Stop 훅: 이번 턴에 사용자에게 보인 글에 영어 문장이 있으면 끝내지 못하게 막고 한국어로 다시 쓰게 한다.
코드 블록, 인라인 코드, 링크, 파일 경로, 커밋 트레일러는 검사하지 않는다."""
import json, re, sys

def texts_this_turn(path):
    rows = []
    with open(path, encoding='utf-8') as f:
        for line in f:
            try: rows.append(json.loads(line))
            except Exception: pass
    out = []
    for r in reversed(rows):
        msg = r.get('message') or {}
        role = msg.get('role') or r.get('type')
        content = msg.get('content')
        if role == 'user':
            # 사람이 쓴 메시지(문자열 또는 text 블록)를 만나면 이번 턴의 시작
            if isinstance(content, str) or (isinstance(content, list) and any(c.get('type') == 'text' for c in content if isinstance(c, dict))):
                if not (isinstance(content, list) and all(c.get('type') == 'tool_result' for c in content if isinstance(c, dict))):
                    break
            continue
        if role == 'assistant' and isinstance(content, list):
            for c in content:
                if isinstance(c, dict) and c.get('type') == 'text': out.append(c.get('text', ''))
    return list(reversed(out))

def english_lines(text):
    t = re.sub(r'```.*?```', ' ', text, flags=re.S)
    t = re.sub(r'`[^`]*`', ' ', t)
    t = re.sub(r'https?://\S+', ' ', t)
    t = re.sub(r'\S*[/\\]\S*', ' ', t)          # 경로
    bad = []
    for line in t.splitlines():
        s = line.strip()
        if not s or re.match(r'^(Co-Authored-By|Claude-Session):', s): continue
        # 영어 단어(2글자 이상) 4개 이상이 한글 없이 이어지면 영어 문장으로 본다
        for chunk in re.split(r'[가-힣]+', s):
            words = re.findall(r"[A-Za-z][A-Za-z'’-]+", chunk)
            if len(words) >= 4 and len(' '.join(words)) >= 18:
                bad.append(s[:120]); break
    return bad

def main():
    data = json.load(sys.stdin)
    if data.get('stop_hook_active'):   # 다시 쓴 뒤에는 무한 반복을 막기 위해 통과
        return
    try: texts = texts_this_turn(data['transcript_path'])
    except Exception: return
    bad = [l for t in texts for l in english_lines(t)]
    if bad:
        print(json.dumps({'decision': 'block', 'reason':
            '사용자는 영어를 읽지 못합니다. 이번 턴에 영어 문장이 섞여 있었습니다: ' + ' | '.join(bad[:5]) +
            ' — 사과 없이, 이번 턴의 보고 내용을 전부 한국어로 다시 써서 보내세요. 코드·경로·명령어만 영어로 둡니다.'}, ensure_ascii=False))

main()
