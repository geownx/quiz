/* 학교생활 · 성적 — 고교학점제(성취도 A~E + 석차 5등급) · 중학교(성취도) 성적 기록과 등급 계산기
   등급 기준(5등급제): 누적 비율 1등급 10% · 2등급 34% · 3등급 66% · 4등급 90% · 5등급 100%
     등급별 마지막 석차 = 수강자 수 × 누적 비율 (반올림) — 예) 96명: 10 · 33 · 63 · 86등까지
     동석차는 중간석차 = 석차 + (동석차 인원 − 1) ÷ 2 로 비교
   성취도: 기본 90↑ A · 80↑ B · 70↑ C · 60↑ D · 40↑ E · 40 미만 I(미이수) / 체육 · 예술 · 과학탐구실험은 A · B · C
     학교마다 기준이 다를 수 있어서 [성취도 기준]에서 바꿀 수 있어요 (tools_profile.settings.cut_high / cut_mid)
   중학교 · 고등학교 성적은 level 칸으로 따로 보여요 */
'use strict';
(function () {
  const { $, $$, esc, toast, modal, sb, LS } = QT;
  const must = ({ data, error }) => { if (error) throw new Error(QT.dbErr(error, '성적')); return data; };
  const CUT = [10, 34, 66, 90];
  const KIND = { rank: '성취도 + 등급', ae: '성취도 A~E', abc: '성취도 A·B·C', p: '이수(P)' };
  // 교과(군) — 이 순서대로 과목을 정렬해서 학년 · 학기가 바뀌어도 줄 순서가 비슷하게 보여요
  const GRP_H = ['국어', '수학', '영어', '한국사', '사회', '과학', '정보·기술', '제2외국어·한문', '체육', '예술', '교양', '기타'];
  const GRP_M = ['국어', '수학', '영어', '사회', '역사', '도덕', '과학', '기술·가정', '정보', '체육', '음악', '미술', '한문·외국어', '선택', '기타'];
  const GRP = () => S.mid ? GRP_M : GRP_H;
  // 2022 개정: 사회 · 과학 융합 선택 9과목은 석차등급 없이 성취도만
  const FUSION = ['여행지리', '역사로 탐구하는 현대 세계', '사회문제 탐구', '금융과 경제생활', '윤리문제 탐구', '기후변화와 지속가능한 세계', '과학의 역사와 문화', '기후변화와 환경생태', '융합과학 탐구'];
  const NAMES = ['공통국어1', '공통국어2', '공통수학1', '공통수학2', '공통영어1', '공통영어2', '한국사1', '한국사2', '통합사회1', '통합사회2', '통합과학1', '통합과학2', '과학탐구실험1', '과학탐구실험2',
    '화법과 언어', '독서와 작문', '문학', '주제 탐구 독서', '문학과 영상', '직무 의사소통', '대수', '미적분Ⅰ', '확률과 통계', '기하', '미적분Ⅱ', '경제 수학', '인공지능 수학', '직무 수학',
    '영어Ⅰ', '영어Ⅱ', '영어 독해와 작문', '영미 문학 읽기', '영어 발표와 토론', '심화 영어', '직무 영어', '세계시민과 지리', '세계사', '사회와 문화', '현대사회와 윤리', '한국지리 탐구', '도시의 미래 탐구', '동아시아 역사 기행', '정치', '법과 사회', '경제', '윤리와 사상', '인문학과 윤리', '국제 관계의 이해',
    '물리학', '화학', '생명과학', '지구과학', '역학과 에너지', '전자기와 양자', '물질과 에너지', '화학 반응의 세계', '세포와 물질대사', '생물의 유전', '지구시스템과학', '행성우주과학',
    '정보', '인공지능 기초', '데이터 과학', '한문', '중국어', '일본어', '스페인어', '프랑스어', '독일어', '체육1', '체육2', '음악', '미술', '진로와 직업', '생태와 환경'].concat(FUSION);
  const MID = ['국어', '수학', '영어', '사회', '역사', '도덕', '과학', '기술·가정', '정보', '체육', '음악', '미술', '한문', '중국어', '일본어', '환경', '보건', '진로와 직업'];
  function guessMid(n) {
    const g = /국어/.test(n) ? '국어' : /수학/.test(n) ? '수학' : /영어/.test(n) ? '영어' : /역사/.test(n) ? '역사' : /도덕/.test(n) ? '도덕' : /사회|지리/.test(n) ? '사회'
      : /과학/.test(n) ? '과학' : /기술|가정/.test(n) ? '기술·가정' : /정보/.test(n) ? '정보' : /체육/.test(n) ? '체육' : /음악/.test(n) ? '음악' : /미술/.test(n) ? '미술'
      : /한문|중국어|일본어|외국어|스페인어|프랑스어|독일어/.test(n) ? '한문·외국어' : /환경|보건|진로|선택/.test(n) ? '선택' : '기타';
    return { grp: g, kind: ['체육', '음악', '미술'].includes(g) ? 'abc' : g === '선택' ? 'p' : 'ae', credits: null };
  }
  function guess(name, mid) {
    const n = String(name || '').replace(/\s/g, '');
    if (mid) return guessMid(n);
    const g = /국어|문학|독서|화법|언어|작문/.test(n) ? '국어' : /수학|대수|미적분|확률|기하/.test(n) ? '수학' : /영어|영미/.test(n) ? '영어' : /한국사/.test(n) ? '한국사' : /역사/.test(n) && mid ? '역사' : /도덕/.test(n) ? '도덕'
      : /과학|물리|화학|생명|지구|물질|에너지|세포|유전|행성|역학|전자기/.test(n) ? '과학' : /사회|지리|세계사|윤리|정치|법|경제|역사|도시|관계/.test(n) ? '사회' : /정보|기술|인공지능|데이터/.test(n) ? '정보·기술'
      : /한문|중국어|일본어|스페인어|프랑스어|독일어|외국어/.test(n) ? '제2외국어·한문' : /체육|운동|스포츠/.test(n) ? '체육' : /음악|미술|연극|예술/.test(n) ? '예술' : /진로|교양|생태|논리|철학|심리|보건/.test(n) ? '교양' : '기타';
    let kind = 'rank';
    if (FUSION.some(f => f.replace(/\s/g, '') === n)) kind = 'ae';
    else if (/과학탐구실험/.test(n) || ['체육', '예술'].includes(g)) kind = 'abc';
    else if (g === '교양') kind = 'p';
    return { grp: g, kind, credits: null }; // 학점은 학교 편제표마다 달라서 학생이 직접 넣어요
  }

  /* ---------- 계산 ---------- */
  const r1 = x => Math.round(x * 10) / 10, r2 = x => Math.round(x * 100) / 100;
  function fromParts(parts) { // 원점수(100점 환산) · 입력된 비율 · 남은 비율
    let got = 0, wDone = 0, wAll = 0;
    (parts || []).forEach(p => { const w = +p.w || 0; wAll += w; if (p.s !== '' && p.s != null && +p.m) { got += (+p.s / +p.m) * w; wDone += w; } });
    return { got, wDone, wAll, raw: wDone ? got * (wAll > 100 ? 100 / wAll : 1) : null };
  }
  const rawOf = g => { const f = fromParts(g.parts); return f.wDone && f.wDone >= f.wAll - 0.01 ? r2(f.raw) : g.raw != null ? +g.raw : (f.wDone ? r2(f.got) : null); };
  /* 성취도 기준 (학교마다 달라서 바꿀 수 있어요) */
  const CUT_DEF = { ae: [90, 80, 70, 60, 40], abc: [80, 60] };
  const cutOf = () => { const c = (S.cfg && S.cfg[S.mid ? 'cut_mid' : 'cut_high']) || {};
    const ok = (a, n) => Array.isArray(a) && a.length === n && a.every((x, i) => isFinite(x) && (!i || +a[i - 1] > +x)) ? a.map(Number) : null;
    return { ae: ok(c.ae, 5) || CUT_DEF.ae, abc: ok(c.abc, 2) || CUT_DEF.abc, noI: !!c.noI }; };
  const achOf = (raw, kind) => {
    if (raw == null) return null; if (kind === 'p') return 'P';
    const c = cutOf();
    if (kind === 'abc') return raw >= c.abc[0] ? 'A' : raw >= c.abc[1] ? 'B' : 'C';
    const L = ['A', 'B', 'C', 'D', 'E'], i = c.ae.findIndex(x => raw >= x);
    return i >= 0 ? L[i] : (S.mid || c.noI ? 'E' : 'I');
  };
  const midRank = g => +g.rank + ((+g.ties || 1) - 1) / 2;
  function pctOf(g) { if (!g.rank || !g.students) return null; return midRank(g) / +g.students * 100; }
  const cutCounts = N => CUT.map(c => Math.round(N * c / 100));            // 등급별 마지막 석차 (반올림)
  function gradeOfRank(g) { if (!g.rank || !g.students) return null; const m = midRank(g), cc = cutCounts(+g.students); const i = cc.findIndex(c => m <= c); return i < 0 ? 5 : i + 1; }
  const gradeFromPct = p => p == null ? null : (CUT.findIndex(c => p <= c) + 1) || 5;
  const finalGrade = g => g.kind !== 'rank' ? null : g.grade ? +g.grade : gradeOfRank(g);
  // 점수가 아직 다 안 들어온 과목은 일부 점수만으로 E가 나오지 않게 비워 둬요
  const isPartial = g => { const f = fromParts(g.parts); return g.raw == null && f.wDone > 0 && f.wDone < f.wAll - 0.01; };
  const finalAch = g => g.ach || (isPartial(g) ? null : achOf(rawOf(g), g.kind));
  function avg(list) {
    let s = 0, c = 0; list.forEach(g => { const gr = finalGrade(g); if (gr) { const w = +g.credits || 1; s += gr * w; c += w; } });
    return c ? r2(s / c) : null;
  }
  const termKey = g => `${g.year}-${g.term}`;
  const TERMS = ['1-1', '1-2', '2-1', '2-2', '3-1', '3-2'];

  /* ---------- 데이터 ---------- */
  const D = {
    async list() { return must(await sb().from('tools_grades').select('*').order('year').order('term').order('created_at')); },
    async save(id, row) { row.updated_at = new Date().toISOString(); return must(await (id ? sb().from('tools_grades').update(row).eq('id', id) : sb().from('tools_grades').insert(row)).select().single()); },
    async addMany(rows) { return must(await sb().from('tools_grades').insert(rows).select()); },
    async remove(id) { must(await sb().from('tools_grades').delete().eq('id', id)); },
  };

  const S = { list: [], term: null, mid: false, box: null, hw: [], cfg: {} };
  const lvOf = g => g.level || 'high';
  const mine = () => S.list.filter(g => lvOf(g) === (S.mid ? 'mid' : 'high'));
  const grpIdx = g => { const i = GRP().indexOf(g.grp); return i < 0 ? 99 : i; };
  const sortSubj = L => L.slice().sort((a, b) => grpIdx(a) - grpIdx(b) || String(a.name).localeCompare(String(b.name), 'ko', { numeric: true }));
  async function render(box, ctx, profile) {
    S.box = box;
    // 내 학교급(프로필)을 먼저 따라요. 다른 학교급은 잠깐 보기만 하고 기억하지 않아요
    const sk = profile && profile.school_kind;
    S.own = sk === '중학교' ? 'mid' : sk ? 'high' : null;
    const saved = LS.get('qt_gr_level', null);
    S.mid = S.own ? S.own === 'mid' : saved === 'mid';
    S.cfg = (profile && profile.settings) || (QT.SC && QT.SC.cache.get('profile') || {}).settings || {};
    box.innerHTML = (window.QTSKEL ? QTSKEL('list', 5) : '<div class="loadingdot"><div class="spin"></div>불러오는 중…</div>');
    try { S.list = await D.list(); } catch (e) {
      box.innerHTML = `<div class="card"><b class="err">성적을 불러오지 못했어요</b><p class="sub" style="margin:6px 0 0">${esc(e.message)}</p>${/relation|schema cache|PGRST205|tools_grades/.test(e.message) ? '<p class="sub">Supabase에서 <b>supabase_stage3.sql</b>을 실행하면 생겨요.</p>' : ''}</div>`;
      return;
    }
    try { S.hw = QT.HW ? await QT.HW.D.list() : []; } catch (e) { S.hw = []; }
    S.uid = ctx.user.id;
    if (!S.term) { const own = mine(); const last = own.length ? termKey(own[own.length - 1]) : (profile && profile.grade ? `${Math.min(3, +profile.grade)}-${(new Date().getMonth() + 1) >= 3 && (new Date().getMonth() + 1) <= 7 ? 1 : 2}` : '1-1'); S.term = last; }
    draw(); autoSeed();
  }

  function draw() {
    const box = S.box, mid = S.mid, M = mine(), L = sortSubj(M.filter(g => termKey(g) === S.term));
    const ranks = M.filter(g => g.kind === 'rank' && finalGrade(g));
    const all = avg(M), termAvg = avg(L);
    const credits = M.reduce((a, g) => a + (+g.credits || 0), 0);
    const raws = L.map(rawOf).filter(x => x != null), rawAvg = raws.length ? r1(raws.reduce((a, b) => a + b, 0) / raws.length) : null;
    const dist = { A: 0, B: 0, C: 0, D: 0, E: 0, I: 0 }; M.forEach(g => { const a = finalAch(g); if (a && dist[a] != null) dist[a]++; });
    box.innerHTML = `
      <div class="grtop"><div class="seg" id="grLv"><button data-l="high" class="${mid ? '' : 'on'}">고등학교</button><button data-l="mid" class="${mid ? 'on' : ''}">중학교</button></div>
        <span class="sub">${mid ? '중학교는 성취도(A~E)로 기록돼요' : '고교학점제: 성취도(A~E) + 석차 5등급'}</span><button class="btn sm" id="grCut">⚙ 성취도 기준</button></div>
      <div class="grs">
        ${mid ? `<div class="card gsum"><span>전체 성취도</span><div class="gdist">${Object.entries(dist).filter(([k, n]) => k !== 'I' || n).map(([k, n]) => `<div><b>${n}</b><i>${k}</i></div>`).join('')}</div></div>
                <div class="card gsum"><span>${S.term.replace('-', '학년 ')}학기 평균 원점수</span><b class="gbig">${rawAvg ?? '-'}</b><small>${raws.length}과목</small></div>`
              : `<div class="card gsum"><span>전체 내신 평균 등급</span><b class="gbig">${all ?? '-'}<em>${all ? '등급' : ''}</em></b><small>등급 나오는 ${ranks.length}과목 · 학점으로 가중 평균${ranks.some(g => !g.credits) ? ` · <b class="gnc">${ranks.filter(g => !g.credits).length}과목 학점 입력 전 (1학점으로 계산 중)</b>` : ''}</small></div>
                <div class="card gsum"><span>${S.term.replace('-', '학년 ')}학기 평균</span><b class="gbig">${termAvg ?? '-'}<em>${termAvg ? '등급' : ''}</em></b><small>평균 원점수 ${rawAvg ?? '-'}</small></div>
                <div class="card gsum"><span>이수 학점</span><b class="gbig">${r1(credits)}<em>/ 174</em></b><div class="gbar"><i style="width:${Math.min(100, credits / 174 * 100)}%"></i></div><small>교과 174 + 창체 18 = 졸업 192학점</small></div>`}
      </div>
      <div class="card gchart"><div class="ch"><b>📈 학기별 ${mid ? '평균 원점수' : '평균 등급'}</b></div>${chart()}</div>
      <div class="gterms" id="grT">${TERMS.map(t => { const n = M.filter(g => termKey(g) === t).length; return `<button data-t="${t}" class="${t === S.term ? 'on' : ''}">${t.replace('-', '학년 ')}학기${n ? `<small>${n}</small>` : ''}</button>`; }).join('')}</div>
      <div class="card"><div class="ch"><b>${S.term.replace('-', '학년 ')}학기 과목</b><div class="gact">${L.length ? '' : `<button class="btn sm" id="grPre">기본 과목 넣기</button>`}<button class="btn sm acc" id="grAdd">＋ 과목</button></div></div>
        <div id="grL">${L.length ? L.map(rowHTML).join('') : `<p class="empty2">${mid ? '과목이 없어요. [기본 과목 넣기]나 [＋ 과목]으로 넣어요' : '과목이 없어요. [기본 과목 넣기]나 [＋ 과목]으로 넣어요'}</p>`}</div></div>
      <p class="note">${cutNote()} ${mid ? '과목은 학교마다 배우는 학년이 달라서, 안 배우는 과목은 지우고 필요한 과목은 [＋ 과목]으로 더해요.' : '등급별 마지막 석차 = 수강자 수 × 누적 비율(1등급 10% · 2등급 34% · 3등급 66% · 4등급 90%)을 반올림한 값이에요. 동석차는 중간석차로 비교해요. 사회 · 과학 융합 선택, 체육 · 예술, 과학탐구실험, 교양은 성취도만 나와서 평균 등급에서 빠져요.'} 학교 기준이 다르면 [⚙ 성취도 기준]에서 바꿔요.</p>`;
    $$('#grLv button', box).forEach(b => b.onclick = () => { S.mid = b.dataset.l === 'mid'; if (!S.own) LS.set('qt_gr_level', b.dataset.l); draw(); autoSeed(); });
    $$('#grT button', box).forEach(b => b.onclick = () => { S.term = b.dataset.t; draw(); autoSeed(); });
    $('#grAdd', box).onclick = () => form(null);
    $('#grCut', box).onclick = cutModal;
    const pre = $('#grPre', box); if (pre) pre.onclick = () => preset(false);
    $$('.grow', box).forEach(el => el.onclick = () => form(S.list.find(g => g.id === el.dataset.id)));
  }
  function rowHTML(g) {
    const raw = rawOf(g), ach = finalAch(g), gr = finalGrade(g), f = fromParts(g.parts);
    const partial = f.wAll && f.wDone < f.wAll - 0.01;
    return `<button class="grow" data-id="${g.id}">
      <div class="gn"><b>${esc(g.name)}</b><small>${esc(g.grp || '')}${g.credits ? ` · ${+g.credits}학점` : S.mid ? '' : ' · <em class="gnc">학점 입력 전</em>'} · ${KIND[g.kind]}</small></div>
      <div class="gv">${raw != null ? `<span class="graw">${r1(raw)}<small>${partial ? `점 · ${f.wDone}% 반영` : '점'}</small></span>` : ''}
        ${ach ? `<span class="gach a-${ach}">${ach}</span>` : ''}${g.kind === 'rank' ? `<span class="ggr ${gr ? 'g' + gr : ''}">${gr ? gr + '등급' : '등급 -'}</span>` : ''}</div></button>`;
  }
  function chart() {
    const pts = TERMS.map(t => { const L = mine().filter(g => termKey(g) === t); const raws = L.map(rawOf).filter(x => x != null); return { t, v: S.mid ? (raws.length ? raws.reduce((a, b) => a + b, 0) / raws.length : null) : avg(L) }; }).filter(p => p.v != null);
    if (!pts.length) return '<p class="empty2">성적을 넣으면 학기별로 그래프가 그려져요</p>';
    const W = 560, H = 190, l = 40, r = 16, t = 16, b = 30, xs = i => l + (pts.length === 1 ? (W - l - r) / 2 : i * (W - l - r) / (pts.length - 1));
    const lo = S.mid ? Math.max(0, Math.floor(Math.min(...pts.map(p => p.v)) / 10) * 10 - 10) : 1, hi = S.mid ? 100 : 5;
    const ys = v => S.mid ? t + (hi - v) / (hi - lo) * (H - t - b) : t + (v - lo) / (hi - lo) * (H - t - b); // 등급은 1이 위
    const ticks = S.mid ? [lo, (lo + hi) / 2, hi] : [1, 2, 3, 4, 5];
    return `<svg viewBox="0 0 ${W} ${H}" class="gsvg" role="img" aria-label="학기별 ${S.mid ? '평균 원점수' : '평균 등급'}">
      ${ticks.map(v => `<line x1="${l}" x2="${W - r}" y1="${ys(v)}" y2="${ys(v)}" class="gl"/><text x="${l - 8}" y="${ys(v) + 4}" text-anchor="end" class="gt">${S.mid ? Math.round(v) : v + '등급'}</text>`).join('')}
      <polyline points="${pts.map((p, i) => `${xs(i)},${ys(p.v)}`).join(' ')}" class="gp"/>
      ${pts.map((p, i) => `<circle cx="${xs(i)}" cy="${ys(p.v)}" r="5" class="gc"/><text x="${xs(i)}" y="${ys(p.v) - 11}" text-anchor="middle" class="gv2">${S.mid ? r1(p.v) : r2(p.v)}</text><text x="${xs(i)}" y="${H - 8}" text-anchor="middle" class="gt">${p.t.replace('-', '-')}</text>`).join('')}</svg>`;
  }
  /* 학년 · 학기 기본 과목 — 1학년은 전국 공통과목, 2 · 3학년은 대표 선택과목(학교마다 달라서 고쳐 쓰기) */
  function defaults(mid, y, t) {
    if (mid) return ['국어', '수학', '영어', y === 2 ? '역사' : '사회', '과학', ...(y === 1 ? [] : ['도덕']), '기술·가정', ...(y === 1 ? ['정보'] : []), '체육', '음악', '미술'];
    if (y === 1) return ['공통국어', '공통수학', '공통영어', '한국사', '통합사회', '통합과학', '과학탐구실험'].map(n => n + t).concat(['체육' + t]);
    return ({ '2-1': ['문학', '대수', '영어Ⅰ', '사회와 문화', '생명과학', '운동과 건강'],
              '2-2': ['독서와 작문', '미적분Ⅰ', '영어Ⅱ', '세계시민과 지리', '지구과학', '음악'],
              '3-1': ['화법과 언어', '확률과 통계', '영어 독해와 작문', '현대사회와 윤리', '물리학', '진로와 직업'],
              '3-2': ['주제 탐구 독서', '기하', '심화 영어', '정치', '화학', '미술'] })[`${y}-${t}`] || [];
  }
  async function preset(silent) {
    const [y, tm] = S.term.split('-').map(Number);
    const names = defaults(S.mid, y, tm);
    if (!names.length) return silent ? null : form(null);
    try {
      const rows = names.map(n => Object.assign({ year: y, term: tm, name: n, parts: [], level: S.mid ? 'mid' : 'high' }, guess(n, S.mid)));
      if (S.mid) rows.forEach(r => { r.credits = null; });
      S.list = S.list.concat(await D.addMany(rows));
      if (!silent) toast(`${rows.length}과목을 넣었어요`);
      draw();
    } catch (e) { if (!silent) toast(e.message); }
  }
  /* 빈 학기를 처음 열면 기본 과목을 알아서 넣어 둬요 (한 번만 · 지운 과목은 다시 안 넣어요) */
  async function autoSeed() {
    const k = `qt_gr_seed_${S.uid}_${S.mid ? 'm' : 'h'}_${S.term}`, lv = S.mid ? 'mid' : 'high';
    if (S.own && S.own !== lv) return false; // 내 학교급이 아니면 [기본 과목 넣기]를 눌러야 넣어요
    if (mine().some(g => termKey(g) === S.term) || LS.get(k, false) || S.seeding) return false;
    LS.set(k, true); S.seeding = true;
    try { // 다른 기기에서 이미 넣었으면 다시 넣지 않아요
      const [y, tm] = S.term.split('-').map(Number);
      const { count } = await sb().from('tools_grades').select('id', { count: 'exact', head: true }).eq('year', y).eq('term', tm).eq('level', lv);
      if (count) { S.list = await D.list(); draw(); return false; }
      await preset(true); return true;
    } catch (e) { return false; } finally { S.seeding = false; }
  }

  /* ---------- 과목 입력 · 계산기 ---------- */
  function form(g) {
    const [y, tm] = S.term.split('-').map(Number);
    const v = g ? JSON.parse(JSON.stringify(g)) : Object.assign({ year: y, term: tm, name: '', parts: [], level: S.mid ? 'mid' : 'high' }, guess('', S.mid), { kind: S.mid ? 'ae' : 'rank', credits: null });
    if (!v.parts || !v.parts.length) v.parts = [{ n: '1차 정기고사', w: 30, s: '', m: 100 }, { n: '2차 정기고사', w: 40, s: '', m: 100 }, { n: '수행평가', w: 30, s: '', m: 100 }];
    v.parts.forEach(p => { if (p.n === '중간고사') p.n = '1차 정기고사'; else if (p.n === '기말고사') p.n = '2차 정기고사'; });
    let mode = g && (g.rank || g.students || g.grade || g.raw != null) && !fromParts(g.parts).wDone ? 'card' : (LS.get('qt_gr_mode', 'score'));
    const m = modal(`<div class="grf"><h3>${g ? '과목 수정' : '과목 추가'} <small>${S.term.replace('-', '학년 ')}학기</small></h3>
      <div class="f2 gnc2"><div><label class="lb">과목</label><input type="text" id="gN" list="gNames" maxlength="40" placeholder="예: 공통수학1" value="${esc(v.name)}"><datalist id="gNames">${(S.mid ? MID : NAMES).map(n => `<option value="${esc(n)}">`).join('')}</datalist></div>
        ${S.mid ? '' : `<div><label class="lb">학점</label><input type="number" id="gC" inputmode="decimal" step="0.5" min="0" max="10" placeholder="예: 4" value="${v.credits ?? ''}"></div>`}</div>
      <div class="f2"><div><label class="lb">교과(군)</label><select id="gG">${(GRP().includes(v.grp) ? GRP() : GRP().concat(v.grp ? [v.grp] : [])).map(x => `<option ${x === v.grp ? 'selected' : ''}>${x}</option>`).join('')}</select></div>
        <div><label class="lb">평가 방식</label><select id="gK">${Object.entries(KIND).filter(([k]) => !S.mid || k !== 'rank').map(([k, l]) => `<option value="${k}" ${k === v.kind ? 'selected' : ''}>${l}</option>`).join('')}</select></div></div>
      <div class="gmode"><button data-m="score" class="${mode === 'score' ? 'on' : ''}">📝 점수로 계산</button><button data-m="card" class="${mode === 'card' ? 'on' : ''}">📄 성적표 보고 입력</button></div>
      <div id="gBody"></div>
      <label class="lb">성취도 <small class="gahs">학교 기준과 다르면 직접 골라요</small></label>
      <div class="gachp" id="gAchP" role="group" aria-label="성취도"></div><p class="sub gachn" id="gAchN"></p>
      <div class="gres" id="gRes"></div>
      <div class="mbtns">${g ? '<button class="btn danger" id="gDel">삭제</button>' : ''}<button class="btn" data-close>취소</button><button class="btn acc" id="gGo">저장</button></div></div>`);
    m.classList.add('grm');
    const body = $('#gBody', m);
    const num = x => x === '' || x == null || isNaN(+x) ? null : +x;
    const hwOf = () => S.hw.filter(a => a.score != null && a.points && ((a.subject || '').replace(/\s/g, '') && (v.name || '').replace(/\s/g, '').includes((a.subject || '').replace(/\s/g, '').slice(0, 2))));
    const bodyKey = () => v.kind + '|' + hwOf().map(a => a.id).join();
    let drawn = '', grpSet = false, kindSet = false;
    function drawBody() {
      drawn = bodyKey();
      if (mode === 'score') {
        const hw = hwOf();
        body.innerHTML = `<p class="sub">시험 · 수행 점수와 반영 비율을 넣으면 원점수와 성취도가 나와요. 아직 안 본 시험은 비워 두면 목표 점수를 계산해 줘요.</p>
          <div class="gparts">${v.parts.map((p, i) => `<div class="gpart" data-i="${i}"><div class="gpn"><input type="text" data-k="n" value="${esc(p.n)}" maxlength="40" placeholder="평가 이름 (예: 수행평가 · 독서 보고서)" aria-label="평가 이름"><button type="button" class="gx" data-x="${i}" aria-label="빼기">✕</button></div>
            <div class="gpv"><label><span>점수</span><input type="number" data-k="s" inputmode="decimal" step="any" value="${p.s ?? ''}" placeholder="-"></label><label><span>만점</span><input type="number" data-k="m" inputmode="decimal" step="any" value="${p.m ?? 100}"></label><label class="gw"><span>반영</span><input type="number" data-k="w" inputmode="decimal" step="any" value="${p.w ?? ''}"><span>%</span></label></div></div>`).join('')}</div>
          <div class="gpb"><button type="button" class="btn sm" id="gPA">＋ 평가 추가</button>${hw.length ? `<button type="button" class="btn sm" id="gHW">과제 탭 점수 ${hw.length}개 불러오기</button>` : ''}</div>
          ${v.kind === 'rank' ? `<details class="gmore" ${v.rank || v.students ? 'open' : ''}><summary>석차 · 수강자 수도 알면 등급까지</summary>${rankInputs()}</details>` : ''}`;
        $$('.gpart input', body).forEach(inp => inp.oninput = () => { const p = v.parts[+inp.closest('.gpart').dataset.i]; p[inp.dataset.k] = inp.dataset.k === 'n' ? inp.value : (inp.value === '' ? '' : +inp.value); calc(); });
        $$('[data-x]', body).forEach(b => b.onclick = () => { v.parts.splice(+b.dataset.x, 1); drawBody(); calc(); });
        $('#gPA', body).onclick = () => { v.parts.push({ n: '수행평가', w: 10, s: '', m: 100 }); drawBody(); calc(); };
        const gh = $('#gHW', body); if (gh) gh.onclick = () => {
          v.parts = v.parts.filter(p => !/수행/.test(p.n) || p.s !== '');
          hw.forEach(a => { if (!v.parts.some(p => p.n === a.title)) v.parts.push({ n: a.title.slice(0, 40), w: +a.weight || 10, s: +a.score, m: +a.points }); });
          drawBody(); calc(); toast('과제 점수를 넣었어요. 반영 비율을 확인해 주세요');
        };
      } else {
        body.innerHTML = `<p class="sub">성적표(나이스 · 가정통신문)에 적힌 값을 그대로 넣어요. 아는 칸만 채워도 돼요.</p>
          <div class="f2"><div><label class="lb">원점수</label><input type="number" id="gRaw" inputmode="decimal" value="${v.raw ?? ''}"></div><div><label class="lb">과목 평균</label><input type="number" id="gAvg" inputmode="decimal" value="${v.avg ?? ''}"></div></div>
          ${v.kind === 'rank' ? rankInputs(true) : ''}`;
        const bind = (id, k) => { const el = $(id, body); if (el) el.oninput = el.onchange = () => { v[k] = el.tagName === 'SELECT' ? (el.value || null) : num(el.value); calc(); }; };
        bind('#gRaw', 'raw'); bind('#gAvg', 'avg');
      }
      drawAch(); bindRank(); calc();
    }
    /* 성취도: 자동(점수로 계산) 또는 학생이 직접 고르기 — 학교마다 나누는 점수가 달라서 */
    function drawAch() {
      const L = v.kind === 'abc' ? ['A', 'B', 'C'] : v.kind === 'p' ? ['P'] : ['A', 'B', 'C', 'D', 'E'].concat(S.mid || (cutOf().noI && v.ach !== 'I') ? [] : ['I']);
      if (v.ach && !L.includes(v.ach)) v.ach = null;
      $('#gAchP', m).innerHTML = [''].concat(L).map(x => `<button type="button" data-a="${x}">${x || '자동'}</button>`).join('');
      $$('#gAchP button', m).forEach(b => b.onclick = () => { v.ach = b.dataset.a || null; calc(); });
    }
    function rankInputs(withGrade) {
      return `<div class="f3"><div><label class="lb">석차</label><input type="number" id="gRk" inputmode="numeric" value="${v.rank ?? ''}"></div><div><label class="lb">동석차 인원</label><input type="number" id="gTi" inputmode="numeric" placeholder="-" value="${v.ties ?? ''}"></div><div><label class="lb">수강자 수</label><input type="number" id="gSt" inputmode="numeric" value="${v.students ?? ''}"></div></div>
        ${withGrade ? `<div class="f3"><div><label class="lb">석차등급 (성적표)</label><select id="gGr"><option value="">자동</option>${[1, 2, 3, 4, 5].map(x => `<option value="${x}" ${+v.grade === x ? 'selected' : ''}>${x}등급</option>`).join('')}</select></div></div>` : ''}`;
    }
    function bindRank() {
      [['#gRk', 'rank'], ['#gTi', 'ties'], ['#gSt', 'students']].forEach(([id, k]) => { const el = $(id, m); if (el) el.oninput = () => { v[k] = num(el.value); calc(); }; });
      const gg = $('#gGr', m); if (gg) gg.onchange = () => { v.grade = num(gg.value); calc(); };
    }
    function calc() {
      const f = fromParts(v.parts), useParts = mode === 'score' && f.wDone;
      const raw = useParts ? (f.wDone >= f.wAll - 0.01 ? r2(f.raw) : null) : v.raw;
      const auto = achOf(raw, v.kind), ach = v.ach || auto, pc = pctOf(v), gr = v.kind === 'rank' ? ((mode === 'card' && v.grade) || gradeOfRank(v)) : null;
      let html = '<div class="grr">';
      html += `<div><span>원점수</span><b>${raw != null ? r1(raw) : useParts ? `${r1(f.got)}<small> / ${f.wDone}%</small>` : '-'}</b></div>`;
      html += `<div><span>성취도</span><b class="a-${ach || ''}">${ach || '-'}</b></div>`;
      if (v.kind === 'rank') html += `<div><span>석차등급</span><b>${gr ? gr + '등급' : '-'}</b>${pc != null ? `<small>상위 ${r1(pc)}%</small>` : ''}</div>`;
      html += '</div>';
      if (v.kind === 'rank' && v.students) {
        const N = +v.students, cc = cutCounts(N); html += `<p class="gcut">수강자 ${N}명 기준: ${cc.map((c, i) => `<b>${i + 1}등급</b> ${c}등까지`).join(' · ')} · <b>5등급</b> 그 아래${v.ties > 1 ? ` <br>동석차 ${v.ties}명이면 중간석차 ${midRank(v)}등으로 비교해요` : ''}</p>`;
      }
      // 목표 역산: 비운 평가에서 몇 점 필요한지
      if (mode === 'score' && f.wAll) {
        const left = v.parts.filter(p => (p.s === '' || p.s == null) && +p.w), wl = left.reduce((a, p) => a + (+p.w || 0), 0);
        if (left.length && wl) {
          const scale = f.wAll > 100 ? 100 / f.wAll : 1, co = cutOf(), cuts = v.kind === 'abc' ? co.abc.map((x, i) => ['AB'[i], x]) : co.ae.slice(0, 4).map((x, i) => ['ABCD'[i], x]);
          html += `<div class="gtg"><b>🎯 남은 ${left.map(p => esc(p.n)).join(' · ')}에서 필요한 점수</b>${cuts.map(([k, c]) => { const need = (c / scale - f.got) / wl * 100; return `<div><span class="gach a-${k}">${k}</span>${need <= 0 ? '이미 확보! 🎉' : need > 100 ? '<span class="sub">남은 점수로는 어려워요</span>' : `평균 <b>${Math.ceil(need)}점</b> 이상 (100점 만점 기준)`}</div>`; }).join('')}</div>`;
        }
      }
      $$('#gAchP button', m).forEach(b => { const on = b.dataset.a === (v.ach || ''); b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
      $('#gAchN', m).textContent = v.ach ? (auto && auto !== v.ach ? `직접 고른 성취도예요. 지금 기준으로 계산하면 ${auto}예요.` : '직접 고른 성취도예요.') : v.kind === 'p' ? '' : auto ? `점수로 계산하면 ${auto}예요.` : '점수를 넣으면 자동으로 나와요.';
      $('#gRes', m).innerHTML = html;
      v._raw = raw;
    }
    $$('.gmode button', m).forEach(b => b.onclick = () => { mode = b.dataset.m; LS.set('qt_gr_mode', mode); $$('.gmode button', m).forEach(x => x.classList.toggle('on', x === b)); drawBody(); });
    // 칸을 벗어날 때(change) 다시 그리면 방금 누른 점수 칸이 사라져 입력이 끊겨요. 이름을 쓰는 동안, 바뀐 게 있을 때만 그려요
    $('#gN', m).oninput = () => {
      const nm = $('#gN', m).value.trim(); v.name = nm;
      if (!g && nm) {
        const q = guess(nm, S.mid);
        if (!grpSet) { v.grp = q.grp; $('#gG', m).value = q.grp; }
        if (!kindSet) { v.kind = q.kind; $('#gK', m).value = q.kind; }
      }
      if (bodyKey() !== drawn) drawBody();
    };
    $('#gG', m).onchange = () => { v.grp = $('#gG', m).value; grpSet = true; };
    $('#gK', m).onchange = () => { v.kind = $('#gK', m).value; kindSet = true; drawBody(); };
    drawBody();
    const del = $('#gDel', m); if (del) del.onclick = async () => { if (!confirm(`${g.name} 성적을 지울까요?`)) return; try { await D.remove(g.id); S.list = S.list.filter(x => x.id !== g.id); m.remove(); draw(); } catch (e) { toast(e.message); } };
    $('#gGo', m).onclick = async () => {
      const name = $('#gN', m).value.trim(); if (!name) return toast('과목 이름을 적어 주세요');
      const c = $('#gC', m);
      const row = { year: v.year, term: v.term, level: v.level || (S.mid ? 'mid' : 'high'), name, grp: $('#gG', m).value, kind: $('#gK', m).value, credits: c ? num(c.value) : null,
        parts: mode === 'score' ? v.parts.filter(p => p.n || p.s !== '') : (g ? g.parts : []),
        raw: mode === 'score' ? (v._raw ?? null) : num(v.raw), avg: num(v.avg), students: num(v.students), rank: num(v.rank), ties: num(v.ties),
        grade: mode === 'card' ? num(v.grade) : null, ach: v.ach || null };
      const btn = $('#gGo', m); btn.disabled = true;
      try { const rec = await D.save(g && g.id, row); const i = S.list.findIndex(x => x.id === rec.id); if (i >= 0) S.list[i] = rec; else S.list.push(rec); m.remove(); toast('저장했어요'); draw(); }
      catch (e) { toast(e.message); btn.disabled = false; }
    };
  }

  /* ---------- 성취도 기준 ---------- */
  function cutNote() {
    const c = cutOf();
    return `${S.mid ? '중학교' : '고등학교'} 성취도 기준: ${c.ae.map((x, i) => `${x}↑ ${'ABCDE'[i]}`).join(' · ')}${S.mid || c.noI ? '' : ` · ${c.ae[4]} 미만 I(미이수)`} / 체육 · 예술(음악 · 미술) ${c.abc[0]}↑ A · ${c.abc[1]}↑ B · 그 아래 C.`;
  }
  function cutModal() {
    const c = cutOf();
    const m = modal(`<div class="grf"><h3>성취도 기준 <small>${S.mid ? '중학교' : '고등학교'}</small></h3>
      <p class="sub" style="margin:6px 0 0">학교마다 성취도를 나누는 점수가 다를 수 있어요. 학업성적관리규정이나 가정통신문에 적힌 기준으로 바꿔 주세요. 이 기기만이 아니라 계정에 저장돼요.</p>
      <label class="lb">A~E 과목 (몇 점 이상이면)</label>
      <div class="gcutf">${'ABCDE'.split('').map((k, i) => `<label><span class="gach a-${k}">${k}</span><input type="number" inputmode="decimal" step="any" data-ae="${i}" value="${c.ae[i]}"></label>`).join('')}</div>
      <label class="lb">A·B·C 과목 (체육 · 예술 등)</label>
      <div class="gcutf">${'AB'.split('').map((k, i) => `<label><span class="gach a-${k}">${k}</span><input type="number" inputmode="decimal" step="any" data-abc="${i}" value="${c.abc[i]}"></label>`).join('')}<label><span class="gach a-C">C</span><em>그 아래</em></label></div>
      ${S.mid ? '' : `<label class="fck"><input type="checkbox" id="gNoI" ${c.noI ? 'checked' : ''}> E 기준 아래도 I(미이수) 대신 E로 보기</label>`}
      <div class="mbtns"><button class="btn" id="gCutR">기본값으로</button><button class="btn" data-close>취소</button><button class="btn acc" id="gCutS">저장</button></div></div>`);
    m.classList.add('grm');
    const save = async cut => {
      const key = S.mid ? 'cut_mid' : 'cut_high';
      const next = Object.assign({}, S.cfg, ((QT.SC && QT.SC.cache.get('profile')) || {}).settings || {}); if (cut) next[key] = cut; else delete next[key];
      try { const p = QT.SC ? await QT.SC.saveSettings(next) : null; S.cfg = (p && p.settings) || next; m.remove(); toast('기준을 저장했어요'); draw(); }
      catch (e) { toast(e.message, 3500); }
    };
    $('#gCutR', m).onclick = () => save(null);
    $('#gCutS', m).onclick = () => {
      const ae = $$('[data-ae]', m).map(x => +x.value), abc = $$('[data-abc]', m).map(x => +x.value);
      const bad = a => a.some((x, i) => !isFinite(x) || x < 0 || x > 100 || (i && a[i - 1] <= x));
      if (bad(ae) || bad(abc)) return toast('점수는 0~100 사이에서, 위 등급일수록 크게 적어 주세요', 3200);
      const ni = $('#gNoI', m); save({ ae, abc, noI: !!(ni && ni.checked) });
    };
  }

  QT.GR = { render, calc: { gradeOfRank, cutCounts, achOf, fromParts, avg }, defaults };
})();
