/* 든든한손 v0.1 — 화면 그리기와 버튼 동작 (0원 정적, 서버 없음, 기록은 이 기기에만) */
(function () {
  'use strict';

  var D = window.DDH_DATA;
  var html = document.documentElement;
  var main = document.getElementById('app');
  var live = document.getElementById('live');
  var toastEl = document.getElementById('toast');
  var voiceBar = document.getElementById('voiceBar');
  var voiceMsg = document.getElementById('voiceMsg');
  var btnVoiceStop = document.getElementById('btnVoiceStop');
  var btnRead = document.getElementById('btnRead');
  var readLabel = document.getElementById('readLabel');
  var btnFont1 = document.getElementById('btnFont1');
  var btnFont2 = document.getElementById('btnFont2');
  var btnHC = document.getElementById('btnHC');

  /* ─────────── 이 기기에만 저장(localStorage) ─────────── */
  function lsGet(k) { try { return window.localStorage.getItem(k); } catch (e) { return null; } }
  function lsSet(k, v) { try { window.localStorage.setItem(k, v); return true; } catch (e) { return false; } }

  /* ─────────── 작은 도우미 ─────────── */
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c];
    });
  }
  function fmtNum(num) {
    var s = String(num);
    if (/^(15|16)\d{6}$/.test(s)) return s.slice(0, 4) + '-' + s.slice(4);
    return s;
  }
  function pad2(n) { return n < 10 ? '0' + n : '' + n; }
  function ymd(d) { return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()); }
  function parseYMD(s) { var p = String(s).split('-').map(Number); return new Date(p[0], p[1] - 1, p[2]); }
  function midnight(d) { var x = new Date(d.getTime()); x.setHours(0, 0, 0, 0); return x; }
  var WD = ['일', '월', '화', '수', '목', '금', '토'];
  function dateLabel(d) { return d.getFullYear() + '년 ' + (d.getMonth() + 1) + '월 ' + d.getDate() + '일 (' + WD[d.getDay()] + ')'; }

  var toastTimer = null;
  function toast(msg) {
    toastEl.textContent = msg;
    toastEl.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.hidden = true; }, 3600);
  }
  function announce(msg) {
    live.textContent = '';
    setTimeout(function () { live.textContent = msg; }, 40);
  }
  function reducedMotion() {
    try { return window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; }
  }
  function scrollToEl(el) {
    if (!el) return;
    el.scrollIntoView({ behavior: reducedMotion() ? 'auto' : 'smooth', block: 'start' });
  }

  /* ─────────── 보기 설정: 글씨 크게 / 더 크게 / 고대비 ─────────── */
  var settings = {
    font: parseInt(lsGet('ddh_font') || '0', 10) || 0,
    hc: lsGet('ddh_hc') === '1'
  };
  if (settings.font !== 1 && settings.font !== 2) settings.font = 0;

  function applySettings() {
    html.classList.toggle('font-lg', settings.font === 1);
    html.classList.toggle('font-xl', settings.font === 2);
    html.classList.toggle('hc', settings.hc);
    btnFont1.setAttribute('aria-pressed', settings.font === 1 ? 'true' : 'false');
    btnFont2.setAttribute('aria-pressed', settings.font === 2 ? 'true' : 'false');
    btnHC.setAttribute('aria-pressed', settings.hc ? 'true' : 'false');
  }
  function setFont(n) {
    settings.font = settings.font === n ? 0 : n;
    lsSet('ddh_font', String(settings.font));
    applySettings();
    announce(settings.font === 0 ? '기본 글씨 크기예요.' : settings.font === 1 ? '글씨를 크게 했어요.' : '글씨를 더 크게 했어요.');
  }
  btnFont1.addEventListener('click', function () { setFont(1); });
  btnFont2.addEventListener('click', function () { setFont(2); });
  btnHC.addEventListener('click', function () {
    settings.hc = !settings.hc;
    lsSet('ddh_hc', settings.hc ? '1' : '0');
    applySettings();
    announce(settings.hc ? '고대비 화면을 켰어요.' : '고대비 화면을 껐어요.');
  });

  /* ─────────── 음성으로 듣기 (브라우저 내장 TTS, 0원) ─────────── */
  var voices = [];
  var speaking = false;
  var speakToken = 0;

  function loadVoices() {
    if (!('speechSynthesis' in window)) return;
    try { voices = window.speechSynthesis.getVoices() || []; } catch (e) { voices = []; }
  }
  function pickKoVoice() {
    var v = null;
    for (var i = 0; i < voices.length; i++) { if (/^ko([-_]KR)?$/i.test(voices[i].lang || '')) { v = voices[i]; break; } }
    if (!v) { for (var j = 0; j < voices.length; j++) { if (/^ko/i.test(voices[j].lang || '')) { v = voices[j]; break; } } }
    return v;
  }
  if ('speechSynthesis' in window) {
    loadVoices();
    try { window.speechSynthesis.onvoiceschanged = loadVoices; } catch (e) {}
  }

  function setReadUI(on) {
    btnRead.setAttribute('aria-pressed', on ? 'true' : 'false');
    readLabel.textContent = on ? '읽는 중…' : '음성으로 듣기';
    if (on) {
      voiceBar.hidden = false;
      voiceMsg.textContent = '음성으로 읽고 있어요… (멈추려면 멈추기)';
      btnVoiceStop.textContent = '멈추기';
    } else {
      voiceBar.hidden = true;
    }
  }
  function showVoiceError(msg) {
    speaking = false;
    btnRead.setAttribute('aria-pressed', 'false');
    readLabel.textContent = '음성으로 듣기';
    voiceBar.hidden = false;
    voiceMsg.textContent = msg;
    btnVoiceStop.textContent = '닫기';
  }
  function stopVoice() {
    speakToken++;
    speaking = false;
    try { if ('speechSynthesis' in window) window.speechSynthesis.cancel(); } catch (e) {}
    setReadUI(false);
  }
  function splitForSpeech(text) {
    var clean = text.replace(/[ \t]+/g, ' ').replace(/\n{2,}/g, '\n').trim();
    var sentences = clean.match(/[^.!?。\n]+[.!?。\n]*/g) || [clean];
    var chunks = [];
    var buf = '';
    sentences.forEach(function (s) {
      s = s.trim();
      if (!s) return;
      if ((buf + ' ' + s).trim().length > 150) {
        if (buf) chunks.push(buf);
        buf = s;
      } else {
        buf = (buf ? buf + ' ' : '') + s;
      }
    });
    if (buf) chunks.push(buf);
    return chunks;
  }
  function speakScreen() {
    if (!('speechSynthesis' in window) || typeof window.SpeechSynthesisUtterance === 'undefined') {
      showVoiceError('이 브라우저에서는 음성 읽기가 안 돼요. 크롬·삼성 인터넷·사파리에서 써 보세요.');
      return;
    }
    var text = (main.innerText || '').trim();
    if (!text) { toast('읽을 내용이 없어요.'); return; }
    try { window.speechSynthesis.cancel(); } catch (e) {}
    loadVoices();
    var chunks = splitForSpeech(text);
    var voice = pickKoVoice();
    var token = ++speakToken;
    speaking = true;
    setReadUI(true);
    chunks.forEach(function (chunk, i) {
      var u = new SpeechSynthesisUtterance(chunk);
      u.lang = 'ko-KR';
      u.rate = 0.95;
      u.pitch = 1;
      if (voice) u.voice = voice;
      u.onend = function () {
        if (token !== speakToken) return;
        if (i === chunks.length - 1) { speaking = false; setReadUI(false); }
      };
      u.onerror = function (ev) {
        if (token !== speakToken) return;
        if (ev && (ev.error === 'interrupted' || ev.error === 'canceled')) return;
        showVoiceError('음성이 나오지 않아요. 폰 설정에서 한국어 TTS(음성 합성)를 켜 주세요.');
      };
      try { window.speechSynthesis.speak(u); } catch (e) { showVoiceError('음성 읽기를 시작하지 못했어요.'); }
    });
  }
  btnRead.addEventListener('click', function () { if (speaking) stopVoice(); else speakScreen(); });
  btnVoiceStop.addEventListener('click', function () {
    if (speaking) { stopVoice(); } else { voiceBar.hidden = true; }
  });

  /* ─────────── 화면 상태 ─────────── */
  var state = {
    route: 'home',
    // 1. 혜택
    bAge: null,
    bGroups: [],
    bSits: [],
    bResultShown: false,
    bShowAll: false,
    // 2. 고지서
    openBill: null,
    termCat: 'all',
    termQuery: '',
    openTerm: null
  };

  /* ═══════════════════ 첫 화면 ═══════════════════ */
  var HOME_CARDS = [
    { id: 'benefits', emoji: '💰', title: '내게 맞는 복지 혜택 찾기', sub: '받을 수 있는 지원금·감면을 3줄로 알려 드려요', cls: 'c-blue' },
    { id: 'bills', emoji: '📄', title: '고지서·공문 쉬운 말', sub: '어려운 종이를 쉬운 말로 풀어 드려요', cls: 'c-purple' },
    { id: 'meds', emoji: '💊', title: '약·병원 체크', sub: '약 먹은 것을 큰 버튼으로 기록해요', cls: 'c-green' },
    { id: 'map', emoji: '📍', title: '무료 쉼터·도움 찾기', sub: '쉼터·무료 급식·상담소 위치와 전화', cls: 'c-teal' },
    { id: 'crisis', emoji: '🆘', title: '위기 때 1초 도움', sub: '번호 없이 바로 전화, 할 말까지 알려 드려요', cls: 'c-red' }
  ];

  function renderHome() {
    var cards = HOME_CARDS.map(function (c) {
      return '<a class="home-card ' + c.cls + '" href="#/' + c.id + '">' +
        '<span class="hc-emoji" aria-hidden="true">' + c.emoji + '</span>' +
        '<span class="hc-text"><span class="hc-title">' + esc(c.title) + '</span>' +
        '<span class="hc-sub">' + esc(c.sub) + '</span></span>' +
        '<span class="hc-arrow" aria-hidden="true">›</span></a>';
    }).join('');
    main.innerHTML =
      '<section class="hero"><h1>무엇이 도움이 필요하세요?</h1><p>아래에 있는 큰 버튼 하나만 눌러 보세요.</p></section>' +
      '<nav class="home-cards" aria-label="주요 기능 5가지">' + cards + '</nav>' +
      '<section class="home-note" aria-label="안내">' +
      '<p><strong>무료 · 가입 없음 · 광고 없음.</strong> 전화번호도 필요 없어요.</p>' +
      '<p>이 앱은 <strong>안내만</strong> 해요. 신청·결제를 대신하지 않아요.</p>' +
      '<p>적은 내용은 <strong>이 휴대폰에만</strong> 저장되고, 인터넷으로 보내지 않아요.</p>' +
      '</section>';
  }

  /* ═══════════════════ 1. 복지 혜택 찾기 ═══════════════════ */
  var AGE_OPTS = [
    { k: 'child', l: '18세 이하' },
    { k: 'adult', l: '19세~64세' },
    { k: 'senior', l: '65세 이상' }
  ];
  var GROUP_OPTS = [
    { k: 'single', l: '1인 가구' },
    { k: 'basic', l: '기초생활 수급자' },
    { k: 'nearpoor', l: '차상위 계층' },
    { k: 'disabled', l: '장애인' },
    { k: 'singleparent', l: '한부모 가정' },
    { k: 'youth', l: '청년 (19~39세)' }
  ];
  var SIT_OPTS = [
    { k: 'house', l: '주거 (집)' },
    { k: 'living', l: '생계 (생활비)' },
    { k: 'medical', l: '의료 (병원비)' },
    { k: 'job', l: '일자리' }
  ];
  var TOKEN_LABEL = {
    'age:child': '18세 이하', 'age:adult': '19~64세', 'age:senior': '65세 이상',
    'group:single': '1인 가구', 'group:basic': '기초생활 수급자', 'group:nearpoor': '차상위 계층',
    'group:disabled': '장애인', 'group:singleparent': '한부모 가정', 'group:youth': '청년',
    'situation:house': '주거', 'situation:living': '생계', 'situation:medical': '의료', 'situation:job': '일자리'
  };

  function selectedTokens() {
    var t = [];
    if (state.bAge) t.push('age:' + state.bAge);
    state.bGroups.forEach(function (g) { t.push('group:' + g); });
    state.bSits.forEach(function (s) { t.push('situation:' + s); });
    return t;
  }
  function matchBenefit(p, tokens) {
    if (tokens.length === 0) return true;
    var ageOk = !p.ages || p.ages.indexOf('any') !== -1 || !state.bAge || p.ages.indexOf(state.bAge) !== -1;
    var allOk = (p.reqAll || []).every(function (x) { return tokens.indexOf(x) !== -1; });
    var anyOk = !p.reqAny || p.reqAny.length === 0 || p.reqAny.some(function (x) { return tokens.indexOf(x) !== -1; });
    return ageOk && allOk && anyOk;
  }
  function benefitReasons(p, tokens) {
    var out = [];
    (p.reqAll || []).concat(p.reqAny || []).forEach(function (x) {
      if (tokens.indexOf(x) !== -1 && TOKEN_LABEL[x] && out.indexOf(TOKEN_LABEL[x]) === -1) out.push(TOKEN_LABEL[x]);
    });
    return out;
  }

  function benefitCard(p, tokens) {
    var badges = benefitReasons(p, tokens).map(function (r) { return '<span class="badge">✓ ' + esc(r) + '</span>'; }).join('');
    var phones = (p.phones || []).map(function (ph) {
      return '<a class="act-btn tel" href="tel:' + esc(ph.num) + '">📞 ' + esc(fmtNum(ph.num)) + ' ' + esc(ph.label) + '</a>';
    }).join('');
    var links = (p.links || []).map(function (l) {
      return '<a class="act-btn link" href="' + esc(l.url) + '" target="_blank" rel="noopener noreferrer">🌐 ' + esc(l.label) + '</a>';
    }).join('');
    var docs = (p.docs || []).map(function (d) { return '<li>' + esc(d) + '</li>'; }).join('');
    return '<article class="prog-card">' +
      '<div class="prog-top"><span class="prog-emoji" aria-hidden="true">' + p.emoji + '</span>' +
      '<div><h3 class="prog-name">' + esc(p.name) + '</h3><span class="prog-sub">' + esc(p.sub) + '</span></div></div>' +
      (badges ? '<div class="badges">' + badges + '</div>' : '') +
      '<div class="prog-row"><span class="prog-row-label">무엇을 받나요</span><p class="prog-row-text">' + esc(p.what) + '</p></div>' +
      '<div class="prog-row"><span class="prog-row-label">챙길 서류</span><ul class="docs">' + docs + '</ul></div>' +
      '<div class="prog-row"><span class="prog-row-label">전화·신청처</span><p class="prog-row-text">' + esc(p.where) + '</p>' +
      (phones || links ? '<div class="action-row">' + phones + links + '</div>' : '') +
      '</div>' +
      (p.note ? '<div class="note-box">' + esc(p.note) + '</div>' : '') +
      '</article>';
  }

  function renderBenefitResults(scroll) {
    var box = document.getElementById('benefitResults');
    if (!box) return;
    var tokens = selectedTokens();
    var showAll = tokens.length === 0 || state.bShowAll;
    var list = showAll ? D.benefits.slice() : D.benefits.filter(function (p) { return matchBenefit(p, tokens); });
    var out = '';

    if (list.length === 0) {
      out += '<div class="empty-box"><p>고른 조건만으로는 딱 맞는 제도를 찾지 못했어요.</p>' +
        '<p>2번·3번에서 해당하는 것을 더 골라 보시거나, <strong>129</strong>에 전화하면 내 상황에 맞는 혜택을 찾아 줘요.</p></div>' +
        '<button type="button" class="big-cta secondary" id="btnShowAll" style="margin-top:12px">전체 제도 ' + D.benefits.length + '개 보기</button>';
    } else {
      var head;
      if (tokens.length === 0) head = '대표 제도 ' + list.length + '개를 모두 보여 드려요<small>위에서 나이와 상황을 고르면 딱 맞는 것만 골라 드려요.</small>';
      else if (state.bShowAll) head = '전체 제도 ' + list.length + '개<small>고른 조건과 상관없이 모든 제도를 보여 드려요.</small>';
      else head = '해당될 수 있는 제도 ' + list.length + '개를 찾았어요<small>고른 조건에 맞는 제도예요. 최종 확인은 129에서 하세요.</small>';
      out += '<div class="result-count">' + head + '</div>';
      out += list.map(function (p) { return benefitCard(p, tokens); }).join('');
    }

    out += '<div class="info-banner" style="margin-top:12px"><strong>꼭 확인하세요.</strong> 정확한 금액과 소득 기준은 해마다 바뀌어요. 2026~2027년 최신 기준은 129 또는 복지로에서 확인하세요. 신청은 동네 주민센터에서 무료로 도와줘요.</div>' +
      '<a class="big-cta" href="tel:129">📞 129 보건복지상담센터에 물어보기</a>';

    box.innerHTML = out;
    var btnAll = document.getElementById('btnShowAll');
    if (btnAll) btnAll.addEventListener('click', function () {
      state.bShowAll = true;
      renderBenefitResults(false);
    });
    if (scroll) scrollToEl(box);
  }

  function renderBenefits() {
    function chips(attr, opts, isOn) {
      return opts.map(function (o) {
        return '<button type="button" class="chip" data-' + attr + '="' + o.k + '" aria-pressed="' + (isOn(o.k) ? 'true' : 'false') + '">' + esc(o.l) + '</button>';
      }).join('');
    }
    main.innerHTML =
      '<div class="screen-head"><a class="back-btn" href="#/home">← 처음으로</a>' +
      '<h1 class="screen-title"><span class="st-emoji" aria-hidden="true">💰</span>내게 맞는 복지 혜택 찾기</h1>' +
      '<p class="screen-desc">큰 버튼 몇 개만 눌러 주세요. 해당될 수 있는 제도를 쉬운 말로 알려 드려요.</p></div>' +
      '<section class="card"><h2 class="q-title"><span class="q-num">1</span>나이가 어떻게 되세요?</h2>' +
      '<div class="chips" role="group" aria-label="나이 고르기">' + chips('age', AGE_OPTS, function (k) { return state.bAge === k; }) + '</div></section>' +
      '<section class="card"><h2 class="q-title"><span class="q-num">2</span>해당하는 것을 모두 골라 주세요</h2>' +
      '<div class="chips" role="group" aria-label="가구 상황 고르기">' + chips('group', GROUP_OPTS, function (k) { return state.bGroups.indexOf(k) !== -1; }) + '</div></section>' +
      '<section class="card"><h2 class="q-title"><span class="q-num">3</span>어떤 도움이 필요하세요?</h2>' +
      '<div class="chips" role="group" aria-label="필요한 도움 고르기">' + chips('sit', SIT_OPTS, function (k) { return state.bSits.indexOf(k) !== -1; }) + '</div></section>' +
      '<button type="button" class="big-cta" id="btnFind">🔎 해당되는 혜택 보기</button>' +
      '<div id="benefitResults" aria-live="polite"></div>';

    main.querySelectorAll('.chip[data-age]').forEach(function (b) {
      b.addEventListener('click', function () {
        state.bAge = state.bAge === b.dataset.age ? null : b.dataset.age;
        state.bShowAll = false;
        main.querySelectorAll('.chip[data-age]').forEach(function (x) { x.setAttribute('aria-pressed', x.dataset.age === state.bAge ? 'true' : 'false'); });
        if (state.bResultShown) renderBenefitResults(false);
      });
    });
    main.querySelectorAll('.chip[data-group]').forEach(function (b) {
      b.addEventListener('click', function () {
        var k = b.dataset.group;
        var i = state.bGroups.indexOf(k);
        if (i === -1) state.bGroups.push(k); else state.bGroups.splice(i, 1);
        state.bShowAll = false;
        b.setAttribute('aria-pressed', i === -1 ? 'true' : 'false');
        if (state.bResultShown) renderBenefitResults(false);
      });
    });
    main.querySelectorAll('.chip[data-sit]').forEach(function (b) {
      b.addEventListener('click', function () {
        var k = b.dataset.sit;
        var i = state.bSits.indexOf(k);
        if (i === -1) state.bSits.push(k); else state.bSits.splice(i, 1);
        state.bShowAll = false;
        b.setAttribute('aria-pressed', i === -1 ? 'true' : 'false');
        if (state.bResultShown) renderBenefitResults(false);
      });
    });
    document.getElementById('btnFind').addEventListener('click', function () {
      state.bResultShown = true;
      state.bShowAll = false;
      renderBenefitResults(true);
      var tokens = selectedTokens();
      var n = tokens.length === 0 ? D.benefits.length : D.benefits.filter(function (p) { return matchBenefit(p, tokens); }).length;
      announce(n + '개의 제도를 찾았어요.');
    });

    if (state.bResultShown) renderBenefitResults(false);
  }

  /* ═══════════════════ 2. 고지서·공문 쉬운 말 ═══════════════════ */
  var CAT_LABEL = { money: '세금·돈', welfare: '복지', hospital: '병원' };

  function billDetailHtml(b) {
    var phones = (b.phones || []).map(function (ph) {
      return '<a class="act-btn tel" href="tel:' + esc(ph.num) + '">📞 ' + esc(fmtNum(ph.num)) + ' ' + esc(ph.label) + '</a>';
    }).join('');
    var link = b.link ? '<a class="act-btn link" href="' + esc(b.link.url) + '" target="_blank" rel="noopener noreferrer">🌐 ' + esc(b.link.label) + '</a>' : '';
    return '<div class="bill-detail">' +
      '<h3><span aria-hidden="true">' + b.emoji + '</span> ' + esc(b.title) + '</h3>' +
      '<div class="kv"><span class="kv-label">무슨 고지서인가요?</span><p class="kv-text">' + esc(b.what) + '</p></div>' +
      '<div class="kv"><span class="kv-label">언제까지 내야 하나요?</span><p class="kv-text">' + esc(b.due) + '</p></div>' +
      '<div class="kv"><span class="kv-label">안 내면 어떻게 되나요?</span><p class="kv-text">' + esc(b.late) + '</p></div>' +
      '<div class="kv"><span class="kv-label">어디로 전화하나요?</span><p class="kv-text">' + esc(b.help) + '</p>' +
      '<div class="action-row">' + phones + link + '</div></div>' +
      '</div>';
  }

  function renderBillDetail() {
    var box = document.getElementById('billDetail');
    if (!box) return;
    var b = null;
    for (var i = 0; i < D.billTypes.length; i++) { if (D.billTypes[i].id === state.openBill) { b = D.billTypes[i]; break; } }
    box.innerHTML = b ? billDetailHtml(b) : '';
    main.querySelectorAll('.bill-btn').forEach(function (x) {
      x.setAttribute('aria-expanded', x.dataset.bill === state.openBill ? 'true' : 'false');
    });
    if (b) {
      main.querySelectorAll('.bill-btn').forEach(function (x) {
        if (x.dataset.bill === state.openBill) x.querySelector('.bb-name').textContent = b.title;
      });
    }
  }

  function filterTerms() {
    var q = state.termQuery.trim().toLowerCase().replace(/\s+/g, '');
    return D.terms.filter(function (t) {
      if (state.termCat !== 'all' && t.cat !== state.termCat) return false;
      if (!q) return true;
      var hay = (t.term + ' ' + (t.keys || '') + ' ' + t.what).toLowerCase().replace(/\s+/g, '');
      return hay.indexOf(q) !== -1;
    });
  }

  function renderTermList() {
    var box = document.getElementById('termList');
    if (!box) return;
    var list = filterTerms();
    if (list.length === 0) {
      box.innerHTML = '<div class="term-empty"><p>찾는 말이 없어요. 다른 말로 적어 보시거나 <strong>129</strong>에 물어보세요.</p></div>';
      return;
    }
    var hasQuery = state.termQuery.trim() !== '';
    var autoOpen = (state.openTerm === null && (list.length === 1 || (hasQuery && list.length > 0))) ? list[0].term : null;
    box.innerHTML = list.map(function (t) {
      var open = (state.openTerm === t.term) || (autoOpen === t.term);
      return '<div class="term-item' + (open ? ' open' : '') + '">' +
        '<button type="button" class="term-btn" data-term="' + esc(t.term) + '" aria-expanded="' + (open ? 'true' : 'false') + '">' +
        '<span>' + esc(t.term) + '</span><span class="term-arrow" aria-hidden="true">›</span></button>' +
        (open ? '<div class="term-body">' +
          '<div class="kv"><span class="kv-label">무슨 말이에요?</span><p class="kv-text">' + esc(t.what) + '</p></div>' +
          '<div class="kv"><span class="kv-label">언제까지 · 꼭 알아둘 점</span><p class="kv-text">' + esc(t.when) + '</p></div>' +
          '<div class="kv"><span class="kv-label">안 내면 · 안 하면</span><p class="kv-text">' + esc(t.fail) + '</p></div>' +
          '<div class="kv"><span class="kv-label">어디로 전화하나요?</span><p class="kv-text">' + esc(t.help) + '</p></div>' +
          '</div>' : '') +
        '</div>';
    }).join('');
    box.querySelectorAll('.term-btn').forEach(function (b) {
      b.addEventListener('click', function () {
        state.openTerm = state.openTerm === b.dataset.term ? null : b.dataset.term;
        renderTermList();
      });
    });
  }

  function renderBills() {
    var billBtns = D.billTypes.map(function (b) {
      return '<button type="button" class="bill-btn" data-bill="' + b.id + '" aria-expanded="false">' +
        '<span class="bb-emoji" aria-hidden="true">' + b.emoji + '</span><span class="bb-name">' + esc(b.title) + '</span></button>';
    }).join('');
    var cats = [{ k: 'all', l: '전체' }, { k: 'money', l: '세금·돈' }, { k: 'welfare', l: '복지' }, { k: 'hospital', l: '병원' }].map(function (c) {
      return '<button type="button" class="cat-btn" data-cat="' + c.k + '" aria-pressed="' + (state.termCat === c.k ? 'true' : 'false') + '">' + c.l + '</button>';
    }).join('');

    main.innerHTML =
      '<div class="screen-head"><a class="back-btn" href="#/home">← 처음으로</a>' +
      '<h1 class="screen-title"><span class="st-emoji" aria-hidden="true">📄</span>고지서·공문 쉬운 말</h1>' +
      '<p class="screen-desc">어려운 종이(고지서·통지서)를 쉬운 말로 풀어 드려요. 모르는 말은 아래에서 찾아보세요.</p></div>' +
      '<div class="info-banner"><strong>사진을 찍어서 자동으로 읽어 주는 기능은 준비 중이에요.</strong> 사진 인식은 돈이 드는 서버가 있어야 해서, 지금은 자주 오는 고지서 5가지와 어려운 말 ' + D.terms.length + '개를 쉬운 말로 정리했어요.</div>' +
      '<section class="card"><h2 class="q-title">고지서 종류를 골라 보세요</h2>' +
      '<div class="bill-grid" role="group" aria-label="고지서 종류">' + billBtns + '</div>' +
      '<div id="billDetail" aria-live="polite"></div></section>' +
      '<section class="card" id="termSection"><h2 class="q-title">어려운 말 찾기</h2>' +
      '<label class="search-label" for="termSearch">고지서에 모르는 말을 적어 보세요</label>' +
      '<input class="search-input" id="termSearch" type="search" inputmode="search" autocomplete="off" placeholder="예: 압류, 체납, 급여정지" value="' + esc(state.termQuery) + '">' +
      '<div class="cat-row" role="group" aria-label="말 종류 고르기">' + cats + '</div>' +
      '<div id="termList" aria-live="polite"></div></section>' +
      '<div class="info-banner" style="margin-top:12px"><strong>이 안내는 참고용이에요.</strong> 실제로 돈을 내거나 이의신청·환급을 받을 때는 고지서에 적힌 기관에 전화해 확인하세요.</div>';

    main.querySelectorAll('.bill-btn').forEach(function (b) {
      b.addEventListener('click', function () {
        state.openBill = state.openBill === b.dataset.bill ? null : b.dataset.bill;
        renderBillDetail();
        var d = document.getElementById('billDetail');
        if (state.openBill && d) scrollToEl(d);
      });
    });
    main.querySelectorAll('.cat-btn').forEach(function (b) {
      b.addEventListener('click', function () {
        state.termCat = b.dataset.cat;
        state.openTerm = null;
        main.querySelectorAll('.cat-btn').forEach(function (x) { x.setAttribute('aria-pressed', x.dataset.cat === state.termCat ? 'true' : 'false'); });
        renderTermList();
      });
    });
    var search = document.getElementById('termSearch');
    search.addEventListener('input', function () {
      state.termQuery = search.value;
      state.openTerm = null;
      renderTermList();
    });
    search.addEventListener('search', function () {
      state.termQuery = search.value;
      state.openTerm = null;
      renderTermList();
    });
    renderBillDetail();
    renderTermList();
  }

  /* ═══════════════════ 3. 초간단 복약·병원 체크 ═══════════════════ */
  var MEALS = [
    { k: 'breakfast', l: '아침', e: '🌅' },
    { k: 'lunch', l: '점심', e: '☀️' },
    { k: 'dinner', l: '저녁', e: '🌇' },
    { k: 'bed', l: '잠자기 전', e: '🌙' }
  ];
  function medKey(d) { return 'ddh_med_' + ymd(d); }
  function getMeds(d) {
    var raw = lsGet(medKey(d));
    if (!raw) return [];
    try { var a = JSON.parse(raw); return Array.isArray(a) ? a : []; } catch (e) { return []; }
  }
  function toggleMeal(k) {
    var today = new Date();
    var list = getMeds(today);
    var i = list.indexOf(k);
    if (i === -1) list.push(k); else list.splice(i, 1);
    lsSet(medKey(today), JSON.stringify(list));
    updateMedsUI();
    var meal = null;
    MEALS.forEach(function (m) { if (m.k === k) meal = m; });
    if (meal) announce(meal.l + (i === -1 ? ' 약을 먹었어요.' : ' 약 체크를 풀었어요.'));
  }
  function getHosp() {
    var raw = lsGet('ddh_hosp');
    if (!raw) return { date: '', memo: '' };
    try { var o = JSON.parse(raw); return { date: o.date || '', memo: o.memo || '' }; } catch (e) { return { date: '', memo: '' }; }
  }
  function renderWeekRow() {
    var el = document.getElementById('weekRow');
    if (!el) return;
    var today = midnight(new Date());
    var out = '';
    for (var i = 6; i >= 0; i--) {
      var d = new Date(today.getTime());
      d.setDate(d.getDate() - i);
      var n = getMeds(d).length;
      var isToday = i === 0;
      out += '<div class="week-cell' + (isToday ? ' today' : '') + '"><span class="week-n">' + WD[d.getDay()] + '</span>' +
        '<span class="week-c">' + (n > 0 ? n + '/4' : '-') + '</span></div>';
    }
    el.innerHTML = out;
  }
  function updateMedsUI() {
    var eaten = getMeds(new Date());
    main.querySelectorAll('.med-btn').forEach(function (b) {
      var on = eaten.indexOf(b.dataset.meal) !== -1;
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
      var st = b.querySelector('.med-state');
      if (st) st.textContent = on ? '먹었어요' : '아직이에요';
    });
    var tp = document.getElementById('todayProgress');
    if (tp) tp.textContent = '4번 중 ' + eaten.length + '번 먹었어요';
    renderWeekRow();
  }
  function updateHospSummary() {
    var el = document.getElementById('hospSummary');
    if (!el) return;
    var h = getHosp();
    if (!h.date && !h.memo) { el.hidden = true; el.innerHTML = ''; return; }
    var line = '';
    if (h.date) {
      var d = parseYMD(h.date);
      var diff = Math.round((midnight(d) - midnight(new Date())) / 86400000);
      line = dateLabel(d);
      if (diff === 0) line += ' · 오늘이에요!';
      else if (diff > 0) line += ' · D-' + diff;
      else line += ' · 지난 날짜예요. 새 날짜를 넣어 주세요';
    }
    el.hidden = false;
    el.innerHTML = (line ? '<span>📅 ' + esc(line) + '</span>' : '') + (h.memo ? '<small>메모: ' + esc(h.memo) + '</small>' : '');
  }
  function saveHosp(quiet) {
    var dateEl = document.getElementById('hospDate');
    var memoEl = document.getElementById('hospMemo');
    if (!dateEl || !memoEl) return;
    var date = dateEl.value || '';
    var memo = memoEl.value.trim();
    if (!date && !memo) {
      if (!quiet) toast('병원 가는 날짜를 먼저 넣어 주세요.');
      updateHospSummary();
      return;
    }
    lsSet('ddh_hosp', JSON.stringify({ date: date, memo: memo }));
    updateHospSummary();
    if (!quiet) toast('병원 일정을 저장했어요.');
  }
  function buildShareText() {
    var now = new Date();
    var eaten = getMeds(now);
    var parts = MEALS.map(function (m) { return m.l + ' ' + (eaten.indexOf(m.k) !== -1 ? '먹음' : '아직'); }).join(', ');
    var t = '오늘 ' + (now.getMonth() + 1) + '월 ' + now.getDate() + '일 약 기록: ' + parts + '. (4번 중 ' + eaten.length + '번 먹었어요)';
    var h = getHosp();
    if (h.date) {
      var d = parseYMD(h.date);
      t += ' 다음 병원: ' + (d.getMonth() + 1) + '월 ' + d.getDate() + '일(' + WD[d.getDay()] + ')' + (h.memo ? ' ' + h.memo : '');
    }
    return t;
  }
  function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) {
      return navigator.clipboard.writeText(text).then(function () { return true; }).catch(function () { return legacyCopy(text); });
    }
    return Promise.resolve(legacyCopy(text));
  }
  function legacyCopy(text) {
    try {
      var ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.top = '0';
      ta.style.left = '0';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.focus();
      ta.select();
      ta.setSelectionRange(0, ta.value.length);
      var ok = document.execCommand('copy');
      document.body.removeChild(ta);
      return ok;
    } catch (e) { return false; }
  }

  function renderMeds() {
    var now = new Date();
    var eaten = getMeds(now);
    var medBtns = MEALS.map(function (m) {
      var on = eaten.indexOf(m.k) !== -1;
      return '<button type="button" class="med-btn" data-meal="' + m.k + '" aria-pressed="' + (on ? 'true' : 'false') + '">' +
        '<span class="med-check" aria-hidden="true">✓</span>' +
        '<span>' + m.e + ' ' + m.l + '</span>' +
        '<span class="med-state">' + (on ? '먹었어요' : '아직이에요') + '</span></button>';
    }).join('');
    var h = getHosp();

    main.innerHTML =
      '<div class="screen-head"><a class="back-btn" href="#/home">← 처음으로</a>' +
      '<h1 class="screen-title"><span class="st-emoji" aria-hidden="true">💊</span>약·병원 체크</h1>' +
      '<p class="screen-desc">약을 먹으면 큰 버튼을 한 번 누르세요. 글씨를 칠 필요가 없어요.</p></div>' +
      '<div class="today-card"><span class="today-date">' + dateLabel(now) + '</span>' +
      '<span class="today-progress" id="todayProgress">4번 중 ' + eaten.length + '번 먹었어요</span></div>' +
      '<section class="card"><h2 class="q-title">오늘 약 먹은 것을 눌러 주세요</h2>' +
      '<div class="med-list">' + medBtns + '</div>' +
      '<div class="note-box">먹었으면 초록색으로 바뀌어요. 잘못 눌렀으면 한 번 더 누르면 풀려요.</div>' +
      '<p class="mini-note" style="margin-top:10px;font-weight:800">이번 주 기록</p>' +
      '<div class="week-row" id="weekRow" aria-label="최근 7일 약 기록"></div></section>' +
      '<section class="card"><h2 class="q-title">다음 병원 가는 날</h2>' +
      '<div class="field"><label for="hospDate">병원 가는 날짜</label>' +
      '<input id="hospDate" type="date" value="' + esc(h.date) + '"></div>' +
      '<div class="field"><label for="hospMemo">메모 (병원 이름, 시간, 준비물)</label>' +
      '<input id="hospMemo" type="text" maxlength="80" placeholder="예: ○○병원 오전 10시, 신분증" value="' + esc(h.memo) + '"></div>' +
      '<button type="button" class="big-cta secondary" id="btnSaveHosp" style="margin:12px 0 0">💾 병원 일정 저장</button>' +
      '<div class="hosp-summary" id="hospSummary" hidden></div></section>' +
      '<section class="card"><h2 class="q-title">가족한테 알려 주기</h2>' +
      '<p class="screen-desc" style="margin-bottom:10px">오늘 약 기록과 다음 병원 날짜를 한 줄로 만들어 복사해요. 카톡에 붙여 넣어 보내세요.</p>' +
      '<button type="button" class="big-cta" id="btnShare" style="margin:0">📋 가족한테 오늘 상태 복사</button>' +
      '<div class="share-box" id="shareBox" hidden></div></section>' +
      '<div class="info-banner"><strong>이 기록은 이 휴대폰에만 저장돼요.</strong> 가입이 필요 없고, 인터넷으로 보내지 않아요. 다른 사람은 볼 수 없어요.</div>';

    main.querySelectorAll('.med-btn').forEach(function (b) {
      b.addEventListener('click', function () { toggleMeal(b.dataset.meal); });
    });
    var dateEl = document.getElementById('hospDate');
    var memoEl = document.getElementById('hospMemo');
    dateEl.addEventListener('change', function () { saveHosp(true); });
    memoEl.addEventListener('change', function () { saveHosp(true); });
    document.getElementById('btnSaveHosp').addEventListener('click', function () { saveHosp(false); });
    document.getElementById('btnShare').addEventListener('click', function () {
      var text = buildShareText();
      copyText(text).then(function (ok) {
        var box = document.getElementById('shareBox');
        if (box) { box.hidden = false; box.textContent = text; scrollToEl(box); }
        toast(ok ? '복사했어요! 카톡 대화방에서 길게 눌러 "붙여넣기" 하세요.' : '자동 복사가 안 됐어요. 아래 글을 길게 눌러 복사하세요.');
      });
    });

    updateHospSummary();
    renderWeekRow();
  }

  /* ═══════════════════ 4. 무료 쉼터·생활 도움 찾기 ═══════════════════ */
  function shelterAction(a) {
    if (a.type === 'tel') {
      return '<a class="act-btn tel" href="tel:' + esc(a.num) + '">📞 ' + esc(fmtNum(a.num)) + ' ' + esc(a.label.replace(/^[\d\-]+\s*/, '')) + '</a>';
    }
    if (a.type === 'map') {
      var url = 'https://map.naver.com/p/search/' + encodeURIComponent(a.q);
      return '<a class="act-btn map" href="' + esc(url) + '" target="_blank" rel="noopener noreferrer">📍 ' + esc(a.label) + '</a>';
    }
    return '<a class="act-btn link" href="' + esc(a.url) + '" target="_blank" rel="noopener noreferrer">🌐 ' + esc(a.label) + '</a>';
  }
  function renderMap() {
    var cards = D.shelters.map(function (s) {
      return '<article class="shelter-card">' +
        '<div class="sc-head"><span class="sc-emoji" aria-hidden="true">' + s.emoji + '</span><h2 class="sc-title">' + esc(s.title) + '</h2></div>' +
        '<p class="sc-desc">' + esc(s.desc) + '</p>' +
        '<div class="action-row">' + s.actions.map(shelterAction).join('') + '</div>' +
        (s.note ? '<div class="note-box">' + esc(s.note) + '</div>' : '') +
        '</article>';
    }).join('');

    main.innerHTML =
      '<div class="screen-head"><a class="back-btn" href="#/home">← 처음으로</a>' +
      '<h1 class="screen-title"><span class="st-emoji" aria-hidden="true">📍</span>무료 쉼터·도움 찾기</h1>' +
      '<p class="screen-desc">지도 앱을 따로 쓰지 않아도 돼요. 버튼을 누르면 네이버 지도에서 찾아 주거나, 바로 전화를 걸어 줘요.</p></div>' +
      '<div class="info-banner"><strong>무료예요.</strong> 쉼터·무료 급식·상담소는 운영 시간이 바뀔 수 있어요. 가기 전에 전화로 먼저 확인하세요.</div>' +
      cards +
      '<div class="info-banner" style="margin-top:12px"><strong>어디에 물어볼지 모르겠다면</strong> 129(보건복지상담센터)에 전화해서 "가까운 무료 급식소(또는 쉼터)를 알려 주세요"라고 말해 보세요.</div>' +
      '<a class="big-cta" href="tel:129">📞 129 보건복지상담센터에 전화</a>';
  }

  /* ═══════════════════ 5. 위기 때 1초 도움판 ═══════════════════ */
  function renderCrisis() {
    var cards = '';
    D.crisis.forEach(function (c, idx) {
      if (idx === 2) cards += '<h2 class="q-title" style="margin-top:20px"><span class="q-num">＋</span>그 밖에 이런 도움이 필요할 때</h2>';
      var numText = c.display || fmtNum(c.num);
      cards += '<article class="crisis-card' + (c.urgent ? ' urgent' : '') + '">' +
        '<div class="cc-top"><span class="cc-emoji" aria-hidden="true">' + c.emoji + '</span>' +
        '<div><h3 class="cc-title">' + esc(c.title) + '</h3><p class="cc-desc">' + esc(c.desc) + '</p></div></div>' +
        '<div class="cc-number">' + esc(numText) + '</div>' +
        '<span class="cc-hours">' + esc(c.hours) + '</span>' +
        '<div class="say-box"><span class="say-label">전화해서 처음에 이렇게 말하세요</span>“' + esc(c.say) + '”</div>' +
        '<a class="call-btn" href="tel:' + esc(c.num) + '">📞 ' + esc(numText) + ' 바로 전화</a>' +
        '</article>';
    });

    main.innerHTML =
      '<div class="screen-head"><a class="back-btn" href="#/home">← 처음으로</a>' +
      '<h1 class="screen-title"><span class="st-emoji" aria-hidden="true">🆘</span>위기 때 1초 도움</h1></div>' +
      '<div class="crisis-intro"><strong>지금 어떤 도움이 필요하세요?</strong>상황에 맞는 버튼을 누르면 바로 전화가 걸려요. 전화해서 처음에 할 말도 적어 두었어요.</div>' +
      cards +
      '<div class="info-banner warn-banner"><strong>전화가 무서워도 괜찮아요.</strong> "도움이 필요해요" 한마디면 담당자가 이어서 물어봐요. 통화가 어려우면 가까운 주민센터에 이 화면을 보여 주세요.</div>' +
      '<div class="info-banner"><strong>생명이 위험하면 망설이지 말고 119.</strong> 이 앱은 응급 진단이나 상담을 대신하지 않아요.</div>';
  }

  /* ═══════════════════ 길 찾기 ═══════════════════ */
  var ROUTES = {
    home: renderHome,
    benefits: renderBenefits,
    bills: renderBills,
    meds: renderMeds,
    map: renderMap,
    crisis: renderCrisis
  };
  function currentRoute() {
    var h = (window.location.hash || '').replace(/^#\/?/, '').split('?')[0];
    return ROUTES[h] ? h : 'home';
  }
  function onRouteChange() {
    stopVoice();
    state.route = currentRoute();
    ROUTES[state.route]();
    window.scrollTo(0, 0);
    try { main.focus({ preventScroll: true }); } catch (e) { main.focus(); }
  }
  window.addEventListener('hashchange', onRouteChange);

  /* ═══════════════════ 시작 ═══════════════════ */
  applySettings();
  state.route = currentRoute();
  ROUTES[state.route]();

  /* 오프라인에서도 열리게 (https로 배포했을 때만) */
  if ('serviceWorker' in navigator && /^https?:$/.test(window.location.protocol)) {
    window.addEventListener('load', function () {
      try { navigator.serviceWorker.register('./sw.js').catch(function () {}); } catch (e) {}
    });
  }
})();
