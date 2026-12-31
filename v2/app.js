'use strict';
// ────────────────────────────────────────────────────────────
// 오브젯도 v2 — 공통 (저장소 · 검색 · 도구 · 화면 이동 · 사진 위 칸 · 누르기)
// 화면 파일(find.js·zone.js·…)은 SCREENS·ACT에 자기 것을 더한다. 화면은 #s-이름 섹션에 그린다 (screenEl)
// ────────────────────────────────────────────────────────────
const SCREENS = {};          // 이름 → (route) => 그리기. false를 돌려주면 다른 화면으로 넘긴 것
const ACT = {};              // data-act="이름" → (el, event)
const BEFORE_ROUTE = [];     // 화면을 바꾸기 직전에 부르는 것 (말로 찾기 멈추기 등)
const NODATA = new Set(['menu', 'intro']); // 지도가 없어도 열리는 화면
const AFTER_BOOT = [];       // 데이터를 다 불러온 뒤 한 번 (사용 통계 등)
const AFTER_ROUTE = [];      // 화면을 그린 뒤 (물건 창 열기 등)
let SHEET_ONLY = null;       // 같은 화면에서 주소의 물건 창 부분(?sp=사진&sz=칸)만 바뀌었을 때 — 화면은 그대로 두고 창만 (zone.js)
function addCSS(css) { const s = document.createElement('style'); s.textContent = css; document.head.appendChild(s); }
// ────────────────────────────────────────────────────────────
// 저장소: v1과 같은 곳 (IndexedDB 'udigo' › 'kv' › 'savedSystemData', 옛 기기는 localStorage)
//   읽은 그대로 고쳐서 같은 모양으로 다시 쓴다 → v1과 v2를 오가도 데이터가 하나다
// ────────────────────────────────────────────────────────────
const PHOTO_DATA_KEY = 'savedSystemData';
const store = {
    db: null, cache: null, pending: Promise.resolve(), warned: false,
    tx(mode, fn) {
        return new Promise((resolve, reject) => {
            const t = this.db.transaction('kv', mode), req = fn(t.objectStore('kv'));
            t.oncomplete = () => resolve(req.result);
            t.onerror = t.onabort = () => reject(t.error);
        });
    },
    async init() { // v1 photoStore.init과 똑같이 (옛 localStorage 데이터가 있으면 IndexedDB로 옮긴다)
        try {
            this.db = await new Promise((resolve, reject) => {
                const r = indexedDB.open('udigo', 1);
                r.onupgradeneeded = () => r.result.createObjectStore('kv');
                r.onsuccess = () => resolve(r.result);
                r.onerror = () => reject(r.error);
            });
            let value = await this.tx('readonly', s => s.get(PHOTO_DATA_KEY));
            const legacy = ls(PHOTO_DATA_KEY);
            if (value == null && legacy != null) { await this.tx('readwrite', s => s.put(legacy, PHOTO_DATA_KEY)); value = legacy; }
            if (legacy != null) try { localStorage.removeItem(PHOTO_DATA_KEY); } catch (e) {}
            this.cache = value == null ? null : value;
        } catch (e) { this.db = null; }
    },
    write(value) {
        this.cache = value;
        lsSet('hasSavedPhotos', value && value !== '[]' ? '1' : '');
        this.pending = this.pending
            .then(() => this.tx('readwrite', s => s.put(value, PHOTO_DATA_KEY)))
            .catch(() => { if (this.warned) return; this.warned = true; alert('저장 공간이 부족해 마지막 변경을 저장하지 못했어요.\n이전 화면의 설정에서 백업 파일을 먼저 받아 두세요.'); });
    }
};
function ls(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
function lsSet(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }

// 예시: v1과 같은 표시(sessionStorage 'samplePreview' = '1' 매장 · 'organizer' 집)를 같이 쓴다. 예시를 보는 동안엔 아무것도 저장하지 않는다
let SAMPLE = null; try { SAMPLE = sessionStorage.getItem('samplePreview'); } catch (e) {}
// 업체별 샘플 (11/17): ?sample=영문이름으로 연 샘플은 v2/samples/이름.json (보기만 · 저장 없음). 이름은 위 띠에 보인다
let SAMPLE_FILE = null; try { SAMPLE_FILE = sessionStorage.getItem('sampleFile'); } catch (e) {}
if (SAMPLE_FILE && !/^[a-z0-9-]{2,30}$/.test(SAMPLE_FILE)) SAMPLE_FILE = null;
let SAMPLE_LABEL = '', SAMPLE_ORG = '', SAMPLE_STORE = ''; // 업체 샘플의 종이 이름 (설정 대신 · 11/17)
function clearSampleFile() { SAMPLE_FILE = null; try { sessionStorage.removeItem('sampleFile'); } catch (e) {} }
//   설정 같은 '취향'(PREF_KEYS, feat_*)은 예시 중에도 진짜로 저장한다 (v1 safeStorage와 같은 규칙)
//   물건·기록 같은 '데이터'는 예시 중엔 메모리에만, 그중 MEM_ONLY는 진짜 값을 읽지도 않는다 (예시에 내 자리 미정이 섞이지 않게)
const PREF_KEYS = new Set(['zmSuggestOpen', 'voiceFallback', 'useMode', 'simpleView', 'stockMode', 'fontDelta', 'bubbleLevel', 'stockField', 'listViewMode', 'voiceUsed', 'tapAgainHint', 'foundWhySeen', 'stockIntroSeen', 'installBannerHiddenUntil', 'backupBannerHiddenUntil', 'iosRestoreHint', 'v2FontScale', 'v2MapView', 'photoTipSeen', 'v2MovedSeen']);
const MEM_ONLY = new Set(['inboxItems', 'searchPickCounts', 'searchHistory', 'findLog', 'baseItems', 'isSampleData', 'usageStats', 'statsQueue', 'dataChangedAt', 'stockLog', 'stockCountedAt', 'starterDone']);
const isPref = (k) => PREF_KEYS.has(k) || String(k).startsWith('feat_');
const memKV = {};
function kvGet(k) { if (SAMPLE && !isPref(k)) return k in memKV ? memKV[k] : MEM_ONLY.has(k) ? null : ls(k); return ls(k); }
function kvSet(k, v) { if (SAMPLE && !isPref(k)) { memKV[k] = v == null ? null : String(v); return; } lsSet(k, v); }
function kvDel(k) { if (SAMPLE && !isPref(k)) { memKV[k] = null; return; } try { localStorage.removeItem(k); } catch (e) {} }
function readJSON(k, fb) { try { return JSON.parse(kvGet(k)) || fb; } catch (e) { return fb; } }

let photos = [], ready = false, storedSample = false;
const dims = new Map();
const vis = () => photos.filter(p => p && p.id !== 'dummy_root');
const photoById = (id) => vis().find(p => String(p.id) === String(id));
// 공간 사진 (11/10): 방·창고를 넓게 찍은 한 장. 칸 = 가구, 칸마다 그 가구 사진을 가리킨다 (z.link = 사진 id)
//   v1은 사진의 처음 보는 표시(space)를 저장할 때 버리지만 칸의 link는 남긴다 → 가구를 하나라도 이었으면 link로도 알아본다
//   물건·검색·점검·인쇄 목록은 가구 사진(itemPhotos)만 본다. 가구 사진 글자 A·B·C…는 인쇄와 같다 ("C-6" = C 가구의 6번 칸)
const isSpace = (p) => !!p && (!!p.space || (Array.isArray(p.zones) && p.zones.some(z => z && z.link != null)));
const itemPhotos = () => vis().filter(p => !isSpace(p));
const spacePhotos = () => vis().filter(isSpace);
function photoLetterAt(i) { return i < 26 ? String.fromCharCode(65 + i) : `P${i + 1}`; }
const letterOf = (p) => { const i = itemPhotos().indexOf(p); return i < 0 ? '' : photoLetterAt(i); };
const linkedPhoto = (z) => (z && z.link != null ? photoById(z.link) || null : null);
function spaceSpotOf(p) { // 이 가구 사진을 가리키는 공간 사진의 칸 { sp, zi }
    if (!p) return null;
    for (const sp of spacePhotos()) { const zi = sp.zones.findIndex(z => z.link != null && String(z.link) === String(p.id)); if (zi >= 0) return { sp, zi }; }
    return null;
}
function syncSpaceNames() { // 가구 사진 이름이 바뀌면 그 칸 이름도 (v1에서도 같은 이름으로 보이게)
    spacePhotos().forEach(sp => sp.zones.forEach(z => { const q = linkedPhoto(z); if (q && z.name !== (q.title || '')) z.name = q.title || ''; }));
}
const isHome = () => SAMPLE ? SAMPLE === 'organizer' : document.documentElement.dataset.mode === 'home';

async function loadAll() {
    if (SAMPLE) {
        try {
            const r = await fetch(SAMPLE_FILE && SAMPLE === 'organizer' ? `samples/${SAMPLE_FILE}.json` : SAMPLE === 'organizer' ? 'sample-home.json' : 'sample-store.json');
            const j = await r.json();
            if (SAMPLE_FILE && typeof j.sampleLabel === 'string') SAMPLE_LABEL = j.sampleLabel.slice(0, 40);
            if (SAMPLE_FILE && typeof j.organizerName === 'string') SAMPLE_ORG = j.organizerName.trim().slice(0, 30);
            if (SAMPLE_FILE && typeof j.storeName === 'string') SAMPLE_STORE = j.storeName.trim().slice(0, 20);
            // 며칠 전 확인은 여는 순간 기준으로 (v1 sampleSystemData와 같다)
            photos = j.savedSystemData.map(p => ({ ...p, zones: p.zones.map(({ checkedDaysAgo, ...z }) => (checkedDaysAgo == null ? z : { ...z, checkedAt: Date.now() - checkedDaysAgo * 86400000 })) }));
            if (Array.isArray(j.baseItems)) memKV.baseItems = JSON.stringify(j.baseItems);
        } catch (e) {
            photos = []; SAMPLE = null; clearSampleFile(); try { sessionStorage.removeItem('samplePreview'); } catch (x) {}
            setTimeout(() => toast('예시를 불러오지 못했어요 · 인터넷을 확인해 주세요'), 300);
        }
    }
    if (!SAMPLE) {
        await store.init();
        const raw = store.db ? store.cache : ls(PHOTO_DATA_KEY);
        try { photos = JSON.parse(raw) || []; } catch (e) { photos = []; }
        if (!Array.isArray(photos)) photos = [];
        storedSample = ls('isSampleData') === '1';
    }
    photos = photos.filter(p => p && Array.isArray(p.zones));
    photos.forEach(p => p.zones.forEach(z => { if (!Array.isArray(z.items)) z.items = []; }));
    // 칸 좌표는 가로 800 기준(v1 캔버스)이라 사진 원래 크기를 알아야 세로 비율을 맞출 수 있다
    await Promise.all(vis().map(measurePhoto));
}
function measurePhoto(p) { // 사진 원래 크기 (칸 좌표 세로 비율을 맞추려고)
    return new Promise(res => {
        const done = (w, h) => { dims.set(String(p.id), { w, h }); res(); };
        if (!p.imgData) return done(800, 450);
        const im = new Image(); im.onload = () => done(im.naturalWidth || 800, im.naturalHeight || 450); im.onerror = () => done(800, 450); im.src = p.imgData;
    });
}
// 작은 사진 (모아 보기·목록·이어 보기 줄): 큰 사진을 처음 쓸 때 한 번 줄여 메모리에만 둔다. 줄이는 동안은 비워 두고, 다 되면 그 자리에 넣는다
const thumbs = new Map();
function thumbOf(p) {
    const k = String(p.id); let t = thumbs.get(k);
    if (t && t.src === p.imgData) return t.url || '';
    if (!p.imgData) return '';
    t = { src: p.imgData, url: '' }; thumbs.set(k, t);
    const im = new Image(), rec = t;
    im.onload = () => {
        try {
            const s = Math.min(1, 420 / (im.naturalWidth || 420)), c = document.createElement('canvas');
            c.width = Math.max(1, Math.round((im.naturalWidth || 420) * s)); c.height = Math.max(1, Math.round((im.naturalHeight || 300) * s));
            c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
            rec.url = c.toDataURL('image/jpeg', 0.78);
        } catch (e) { rec.url = rec.src; }
        document.querySelectorAll('img[data-th]').forEach(i => { if (i.dataset.th === k) i.src = rec.url; });
    };
    im.onerror = () => { rec.url = ''; };
    im.src = p.imgData;
    return '';
}
const thumbImg = (p) => { const u = thumbOf(p); return `<img data-th="${esc(p.id)}" alt=""${u ? ` src="${esc(u)}"` : ''}>`; };

// 자주 바뀌는 곳(재고 세기 등)은 잠깐 모았다가 한 번에 저장 — 사진까지 통째로 쓰니까. 화면을 바꾸거나 앱을 내리면 바로 저장
let saveTimer = 0;
function saveSoon() { clearTimeout(saveTimer); saveTimer = setTimeout(() => { saveTimer = 0; saveAll(); }, 700); }
function flushSave() { if (saveTimer) { clearTimeout(saveTimer); saveTimer = 0; saveAll(); } }
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flushSave(); });
window.addEventListener('pagehide', flushSave);
function saveAll() {
    if (SAMPLE) return; // 예시는 메모리에서만
    const v = JSON.stringify(photos);
    if (store.db) store.write(v); else { try { localStorage.setItem(PHOTO_DATA_KEY, v); lsSet('hasSavedPhotos', '1'); } catch (e) { toast('저장 공간이 부족해 저장하지 못했어요'); } }
    lsSet('dataChangedAt', String(Date.now())); // v1 백업 안내 띠가 '바뀐 게 있다'를 알게
}

// ────────────────────────────────────────────────────────────
// 검색: v1과 같은 규칙 (부분·초성·같은 말·칸 이름·비슷한 종류·메모·사진 이름·오타)
// ────────────────────────────────────────────────────────────
function normalizeForSearch(str) { return (str || '').toLowerCase().replace(/\s+/g, ''); }
const CHOSUNG = ['ㄱ','ㄲ','ㄴ','ㄷ','ㄸ','ㄹ','ㅁ','ㅂ','ㅃ','ㅅ','ㅆ','ㅇ','ㅈ','ㅉ','ㅊ','ㅋ','ㅌ','ㅍ','ㅎ'];
function isChosungChar(ch) { return ch >= 'ㄱ' && ch <= 'ㅎ'; }
function getChosung(ch) { const c = ch.charCodeAt(0) - 0xAC00; return (c >= 0 && c < 11172) ? CHOSUNG[Math.floor(c / 588)] : ch; }
function hasChosung(str) { return [...(str || '')].some(isChosungChar); }
function charMatches(qc, tc) { return qc === tc || (isChosungChar(qc) && getChosung(tc) === qc); }
function findMatchRange(text, query) {
    const q = normalizeForSearch(query);
    if (!q) return null;
    const src = String(text == null ? '' : text), chars = [];
    for (let i = 0; i < src.length; i++) { if (!/\s/.test(src[i])) chars.push({ ch: src[i].toLowerCase(), i }); }
    for (let s = 0; s + q.length <= chars.length; s++) {
        let ok = true;
        for (let k = 0; k < q.length; k++) { if (!charMatches(q[k], chars[s + k].ch)) { ok = false; break; } }
        if (ok) return [chars[s].i, chars[s + q.length - 1].i + 1];
    }
    return null;
}
function levenshtein(a, b) {
    const m = a.length, n = b.length;
    if (m === 0) return n;
    if (n === 0) return m;
    const dp = [];
    for (let i = 0; i <= m; i++) dp.push(new Array(n + 1).fill(0));
    for (let i = 0; i <= m; i++) dp[i][0] = i;
    for (let j = 0; j <= n; j++) dp[0][j] = j;
    for (let i = 1; i <= m; i++) for (let j = 1; j <= n; j++) dp[i][j] = a[i - 1] === b[j - 1] ? dp[i - 1][j - 1] : 1 + Math.min(dp[i - 1][j], dp[i][j - 1], dp[i - 1][j - 1]);
    return dp[m][n];
}
function matchItemName(query, name) {
    const q = normalizeForSearch(query), n = normalizeForSearch(name);
    if (!q || !n) return null;
    if (findMatchRange(name, query)) return { type: hasChosung(q) ? 'chosung' : 'partial' };
    if (q.length <= 1 || hasChosung(q)) return null;
    const threshold = q.length <= 3 ? 1 : q.length <= 6 ? 2 : 3;
    const dist = levenshtein(q, n);
    if (dist <= threshold) return { type: 'fuzzy', distance: dist };
    return null;
}
function includesText(query, text) { return !!findMatchRange(text, query); }
function rankOf(field, type) {
    if (field === 'item' && type === 'partial') return 0;
    if (field === 'item' && type === 'chosung') return 0.3;
    if (field === 'item' && type === 'synonym') return 0.4;
    if (field === 'zone') return 0.5;
    if (field === 'kind') return 0.8;
    if (field === 'comment') return 1;
    if (field === 'title') return 2;
    return 3;
}
const SYNONYM_GROUPS = [
    ['휴지', '티슈', '화장지', '냅킨', '키친타올'], ['빨대', '스트로'], ['컵', '종이컵', '일회용컵', '테이크아웃컵', '플라스틱컵', '아이스컵', '핫컵'],
    ['뚜껑', '컵뚜껑', '리드'], ['컵홀더', '슬리브', '홀더'], ['캐리어', '컵캐리어', '테이크아웃캐리어'], ['봉투', '봉지', '비닐봉투', '비닐', '쇼핑백'],
    ['영수증', '영수증롤', '감열지', '포스용지', '롤지'], ['원두', '커피콩', '커피원두'], ['우유', '밀크'], ['설탕', '슈가', '스틱설탕'],
    ['물티슈', '웻티슈'], ['장갑', '고무장갑', '위생장갑', '니트릴장갑', '비닐장갑'], ['세제', '주방세제', '퐁퐁'], ['행주', '걸레', '타월'],
    ['테이프', '박스테이프', '스카치테이프'], ['건전지', '배터리', '밧데리', '빳데리', '빠떼리', '바테리', '밧테리'], ['랩', '비닐랩', '크린랩'], ['호일', '은박지', '쿠킹호일', '알루미늄호일'],
    ['수저', '숟가락', '스푼', '일회용수저'], ['젓가락', '나무젓가락'], ['포크', '일회용포크'], ['용기', '포장용기', '테이크아웃용기', '도시락용기'],
    ['쓰레기봉투', '종량제봉투'], ['시럽', '바닐라시럽']
];
function synonymsOf(query) {
    const q = normalizeForSearch(query); if (!q) return [];
    const out = new Set();
    SYNONYM_GROUPS.forEach(g => { if (g.some(t => normalizeForSearch(t) === q)) g.forEach(t => { if (normalizeForSearch(t) !== q) out.add(t); }); });
    return [...out];
}
const KIND_GROUPS = {
    '상비약': ['상비약', '구급', '구급함', '구급상자', '해열제', '감기약', '소화제', '진통제', '두통약', '타이레놀', '밴드', '반창고', '대일밴드', '연고', '후시딘', '소독약', '소독', '파스', '체온계', '붕대', '거즈', '멀미약', '영양제', '비타민', '알레르기약', '안약', '물파스'],
    '충전기·케이블': ['충전기', '충전선', '충전케이블', '케이블', 'usb', 'c타입', '라이트닝', '어댑터', '보조배터리', '이어폰', '에어팟', '충전'],
    '문구': ['문구', '볼펜', '펜', '연필', '샤프', '지우개', '가위', '풀', '메모지', '포스트잇', '스테이플러', '호치키스', '클립', '자', '칼', '커터칼', '네임펜', '사인펜', '형광펜'],
    '공구': ['공구', '드라이버', '망치', '줄자', '나사', '못', '펜치', '렌치', '스패너', '육각렌치', '전동드릴', '실리콘'],
    '전기·전구': ['건전지', '배터리', '전구', '형광등', '멀티탭', '콘센트', '연장선', '리모컨'],
    '침구': ['침구', '이불', '담요', '베개', '베개커버', '이불커버', '패드', '토퍼', '전기장판', '온수매트', '쿨매트', '여름이불', '겨울이불'],
    '여행': ['여행', '여권', '항공권', '캐리어', '여행용', '목베개', '여행파우치', '국제운전면허증', '돼지코', '멀티어댑터', '캐리어이름표'],
    '서류': ['서류', '보증서', '설명서', '계약서', '영수증', '등본', '통장', '증명서', '보험증권', '매뉴얼'],
    '청소·세탁': ['청소', '세제', '세탁세제', '섬유유연제', '락스', '수세미', '걸레', '청소포', '물걸레', '고무장갑', '얼룩제거제', '표백제', '청소솔'],
    '주방 소모품': ['랩', '호일', '쿠킹호일', '지퍼백', '위생장갑', '위생백', '키친타월', '종이컵', '일회용', '일회용수저', '빨대', '밀폐용기', '도시락통'],
    '계절 용품': ['선풍기', '서큘레이터', '히터', '가습기', '가습기필터', '제습기', '핫팩', '손난로', '공기청정기필터', '필터', '모기향', '모기약'],
    '욕실 용품': ['욕실', '칫솔', '치약', '샴푸', '린스', '컨디셔너', '바디워시', '비누', '면도기', '면도날', '수건', '샤워볼'],
    '옷 소품': ['양말', '속옷', '스타킹', '장갑', '목도리', '모자', '벨트', '넥타이', '스카프', '마스크'],
    '아이 용품': ['장난감', '크레파스', '색연필', '스케치북', '스티커', '물감', '클레이', '블록', '기저귀', '유아'],
    '미용': ['화장품', '빗', '드라이기', '고데기', '손톱깎이', '면봉', '귀이개', '헤어밴드', '머리끈', '선크림'],
    '수영·운동': ['수영복', '래시가드', '물안경', '수영모', '운동복', '요가매트', '아령', '줄넘기'],
    '캠핑·나들이': ['캠핑', '돗자리', '캠핑담요', '텐트', '랜턴', '아이스박스', '보냉백', '버너']
};
function kindsOf(query) {
    const q = normalizeForSearch(query); if (q === '약') return ['상비약']; // 한 글자지만 흔히 그렇게 찾는다
    if (q.length < 2) return [];
    return Object.keys(KIND_GROUPS).filter(k => KIND_GROUPS[k].some(t => { const n = normalizeForSearch(t); return n.length >= 2 && (q.includes(n) || n.startsWith(q)); }));
}
function kindHit(kind, text) { const n = normalizeForSearch(text); return !!n && KIND_GROUPS[kind].some(t => { const m = normalizeForSearch(t); return m.length >= 2 && n.includes(m); }); }
function findSearchMatches(query) {
    const matches = [], syn = synonymsOf(query), kinds = kindsOf(query);
    itemPhotos().forEach(data => { // 공간 사진(가구 칸)은 빼고
        data.zones.forEach((z, idx) => {
            let best = null;
            z.items.forEach(it => {
                const m = matchItemName(query, it.name);
                if (m && (!best || rankOf('item', m.type) < rankOf(best.field, best.type) || (m.type === best.type && (m.distance || 0) < (best.distance || 0)))) best = { field: 'item', type: m.type, distance: m.distance || 0, item: it };
                if ((!best || rankOf('comment') < rankOf(best.field, best.type)) && it.comment && includesText(query, it.comment)) best = { field: 'comment', type: 'partial', distance: 0, item: it };
            });
            if (syn.length && (!best || rankOf(best.field, best.type) > rankOf('item', 'synonym'))) {
                // 낱말이 그 말로 시작하면 같은 말(배터리 → 건전지 AA), 다른 낱말 속에 든 것(보조배터리)은 비슷한 종류
                const same = z.items.find(it => String(it.name).split(/\s+/).some(w => syn.some(t => normalizeForSearch(w).startsWith(normalizeForSearch(t)))));
                const near = same || z.items.map(it => ({ it, t: syn.find(t => includesText(t, it.name)) })).find(x => x.t);
                if (same) best = { field: 'item', type: 'synonym', distance: 0, item: same };
                else if (near && (!best || rankOf(best.field, best.type) > rankOf('kind'))) best = { field: 'kind', type: 'kind', kind: near.t, distance: 0, item: near.it };
            }
            if ((!best || rankOf('zone') < rankOf(best.field, best.type)) && includesText(query, z.name)) best = { field: 'zone', type: 'partial', distance: 0, item: null };
            if (!best && includesText(query, data.title)) best = { field: 'title', type: 'partial', distance: 0, item: null };
            if (kinds.length && (!best || rankOf(best.field, best.type) > rankOf('kind'))) {
                for (const k of kinds) {
                    if (kindHit(k, z.name)) { best = { field: 'kind', type: 'kind', kind: k, distance: 0, item: null }; break; }
                    const hit = z.items.find(it => kindHit(k, it.name)); if (hit) { best = { field: 'kind', type: 'kind', kind: k, distance: 0, item: hit }; break; }
                }
            }
            if (best) matches.push({ data, zone: z, index: idx, ...best });
        });
    });
    matches.sort((a, b) => (rankOf(a.field, a.type) - rankOf(b.field, b.type)) || (a.distance - b.distance));
    return matches;
}
function whyOf(m, q) { // 정확히 이름으로 찾은 게 아니면 왜 이 칸인지 한 줄로
    if (!m) return '';
    if (m.type === 'synonym') return `‘${q}’와 같은 말로 찾았어요`;
    if (m.type === 'fuzzy') return `‘${q}’와 비슷한 이름이에요`;
    if (m.field === 'kind') return `비슷한 종류(${m.kind})가 있는 칸이에요`;
    if (m.field === 'comment') return `메모에 ‘${q}’가 있어요`;
    if (m.field === 'zone') return `칸 이름에 ‘${q}’가 있어요`;
    if (m.field === 'title') return `사진 이름에 ‘${q}’가 있어요`;
    return '';
}
const TAG = { synonym: '같은 말', fuzzy: '비슷한 이름', kind: '비슷한 종류', comment: '메모', zone: '칸 이름', title: '사진 이름' };
const tagOf = (m) => TAG[m.type] || TAG[m.field] || '';

// ────────────────────────────────────────────────────────────
// 작은 도구
// ────────────────────────────────────────────────────────────
const $ = (s, el = document) => el.querySelector(s);
function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
function highlight(text, query) {
    const t = String(text == null ? '' : text), r = query ? findMatchRange(t, query) : null;
    if (!r) return esc(t);
    return esc(t.slice(0, r[0])) + '<mark>' + esc(t.slice(r[0], r[1])) + '</mark>' + esc(t.slice(r[1]));
}
// 데이터가 있는 기기를 말로 (11/10): PC에서도 '이 폰에만 저장돼요'가 나오던 것 → 폰 · 태블릿 · 컴퓨터
//   DEV_HERE는 자세한 안내용 — PC는 브라우저마다 따로라 '이 컴퓨터의 이 브라우저'
// 사업자 정보 (11/17: 카카오톡 채널 심사 — 페이지 맨 아래에 보여야 한다)
const BIZ_HTML = '<span class="biz">상호 존슨거라지(Johnson Garage) · 대표자명 강훈민<br>사업자등록번호 778-17-02429</span>';
const DEV = (() => {
    const ua = navigator.userAgent || '', ipad = /iPad/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    if (/iPhone|iPod/i.test(ua) || (/Android/i.test(ua) && /Mobile/i.test(ua))) return '폰';
    return ipad || /Android|Tablet/i.test(ua) ? '태블릿' : '컴퓨터';
})();
const DEV_OBJ = josa(DEV, '을', '를'), DEV_HERE = DEV === '컴퓨터' ? '이 컴퓨터의 이 브라우저' : `이 ${DEV}`;
function josa(word, withBatchim, withoutBatchim) {
    const w = String(word || ''), code = w.charCodeAt(w.length - 1) - 0xAC00;
    if (code < 0 || code > 11171) return `${w}${withBatchim}(${withoutBatchim})`;
    const jong = code % 28;
    const useFirst = withBatchim === '으로' ? (jong !== 0 && jong !== 8) : jong !== 0;
    return w + (useFirst ? withBatchim : withoutBatchim);
}
const STALE_DAYS = 30;
const isStale = (z) => !!z.checkedAt && Date.now() - z.checkedAt > STALE_DAYS * 86400000; // v1 isZoneStale과 같다
function agoText(ts) {
    if (!ts) return '기록 없음';
    const d = Math.floor((Date.now() - ts) / 86400000);
    return d <= 0 ? '오늘' : d === 1 ? '어제' : `${d}일 전`;
}
const zoneName = (z, i) => (z && z.name) || `${i + 1}번 구역`;
const itemsSorted = (z) => [...z.items].sort((a, b) => (b.pin ? 1 : 0) - (a.pin ? 1 : 0)); // 즐겨찾기(★)는 맨 앞 (v1과 같다)
function zoneSummary(z) { const n = itemsSorted(z); return n.length ? n[0].name + (n.length > 1 ? ` 외 ${n.length - 1}` : '') : '비어 있음'; }
function allItemNames() { return [...new Set(vis().flatMap(p => p.zones.flatMap(z => z.items.map(i => i.name))))].filter(Boolean); }
let exSeed = Math.floor(Math.random() * 1e9);
function exampleNames(n) { // 짧은 물건 이름 몇 개 (한 번 연 동안은 같게)
    const h = (s) => { let x = exSeed; for (const c of s) x = Math.imul(x ^ c.charCodeAt(0), 2654435761) >>> 0; return x; };
    return allItemNames().filter(x => x.length <= 6 && !/[()]/.test(x)).sort((a, b) => h(a) - h(b)).slice(0, n);
}
const chosungOf = (s) => [...String(s)].filter(c => c.trim()).slice(0, 3).map(getChosung).join('');

const ICON = {
    back: '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 5 8 12 15 19"></polyline></svg>',
    search: '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"><circle cx="11" cy="11" r="7"></circle><line x1="16.5" y1="16.5" x2="21" y2="21"></line></svg>',
    mic: '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="3" width="6" height="11" rx="3"></rect><path d="M5 11a7 7 0 0 0 14 0"></path><line x1="12" y1="18" x2="12" y2="21"></line></svg>'
};
const backBtn = (label, fb) => `<button type="button" class="back" data-act="back" data-fb="${esc(fb)}">${ICON.back}${esc(label)}</button>`;
const V1 = (go, extra) => '../v1.html' + (go ? `#go=${go}${extra ? '&' + extra : ''}` : ''); // 예전 화면(v1) — 11/10부터 기본 주소는 새 화면, v1은 ../v1.html
const EXT = '<span class="ext" aria-hidden="true">↗</span><span class="sr">(예전 화면에서 열려요)</span>';

// 움직임 (11/10): 화면에 생기는 것은 짧게 쓱 나타나고 사라지게. 폰 설정 '동작 줄이기'면 모두 바로
const RM = () => !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
function replay(el, cls) { if (!el || RM()) return; el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); } // 같은 움직임을 다시 (class를 뗐다 붙임)
// 닫히는 것: 상태는 바로 닫고(다른 코드는 그대로), 보이던 모습만 복사해 사라지는 움직임을 보여 준다
function ghostOut(el, cls, ms) {
    if (!el || el.hidden || RM()) return;
    const g = el.cloneNode(true); g.removeAttribute('id'); g.querySelectorAll('[id]').forEach(x => x.removeAttribute('id')); // 같은 id가 둘이 되지 않게
    g.setAttribute('aria-hidden', 'true'); g.style.pointerEvents = 'none'; g.classList.remove('in', 'up'); g.classList.add(cls);
    el.after(g); setTimeout(() => g.remove(), ms);
}
// ── 움직임 2순위 (11/11) ──
// 빠지는 것 (물건 빼기·칸 지우기·자리 미정 옮기기·오래된 칸 확인): 상태는 바로 바꾸고(다시 그림), 빠진 것의 모습만 복사해 그 자리에서 사라지게
//   목록 줄 → 접히며 (아래 줄이 스르륵 올라온다) · 사진 위 칸(절대 위치) → 작아지며 흐려진다
//   쓰는 법: const s = goneSnap(줄들) → 데이터 바꾸고 다시 그리기 → goneOut(s)  (다시 그린 뒤 같은 자리를 id 붙은 조상에서 같은 길로 찾는다)
function goneSnap(els) {
    els = [].concat(els).filter(Boolean);
    if (RM() || !els.length) return null;
    const first = els[0], parent = first.parentElement, root = parent && parent.closest('[id]'); if (!root) return null;
    const path = []; for (let e = parent; e !== root; e = e.parentElement) path.unshift([...e.parentElement.children].indexOf(e));
    const cs = (e) => getComputedStyle(e), abs = cs(first).position === 'absolute';
    const top = Math.min(...els.map(e => e.getBoundingClientRect().top - (parseFloat(cs(e).marginTop) || 0)));
    const bot = Math.max(...els.map(e => e.getBoundingClientRect().bottom + (parseFloat(cs(e).marginBottom) || 0)));
    const clones = els.map(e => { const c = e.cloneNode(true); [c, ...c.querySelectorAll('*')].forEach(x => [...x.attributes].forEach(a => { if (a.name === 'id' || a.name.startsWith('data-')) x.removeAttribute(a.name); })); c.classList.remove('pop', 'was', 'cur', 'zz-new', 'undo-glow', 'undo-glow-z'); return c; }); // id·data-*는 떼어 다른 코드가 복사본을 칸으로 잡지 않게 · 고른 칸 표시(sel)는 그대로 — 보이던 모습 그대로 사라진다
    return { root, rootId: root.id, path, tag: parent.tagName, cls: parent.classList[0] || '', idx: [...parent.children].indexOf(first), h: Math.max(0, bot - top), abs, clones };
}
function goneOut(...snaps) {
    snaps.forEach(s => {
        if (!s) return;
        let p = s.root.isConnected ? s.root : document.getElementById(s.rootId);
        for (const i of s.path) p = p && p.children[i];
        if (!p || p.tagName !== s.tag || (p.classList[0] || '') !== s.cls) return; // 화면 모양이 바뀌었으면 그냥 둔다 (엉뚱한 곳에 그리지 않게)
        if (s.abs) {
            s.clones.forEach(c => {
                c.setAttribute('aria-hidden', 'true'); c.inert = true; c.style.pointerEvents = 'none'; c.style.zIndex = '3'; p.appendChild(c);
                c.animate([{ opacity: 1, transform: 'scale(1)' }, { opacity: 0, transform: 'scale(.8)' }], { duration: 260, easing: 'ease-in' }).onfinish = () => c.remove();
            });
            return;
        }
        if (s.h < 2) return;
        const g = document.createElement('div'); g.className = 'gone'; g.setAttribute('aria-hidden', 'true'); g.inert = true; g.style.height = s.h + 'px';
        g.append(...s.clones); p.insertBefore(g, p.children[s.idx] || null);
        g.animate([{ height: s.h + 'px', opacity: 1 }, { opacity: 0, offset: .55 }, { height: '0px', opacity: 0 }], { duration: 280, easing: 'cubic-bezier(.4, 0, .2, 1)' }).onfinish = () => g.remove();
    });
}
// 되돌리기로 되살아난 것: 잠깐 빛나서 어디가 돌아왔는지 보이게 (사진 위 칸은 빨간 테두리, 줄은 바탕)
function glowBack(...els) {
    els.flat().forEach(el => {
        if (!el || RM()) return;
        const cls = el.matches('.zn, .ed-z') ? 'undo-glow-z' : 'undo-glow'; // ('back'은 머리 줄 뒤로 단추 이름이라 쓰지 않는다)
        replay(el, cls); setTimeout(() => el.classList.remove(cls), 1700); // 끝나면 뗀다 (숨겼다 다시 보일 때 또 빛나지 않게)
    });
}
// 펼쳐지는 줄 ('N개 더 보기' · 움직임 3순위 11/11): 숨어 있던 줄이 하나씩 차례로 위에서 살짝 내려오며 나타난다
function staggerIn(els) {
    if (RM()) return;
    [...els].forEach((el, k) => el.animate([{ opacity: 0, transform: 'translateY(-6px)' }, { opacity: 1, transform: 'none' }], { duration: 240, delay: Math.min(k, 12) * 40, easing: 'ease-out', fill: 'backwards' }));
}
// 탭·고르기 줄 (점검 탭·목록 정렬·지도 보기 방식·인쇄 양식 등): 밑줄·고른 칸이 옆으로 미끄러져 가고, 탭 아래 내용은 서서히
//   누르기 전에 고른 것의 자리를 적어 두고(tabSnap) → 화면을 다시 그린 뒤 같은 줄의 새로 고른 것까지 움직인다(tabSlide)
const TAB_BOX = '.tabs, .ptabs, .vsw, .pr-segs', TAB_ON = ':scope > [aria-selected="true"], :scope > [aria-pressed="true"]';
function tabGeo(box, on) { const b = box.getBoundingClientRect(), r = on.getBoundingClientRect(); return { l: r.left - b.left - box.clientLeft + box.scrollLeft, t: r.top - b.top - box.clientTop + box.scrollTop, w: r.width, h: r.height }; }
function tabSnap(el) {
    if (RM()) return null;
    let box = el.parentElement;
    if (!box || !box.matches(TAB_BOX)) { // 탭 밖 단추로 탭을 바꿀 때도 (점검 아래 '발주 목록 보기' → 위 '발주 목록' 탭)
        const scr = el.closest('.screen'), sig = (x) => JSON.stringify(Object.entries(x.dataset).sort());
        const twin = scr && [...scr.querySelectorAll('.tabs > [data-act], .ptabs > [data-act], .vsw > [data-act], .pr-segs > [data-act]')].find(t => t !== el && sig(t) === sig(el));
        if (!twin) return null;
        el = twin; box = twin.parentElement;
    }
    const on = box.querySelector(TAB_ON); if (!on || on === el) return null;
    const root = box.closest('.screen') || document.body;
    return { root, k: [...root.querySelectorAll(TAB_BOX)].indexOf(box), cls: box.classList[0], g: tabGeo(box, on) };
}
function tabSlide(s) {
    if (!s || !s.root.isConnected) return;
    const box = [...s.root.querySelectorAll(TAB_BOX)][s.k]; if (!box || box.classList[0] !== s.cls) return;
    const on = box.querySelector(TAB_ON); if (!on) return;
    const to = tabGeo(box, on); if (Math.abs(to.l - s.g.l) < 1 && Math.abs(to.t - s.g.t) < 1) return;
    const line = box.matches('.tabs, .ptabs');
    const css = (g) => line ? { left: g.l + 'px', top: g.t + g.h - 2 + 'px', width: g.w + 'px', height: '2px' } : { left: g.l + 'px', top: g.t + 'px', width: g.w + 'px', height: g.h + 'px' };
    const ind = document.createElement('span'); ind.className = 'tab-ind'; ind.setAttribute('aria-hidden', 'true');
    if (!line) ind.style.borderRadius = getComputedStyle(on).borderRadius;
    box.classList.add('tab-moving'); on.classList.add('tab-wait'); box.appendChild(ind);
    const end = () => { ind.remove(); on.classList.remove('tab-wait'); box.classList.remove('tab-moving'); };
    const a = ind.animate([css(s.g), css(to)], { duration: 260, easing: 'cubic-bezier(.4, 0, .2, 1)', fill: 'forwards' }); a.onfinish = end; a.oncancel = end;
    if (box.matches('.tabs, .vsw')) for (let n = box.nextElementSibling; n; n = n.nextElementSibling) n.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 220, easing: 'ease-out' });
}

let toastTimer = 0, toastOutT = 0, toastUndo = null;
function toast(msg, undo) {
    const t = $('#toast'), shown = !t.hidden && !t.classList.contains('out');
    t.innerHTML = `<span>${esc(msg)}</span>${undo ? '<button type="button" data-act="undo">되돌리기</button>' : ''}`;
    t.hidden = false; toastUndo = undo || null; clearTimeout(toastOutT); t.classList.remove('out');
    if (!shown) replay(t, 'in'); // 아래에서 쓱 (떠 있던 알림의 글만 바뀔 땐 그대로)
    toastLift();
    clearTimeout(toastTimer); toastTimer = setTimeout(hideToast, undo ? 6500 : 2600);
}
// 아래 버튼 줄·고치기 도구 줄을 가리지 않게 위로 — 화면이 바뀌면 그 화면에 맞게 다시 (11/10: 고치기에서 뜬 알림이 지도에서도 떠 있어 창 버튼을 가렸다)
function toastLift() { const t = $('#toast'); if (t) t.classList.toggle('lift', !!document.querySelector('.screen.on .dock, .screen.on .ed-tools')); }
function hideToast() {
    const t = $('#toast'); toastUndo = null; clearTimeout(toastTimer);
    if (t.hidden) return;
    if (RM()) { t.hidden = true; return; }
    t.classList.remove('in'); t.classList.add('out'); // 아래로 내려가며 사라짐 → 끝나면 숨김 (그사이 새 알림이 오면 toast()가 되살린다)
    clearTimeout(toastOutT); toastOutT = setTimeout(() => { if (t.classList.contains('out')) { t.hidden = true; t.classList.remove('out'); } }, 170);
}
const syncScrolled = () => document.documentElement.classList.toggle('scrolled', window.scrollY > 4);
window.addEventListener('scroll', syncScrolled, { passive: true });

// 이 폰에서 찾은 기록 (v1과 같은 곳: 자주 찾는 물건·최근 검색어·날짜별 횟수). 예시를 보는 동안엔 메모리에만
function recordPick(query, name) {
    const q = (query || '').trim();
    if (q) { const h = readJSON('searchHistory', []).filter(x => x !== q); h.unshift(q); kvSet('searchHistory', JSON.stringify(h.slice(0, 5))); }
    if (name) {
        const p = readJSON('searchPickCounts', {}); p[name] = (p[name] || 0) + 1;
        kvSet('searchPickCounts', JSON.stringify(Object.fromEntries(Object.entries(p).sort((a, b) => b[1] - a[1]).slice(0, 50))));
    }
    if (typeof recordFind === 'function') recordFind(); // v1 사용 통계(찾은 횟수)와 같은 곳
    const t = new Date(), k = `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`;
    let log = readJSON('findLog', {}); log[k] = (log[k] || 0) + 1;
    log = Object.fromEntries(Object.keys(log).sort().slice(-14).map(d => [d, log[d]]));
    kvSet('findLog', JSON.stringify(log));
}
function frequentNames() {
    const have = new Set(allItemNames());
    const picks = Object.entries(readJSON('searchPickCounts', {})).filter(([n]) => have.has(n)).sort((a, b) => b[1] - a[1]).map(([n]) => n);
    const pinned = vis().flatMap(p => p.zones.flatMap(z => z.items.filter(i => i.pin).map(i => i.name)));
    return [...new Set([...picks, ...pinned])].slice(0, 4);
}
const inboxItems = () => readJSON('inboxItems', []).filter(x => x && x.name);

// ────────────────────────────────────────────────────────────
// 화면 이동: 주소 # 뒤에 화면을 적는다 (뒤로 가기가 그대로 된다)
//   #/  찾기 · #/voice · #/r/사진/칸?q=&item=&from= · #/map/사진 · #/list · #/move/사진/칸?item= · #/menu · #/intro
// ────────────────────────────────────────────────────────────
function parseRoute() {
    const h = location.hash.replace(/^#\/?/, ''), i = h.indexOf('?');
    const path = i < 0 ? h : h.slice(0, i), parts = path.split('/').filter(Boolean).map(s => { try { return decodeURIComponent(s); } catch (e) { return s; } });
    return { name: parts[0] || '', a: parts[1], b: parts[2], q: new URLSearchParams(i < 0 ? '' : h.slice(i + 1)) };
}
const depth = () => (history.state && history.state.v2) || 0;
function nav(hash, replace, extra) { // extra: 기록에 같이 적어 둘 표시 (물건 창을 연 칸이면 { zs: 1 })
    scrollMem.set(location.hash, window.scrollY);
    const st = Object.assign({ v2: replace ? depth() : depth() + 1 }, extra || {});
    if (replace) history.replaceState(st, '', hash); else history.pushState(st, '', hash);
    route(true);
}
// 주소 끝 ?sp=사진&sz=칸 = 물건 창. 이걸 뺀 주소가 같으면 같은 화면이다
function zsFree(h) {
    h = h || '#/'; const i = h.indexOf('?'); if (i < 0) return h;
    const u = new URLSearchParams(h.slice(i + 1)); if (!u.has('sp') && !u.has('sz')) return h;
    u.delete('sp'); u.delete('sz');
    return h.slice(0, i) + (u.toString() ? '?' + u : '');
}
function goBack(fallback) { if (depth() > 0) history.back(); else nav(fallback || '#/', true); }
let wantHome = false, wantHash = null;
function backThen(hash) { // 한 칸 뒤로 간 다음 그 자리를 hash로 바꾼다 (옮긴 뒤 '뒤로'를 누르면 옛 결과가 또 나오지 않게)
    if (depth() > 0) { wantHash = hash; history.back(); } else nav(hash, true);
}
function goHome() { // 기록을 쌓지 않고 처음(찾기)으로
    const q = $('#q'); if (q) q.value = '';
    const d = depth(); if (d > 0) { wantHome = true; history.go(-d); } else nav('#/', true);
}
function resultHash(pid, zi, q, item, from) {
    const u = new URLSearchParams(); if (q) u.set('q', q); if (item) u.set('item', item); if (from) u.set('from', from);
    return `#/r/${encodeURIComponent(pid)}/${zi}${u.toString() ? '?' + u : ''}`;
}
const scrollMem = new Map();
let lastKey = null, popped = false, cur = null;
window.addEventListener('popstate', () => { popped = true; route(); });
window.addEventListener('hashchange', () => route());
function route(force) {
    if (!ready) return;
    const key = location.hash || '#/';
    if (!force && key === lastKey) return;
    if (lastKey && !force) scrollMem.set(lastKey, window.scrollY);
    const prev = lastKey; lastKey = key;
    const r = parseRoute();
    if (wantHome) { wantHome = false; if (r.name && r.name !== 'home') { nav('#/', true); return; } }
    if (wantHash) { const h = wantHash; wantHash = null; nav(h, true); return; }
    let name = r.name || 'home';
    // 같은 화면에서 물건 창만 열고 닫거나 다른 칸으로 → 화면은 다시 그리지 않는다 (사진·스크롤이 그대로)
    if (SHEET_ONLY && prev && key !== prev && name === cur && zsFree(key) === zsFree(prev)) { popped = false; SHEET_ONLY(r); return; }
    flushSave();
    BEFORE_ROUTE.forEach(f => f(name));
    if (!vis().length && !NODATA.has(name)) name = 'intro'; // 지도가 없으면 첫 소개 (만들기·설정 같은 화면은 그대로)
    if (!SCREENS[name]) name = 'home';
    if (SCREENS[name](r) === false) return; // 다른 화면으로 넘겼다
    const moved = cur && cur !== name; show(name); toastLift(); nameScreen(moved);
    const y = popped ? scrollMem.get(key) : 0; popped = false;
    window.scrollTo(0, y || 0); syncScrolled(); syncTopH();
    AFTER_ROUTE.forEach(f => { try { f(name, r); } catch (e) { console.error(e); } });
}
// 위 줄 높이 (그 아래에 붙는 줄 — 이어 보기 사진 줄 — 이 쓴다)
function syncTopH() { const t = document.querySelector('.screen.on > .top'); document.documentElement.style.setProperty('--toph', (t ? t.offsetHeight : 60) + 'px'); }
window.addEventListener('resize', syncTopH);
// 키보드가 올라오면 아래에 붙은 창(물건 창)이 키보드 위로 (--kb: 키보드 높이, --vvh: 보이는 높이)
function syncVV() {
    const vv = window.visualViewport; if (!vv) return;
    const zoomed = Math.abs((vv.scale || 1) - 1) > 0.01, kb = zoomed ? 0 : Math.max(0, Math.round(window.innerHeight - vv.height - vv.offsetTop));
    const st = document.documentElement.style; st.setProperty('--kb', kb + 'px'); st.setProperty('--vvh', Math.round(zoomed ? window.innerHeight : vv.height) + 'px');
}
if (window.visualViewport) { visualViewport.addEventListener('resize', syncVV); visualViewport.addEventListener('scroll', syncVV); syncVV(); }
// 화면 제목: 문서 제목(탭·기록에서 구별)과, 옮겨 왔을 때 초점 (낭독기가 새 화면을 읽는다)
const DOC_TITLE = document.title;
function nameScreen(moved) {
    const h = document.querySelector('.screen.on h1, .screen.on [role=heading][aria-level="1"]'), t = h && (h.getAttribute('aria-label') || h.textContent.trim());
    document.title = t && cur !== 'home' && cur !== 'intro' ? `${t} - 오브젯도` : DOC_TITLE;
    if (moved && h) { h.tabIndex = -1; h.focus({ preventScroll: true }); }
}
function show(name) {
    $('#boot').hidden = true;
    const el = screenEl(name);
    document.querySelectorAll('.screen').forEach(s => s.classList.toggle('on', s.id === 's-' + name));
    if (cur && cur !== name) replay(el, 'scr-in'); // 다른 화면으로: 짧게 서서히 (투명도만 — 사진 자리는 움직이지 않는다 · 11/11)
    cur = name;
}
function screenEl(name) { // 화면마다 <section id="s-이름"> 하나 (없으면 만든다)
    let el = document.getElementById('s-' + name);
    if (!el) { el = document.createElement('section'); el.className = 'screen'; el.id = 's-' + name; document.querySelector('.app').appendChild(el); }
    return el;
}

// ────────────────────────────────────────────────────────────
// 사진 위 칸 (좌표는 가로 800 기준 — v1 캔버스와 같다)
// ────────────────────────────────────────────────────────────
function dimOf(p) { return dims.get(String(p.id)) || { w: 800, h: 450 }; }
function h800(p) { const d = dimOf(p); return d.h * 800 / d.w; }
function zoneBox(p, z) {
    const H = h800(p), cl = (v) => Math.max(0, Math.min(100, v));
    const l = cl(z.x / 8), t = cl(z.y / H * 100);
    return { l, t, w: Math.max(0, Math.min(100 - l, z.w / 8)), h: Math.max(0, Math.min(100 - t, z.h / H * 100)) };
}
function zoomFor(p, z) { // 칸이 작으면 그 칸을 화면 가운데로 크게 (사진 밖이 보이지 않게)
    const H = h800(p), s = Math.max(1, Math.min(3, Math.min(0.62 * 800 / Math.max(z.w, 1), 0.62 * H / Math.max(z.h, 1))));
    const cx = (z.x + z.w / 2) / 800, cy = (z.y + z.h / 2) / H;
    return { s, tx: Math.max(1 - s, Math.min(0, 0.5 - cx * s)) * 100, ty: Math.max(1 - s, Math.min(0, 0.5 - cy * s)) * 100 };
}
function photoHTML(p, o = {}) {
    const ar = 800 / h800(p);
    const order = p.zones.map((z, i) => i).sort((a, b) => p.zones[b].w * p.zones[b].h - p.zones[a].w * p.zones[a].h); // 큰 칸 먼저 그려 작은 칸이 위에 (눌리게)
    const space = isSpace(p);
    const zones = order.map(i => {
        const z = p.zones[i], b = zoneBox(p, z), cls = ['zn'];
        let tag = '', num = String(i + 1), cap = '';
        if (space) { // 가구: 글자(A·B·C)가 먼저 — 이름은 네모가 넉넉할 때만 (작은 네모는 글자를 가린다, 이름은 아래 목록에)
            const q = linkedPhoto(z); num = q ? (letterOf(q) || '·') : '?'; cls.push(q ? 'sp' : 'sp sp-none');
            if (b.w >= 22 && b.h >= 16) cap = q ? (q.title || '사진') : '가구 고르기';
        }
        if (o.hit != null) cls.push(i === o.hit ? 'hit' : 'dim');
        if (o.from === i) { cls.push('from'); tag = '원래 기록'; }
        if (o.sel === i) { cls.push('sel'); tag = '여기로'; }
        if (o.stale && !space && isStale(z) && !tag) tag = '점검';
        const lab = space ? `${num} ${cap}` : `${i + 1}번 구역 · ${zoneSummary(z)}`;
        const attrs = o.tap ? `type="button" data-act="${space && o.spaceTap ? o.spaceTap : o.tap}" data-p="${esc(p.id)}" data-z="${i}" aria-label="${esc(lab)}"` : 'aria-hidden="true"';
        const el = o.tap ? 'button' : 'span';
        return `<${el} ${attrs} class="${cls.join(' ')}" style="left:${b.l}%;top:${b.t}%;width:${b.w}%;height:${b.h}%"><b>${esc(num)}</b>${tag ? `<i>${tag}</i>` : ''}${cap ? `<em>${esc(cap)}</em>` : ''}</${el}>`;
    }).join('');
    const zm = o.zoom;
    const st = zm ? `transform:translate(${zm.tx}%,${zm.ty}%) scale(${zm.s});--k:${1 / zm.s}` : '';
    return `<div class="ph" style="--ar:${ar}"><div class="ph-in" style="${st}">${p.imgData ? `<img src="${esc(p.imgData)}" alt="${esc(p.title || '사진')}">` : ''}${zones}</div></div>`;
}
// 칸 위치를 말로: 이름이 '3구역'·'A구역'처럼 자동으로 붙은 칸은 이름만으로는 어디인지 모르니 사진 속 위치로 (위 줄 왼쪽 …)
const autoZoneName = (n) => !n || /^([A-Z]|\d+)구역$|^수동구역_/.test(n);
function posWords(p, z) {
    const cx = (z.x + z.w / 2) / 800, cy = (z.y + z.h / 2) / h800(p);
    const col = cx < 0.36 ? '왼쪽' : cx > 0.64 ? '오른쪽' : '가운데', row = cy < 0.36 ? '위' : cy > 0.64 ? '아래' : '가운데';
    if (row === '가운데' && col === '가운데') return '사진 한가운데';
    return `${row} 줄 ${col}`;
}
// 손가락 두 개로 벌려 크게 · 크게 본 채로 한 손가락으로 옮기기 (사진 틀은 그대로, 안쪽만 움직인다). st = { s, tx, ty } (tx·ty는 %)
function attachPinch(ph, inn, st, onChange) {
    if (!ph || !inn) return null;
    const pts = new Map(); let g0 = null;
    const frac = (e) => { const r = ph.getBoundingClientRect(); return { x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height }; };
    const clampT = () => { st.tx = Math.max((1 - st.s) * 100, Math.min(0, st.tx)); st.ty = Math.max((1 - st.s) * 100, Math.min(0, st.ty)); };
    const apply = () => {
        inn.style.transform = st.s > 1.001 ? `translate(${st.tx}%,${st.ty}%) scale(${st.s})` : '';
        inn.style.setProperty('--k', String(1 / st.s));
        ph.style.touchAction = st.s > 1.001 ? 'none' : 'pan-y'; // 크게 볼 땐 한 손가락이 사진을 옮기고, 아니면 화면을 내린다
        if (onChange) onChange();
    };
    const begin = () => {
        const a = [...pts.values()];
        if (a.length === 2) g0 = { kind: 'pinch', d: Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y) || 0.01, m: { x: (a[0].x + a[1].x) / 2, y: (a[0].y + a[1].y) / 2 }, s: st.s, tx: st.tx, ty: st.ty };
        else if (a.length === 1 && st.s > 1.001) g0 = { kind: 'pan', m: a[0], tx: st.tx, ty: st.ty };
        else g0 = null;
        inn.style.transition = g0 ? 'none' : '';
    };
    ph.style.touchAction = st.s > 1.001 ? 'none' : 'pan-y';
    ph.addEventListener('pointerdown', (e) => { if (e.pointerType === 'mouse') return; pts.set(e.pointerId, frac(e)); begin(); });
    ph.addEventListener('pointermove', (e) => {
        if (!pts.has(e.pointerId)) return; pts.set(e.pointerId, frac(e)); if (!g0) return;
        const a = [...pts.values()];
        if (g0.kind === 'pinch' && a.length === 2) {
            const d = Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y), m = { x: (a[0].x + a[1].x) / 2, y: (a[0].y + a[1].y) / 2 };
            const s = Math.max(1, Math.min(4, g0.s * d / g0.d)), vx = (g0.m.x - g0.tx / 100) / g0.s, vy = (g0.m.y - g0.ty / 100) / g0.s;
            st.s = s; st.tx = (m.x - vx * s) * 100; st.ty = (m.y - vy * s) * 100; clampT(); apply();
        } else if (g0.kind === 'pan' && a.length === 1) { st.tx = g0.tx + (a[0].x - g0.m.x) * 100; st.ty = g0.ty + (a[0].y - g0.m.y) * 100; clampT(); apply(); }
    });
    const up = (e) => { if (!pts.has(e.pointerId)) return; pts.delete(e.pointerId); begin(); };
    ph.addEventListener('pointerup', up); ph.addEventListener('pointercancel', up);
    return { set(s, tx, ty) { st.s = s; st.tx = tx; st.ty = ty; clampT(); inn.style.transition = ''; apply(); } };
}
function photoTabs(curId, act) {
    if (itemPhotos().length < 2) return '';
    return `<div class="ptabs" role="tablist" aria-label="사진">${itemPhotos().map((p, i) => `<button type="button" role="tab" aria-selected="${String(p.id) === String(curId)}" data-act="${act}" data-p="${esc(p.id)}"><span>${photoLetterAt(i)}</span>${esc(p.title || '사진')}</button>`).join('')}</div>`;
}

// ────────────────────────────────────────────────────────────

// 🔑 입력칸에 키보드 '열쇠(비밀번호 자동 채우기)'가 뜨지 않게 — v1 noAutofill과 같은 표시 (v1은 11/6에 고침)
//   로그인 칸으로 오해하지 않도록 모든 글자 입력칸에 자동완성 끔 + 비밀번호 관리자(키체인·구글·1Password·LastPass·Bitwarden·Dashlane)가 읽는 '무시' 표시.
//   화면을 그릴 때마다 새로 생기는 칸(물건 메모·수량·이름 등)도 같이
const NO_FILL_TYPES = new Set(['', 'text', 'search', 'number', 'date', 'tel', 'url']);
function noAutofill(el) {
    if (!el || el.dataset.noFill || !NO_FILL_TYPES.has((el.getAttribute('type') || '').toLowerCase()) && el.tagName !== 'TEXTAREA') return;
    el.dataset.noFill = '1';
    el.setAttribute('autocomplete', 'off'); el.setAttribute('data-1p-ignore', ''); el.setAttribute('data-lpignore', 'true'); el.setAttribute('data-bwignore', ''); el.setAttribute('data-form-type', 'other');
    if (el.getAttribute('type') !== 'number' && el.getAttribute('type') !== 'date') { el.setAttribute('autocapitalize', 'off'); el.setAttribute('autocorrect', 'off'); }
}
function noAutofillAll(root) { (root || document).querySelectorAll('input, textarea').forEach(noAutofill); }
noAutofillAll();
try { new MutationObserver(ms => ms.forEach(m => m.addedNodes.forEach(n => { if (n.nodeType !== 1) return; if (n.matches && n.matches('input, textarea')) noAutofill(n); else if (n.querySelectorAll) noAutofillAll(n); }))).observe(document.body, { childList: true, subtree: true }); } catch (e) {}

// ────────────────────────────────────────────────────────────
// 아래에서 올라오는 창 (시트)
// ────────────────────────────────────────────────────────────
let sheetOnClose = null, sheetFrom = null; // sheetFrom: 창을 연 버튼 (닫으면 초점이 거기로)
function sheetInert(on) { document.querySelectorAll('.app, #side, #zsheet').forEach(e => { e.inert = on; }); } // 창이 떠 있는 동안 뒤 화면은 탭·낭독기가 못 들어간다
function openSheet(html, onClose) { // html = .sheet-card 안쪽
    const sh = $('#sheet');
    const was = !sh.hidden, a = document.activeElement;
    if (!was) sheetFrom = a && a !== document.body ? a : null;
    sh.innerHTML = `<div class="sheet-card" role="dialog" aria-modal="true">${html}</div>`;
    const h = sh.querySelector('h2'); if (h) { h.id = 'sheetT'; sh.firstElementChild.setAttribute('aria-labelledby', 'sheetT'); }
    sheetInert(true);
    sh.hidden = false; sheetOnClose = onClose || null;
    if (!was) replay(sh, 'in'); // 바탕은 서서히 · 창은 아래에서 올라옴 (PC는 가운데서 살짝 커지며)
    if (!toastUndo) hideToast(); // 안내만 하던 알림이 창 버튼을 가리지 않게 (되돌리기 알림은 그대로 — 물건 창과 같다)
    setTimeout(() => { const b = sh.querySelector('input, .btn:not(.btn-d):not(.st-danger)') || sh.querySelector('.btn'); if (b) b.focus(); }, 30);
    return sh.firstElementChild;
}
function closeSheet() {
    const sh = $('#sheet'); if (sh.hidden) return;
    ghostOut(sh, 'out', 180);
    sh.hidden = true; sh.innerHTML = ''; sheetInert(false);
    const from = sheetFrom; sheetFrom = null;
    if (from && from.isConnected && !from.matches('input, textarea')) from.focus({ preventScroll: true }); // 글자칸은 빼고 (폰에서 키보드가 다시 올라오지 않게)
    const f = sheetOnClose; sheetOnClose = null; if (f) f();
}

// ────────────────────────────────────────────────────────────
// 누르기: 버튼마다 data-act 하나로
// ────────────────────────────────────────────────────────────
Object.assign(ACT, {
    back: (el) => goBack(el.dataset.fb),
    go: (el) => nav(el.dataset.to),
    home: () => goHome(),
    sheetClose: () => closeSheet(),
    undo: () => { const f = toastUndo; hideToast(); if (f) f(); }
});
document.addEventListener('click', (e) => {
    const a = e.target.closest('a[data-v1]');
    if (a && !e.defaultPrevented && e.button === 0 && !e.metaKey && !e.ctrlKey) { // 이전 화면으로 가기 전에 쓰던 저장을 끝낸다
        e.preventDefault(); const href = a.href;
        Promise.resolve(store.pending).catch(() => {}).then(() => { location.href = href; });
        return;
    }
    const el = e.target.closest('[data-act]');
    if (!el || el.disabled) return;
    const f = ACT[el.dataset.act]; if (!f) return;
    e.preventDefault();
    const ts = tabSnap(el), tab = el.getAttribute('role') === 'tab' && el.dataset.act; f(el, e); tabSlide(ts);
    if (tab && !el.isConnected) { const t = document.querySelector(`.screen.on [role=tab][data-act="${tab}"][aria-selected="true"]`); if (t) t.focus({ preventScroll: true }); } // 다시 그려도 초점은 고른 탭에 // 탭을 바꿨으면 밑줄·고른 칸이 미끄러져 간다
});
document.addEventListener('keydown', (e) => { 
    if (e.key === 'Escape') {
        if (!$('#sheet').hidden) { closeSheet(); return; }
        if (typeof zsOpen === 'function' && zsOpen() && !e.isComposing && !(e.target.matches && e.target.matches('input') && e.target.value)) zsClose(); // 글자를 쓰던 칸이면 닫지 않는다
        return;
    }
    const t = (e.key === 'ArrowLeft' || e.key === 'ArrowRight') && e.target.closest && e.target.closest('[role=tab]'); if (!t) return; // 탭 줄: 화살표로 옆 탭
    const tabs = [...t.parentElement.querySelectorAll('[role=tab]')], n = tabs[tabs.indexOf(t) + (e.key === 'ArrowRight' ? 1 : -1)]; if (!n) return;
    e.preventDefault(); n.focus(); n.click();
});
// 숫자칸 (재고·최소 수량): type=number면 삼성 키보드에 열쇠(자동 채우기) 줄이 떠서 글자칸처럼 search + 숫자 자판 (11/10)
//   → 숫자 말고는 바로 지우고, 엔터(완료)는 칸 닫기 = 저장 (change)
const NUM_IN = 'type="search" inputmode="numeric" pattern="[0-9]*" enterkeyhint="done" autocomplete="off" data-num';
function numOnly(f) { if (!f || !f.matches || !f.matches('input[data-num]')) return; const v = f.value.replace(/[^0-9]/g, ''); if (v !== f.value) f.value = v; }
document.addEventListener('input', (e) => { if (!e.isComposing) numOnly(e.target); });
document.addEventListener('compositionend', (e) => numOnly(e.target));
document.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.isComposing && e.target.matches && e.target.matches('input[data-num]')) { e.preventDefault(); e.target.blur(); } });
$('#sheet').addEventListener('click', (e) => { if (e.target.id === 'sheet') closeSheet(); });

// 끊겨도 열리게 (v1과 같은 ../sw.js · 범위는 /objetdo/ 전체): 기본 주소가 새 화면이 되며 v2에서도 등록한다 (11/10)
if ('serviceWorker' in navigator && location.protocol !== 'file:') window.addEventListener('load', () => navigator.serviceWorker.register('../sw.js').catch(() => {}));
async function boot() {
    try { history.scrollRestoration = 'manual'; history.replaceState(history.state && history.state.v2 != null ? history.state : { v2: 0 }, '', location.hash || '#/'); } catch (e) {}
    try { await loadAll(); ready = true; route(true); AFTER_BOOT.forEach(f => { try { f(); } catch (e) { console.error(e); } }); }
    catch (e) { console.error(e); $('#boot').innerHTML = `불러오지 못했어요 · <a href="../v1.html">예전 화면으로</a>`; }
}

// ── 옆으로 넘기는 줄 (자주 쓰는 물건 · 탭 · 사진 줄): PC 마우스로 끌어서 넘기기 · 휠로 옆으로 · 끝에 더 있으면 흐리게 ──
// 휴대폰은 손가락으로 원래 밀린다. 마우스는 스크롤 막대를 숨겨 둬서 넘길 방법이 없었다 (11/10)
const HSCROLL = '.zs-chips, .ptabs, .tabs, .vsw, .mf-strip, .pr-segs.pr-scroll';
function hsEdge(row) {
    if (!row) return;
    const max = row.scrollWidth - row.clientWidth;
    row.classList.toggle('hs-l', max > 2 && row.scrollLeft > 2);
    row.classList.toggle('hs-r', max > 2 && row.scrollLeft < max - 2);
}
let hsDrag = null, hsSwallow = false;
document.addEventListener('pointerdown', (e) => {
    if (e.pointerType !== 'mouse' || e.button !== 0) return;
    const row = e.target.closest && e.target.closest(HSCROLL);
    if (!row || row.scrollWidth <= row.clientWidth + 2 || e.target.closest('input, textarea, select')) return;
    hsDrag = { row, x: e.clientX, left: row.scrollLeft, moved: false, id: e.pointerId };
});
document.addEventListener('pointermove', (e) => {
    const d = hsDrag; if (!d || e.pointerId !== d.id) return;
    const dx = e.clientX - d.x;
    if (!d.moved && Math.abs(dx) < 6) return; // 조금 흔들린 건 그냥 누르기
    if (!d.moved) { d.moved = true; d.row.classList.add('hs-drag'); try { d.row.setPointerCapture(e.pointerId); } catch (x) {} }
    d.row.scrollLeft = d.left - dx; e.preventDefault();
});
function hsEnd(e) {
    const d = hsDrag; if (!d || (e && e.pointerId !== d.id)) return;
    hsDrag = null; d.row.classList.remove('hs-drag');
    if (d.moved) { hsSwallow = true; setTimeout(() => { hsSwallow = false; }, 0); } // 끌고 놓은 자리의 버튼은 눌리지 않게
}
document.addEventListener('pointerup', hsEnd); document.addEventListener('pointercancel', hsEnd);
document.addEventListener('click', (e) => { if (hsSwallow) { e.preventDefault(); e.stopPropagation(); hsSwallow = false; } }, true);
document.addEventListener('wheel', (e) => { // 세로 휠을 옆으로 (그 줄이 더 갈 수 있을 때만 · 끝이면 화면이 내려간다)
    if (e.ctrlKey || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
    const row = e.target.closest && e.target.closest(HSCROLL); if (!row) return;
    const max = row.scrollWidth - row.clientWidth; if (max <= 2) return;
    if ((e.deltaY > 0 && row.scrollLeft >= max - 1) || (e.deltaY < 0 && row.scrollLeft <= 0)) return;
    row.scrollLeft += e.deltaY; e.preventDefault();
}, { passive: false });
document.addEventListener('scroll', (e) => { if (e.target && e.target.matches && e.target.matches(HSCROLL)) hsEdge(e.target); }, true);
function hsAll() { document.querySelectorAll(HSCROLL).forEach(hsEdge); }
new MutationObserver(() => { cancelAnimationFrame(hsAll.raf); hsAll.raf = requestAnimationFrame(hsAll); }).observe(document.body, { childList: true, subtree: true });
window.addEventListener('resize', hsAll);
