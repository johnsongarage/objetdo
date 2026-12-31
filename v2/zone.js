'use strict';
// ────────────────────────────────────────────────────────────
// 오브젯도 v2 — 칸·물건 관리
//   ① 물건 창: 지도·구역 고치기에서 칸을 누르면 사진 위로 올라오는 창 (11/10). 사진은 그대로 보이고, 다른 칸을 누르면 그 칸으로 바뀐다
//      주소 끝에 ?sp=사진&sz=칸 이 붙는다 → 폰의 '뒤로'를 누르면 창만 닫힌다
//   ② 칸 화면 #/zone/사진/칸: 물건 창의 '자세히' · 찾은 결과의 '물건 넣기·고치기'
//   둘 다 같은 것: 물건 넣기(쓰기·쉼표·붙여 넣기·말로) · 자주 쓰는 물건 후보(자리 미정 먼저, 입력칸 바로 아래) · 물건 카드(재고·최소·유통기한·메모·즐겨찾기·빼기)
//   v1 칸 창과 같은 규칙: 고치면 그 칸 확인 날짜가 오늘로, 새로 쓴 물건은 자주 쓰는 물건 맨 앞에, 칸에 들어간 물건은 자리 미정에서 빠진다
//   v1과 다른 점: 닫을 때가 아니라 고칠 때마다 바로 저장 (넣기·빼기는 '되돌리기')
//   넣은 뒤엔 입력칸은 그대로 두고 목록만 다시 그린다 → 키보드가 내려가지 않아 여러 개를 이어서 쓸 수 있다
// ────────────────────────────────────────────────────────────
addCSS(`
.zz-title { display: block; width: 100%; margin: 0; padding: 0 0 2px; border: 0; border-bottom: 1px solid transparent; background: transparent; font-family: var(--serif); font-size: 28px; font-weight: 700; line-height: 1.3; color: var(--ink); border-radius: 0; }
.zz-title:focus { outline: 0; border-bottom-color: var(--ink); }
.zz-headrow { display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; margin-top: 22px; }
.zz-headrow .meta { padding: 8px 0 0; flex: none; }
.zz-sub { margin: 2px 0 0; font-size: 14px; color: var(--sub); }
.zz-ph { margin-top: 16px; }
.zz-ph .ph { width: min(100%, calc(24vh * var(--ar))); margin: 0; }
.zz-phbtn { display: block; width: 100%; padding: 0; border: 0; background: none; cursor: pointer; }
.zz-add { margin-top: 22px; }
.zz-sug { margin-top: 4px; }
.zz-sug .row { min-height: 50px; font-size: 15px; }
.zz-sug .row span small { display: block; font-size: 12px; color: var(--sub); }
.zz-sug .row b { font-weight: 500; }
.zz-sug .row em { flex: none; font-style: normal; font-size: 14px; color: var(--accent); text-decoration: underline; text-underline-offset: 3px; }
.zz-ask { margin-top: 14px; padding: 14px 16px; border: 1px solid var(--line); background: var(--sheet); }
.zz-ask p { margin: 0 0 10px; font-size: 14px; }
.zz-ask .chips { margin-top: 0; }
.zz-ask .chip { min-height: 38px; font-size: 14px; }
.zz-it { display: flex; align-items: center; gap: 10px; width: 100%; min-height: 54px; padding: 8px 0; border: 0; border-bottom: 1px solid var(--line); background: none; text-align: left; font-size: 17px; cursor: pointer; }
.zz-it .nm { flex: 1; min-width: 0; position: relative; padding-left: 16px; }
.zz-it .nm::before { content: ''; position: absolute; left: 2px; top: .66em; width: 6px; height: 6px; border-radius: 50%; background: var(--accent); }   /* 11/17 가르시아: 물건끼리 구분이 잘 되게 앞에 점 */
.zz-it .nm small { display: block; font-size: 13px; color: var(--sub); }
.zz-it .nm small.memo-h { color: var(--mute); opacity: .85; }   /* 아직 메모를 안 써 본 사람에게만: 누르면 메모를 쓸 수 있다는 것 (11/11) */
.zz-memo.zz-new { animation: zzNew 1.6s ease-out; }
.zz-it .pin { color: var(--accent); margin-right: 4px; }
.zz-it.open { border-bottom-color: transparent; }
.zz-card { margin: 0 0 12px; padding: 16px; border: 1px solid var(--line); background: var(--sheet); }
.zz-f { display: flex; align-items: center; justify-content: space-between; gap: 12px; min-height: 52px; font-size: 15px; color: var(--sub); }
.zz-f + .zz-f { border-top: 1px solid var(--line2); }
.zz-step { display: flex; align-items: center; gap: 8px; color: var(--ink); }
.zz-step button { width: 44px; height: 44px; border: 1px solid var(--ink); border-radius: 2px; background: none; font-size: 20px; cursor: pointer; }
.zz-step input { width: 52px; text-align: center; font-family: var(--serif); font-size: 20px; }
.zz-card input[type=date], .zz-card input[type=search] { border: 0; border-bottom: 1px solid var(--ink); background: transparent; font: inherit; font-size: 16px; color: var(--ink); padding: 6px 0; border-radius: 0; min-width: 0; }
.zz-card input[data-num] { width: 64px; text-align: center; }
.zz-card .zz-memo { display: block; padding: 10px 0 4px; border-top: 1px solid var(--line2); }
.zz-card .zz-memo span { display: block; font-size: 13px; color: var(--sub); }
.zz-card .zz-memo input { width: 100%; }
.zz-card-foot { display: flex; justify-content: space-between; align-items: center; margin-top: 10px; padding-top: 6px; border-top: 1px solid var(--line2); }
.zz-card-foot button { min-height: 44px; border: 0; background: none; font-size: 15px; cursor: pointer; padding: 0; }
.zz-card-foot .rm { color: var(--accent); }
.zz-low { color: var(--warn); font-size: 13px; }
.zz-more { min-height: 44px; border: 0; background: none; padding: 0; color: var(--accent); font-size: 14px; text-decoration: underline; text-underline-offset: 3px; cursor: pointer; }
.zz-foot { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 6px 18px; margin-top: 30px; padding-bottom: 26px; }
.zz-foot button, .zz-foot a { min-height: 44px; border: 0; background: none; padding: 0; font-size: 15px; text-decoration: underline; text-underline-offset: 4px; cursor: pointer; color: var(--ink); }
.zz-foot .danger { color: var(--warn); }
.hint:empty { display: none; }
.zz-chips-lab { margin: 12px 0 0; font-size: 12px; letter-spacing: .04em; color: var(--sub); }

/* 물건 창 — 아래에서 올라오지만 뒤를 가리지 않는다 (사진을 보면서 넣고, 다른 칸을 눌러 바꾼다) */
.zs { position: fixed; left: 0; right: 0; bottom: var(--kb, 0px); z-index: 35; width: 100%; max-width: 480px; margin: 0 auto; display: flex; flex-direction: column; max-height: min(52vh, calc(var(--vvh, 100vh) - 72px)); background: var(--bg); border-top: 1.5px solid var(--ink); box-shadow: 0 -10px 30px rgba(36, 30, 26, .16); padding-bottom: env(safe-area-inset-bottom); }
.zs.up { animation: zsUp .2s ease-out; }
@keyframes zsUp { from { transform: translateY(26px); opacity: .5; } }
.zs-head { flex: none; display: flex; align-items: center; gap: 12px; padding: 10px 4px 4px var(--gut); }
.zs-n { flex: none; min-width: 34px; height: 34px; padding: 0 7px; display: flex; align-items: center; justify-content: center; background: var(--accent); color: var(--on-accent); font-family: var(--serif); font-size: 19px; font-weight: 700; }
.zs-tt { flex: 1; min-width: 0; }
.zs-name { display: block; width: 100%; margin: 0; padding: 0; border: 0; border-bottom: 1px solid transparent; background: transparent; font-family: var(--serif); font-size: 20px; font-weight: 700; line-height: 1.35; color: var(--ink); border-radius: 0; }
.zs-name:focus { outline: 0; border-bottom-color: var(--ink); }
.zs-name::placeholder { color: var(--ink); }
.zs-tt small { display: block; font-size: 12px; color: var(--sub); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.zs-x { flex: none; width: 48px; height: 48px; border: 0; background: none; font-size: 28px; line-height: 1; color: var(--sub); cursor: pointer; }
.zs-body { flex: 1 1 auto; min-height: 0; overflow-y: auto; overscroll-behavior: contain; -webkit-overflow-scrolling: touch; padding: 0 var(--gut) 12px; }
.zs-body .field input { padding: 10px 0; }
.zs-chips { display: flex; gap: 8px; overflow-x: auto; scrollbar-width: none; margin: 6px calc(-1 * var(--gut)) 0; padding: 0 var(--gut) 2px; }
.zs-chips::-webkit-scrollbar { display: none; }
.zs-chips .chip { flex: none; min-height: 42px; padding: 0 14px; font-size: 15px; white-space: nowrap; }
.zs-body .sec-head { margin-top: 16px; }
.zs-body .empty { margin: 14px 0 4px; }
.zs-more { display: flex; flex-wrap: wrap; align-items: center; gap: 0 20px; margin-top: 22px; }
.zs-more .danger { margin-left: auto; }
.zs-more button { min-height: 44px; border: 0; background: none; padding: 0; font-size: 14px; text-decoration: underline; text-underline-offset: 4px; color: var(--sub); cursor: pointer; }
.zs-more .danger { color: var(--warn); }
.zs-foot { flex: none; display: grid; grid-template-columns: minmax(0, .85fr) minmax(0, 1.15fr) minmax(0, 1.15fr); gap: 8px; padding: 8px var(--gut) 10px; border-top: 1px solid var(--line); }
.zs-foot .btn { min-height: 50px; padding: 0 6px; font-size: 15px; white-space: nowrap; }
/* 창 안 순서 (11/12 바꿈, 가르시아 "구역을 누르면 나오는 화면이 직관적으로 안 와닿아 · 치명적이야 바꿔라"):
   위 '이 칸의 물건'(상자를 열면 안에 든 것부터) · 그 아래 '+ 물건 넣기' 줄 — 누르거나 쓰기 시작하면 후보가 펼쳐진다 · 맨 아래 링크
   (11/10엔 위 '넣기'(옅은 바탕) · 가운데 목록 — 넣는 사람 기준이라 열어 보는 사람에겐 거꾸로였다) */
.zs-add { margin-top: 2px; }
/* 넣기 줄 하나만 창 아래에 붙어 있다 (물건이 많아 목록을 굴려도 늘 보이게 · 안내·자주 쓰는 물건은 그 아래로 이어진다 — 붙는 덩어리가 커서 목록을 가리지 않게) */
.zs-body .zs-addrow { position: sticky; bottom: 0; z-index: 2; margin: 2px calc(-1 * var(--gut)) 0; padding: 0 var(--gut); background: var(--bg); box-shadow: 0 -12px 12px -14px rgba(36, 30, 26, .35); }
.zs-addx { padding-bottom: 4px; }
/* 창 안쪽 아래 여백은 맨 끝 줄로 옮긴다: 여백이 있으면 붙은 넣기 줄 밑 그 틈으로 뒤에 깔린 물건 이름이 비친다 */
#zsBody { padding-bottom: 0; }
#zsBody > .zs-more { padding-bottom: 12px; }
.zs-list-h { display: flex; justify-content: space-between; align-items: baseline; margin-top: 8px; padding-bottom: 8px; border-bottom: 1.5px solid var(--ink); }
.field.zz-addrow { border-bottom: 1px dashed var(--line); }
.field.zz-addrow:focus-within { border-bottom: 1.5px solid var(--ink); }
.zz-plus { flex: none; width: 22px; margin-right: -4px; font-size: 24px; font-weight: 300; line-height: 1; color: var(--accent); text-align: center; }
.chip.zz-cand { border-style: dashed; }
.chip.zz-cand::before { content: '+'; margin-right: 5px; color: var(--accent); font-weight: 600; }
.zz-it .chev { flex: none; margin-left: 2px; color: var(--mute); font-size: 20px; line-height: 1; transition: transform .15s ease; }
.zz-it.open .chev { transform: rotate(90deg); }
@media (prefers-reduced-motion: reduce) { .zz-it .chev { transition: none; } }
.zs-list-h b { font-family: var(--serif); font-size: 18px; font-weight: 700; }
#zzCount em { font-style: normal; font-weight: 400; color: var(--sub); margin-left: 6px; }
.zs-list-h span { font-size: 12px; color: var(--sub); }
.zs-body .zz-it { min-height: 50px; font-size: 16px; }
.zs-body .zz-it .nm { font-weight: 500; }
.zs-body .zz-it .nm small { margin-top: 2px; font-weight: 400; }
#zzItems > .zz-it:last-child { border-bottom: 0; }
/* 손잡이: 끌어서 창 높이 맞추기 (폰·좁은 화면) — 맞춘 높이는 기억, 두 번 누르면 처음 크기 */
.zs-grab { flex: none; display: flex; justify-content: center; align-items: center; height: 20px; margin-bottom: -8px; cursor: ns-resize; touch-action: none; }
.zs-grab i { width: 44px; height: 4px; border-radius: 2px; background: var(--line); }
.zs.sized { height: min(calc(var(--vvh, 100vh) * var(--zsfrac, .52)), calc(var(--vvh, 100vh) - 72px)); max-height: none; }
body.zs-on .app { padding-bottom: calc(var(--zsh, 50vh) + 8px); }
body.zs-on .toast { bottom: calc(var(--zsh, 50vh) + var(--kb, 0px) + 10px); }
.zn.cur { border: calc(3px * var(--k)) solid var(--accent); box-shadow: 0 0 0 calc(2px * var(--k)) #fff; z-index: 4; }
.zn.cur b { background: var(--accent); color: #fff; }
.zrow.cur { background: var(--hl); box-shadow: -10px 0 0 var(--hl), 10px 0 0 var(--hl); }
/* 넓은 화면(PC · app.css와 같은 1024px): 창을 화면 오른쪽 끝에 세로로 길게 (위아래를 다 써서 안쪽 스크롤도 줄어든다).
   1280px 이상은 본문을 그대로 두고 창이 오른쪽 단(칸 목록) 위에 겹친다 — 사진이 안 움직인다 (app.css).
   작은 PC(1024~1279)만 본문을 창 왼쪽으로 좁혀(오른쪽 여백) 한 단으로 — 두 단이면 창이 사진을 가린다 */
@media (min-width: 1024px) {
    .zs, .zs.sized { top: 12px; bottom: 12px; left: auto; right: 12px; width: 420px; max-width: 420px; height: auto; max-height: none; margin: 0; border: 1px solid var(--ink); box-shadow: 0 12px 40px rgba(36, 30, 26, .18); }
    .zs.up { animation-name: zsSide; }
    .zs-grab { display: none; }
    body.zs-on .app { padding-bottom: 0; }
    body.zs-on .toast { bottom: calc(18px + env(safe-area-inset-bottom)); left: calc(50% + var(--sidew, 0px) / 2 - 222px); }
}
/* 본문 폭이 줄어드는 걸 천천히 하면 그동안 사진 자리가 움직여 '고른 칸 보이게'(zsReveal)가 빗나간다 → 바로 */
@media (min-width: 1024px) and (max-width: 1279px) { body.zs-on .app { padding-right: 444px; } }
@keyframes zsSide { from { transform: translateX(24px); opacity: .5; } }
/* 움직임 (11/10): 물건 창이 닫힐 땐 내려가며(PC는 오른쪽으로) · 넣은 물건은 목록으로 날아 들어가 그 줄이 잠깐 빛나고 물건 수가 톡 */
.zs.zs-out { animation: zsDown .2s ease-in forwards; }
@keyframes zsDown { to { transform: translateY(44px); opacity: 0; } }
@keyframes zsSideOut { to { transform: translateX(32px); opacity: 0; } }
@media (min-width: 1024px) { .zs.zs-out { animation-name: zsSideOut; } body.zs-on .toast.lift { bottom: calc(92px + env(safe-area-inset-bottom)); } }
.zz-fly { position: fixed; left: 0; top: 0; z-index: 60; padding: 6px 12px; border-radius: 999px; background: var(--ink); color: var(--on-ink); font-size: 15px; font-weight: 500; line-height: 1.3; white-space: nowrap; pointer-events: none; box-shadow: 0 6px 16px rgba(36, 30, 26, .22); }
.zz-it.zz-new { animation: zzNew 1.6s ease-out; }
@keyframes zzNew { 0% { background: transparent; } 28% { background: var(--accent-soft); } 100% { background: transparent; } }
#zzCount em.bump { display: inline-block; animation: zzBump .45s ease-out .34s; }
@keyframes zzBump { 45% { transform: scale(1.4); color: var(--accent); } }
/* 창을 닫은 칸: 빨간 테두리가 바로 꺼지지 않고 잠깐 남았다 사라진다 (PC — 어느 칸을 닫았는지 눈에 남게) */
.zn.was { z-index: 4; animation: znWas 1.2s ease-out; }
.zn.was b { animation: znWasB 1.2s ease-out; }
@keyframes znWas { from { border: calc(3px * var(--k)) solid var(--accent); box-shadow: 0 0 0 calc(2px * var(--k)) #fff; } }
@keyframes znWasB { from { background: var(--accent); color: #fff; } }
.zn.undo-glow-z { z-index: 4; animation: znWas 1.5s ease-out; }   /* 되돌리기로 살아난 칸 (11/11) */
.zn.undo-glow-z b { animation: znWasB 1.5s ease-out; }
@media (prefers-reduced-motion: reduce) { .zn.undo-glow-z, .zn.undo-glow-z b { animation: none; } }
@media (prefers-reduced-motion: reduce) { .zs.up, .zn.was, .zn.was b, .zs.zs-out, .zz-it.zz-new, #zzCount em.bump { animation: none; } .app { transition: none; } }
`);

const MIC_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="3" width="6" height="11" rx="3"></rect><path d="M5 11a7 7 0 0 0 14 0"></path><line x1="12" y1="18" x2="12" y2="21"></line></svg>';
let zz = null; // { key, pid, zi, open, more, listening, mode: 'screen' | 'sheet' }
function zoneHash(pid, zi) { return `#/zone/${encodeURIComponent(pid)}/${zi}`; }
function openZone(pid, zi) { nav(zoneHash(pid, zi)); }
function zzCur() { const p = zz && photoById(zz.pid), z = p && p.zones[zz.zi]; return z ? { p, z, zi: zz.zi } : null; }
const zzRoot = () => (zz && zz.mode === 'sheet' ? $('#zsheet') : $('#s-zone'));
const zzQ = (sel) => { const r = zzRoot(); return r ? r.querySelector(sel) : null; };
const zzShown = () => !!zz && (zz.mode === 'sheet' ? zsOpen() : cur === 'zone');

// ── 두 모양이 같이 쓰는 조각 ──
function zzCands(z) { // 자주 쓰는 물건 후보: 자리 미정 먼저, 이 칸에 이미 있는 건 빼고
    const inbox = inboxItems().map(x => x.name), have = new Set(z.items.map(i => i.name));
    return { inbox, list: [...new Set([...inbox, ...loadBaseItems()])].filter(n => !have.has(n)) };
}
function zzExample(z) {
    const have = new Set(z.items.map(i => i.name)), exHere = exampleNames(3).filter(n => !have.has(n));
    return (exHere.length ? exHere : (useMode() === 'home' ? ['건전지', '테이프', '가위'] : ['빨대', '컵홀더', '냅킨'])).slice(0, 2).join(', ');
}
function zzFieldHTML(z, hint) { return zzFieldRowHTML(z) + zzFieldRestHTML(hint); }
function zzFieldRestHTML(hint) { return `<p class="hint" id="zzHint">${hint || ''}</p>
        <div class="zz-sug rows" id="zzSug"></div>`; }
const zzPh = (z) => zz.mode === 'sheet' ? '물건 넣기 · 쉼표로 여러 개' : `예: ${zzExample(z)}`; // 창은 좁아서 짧게 (예시는 누르면 펼쳐지는 자주 쓰는 물건이 대신)
function zzFieldRowHTML(z) {
    return `<div class="field zz-addrow"><span class="zz-plus" aria-hidden="true">+</span><input id="zzIn" type="search" enterkeyhint="done" autocomplete="off" placeholder="${esc(zzPh(z))}" aria-label="넣을 물건 이름"><button type="button" class="icon-btn${zz.listening ? ' on' : ''}" data-act="zzMic" aria-label="말로 넣기">${MIC_SVG}</button></div>`;
}
const zzChip = (n, inbox) => `<button type="button" class="chip zz-cand" data-act="zzPut" data-n="${esc(n)}">${esc(n)}${inbox.includes(n) ? '<small>자리 미정</small>' : ''}</button>`;
function zzChipsHTML(z) {
    const { inbox, list } = zzCands(z); if (!list.length) return '';
    if (zz.mode === 'sheet') return `<p class="zz-chips-lab">자주 쓰는 물건 · 누르면 이 칸에 넣어요</p><div class="zs-chips" id="zzChipRow">${list.slice(0, 40).map(n => zzChip(n, inbox)).join('')}</div>`;
    const shown = zz.more ? list : list.slice(0, 10);
    return `<p class="zz-chips-lab">자주 쓰는 물건 · 누르면 이 칸에 넣어요</p><div class="chips" style="margin-top:8px">${shown.map(n => zzChip(n, inbox)).join('')}</div>`
        + (list.length > shown.length ? `<button type="button" class="zz-more" data-act="zzMore">${list.length - shown.length}개 더 보기</button>` : '');
}
function zzAskHTML() {
    if (needIndustryAsk() && zz.mode === 'sheet') // 창에선 한 줄로 (옆으로 밀어 고르기)
        return `<p class="zz-chips-lab">어떤 곳이에요? 고르면 자주 쓰는 물건을 맞춰 드려요</p><div class="zs-chips">${INDUSTRY_ASK_CHIPS.map(([k, l]) => `<button type="button" class="chip" data-act="zzIndustry" data-k="${k}">${esc(l)}</button>`).join('')}<button type="button" class="chip" data-act="zzIndustry" data-k="">건너뛰기</button></div>`;
    return needIndustryAsk() ? `<div class="zz-ask"><p>어떤 곳이에요? 자주 쓰는 물건 목록을 맞춰 드려요</p><div class="chips">${INDUSTRY_ASK_CHIPS.map(([k, l]) => `<button type="button" class="chip" data-act="zzIndustry" data-k="${k}">${esc(l)}</button>`).join('')}<button type="button" class="chip" data-act="zzIndustry" data-k="">건너뛰기</button></div></div>` : '';
}
function zzItemsHTML(z) {
    const items = itemsSorted(z);
    const hint = !vis().some(d => d.zones.some(oz => oz.items.some(x => x.comment))); // 아직 메모를 하나도 안 썼다 → 메모 없는 줄에 '+ 메모' (11/11)
    return items.length ? items.map(it => zzItemHTML(it, hint)).join('') : `<p class="empty">아직 비어 있어요 · 아래 ‘+ 물건 넣기’에 이름을 쓰거나 자주 쓰는 물건을 눌러 넣어요</p>`;
}
function zzItemHTML(it, hint) {
    const open = zz.open === it.name, S = stockOn(), E = feat('exp'), low = itemLow(it), st = expState(it);
    const head = `<button type="button" class="zz-it${open ? ' open' : ''}" data-act="zzOpen" data-n="${esc(it.name)}" aria-expanded="${open}"><span class="nm">${it.pin ? '<span class="pin">★</span>' : ''}${esc(it.name)}${it.comment ? `<small>${esc(it.comment)}</small>` : hint && !open ? '<small class="memo-h">＋ 어디쯤 있는지 메모</small>' : ''}</span><span>${itemMarks(it)}</span><span class="chev" aria-hidden="true">›</span></button>`;
    if (!open) return head;
    return head + `<div class="zz-card" data-n="${esc(it.name)}" data-pz="${esc(zz.pid)}:${zz.zi}">
        ${S ? `<div class="zz-f"><span>재고</span><span class="zz-step"><button type="button" data-act="zzQty" data-d="-1" aria-label="하나 빼기">−</button><input ${NUM_IN} data-f="qty" value="${isNum(it.qty) ? it.qty : ''}" aria-label="지금 수량"><button type="button" data-act="zzQty" data-d="1" aria-label="하나 더">+</button></span></div>
              <div class="zz-f"><span>최소 수량 <small class="zz-low">${low ? `· ${it.par - it.qty}개 모자라요` : ''}</small></span><span><input ${NUM_IN} data-f="par" value="${isNum(it.par) ? it.par : ''}" aria-label="최소 수량" placeholder="없음">개</span></div>` : ''}
        ${E ? `<div class="zz-f"><span>유통기한 ${st ? `<small class="zz-low">· ${esc(expLabel(it))}</small>` : ''}</span><input type="date" data-f="exp" value="${esc(it.exp || '')}" aria-label="유통기한"></div>` : ''}
        <label class="zz-memo"><span>메모 (어디쯤 있는지)</span><input type="search" data-f="comment" value="${esc(it.comment || '')}" placeholder="예: 맨 앞 줄, 라벨이 보이게" enterkeyhint="done"></label>
        <div class="zz-card-foot"><button type="button" data-act="zzPin" aria-pressed="${!!it.pin}">${it.pin ? '★ 즐겨찾기' : '☆ 즐겨찾기'}</button><button type="button" class="rm" data-act="zzRemove">이 구역에서 빼기</button></div>
    </div>`;
}
// 입력칸·이름 칸 (처음 그릴 때 한 번)
function zzBind() {
    const inp = zzQ('#zzIn');
    if (inp) {
        inp.addEventListener('input', () => zzSuggest(inp.value.trim()));
        inp.addEventListener('focus', () => { // 넣으러 오면 고치던 카드는 닫고, 창에선 자주 쓰는 물건을 펼친다
            if (!zz) return; const wasClosed = zz.mode === 'sheet' && !zz.adding;
            if (zz.mode === 'sheet') zz.adding = true;
            if (zz.open || wasClosed) { zz.open = null; zzRepaint(); }
            if (wasClosed) { const box = zzQ('#zsBody'); if (box) requestAnimationFrame(() => { box.scrollTop = box.scrollHeight; }); } // 펼친 자주 쓰는 물건이 줄 바로 아래 보이게
        });
        inp.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); const v = inp.value.trim(); if (v) zzAdd(parseTypedItems(v)); else inp.blur(); } });
        inp.addEventListener('paste', (e) => {
            const t = (e.clipboardData || window.clipboardData).getData('text') || '';
            if (!/[\r\n]/.test(t.trim())) return;
            e.preventDefault(); zzReview(parsePastedItems(t), '붙여 넣은 목록');
        });
    }
    const nm = zzQ('#zzName');
    if (nm) {
        nm.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.isComposing) nm.blur(); });
        nm.addEventListener('change', () => zzSaveName());
    }
}
function zzSaveName() {
    const c = zzCur(), nm = zzQ('#zzName'); if (!c || !nm) return;
    const v = nm.value.trim(); if (v === (c.z.name || '')) return;
    c.z.name = v; markChecked(c.z); saveAll();
}
// 물건 목록 · 후보 · 숫자만 다시 그린다 (입력칸은 그대로 → 쓰던 손이 안 끊기고 키보드도 그대로)
function zzParts() {
    const c = zzCur(); if (!c) return;
    const { p, z, zi } = c, Q = zzQ;
    const meta = Q('#zzMeta');
    if (meta) meta.textContent = zz.mode === 'sheet' ? `${p.title || '사진'} · ${zi + 1}번 칸 · ${z.checkedAt ? `${agoText(z.checkedAt)} 확인` : '확인 기록 없음'}` : (z.checkedAt ? `${agoText(z.checkedAt)} 확인` : '');
    const cnt = Q('#zzCount'); if (cnt) cnt.innerHTML = `${zz.mode === 'sheet' ? '이 칸의 물건' : '물건'}<em>${z.items.length}</em>`;
    const sth = Q('#zzStockH'); if (sth) sth.textContent = stockOn() && z.items.some(it => isNum(it.qty)) ? '재고' : '';
    const adding = zz.mode !== 'sheet' || zz.adding; // 창: '+ 물건 넣기'를 누르기 전엔 후보를 접어 둔다 (들어 있는 물건과 헷갈리지 않게)
    const ask = Q('#zzAsk'); if (ask) ask.innerHTML = adding ? zzAskHTML() : '';
    const ch = Q('#zzChips');
    if (ch) { const row = Q('#zzChipRow'), x = row ? row.scrollLeft : 0; ch.innerHTML = adding ? zzChipsHTML(z) : ''; const r2 = Q('#zzChipRow'); if (r2) r2.scrollLeft = x; }
    const items = Q('#zzItems'); if (items) items.innerHTML = zzItemsHTML(z);
}
function zzRepaint() { if (!zzShown()) return; const y = window.scrollY; zzParts(); if (zz.mode !== 'sheet') window.scrollTo(0, y); }

// ── ② 칸 화면 #/zone/사진/칸 ──
function renderZone(r) {
    const p = photoById(r.a), zi = parseInt(r.b, 10), z = p && p.zones[zi];
    if (!z) { nav('#/', true); return false; }
    if (!zz || zz.mode !== 'screen' || zz.key !== location.hash) zz = { key: location.hash, pid: String(p.id), zi, open: r.q.get('item') || null, more: false, listening: false, mode: 'screen' };
    paintZone();
    if (r.q.get('memo') === '1' && zz.open) setTimeout(zzMemoFocus, 60); // 찾은 결과에서 '메모 적기' → 메모 칸에 바로
}
function zzMemoFocus() { const f = zzQ('.zz-card [data-f=comment]'); if (!f) return; f.focus(); f.scrollIntoView({ block: 'nearest' }); replay(f.closest('.zz-memo'), 'zz-new'); }
function paintZone() {
    const c = zzCur(); if (!c) return;
    const { p, z, zi } = c, el = screenEl('zone');
    el.innerHTML = `
        <header class="top">${backBtn('지도', `#/map/${encodeURIComponent(p.id)}`)}<button type="button" class="tlink" data-act="zzDone">확인했어요</button></header>
        <main class="wrap">
            <h1 class="sr">${esc(p.title || '사진')} ${zi + 1}번 칸</h1>
            <div class="zz-headrow"><input class="zz-title" id="zzName" type="search" value="${esc(z.name || '')}" placeholder="${zi + 1}번 구역" aria-label="칸 이름" enterkeyhint="done" autocomplete="off"><span class="meta" id="zzMeta"></span></div>
            <p class="zz-sub">${esc(p.title || '사진')} · ${zi + 1}번 칸</p>
            <div class="zz-ph"><button type="button" class="zz-phbtn" data-act="go" data-to="#/edit/${encodeURIComponent(p.id)}?zone=${zi}" aria-label="칸 크기·위치 고치기">${photoHTML(p, { hit: zi })}</button></div>
            <div class="sec-head"><span id="zzCount"></span><span>${stockOn() ? '재고' : ''}</span></div>
            <div id="zzItems"></div>
            <div class="zz-add">
                <span class="kick">물건 넣기</span>
                ${zzFieldHTML(z, '여러 개는 쉼표로 · 엑셀·메모장 목록을 붙여 넣으면 줄마다 하나씩 들어가요')}
            </div>
            <div id="zzAsk"></div>
            <div id="zzChips"></div>
            <div class="zz-foot"><button type="button" data-act="go" data-to="#/edit/${encodeURIComponent(p.id)}?zone=${zi}">칸 크기·위치 고치기 →</button><button type="button" class="danger" data-act="zzDelete">이 칸 지우기</button></div>
        </main>`;
    zzBind(); zzParts();
}

// ── ① 물건 창 ──
const ZS_SCREENS = new Set(['map', 'edit']);
function zsEl() {
    let el = $('#zsheet');
    if (!el) {
        el = document.createElement('div'); el.id = 'zsheet'; el.className = 'zs'; el.hidden = true;
        el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', '물건 창');
        document.body.appendChild(el);
        try { new ResizeObserver(syncZsH).observe(el); } catch (e) {}
        zsBindGrab(el); zsApplySize();
    }
    return el;
}
// 창 높이: 손잡이로 맞춘 높이를 화면 높이에 대한 비율로 기억 (폰·좁은 화면. 넓은 화면은 오른쪽 옆에 세로로 길게라 상관없음)
const ZS_H_KEY = 'v2SheetH';
function zsApplySize() {
    const el = $('#zsheet'); if (!el) return; const f = parseFloat(ls(ZS_H_KEY));
    if (f >= 0.3 && f <= 0.95) { el.classList.add('sized'); el.style.setProperty('--zsfrac', String(f)); }
    else { el.classList.remove('sized'); el.style.removeProperty('--zsfrac'); }
}
function zsBindGrab(el) {
    let g = null;
    el.addEventListener('pointerdown', (e) => {
        const h = e.target.closest && e.target.closest('.zs-grab'); if (!h || e.button > 0) return;
        g = { y: e.clientY, h: el.offsetHeight, id: e.pointerId }; try { el.setPointerCapture(e.pointerId); } catch (x) {} e.preventDefault();
    });
    el.addEventListener('pointermove', (e) => {
        if (!g || e.pointerId !== g.id) return;
        const vh = window.visualViewport ? visualViewport.height : innerHeight, nh = Math.max(vh * 0.3, Math.min(vh - 72, g.h + (g.y - e.clientY)));
        el.classList.add('sized'); el.style.setProperty('--zsfrac', (nh / vh).toFixed(3)); syncZsH();
    });
    let lastTap = 0; // 손잡이를 끌지 않고 두 번 톡톡 → 처음 크기 (끄는 동안엔 누른 곳이 창 전체로 잡혀 dblclick이 손잡이에 오지 않는다)
    const end = (e) => {
        if (!g || e.pointerId !== g.id) return;
        const moved = Math.abs(e.clientY - g.y) > 4; g = null;
        if (!moved) {
            const now = Date.now();
            if (now - lastTap < 400) { lastTap = 0; try { localStorage.removeItem(ZS_H_KEY); } catch (x) {} zsApplySize(); syncZsH(); requestAnimationFrame(zsReveal); }
            else lastTap = now;
            return;
        }
        const f = parseFloat(el.style.getPropertyValue('--zsfrac')); if (f) lsSet(ZS_H_KEY, f.toFixed(3)); requestAnimationFrame(zsReveal);
    };
    el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end);
}
const zsOpen = () => { const el = $('#zsheet'); return !!el && !el.hidden; };
function syncZsH() { const el = $('#zsheet'); document.documentElement.style.setProperty('--zsh', (el && !el.hidden ? el.offsetHeight : 0) + 'px'); }
function zsHash(pid, zi) {
    const h = zsFree(location.hash || '#/'), i = h.indexOf('?'), u = new URLSearchParams(i < 0 ? '' : h.slice(i + 1));
    u.set('sp', String(pid)); u.set('sz', String(zi));
    return (i < 0 ? h : h.slice(0, i)) + '?' + u;
}
// 칸 누름 → 그 칸 물건 창 (이미 열려 있으면 그 칸으로 바꿈 — 기록은 한 칸만)
function zsGo(pid, zi) {
    const h = zsHash(pid, zi);
    if (h === location.hash) { if (zsOpen()) zsReveal(); else zsSync(parseRoute()); return; }
    if (parseRoute().q.has('sz')) nav(h, true, history.state && history.state.zs ? { zs: 1 } : null);
    else nav(h, false, { zs: 1 });
}
// ×·완료: 창을 연 기록을 걷어 낸다 (폰의 '뒤로'와 같다)
function zsClose() {
    if (!parseRoute().q.has('sz')) { zsHide(true); return; }
    if (history.state && history.state.zs && depth() > 0) history.back();
    else nav(zsFree(location.hash), true);
}
// 주소대로 열고 닫기 (화면을 그린 뒤 · 창 부분만 바뀌었을 때)
function zsSync(r) {
    const sp = r.q.get('sp'), sz = r.q.get('sz');
    if (sp == null || sz == null || !ZS_SCREENS.has(cur)) { zsHide(true); return; }
    const p = photoById(sp), zi = parseInt(sz, 10);
    if (!p || !p.zones[zi]) { zsHide(true); nav(zsFree(location.hash), true); return; } // 그 사이 칸이 없어졌다
    zsShow(p, zi);
}
function zsShow(p, zi) {
    const el = zsEl(), wasOpen = !el.hidden;
    if (wasOpen && zz && zz.mode === 'sheet' && zz.pid === String(p.id) && zz.zi === zi) { zsReveal(); return; }
    if (activeDictation) activeDictation.stop();
    if (wasOpen) { zzFlush(); zzSaveName(); }
    zz = { key: 'sheet', pid: String(p.id), zi, open: null, more: false, listening: false, mode: 'sheet', adding: cur === 'edit' || !(p.zones[zi] && p.zones[zi].items.length) }; // 구역 고치기 중이거나 빈 칸이면 넣기를 펼친 채로
    const spot = wasOpen ? null : zsSpot(); // 창이 열리기 전 그 칸의 화면 높이 (작은 PC는 본문이 한 단으로 바뀐다)
    if (!toastUndo) hideToast(); // 안내만 하던 알림은 치운다 (되돌리기 알림은 그대로)
    const zsc = $('#s-zone'); if (zsc && zsc.firstChild) zsc.innerHTML = ''; // 같은 id가 두 곳에 생기지 않게 (칸 화면은 다시 열 때 새로 그린다)
    paintZoneSheet();
    el.hidden = false; document.body.classList.add('zs-on'); zsApplySize();
    if (!wasOpen) { el.classList.remove('up'); void el.offsetWidth; el.classList.add('up'); }
    syncZsH(); zsMark();
    if (cur === 'edit' && typeof edSheetSel === 'function') edSheetSel(zi);
    zsKeep(spot);
    requestAnimationFrame(() => zsReveal());
}
function zsHide(refresh) {
    const el = $('#zsheet'); if (!el || el.hidden) { if (zz && zz.mode === 'sheet') zz = null; return; }
    if (activeDictation) activeDictation.stop();
    zzFlush(); zzSaveName();
    const spot = refresh ? zsSpot() : null; // 같은 화면에 남을 때만 (다른 화면으로 가면 그 화면이 스크롤을 정한다)
    if (refresh) ghostOut(el, 'zs-out', 220); // 닫히는 모습: 내려가며 (PC는 오른쪽으로) — 다른 화면으로 갈 땐 그냥 사라진다
    el.hidden = true; el.innerHTML = ''; document.body.classList.remove('zs-on'); syncZsH();
    document.querySelectorAll('.zn.cur, .zrow.cur').forEach(e => e.classList.remove('cur'));
    if (zz && zz.mode === 'sheet') zz = null;
    if (refresh) { zsRefreshUnder(); zsWas(zsKeep(spot)); }
}
// PC(창이 오른쪽 옆): 창을 열고 닫을 때 본문이 바뀌어도(작은 PC는 한 단 ↔ 두 단) 그 칸이 화면에서 같은 높이에 남게 —
// '완료'로 닫는 순간 다른 사진·칸이 그 자리에 오던 것 (11/10 고침). 1280px 이상은 본문이 그대로라 거의 0
const zsSideOn = () => !!(window.matchMedia && matchMedia('(min-width: 1024px)').matches);
function zsZoneEl(pid, zi) {
    if (cur === 'edit') return document.querySelector(`#edPh .ed-z[data-i="${zi}"]`);
    return [...document.querySelectorAll('#s-map .zn[data-p]')].find(e => e.dataset.p === String(pid) && +e.dataset.z === zi) || null;
}
function zsSpot() {
    if (!zz || !zsSideOn()) return null;
    const t = zsZoneEl(zz.pid, zz.zi);
    return t ? { scr: cur, pid: zz.pid, zi: zz.zi, top: t.getBoundingClientRect().top } : null;
}
function zsKeep(s) { // 바뀐 뒤: 그 칸을 원래 높이로 (위 줄·사진 줄 밑이나 화면 아래로 나가면 보이는 데까지만)
    if (!s || s.scr !== cur) return null;
    const t = zsZoneEl(s.pid, s.zi); if (!t) return null;
    const r = t.getBoundingClientRect(), bar = document.querySelector('.screen.on > .top, .screen.on > .ed-bar'), strip = document.querySelector('.screen.on .mf-strip');
    const lo = Math.max(bar ? bar.getBoundingClientRect().bottom : 0, strip ? strip.getBoundingClientRect().bottom : 0) + 8;
    const want = Math.max(lo, Math.min(s.top, innerHeight - 8 - r.height));
    const dy = r.top - want; if (Math.abs(dy) > 1) window.scrollBy(0, dy);
    return t;
}
function zsWas(t) { // 닫은 칸의 빨간 테두리를 잠깐 남겼다 끈다 (지도 · PC)
    if (!t || !t.classList.contains('zn')) return;
    t.classList.add('was'); setTimeout(() => t.classList.remove('was'), 1300);
}
function zsRefreshUnder() { // 창에서 고친 게 아래 화면(칸 요약·물건 수)에도 보이게
    const y = window.scrollY;
    if (cur === 'map') { SCREENS.map(parseRoute()); window.scrollTo(0, y); }
    else if (cur === 'edit' && typeof paintEdit === 'function') paintEdit(true);
}
function zsMark() { // 사진 위·목록에서 지금 칸 표시
    document.querySelectorAll('.zn.cur, .zrow.cur').forEach(e => e.classList.remove('cur'));
    if (!zz || cur !== 'map') return;
    document.querySelectorAll('#s-map .zn[data-p], #s-map .zrow[data-p]').forEach(e => { if (e.dataset.p === zz.pid && +e.dataset.z === zz.zi) e.classList.add('cur'); });
}
function zsTarget() {
    if (!zz) return null;
    if (cur === 'edit') return document.querySelector(`#edPh .ed-z[data-i="${zz.zi}"]`);
    return [...document.querySelectorAll('#s-map .zn[data-p]')].find(e => e.dataset.p === zz.pid && +e.dataset.z === zz.zi) || null;
}
function zsReveal() { // 그 칸이 창에 가리지 않게 화면을 살짝 올리거나 내린다
    const t = zsTarget(), sh = $('#zsheet'); if (!t || !sh || sh.hidden) return;
    const bar = document.querySelector('.screen.on > .top, .screen.on > .ed-bar'), strip = document.querySelector('.screen.on .mf-strip');
    const top = Math.max(bar ? bar.getBoundingClientRect().bottom : 0, strip ? strip.getBoundingClientRect().bottom : 0) + 8;
    const side = zsSideOn(); // 창이 오른쪽 옆에 (넓은 화면 · 위 CSS와 같은 폭)
    const bottom = (side ? innerHeight : sh.getBoundingClientRect().top) - 8, r = t.getBoundingClientRect(), room = bottom - top;
    if (room <= 40 || (r.top >= top && r.bottom <= bottom)) return;
    const dy = r.height > room ? r.top - top : (r.top + r.height / 2) - (top + room / 2);
    const reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    window.scrollBy({ top: dy, behavior: reduce ? 'auto' : 'smooth' });
}
// 아래 줄 (이전 · 완료 · 다음 또는 새 칸 그리기) — 물건 창·가구 고르기 같이
function zsFootHTML(zi, n, inEdit, sp) {
    const last = zi >= n - 1;
    return `<div class="zs-foot">
            <button type="button" class="btn btn-s" data-act="zsStep" data-d="-1"${zi > 0 ? '' : ' disabled'} aria-label="이전 칸">‹ 이전 칸</button>
            <button type="button" class="btn btn-p" data-act="zsDone">${inEdit || sp ? '완료' : '확인했어요'}</button>
            ${inEdit && last ? `<button type="button" class="btn btn-s" data-act="zsDrawNext">${sp ? '새 가구 그리기' : '새 칸 그리기'}</button>` : `<button type="button" class="btn btn-s" data-act="zsStep" data-d="1"${last ? ' disabled' : ''} aria-label="다음 칸">다음 칸 ›</button>`}
        </div>`;
}
// 공간 사진의 네모 = 가구: 물건 넣기 대신 '어느 가구 사진인지' 고른다 (한 가구는 한 네모에만). 없으면 바로 찍어 넣기
let pendingSpaceLink = null; // { pid, zi } — '새로 넣기'로 고른 사진을 이 네모에 잇는다 (make.js onPhotoPicked)
function paintSpaceSheet() {
    const c = zzCur(); if (!c) return;
    const { p, z, zi } = c, el = zsEl(), q = linkedPhoto(z), items = itemPhotos();
    const taken = new Map(); p.zones.forEach((oz, oi) => { if (oi !== zi && oz.link != null) taken.set(String(oz.link), oi); });
    el.innerHTML = `
        <div class="zs-grab" title="끌어서 창 높이 맞추기 · 두 번 누르면 처음 크기"><i></i></div>
        <div class="zs-head">
            <span class="zs-n" aria-hidden="true">${esc(q ? letterOf(q) || '·' : '?')}</span>
            <div class="zs-tt"><b class="zs-static">${q ? esc(q.title || '사진') : '어느 가구예요?'}</b><small>${esc(p.title || '공간 사진')} · ${zi + 1}번 네모</small></div>
            <button type="button" class="zs-x" data-act="zsX" aria-label="창 닫기">×</button>
        </div>
        <div class="zs-body">
            <p class="zz-chips-lab">${q ? '다른 가구로 바꾸려면 눌러요' : '이 네모가 어느 가구(사진)인지 골라요'}</p>
            ${items.length ? `<div class="sp-pick">${items.map(ph => { const on = q === ph, at = taken.get(String(ph.id)); return `<button type="button" class="sp-opt${on ? ' on' : ''}" data-act="spLink" data-p="${esc(ph.id)}" aria-pressed="${on}"><span class="th">${thumbImg(ph)}<em>${esc(letterOf(ph))}</em></span><span class="tt">${esc(ph.title || '사진')}${at != null ? `<small>${at + 1}번 네모에 있음</small>` : ''}</span></button>`; }).join('')}</div>` : '<p class="empty">아직 가구 사진이 없어요 · 아래에서 찍어 넣어요</p>'}
            <button type="button" class="sp-new" data-act="spNew">+ 이 가구 사진 새로 넣기</button>
            <div class="zs-more">${q ? `<button type="button" data-act="spOpen">${esc(q.title || '사진')} 보기 →</button>` : ''}<button type="button" class="danger" data-act="zzDelete">이 네모 지우기</button></div>
        </div>
        ${zsFootHTML(zi, p.zones.length, cur === 'edit', true)}`;
}
function paintZoneSheet() {
    const c = zzCur(); if (!c) return;
    if (isSpace(c.p)) { paintSpaceSheet(); return; }
    const { p, z, zi } = c, el = zsEl(), n = p.zones.length, inEdit = cur === 'edit';
    el.innerHTML = `
        <div class="zs-grab" title="끌어서 창 높이 맞추기 · 두 번 누르면 처음 크기"><i></i></div>
        <div class="zs-head">
            <span class="zs-n" aria-hidden="true">${zi + 1}</span>
            <div class="zs-tt"><input class="zs-name" id="zzName" type="search" value="${esc(z.name || '')}" placeholder="${zi + 1}번 구역" aria-label="칸 이름 (눌러서 바꾸기)" enterkeyhint="done" autocomplete="off"><small id="zzMeta"></small></div>
            <button type="button" class="zs-x" data-act="zsX" aria-label="물건 창 닫기">×</button>
        </div>
        <div class="zs-body" id="zsBody">
            <div class="zs-list-h"><b id="zzCount"></b><span id="zzStockH"></span></div>
            <div id="zzItems"></div>
            <div class="zs-addrow">${zzFieldRowHTML(z)}</div>
            <div class="zs-addx">
                ${zzFieldRestHTML('')}
                <div id="zzAsk"></div>
                <div id="zzChips"></div>
            </div>
            <div class="zs-more"><button type="button" data-act="zsFull">크게 보기 · 자세히</button>${inEdit ? '' : `<button type="button" data-act="zsEdit">칸 크기·위치</button>`}<button type="button" class="danger" data-act="zzDelete">이 칸 지우기</button></div>
        </div>
        ${zsFootHTML(zi, n, inEdit)}`;
    zzBind(); zzParts();
}

// ── 고치기 (두 모양 같이) ──
// 물건 카드 칸에 적으면 바로 저장 (메모는 다시 그리지 않고 → 쓰던 칸에서 손이 안 끊긴다)
document.addEventListener('change', (e) => {
    const f = e.target.closest && e.target.closest('.zz-card [data-f]'); if (!f || !f.closest('#s-zone, #zsheet')) return;
    const card = f.closest('.zz-card'), name = card.dataset.n, [cp, cz] = String(card.dataset.pz || '').split(':'), cph = photoById(cp), cZone = cph && cph.zones[+cz];
    const it = cZone && cZone.items.find(x => x.name === name); if (!it) return; // 카드가 그려진 그 칸의 물건에만 (창이 다른 칸으로 바뀐 뒤 늦게 와도)
    const c = { z: cZone }, k = f.dataset.f, v = f.value.trim();
    if (k === 'qty' || k === 'par') { const n = v === '' ? NaN : Math.max(0, Math.floor(Number(v))); if (isFinite(n)) it[k] = n; else delete it[k]; }
    else if (k === 'exp') { if (/^\d{4}-\d{2}-\d{2}$/.test(v)) it.exp = v; else delete it.exp; }
    else if (k === 'comment') it.comment = v;
    markChecked(c.z); saveAll();
    if (k !== 'comment') { zzRepaint(); return; }
    if (!zz || zz.pid !== cp || zz.zi !== +cz) return; // 지금 보이는 칸이 아니면 목록 글자는 그대로 (다시 열 때 새로 그린다)
    const row = zzQ(`.zz-it[data-n="${CSS.escape(name)}"] .nm`); if (!row) return;
    let sm = row.querySelector('small'); if (!v) { if (sm) sm.remove(); return; }
    if (!sm) { sm = document.createElement('small'); row.appendChild(sm); } sm.textContent = v;
});
document.addEventListener('keydown', (e) => { const f = e.target.closest && e.target.closest('.zz-card input[type=search]'); if (f && f.closest('#s-zone, #zsheet') && e.key === 'Enter' && !e.isComposing) f.blur(); });

// 창: 넣기 줄이 창 아래에 붙어 있으면 그 밑에 생긴 안내 글·추천이 창 밖에 숨는다 → 보이게 굴린다 (넣기 줄은 위로 넘어가지 않게, 11/12)
function zzBelowShow() {
    const bx = zz && zz.mode === 'sheet' ? zzQ('#zsBody') : null, sug = zzQ('#zzSug'), hint = zzQ('#zzHint'), row = zzQ('.zs-addrow'), x = zzQ('.zs-addx');
    if (!bx || !sug || !row || !x || !(sug.firstChild || (hint && hint.textContent.trim()))) return;
    const c0 = bx.getBoundingClientRect().top - bx.scrollTop; // 창 안 내용 맨 위의 화면 위치
    const want = Math.min(sug.getBoundingClientRect().bottom - c0 - bx.clientHeight + 4, x.getBoundingClientRect().top - c0 - row.offsetHeight);
    if (want > bx.scrollTop + 1) bx.scrollTop = want;
}
function zzSuggest(q) { // 칠 때: 새로 넣기 + 다른 칸에 있는 같은 물건 + 자주 쓰는 물건 중 맞는 것 (v1 renderZmSuggest와 같다)
    const box = zzQ('#zzSug'); if (!box) return;
    if (!q) { box.innerHTML = ''; return; }
    const c = zzCur(); if (!c) return;
    const names = parseTypedItems(q);
    if (names.length > 1) { box.innerHTML = `<button type="button" class="row" data-act="zzAddTyped"><span><b>${names.length}개 넣기</b><small>${esc(names.join(', '))}</small></span><em>넣기</em></button>`; zzBelowShow(); return; }
    const here = new Set(c.z.items.map(i => i.name)), seen = new Set(here), rows = [];
    const hl = (n) => highlight(n, q);
    if (!here.has(q)) rows.push(`<button type="button" class="row" data-act="zzAddTyped"><span><b>‘${esc(q)}’ 넣기</b><small>새 물건 · 엔터를 눌러도 들어가요</small></span><em>넣기</em></button>`);
    else rows.push(`<div class="row" style="cursor:default"><span><b>${esc(q)}</b><small>이미 이 칸에 있어요</small></span></div>`);
    seen.add(q);
    vis().forEach(d => d.zones.forEach((oz, i) => { if (oz === c.z) return; oz.items.forEach(it => {
        if (rows.length >= 4 || seen.has(it.name) || !findMatchRange(it.name, q)) return; seen.add(it.name);
        rows.push(`<button type="button" class="row" data-act="zzPut" data-n="${esc(it.name)}"><span><b>${hl(it.name)}</b><small>${esc(d.title || '사진')} ${i + 1}번에 있어요</small></span><em>이 칸에도</em></button>`);
    }); }));
    [...inboxItems().map(x => x.name), ...loadBaseItems()].forEach(n => { if (rows.length >= 5 || seen.has(n) || !findMatchRange(n, q)) return; seen.add(n);
        rows.push(`<button type="button" class="row" data-act="zzPut" data-n="${esc(n)}"><span><b>${hl(n)}</b><small>${inboxItems().some(x => x.name === n) ? '자리 미정' : '자주 쓰는 물건'}</small></span><em>넣기</em></button>`); });
    box.innerHTML = rows.join(''); zzBelowShow();
}
// 넣기 (여러 개 한 번에). 이미 있는 이름은 건너뛴다. 되돌리기는 넣은 것·새로 만든 자주 쓰는 물건·자리 미정까지 원래대로
// 고치던 카드 칸(수량·메모…)이 아직 눌린 채면 먼저 저장 (blur → change)
function zzCommitCard() { const a = document.activeElement; if (a && a.closest && a.closest('.zz-card [data-f]')) a.blur(); }
// 넣은 물건이 '이 칸의 물건' 목록으로 날아 들어간다 (11/10) — 들어간 줄은 잠깐 빛나고 물건 수는 톡.
// 목록이 창 안에서 가려져 있으면 창을 굴리지 않고(넣던 칸이 밀려나지 않게) 목록 제목으로 날아간다
let zzFlyFrom = null; // 누른 칩·추천 줄의 자리
function zzFly(names, from) {
    const list = zzQ('#zzItems'); if (!list) return;
    const rows = names.map(n => list.querySelector(`.zz-it[data-n="${CSS.escape(n)}"]`)).filter(Boolean);
    rows.forEach(r => replay(r, 'zz-new')); replay(zzQ('#zzCount em'), 'bump');
    if (!from || RM() || !rows.length) return;
    const box = (zz.mode === 'sheet' ? zzQ('#zsBody') : null), vb = box ? box.getBoundingClientRect() : { top: 0, bottom: innerHeight };
    const head = zzQ('#zzCount');
    rows.slice(0, 3).forEach((r, k) => {
        const rr = r.getBoundingClientRect(), seen = rr.top >= vb.top && rr.bottom <= vb.bottom, to = ((seen ? r.querySelector('.nm') : head) || r).getBoundingClientRect();
        const g = document.createElement('div'); g.className = 'zz-fly'; g.textContent = names[k]; g.setAttribute('aria-hidden', 'true');
        document.body.appendChild(g);
        const gw = g.offsetWidth, gh = g.offsetHeight;
        const x0 = from.chip ? from.r.left + (from.r.width - gw) / 2 : from.r.left + 4, y0 = from.r.top + (from.r.height - gh) / 2;
        g.style.left = x0 + 'px'; g.style.top = y0 + 'px';
        const dx = to.left - 12 - x0, dy = to.top + (Math.min(to.height, 26) - gh) / 2 - y0;
        g.animate([
            { transform: 'translate(0, 0) scale(1)', opacity: 1 },
            { transform: `translate(${dx}px, ${dy}px) scale(.94)`, opacity: 1, offset: .78 },
            { transform: `translate(${dx}px, ${dy}px) scale(.9)`, opacity: 0 }
        ], { duration: 560, delay: k * 80, easing: 'cubic-bezier(.35, .1, .25, 1)', fill: 'both' }).onfinish = () => g.remove();
    });
}
function zzAdd(names, label) {
    const c = zzCur(); if (!c) return;
    zzCommitCard();
    names = [...new Set(names.map(n => String(n).trim()).filter(Boolean))];
    const added = names.filter(n => !c.z.items.some(i => i.name === n));
    if (!added.length) { toast(names.length === 1 ? `${josa(names[0], '은', '는')} 이미 이 칸에 있어요` : '모두 이미 이 칸에 있어요'); return; }
    const inboxBefore = kvGet('inboxItems'), checkedBefore = c.z.checkedAt;
    added.forEach(n => c.z.items.push({ name: n, comment: '' }));
    const newBase = addBaseItems(added); // 처음 쓴 물건은 자주 쓰는 물건 맨 앞에 (v1과 같다)
    markChecked(c.z); saveAll(); cleanInbox();
    zz.open = null; // 물건을 넣으면 고치던 카드는 닫는다 (11/10)
    const inp = zzQ('#zzIn'), from = zzFlyFrom || (inp && label !== 'chip' && label !== 'review' ? { r: inp.getBoundingClientRect() } : null); zzFlyFrom = null;
    if (inp && (label !== 'chip' || added.some(n => includesText(inp.value.trim(), n)))) inp.value = ''; // 이름을 치다 후보를 눌렀으면 치던 글은 그 물건
    const sug = zzQ('#zzSug'); if (sug && label !== 'chip') sug.innerHTML = '';
    // 넣기 줄이 목록 아래라: 목록이 위로 늘어나도 쓰던 줄(후보를 눌렀으면 후보 줄)은 화면에서 그 자리에 — 이어서 넣게 (11/12)
    const box = zz.mode === 'sheet' ? zzQ('#zsBody') : null, anchor = label === 'chip' ? zzQ('#zzChips') : inp, a0 = anchor ? anchor.getBoundingClientRect().top : null;
    zzRepaint();
    if (anchor && a0 != null && anchor.isConnected) { const d = anchor.getBoundingClientRect().top - a0; if (Math.abs(d) > 1) { if (box) box.scrollTop += d; else window.scrollBy(0, d); } }
    if (box) { // 창: 넣은 줄이 아래에 붙은 넣기 줄 뒤에 숨지 않게 그만큼 굴린다 (여러 개면 맨 나중 것이 넣기 줄 바로 위에 — 대화창처럼)
        const addEl = zzQ('.zs-addrow'), row = zzQ(`#zzItems .zz-it[data-n="${CSS.escape(added[added.length - 1])}"]`);
        if (addEl && row) { const d = row.getBoundingClientRect().bottom - addEl.getBoundingClientRect().top; if (d > 0) box.scrollTop += d + 6; }
    }
    zzFly(added, from);
    const first = added.length > 1 ? `${added[0]} 외 ${added.length - 1}개` : added[0];
    toast(`${josa(first, '을', '를')} 넣었어요`, () => {
        c.z.items = c.z.items.filter(i => !added.includes(i.name));
        if (newBase.length) { const used = new Set(vis().flatMap(d => d.zones.flatMap(z => z.items.map(i => i.name)))); saveBaseItems(loadBaseItems().filter(n => !newBase.includes(n) || used.has(n))); }
        if (inboxBefore != null) kvSet('inboxItems', inboxBefore);
        if (checkedBefore == null) delete c.z.checkedAt; else c.z.checkedAt = checkedBefore;
        saveAll(); if (zz) zzRepaint(); else zsRefreshUnder(); toast('되돌렸어요');
    });
    const h = zzQ('#zzHint'); if (h) h.textContent = `✓ ${josa(first, '을', '를')} 넣었어요${label === 'chip' ? '' : ' · 다음 물건을 쓰세요'}`;
}
// 여러 개 확인 (붙여 넣기·말로): 넣을 것만 체크 (v1 가져오기 확인 목록과 같다)
function zzReview(names, title) {
    const c = zzCur(); if (!c || !names.length) return;
    const have = new Set(c.z.items.map(i => i.name));
    openSheet(`<h2>${esc(title)} ${names.length}개</h2><p>넣을 것만 체크해 주세요</p>
        <ul class="check-list">${names.map(n => `<li><label><input type="checkbox" value="${esc(n)}" ${have.has(n) ? 'disabled' : 'checked'}><span>${esc(n)}</span>${have.has(n) ? '<small>이미 있음</small>' : ''}</label></li>`).join('')}</ul>
        <div class="stack"><button type="button" class="btn btn-p" data-act="zzReviewOk">넣기</button><button type="button" class="btn btn-s" data-act="sheetClose">그만두기</button></div>`);
}
function zzMic() {
    const inp = zzQ('#zzIn'), hint = zzQ('#zzHint');
    const ok = dictate({
        onState: (on) => { if (!zz) return; zz.listening = on; const b = zzQ('[data-act=zzMic]'), c = zzCur(); if (b) b.classList.toggle('on', on); if (inp && c) inp.placeholder = on ? '듣고 있어요… 물건 이름을 말하세요' : zzPh(c.z); if (hint && on) { hint.textContent = '여러 개도 한 번에 · “빨대, 컵홀더, 냅킨”'; zzBelowShow(); } },
        onText: (t) => { if (inp) inp.value = t; },
        onFinal: (t) => { if (!zz) return; if (inp) inp.value = ''; const names = parseVoiceItems(t); if (!names.length) { if (hint) hint.textContent = '알아들은 물건이 없어요 · 다시 말해 주세요'; zzBelowShow(); return; } if (!SAMPLE) lsSet('voiceAddCount', String((parseInt(ls('voiceAddCount') || '0', 10) || 0) + 1)); zzReview(names, '알아들은 것'); },
        onError: (k) => { if (hint) hint.textContent = DICTATE_HELP[k] || ''; zzBelowShow(); if (k === 'broken' && inp) inp.focus(); }
    });
    if (!ok) { if (hint) hint.textContent = DICTATE_HELP.broken; if (inp) inp.focus(); zzBelowShow(); }
}
// 넣기 칸에 쓰다 만 이름: 창을 닫거나 다른 칸으로 가면 버리지 않고 넣는다 (되돌리기 알림이 같이 떠서 잘못 넣은 건 바로 뺀다)
function zzFlush() {
    const inp = zzQ('#zzIn'), v = inp && !zz.listening ? inp.value.trim() : '', c = v ? zzCur() : null;
    if (!c) return false;
    const names = parseTypedItems(v).filter(n => !c.z.items.some(i => i.name === n));
    if (!names.length) { inp.value = ''; return false; }
    zzAdd(names); return true;
}
function zzRowEl(name) { const box = zzQ('#zzItems'); return box ? [...box.querySelectorAll('.zz-it')].find(b => b.dataset.n === name) || null : null; }
function zzRemove(name) {
    const c = zzCur(); if (!c) return;
    const idx = c.z.items.findIndex(i => i.name === name); if (idx < 0) return;
    const row = zzRowEl(name), card = row && row.nextElementSibling && row.nextElementSibling.classList.contains('zz-card') ? row.nextElementSibling : null;
    const gone = goneSnap([row, card]); // 뺀 줄(+ 열려 있던 카드)은 접히며 사라진다 (11/11)
    const it = c.z.items.splice(idx, 1)[0];
    markChecked(c.z); saveAll(); zz.open = null; zzRepaint(); goneOut(gone);
    toast(`${josa(name, '을', '를')} 뺐어요`, () => { if (!c.z.items.some(i => i.name === name)) c.z.items.splice(Math.min(idx, c.z.items.length), 0, it); saveAll(); zzRepaint(); glowBack(zzRowEl(name)); toast('되돌렸어요'); });
}
// 사진 위 칸과 그 아래 칸 줄 (지도 · 구역 고치기) — 칸을 지우면 작아지며·접히며, 되돌리면 빛나게
function zoneEls(pid, i) {
    if (cur === 'edit') return [...document.querySelectorAll(`#s-edit .ed-z[data-i="${i}"], #s-edit .zrow[data-i="${i}"]`)];
    return [...document.querySelectorAll(`.screen.on [data-p="${CSS.escape(String(pid))}"][data-z="${i}"]`)];
}
function zzDelete() {
    const c = zzCur(); if (!c) return;
    if (!c.z.items.length && zz.mode === 'sheet') { zzDeleteOk(); return; } // 빈 칸은 묻지 않고 (되돌리기로 살린다)
    openSheet(`<h2>${c.zi + 1}번 칸을 지울까요?</h2><p>${c.z.items.length ? `칸 안의 물건 ${c.z.items.length}개도 같이 지도에서 빠져요.` : '빈 칸이에요.'} 지운 뒤에도 잠깐은 되돌릴 수 있어요.</p>
        <div class="stack"><button type="button" class="btn btn-d" data-act="zzDeleteOk">칸 지우기</button><button type="button" class="btn btn-s" data-act="sheetClose">그대로 두기</button></div>`);
}
function zzDeleteOk() {
    const c = zzCur(); closeSheet(); if (!c) return;
    const typed = zzQ('#zzIn'); if (typed) typed.value = ''; // 지우는 칸에 쓰던 글은 넣지 않는다
    const idx = c.p.zones.indexOf(c.z); if (idx < 0) return;
    const inSheet = zz.mode === 'sheet', gone = inSheet ? zoneEls(c.p.id, idx).map(e => goneSnap(e)) : [];
    if (inSheet) { // 창을 먼저 닫는다 (칸 번호가 당겨져 옆 칸 이름을 덮어쓰지 않게)
        zsHide(false);
        if (cur === 'edit' && typeof edPush === 'function') { edPush(); if (ed) ed.sel = null; }
    }
    const z = c.p.zones[idx]; keepZoneNums(c.p, () => c.p.zones.splice(idx, 1));
    saveAll();
    if (inSheet) { zsRefreshUnder(); goneOut(...gone); zsClose(); } else nav(`#/map/${encodeURIComponent(c.p.id)}`, true);
    toast(`${idx + 1}번 칸을 지웠어요`, () => { if (c.p.zones.includes(z)) return; keepZoneNums(c.p, () => c.p.zones.splice(Math.min(idx, c.p.zones.length), 0, z)); if (/^\d+구역$/.test(z.name)) z.name = `${c.p.zones.indexOf(z) + 1}구역`; saveAll(); route(true); glowBack(zoneEls(c.p.id, Math.min(idx, c.p.zones.length - 1))); toast('되돌렸어요'); });
}

SCREENS.zone = renderZone;
SHEET_ONLY = (r) => zsSync(r);
AFTER_ROUTE.push((name, r) => zsSync(r));
BEFORE_ROUTE.push((name) => { if (zz && zz.mode === 'screen' && cur === 'zone') zzFlush(); zsHide(false); if (name !== 'zone' && activeDictation) activeDictation.stop(); });
window.addEventListener('resize', () => { syncZsH(); });
Object.assign(ACT, {
    zzDone: () => { const c = zzCur(), put = zzFlush(); if (c) { zzSaveName(); markChecked(c.z); saveAll(); } if (!put) toast('오늘 확인으로 적었어요'); goBack(c ? `#/map/${encodeURIComponent(c.p.id)}` : '#/'); },
    zzOpen: (el, e) => {
        zz.open = zz.open === el.dataset.n ? null : el.dataset.n; zzRepaint();
        if (zz.open && zz.mode === 'sheet') {
            const card = zzQ('.zz-card'), box = zzQ('#zsBody'), bar = zzQ('.zs-addrow');
            if (card && box && bar) { // 펼친 카드가 창 아래에 붙은 넣기 줄 뒤에 숨지 않게 — 다 안 들어가면 물건 이름 줄부터 보이게
                const head = card.previousElementSibling || card, top = box.getBoundingClientRect().top, barTop = bar.getBoundingClientRect().top - 6;
                const hTop = head.getBoundingClientRect().top, cBot = card.getBoundingClientRect().bottom;
                if (cBot - hTop > barTop - top || hTop < top) box.scrollTop += hTop - top;
                else if (cBot > barTop) box.scrollTop += cBot - barTop;
            } else if (card) card.scrollIntoView({ block: 'nearest' });
        }
        if (zz.open && e && e.target.closest && e.target.closest('.memo-h')) zzMemoFocus(); // '+ 메모'를 눌렀다 → 메모 칸에 바로
    },
    zzQty: (el) => {
        const c = zzCur(), card = el.closest('.zz-card'), it = c && card && c.z.items.find(x => x.name === card.dataset.n); if (!it) return;
        const was = itemLow(it);
        it.qty = Math.max(0, (isNum(it.qty) ? it.qty : 0) + Number(el.dataset.d)); markChecked(c.z); saveAll(); zzRepaint();
        replay(zzQ('#zzItems .zz-card [data-f=qty]'), 'qty-bump'); // 숫자가 톡 · 모자라게 되면 '몇 개 모자라요'가 스르륵 (11/11)
        if (itemLow(it) && !was) replay(zzQ('#zzItems .zz-card .zz-f .zz-low'), 'low-in');
    },
    zzPin: (el) => { const c = zzCur(), card = el.closest('.zz-card'), it = c && card && c.z.items.find(x => x.name === card.dataset.n); if (!it) return; if (it.pin) delete it.pin; else it.pin = true; saveAll(); zzRepaint(); },
    zzRemove: (el) => { const card = el.closest('.zz-card'); if (card) zzRemove(card.dataset.n); },
    zzPut: (el) => { zzFlyFrom = { r: el.getBoundingClientRect(), chip: true }; zzAdd([el.dataset.n], el.closest('#zzSug') ? 'typed' : 'chip'); },
    zzAddTyped: () => { const inp = zzQ('#zzIn'); if (inp && inp.value.trim()) zzAdd(parseTypedItems(inp.value)); },
    zzMore: () => { const chips = () => { const b = zzQ('#zzChips'); return b ? [...b.querySelectorAll('.chip')] : []; }, n0 = chips().length; zz.more = true; zzRepaint(); staggerIn(chips().slice(n0)); }, // 자주 쓰는 물건: 숨어 있던 것들이 하나씩 (11/11)
    zzMic: () => zzMic(),
    zzReviewOk: () => { const picked = [...document.querySelectorAll('#sheet .check-list input:checked')].map(i => i.value); closeSheet(); if (picked.length) zzAdd(picked, 'review'); },
    zzIndustry: (el) => { if (el.dataset.k) { setIndustry(el.dataset.k); toast('자주 쓰는 물건을 맞췄어요'); } else kvSet('industryAsked', '1'); zzRepaint(); },
    zzDelete: () => zzDelete(),
    zzDeleteOk: () => zzDeleteOk(),
    // 물건 창
    zsX: () => zsClose(),
    zsDone: () => { const c = zzCur(), inMap = cur === 'map', sp = c && isSpace(c.p); const put = !sp && zzFlush(); if (c && !sp) { zzSaveName(); markChecked(c.z); saveAll(); } zsClose(); if (c && inMap && !sp && !put) toast(`${c.zi + 1}번 칸 · 오늘 확인으로 적었어요`); },
    spLink: (el) => { // 이 네모 = 이 가구 사진 (다른 네모에 있던 거면 옮겨 온다)
        const c = zzCur(), q = photoById(el.dataset.p); if (!c || !q) return;
        const was = c.p.zones.find((oz, oi) => oi !== c.zi && oz.link != null && String(oz.link) === String(q.id));
        if (was) { delete was.link; was.name = ''; }
        if (!c.p.space) c.p.space = true;
        c.z.link = String(q.id); c.z.name = q.title || ''; saveAll();
        paintSpaceSheet(); syncZsH(); if (cur === 'edit' && typeof paintEdit === 'function') paintEdit(true);
        toast(was ? `${q.title || '사진'} · 다른 네모에서 옮겨 왔어요` : `${letterOf(q)} ${q.title || '사진'}${josa(q.title || '사진', '과', '와').slice((q.title || '사진').length)} 이었어요`);
    },
    spNew: () => { const c = zzCur(); if (c && typeof pickPhoto === 'function') pickPhoto({ link: { pid: String(c.p.id), zi: c.zi } }); },
    spOpen: () => { const c = zzCur(), q = c && linkedPhoto(c.z); if (q) nav(`#/map/${encodeURIComponent(q.id)}?v=flow`); },
    zsStep: (el) => { const c = zzCur(); if (!c) return; const ni = c.zi + Number(el.dataset.d); if (c.p.zones[ni]) zsGo(c.p.id, ni); },
    zsDrawNext: () => { if (typeof edArmDraw === 'function') edArmDraw(); },
    zsFull: () => { const c = zzCur(); if (c) { zzSaveName(); nav(zoneHash(c.p.id, c.zi)); } },
    zsEdit: () => { const c = zzCur(); if (c) { zzSaveName(); nav(`#/edit/${encodeURIComponent(c.p.id)}?zone=${c.zi}`); } }
});
