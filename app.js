/* ==========================================================================
   함께한장 (HAMKKE STUDIO) — app.js
   - 브랜드/설정 CONFIG 한 곳에서 변경
   - 무료 체험: 사진 2장 + 스타일 → 브라우저 로컬(canvas) 체험용 배치 시안
   - 대기 리스트: localStorage 저장 + CONFIG.waitlistEndpoint 연결 시 자동 전송
   ========================================================================== */

const CONFIG = {
  brandName: '함께한장',
  brandNameEn: 'HAMKKE STUDIO',
  // 정식 서버(Google Apps Script Web App / Formspree / FastAPI) 주소를 넣으면
  // 대기 리스트 제출 시 JSON POST가 함께 전송됩니다. 비워 두면 localStorage에만 저장됩니다.
  // Google Apps Script 웹앱 /exec 주소 (text/plain JSON POST로 전송)
  waitlistEndpoint: null,
  waitlistStorageKey: 'hamkke_waitlist_v1',
  discountLabel: '9,900원 → 4,900원',
  maxStyles: 3,
  // true 로 두거나 주소 끝에 ?admin=1 을 붙이면 푸터에 '운영자용 · 대기 명단 내보내기' 버튼이 보입니다.
  showAdminLink: false,
};

// 운영자 모드: CONFIG.showAdminLink === true 이거나 URL 에 ?admin=1 이 있을 때만
const IS_ADMIN_MODE = (function () {
  if (CONFIG.showAdminLink === true) return true;
  try {
    const params = new URLSearchParams(window.location.search);
    return params.get('admin') === '1' || params.has('admin');
  } catch (e) { return false; }
})();

/* --------------------------------------------------------------------------
   스타일 정의 (canvas 렌더링용)
   -------------------------------------------------------------------------- */
const STYLES = {
  beach:  { name: '해변 필름 스냅',        en: 'BEACH FILM SNAP',        frame: 'film',     paper: '#EFE5D1', ink: '#3B2F20', sub: '#6B5A43', accent: '#B8935C', mark: '#D9772F' },
  living: { name: '따뜻한 거실 스튜디오',   en: 'WARM LIVING STUDIO',     frame: 'mat',      paper: '#F4EEE1', ink: '#2C352A', sub: '#66604F', accent: '#8A9A7B', mark: '#294134' },
  alley:  { name: '유럽 골목 산책',        en: 'OLD TOWN STROLL',        frame: 'postcard', paper: '#EFE9DC', ink: '#33302A', sub: '#6E6659', accent: '#A68B62', mark: '#4E5B63' },
  oil:    { name: '클래식 유화 초상',       en: 'CLASSIC OIL PORTRAIT',   frame: 'gallery',  paper: '#1F2B20', ink: '#EFE3C8', sub: '#C9BC9E', accent: '#C9A96B', mark: '#C9A96B' },
  cherry: { name: '벚꽃 공원 피크닉',       en: 'CHERRY BLOSSOM PICNIC',  frame: 'soft',     paper: '#FBEFEE', ink: '#45303A', sub: '#7B5F69', accent: '#E2A4B4', mark: '#C97B92' },
  garden: { name: '무지개다리 햇살 정원',   en: 'OVER THE RAINBOW GARDEN', frame: 'memorial', paper: '#F6F0DF', ink: '#3A3828', sub: '#6E6A52', accent: '#D9B45C', mark: '#B8873A' },
};

const W = 1080, H = 1350;

/* --------------------------------------------------------------------------
   Helpers
   -------------------------------------------------------------------------- */
const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

function showToast(msg) {
  const el = $('#toast');
  if (!el) return;
  el.textContent = msg;
  el.hidden = false;
  clearTimeout(showToast._t);
  showToast._t = setTimeout(() => { el.hidden = true; }, 3200);
}

const PRICE_LABELS = {
  '4900': '4,900원 · 오픈 할인 첫 1장',
  '9900': '9,900원 · 첫 투샷 1장',
  '19900': '19,900원 · 베스트 3장 세트',
  'frame': '액자·굿즈 포함',
};
const PURPOSE_LABELS = {
  daily: '일상 투샷',
  memorial: '펫로스 추모',
  gift: '가족·커플 선물',
};

/* --------------------------------------------------------------------------
   Brand binding
   -------------------------------------------------------------------------- */
(function bindBrand() {
  $$('[data-brand]').forEach((el) => { el.textContent = CONFIG.brandName; });
  $('#copy-year').textContent = String(new Date().getFullYear());
  // 운영자용 내보내기 버튼은 일반 방문자에게 숨기고, ?admin=1 또는 CONFIG.showAdminLink 일 때만 노출
  const adminBtn = $('#open-admin');
  if (adminBtn) adminBtn.hidden = !IS_ADMIN_MODE;
})();

/* --------------------------------------------------------------------------
   Reveal on scroll
   -------------------------------------------------------------------------- */
(function initReveal() {
  const items = $$('.reveal');
  if (!('IntersectionObserver' in window)) {
    items.forEach((el) => el.classList.add('is-visible'));
    return;
  }
  const io = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        entry.target.classList.add('is-visible');
        io.unobserve(entry.target);
      }
    });
  }, { threshold: 0.1, rootMargin: '0px 0px -6% 0px' });
  items.forEach((el) => io.observe(el));
})();

/* --------------------------------------------------------------------------
   Mobile menu
   -------------------------------------------------------------------------- */
(function initMenu() {
  const btn = $('.menu-toggle');
  const nav = $('#mobile-nav');
  if (!btn || !nav) return;
  const close = () => { nav.hidden = true; btn.setAttribute('aria-expanded', 'false'); btn.setAttribute('aria-label', '메뉴 열기'); };
  btn.addEventListener('click', () => {
    const open = nav.hidden;
    nav.hidden = !open;
    btn.setAttribute('aria-expanded', String(open));
    btn.setAttribute('aria-label', open ? '메뉴 닫기' : '메뉴 열기');
  });
  nav.addEventListener('click', (e) => { if (e.target.closest('a')) close(); });
  window.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !nav.hidden) close(); });
})();

/* --------------------------------------------------------------------------
   Showcase tabs
   -------------------------------------------------------------------------- */
(function initTabs() {
  const tabs = $$('.showcase-tabs .tab');
  tabs.forEach((tab) => {
    tab.addEventListener('click', () => {
      tabs.forEach((t) => {
        const on = t === tab;
        t.classList.toggle('is-active', on);
        t.setAttribute('aria-selected', String(on));
        const panel = document.getElementById(t.getAttribute('aria-controls'));
        if (panel) panel.hidden = !on;
      });
    });
  });
})();

/* --------------------------------------------------------------------------
   Canvas helpers
   -------------------------------------------------------------------------- */
function rr(ctx, x, y, w, h, r) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

function coverDraw(ctx, img, x, y, w, h, fx = 0.5, fy = 0.5) {
  const iw = img.naturalWidth || img.width;
  const ih = img.naturalHeight || img.height;
  const ir = iw / ih, r = w / h;
  let sw, sh, sx, sy;
  if (ir > r) {
    sh = ih; sw = sh * r;
    sx = (iw - sw) * fx; sy = 0;
  } else {
    sw = iw; sh = sw / r;
    sx = 0; sy = (ih - sh) * fy;
  }
  ctx.drawImage(img, sx, sy, sw, sh, x, y, w, h);
}

function fitText(ctx, text, maxW, maxPx, minPx, fontFn) {
  let px = maxPx;
  ctx.font = fontFn(px);
  while (ctx.measureText(text).width > maxW && px > minPx) {
    px -= 1;
    ctx.font = fontFn(px);
  }
  return px;
}

function overlay(ctx, x, y, w, h, color, alpha, mode = 'source-over') {
  ctx.save();
  ctx.globalCompositeOperation = mode;
  ctx.globalAlpha = alpha;
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w, h);
  ctx.restore();
}

function radial(ctx, x, y, r0, r1, stops, x0 = x, y0 = y, x1 = x, y1 = y, mode = 'source-over', alpha = 1) {
  ctx.save();
  ctx.globalCompositeOperation = mode;
  ctx.globalAlpha = alpha;
  const g = ctx.createLinearGradient(x0, y0, x1, y1);
  stops.forEach(([p, c]) => g.addColorStop(p, c));
  const rg = ctx.createRadialGradient(x, y, r0, x, y, r1);
  stops.forEach(([p, c]) => rg.addColorStop(p, c));
  ctx.fillStyle = rg;
  ctx.fillRect(x - r1, y - r1, r1 * 2, r1 * 2);
  ctx.restore();
  return g;
}

/* Style color grading applied over a clipped photo region (x,y,w,h) */
function gradePhoto(ctx, key, x, y, w, h) {
  const cx = x + w / 2, cy = y + h / 2, R = Math.max(w, h);
  switch (key) {
    case 'beach':
      overlay(ctx, x, y, w, h, '#E7B47A', 0.24, 'multiply');
      overlay(ctx, x, y, w, h, '#FFE6BF', 0.12, 'soft-light');
      radial(ctx, x + w * 0.88, y + h * 0.08, 0, R * 0.7, [[0, 'rgba(255,224,170,.45)'], [1, 'rgba(255,224,170,0)']], x + w * 0.88, y + h * 0.08, 0, 0, 'screen');
      break;
    case 'living':
      overlay(ctx, x, y, w, h, '#E3D2B4', 0.20, 'multiply');
      overlay(ctx, x, y, w, h, '#F3EBDD', 0.10, 'soft-light');
      break;
    case 'alley':
      overlay(ctx, x, y, w, h, '#D6C6B0', 0.24, 'multiply');
      overlay(ctx, x, y, w, h, '#9FAEB6', 0.10, 'soft-light');
      break;
    case 'oil': {
      overlay(ctx, x, y, w, h, '#C9A469', 0.32, 'multiply');
      overlay(ctx, x, y, w, h, '#F4DFB8', 0.10, 'soft-light');
      // vignette
      ctx.save();
      ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
      const vg = ctx.createRadialGradient(cx, cy, Math.min(w, h) * 0.30, cx, cy, Math.max(w, h) * 0.78);
      vg.addColorStop(0, 'rgba(30,22,10,0)');
      vg.addColorStop(1, 'rgba(30,22,10,0.55)');
      ctx.fillStyle = vg; ctx.fillRect(x, y, w, h);
      // canvas weave
      ctx.globalAlpha = 0.055; ctx.strokeStyle = '#F2E3C2'; ctx.lineWidth = 1.5;
      for (let yy = y; yy < y + h; yy += 7) { ctx.beginPath(); ctx.moveTo(x, yy + 0.5); ctx.lineTo(x + w, yy + 0.5); ctx.stroke(); }
      for (let xx = x; xx < x + w; xx += 7) { ctx.beginPath(); ctx.moveTo(xx + 0.5, y); ctx.lineTo(xx + 0.5, y + h); ctx.stroke(); }
      ctx.restore();
      break;
    }
    case 'cherry':
      overlay(ctx, x, y, w, h, '#F2C6D0', 0.20, 'soft-light');
      overlay(ctx, x, y, w, h, '#FFE9EC', 0.10, 'screen');
      break;
    case 'garden':
      overlay(ctx, x, y, w, h, '#E8C98C', 0.20, 'soft-light');
      radial(ctx, cx, y + h * 0.1, 0, R * 0.8, [[0, 'rgba(255,236,190,.55)'], [1, 'rgba(255,236,190,0)']], cx, y + h * 0.1, 0, 0, 'screen');
      break;
    default:
      break;
  }
}

function drawCornerMarks(ctx, x, y, w, h, color) {
  ctx.save();
  ctx.strokeStyle = color; ctx.lineWidth = 2;
  const L = 16, o = 10;
  [[x - o, y - o, 1, 1], [x + w + o, y - o, -1, 1], [x - o, y + h + o, 1, -1], [x + w + o, y + h + o, -1, -1]].forEach(([px, py, dx, dy]) => {
    ctx.beginPath(); ctx.moveTo(px + dx * L, py); ctx.lineTo(px, py); ctx.lineTo(px, py + dy * L); ctx.stroke();
  });
  ctx.restore();
}

function drawPetals(ctx, seed = 7) {
  let s = seed;
  const rnd = () => { s = (s * 9301 + 49297) % 233280; return s / 233280; };
  ctx.save();
  for (let i = 0; i < 16; i++) {
    const px = 40 + rnd() * (W - 80);
    const py = 40 + rnd() * 240 + (i % 3 === 0 ? 900 + rnd() * 220 : 0);
    const rot = rnd() * Math.PI;
    const rx = 6 + rnd() * 8;
    ctx.save();
    ctx.translate(px, py); ctx.rotate(rot);
    ctx.fillStyle = i % 2 ? 'rgba(238,165,184,.72)' : 'rgba(250,205,216,.8)';
    ctx.beginPath(); ctx.ellipse(0, 0, rx, rx * 0.5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  ctx.restore();
}

function drawDaisy(ctx, px, py, r, alpha = 0.8) {
  ctx.save();
  ctx.translate(px, py);
  ctx.fillStyle = `rgba(255,253,244,${alpha})`;
  for (let i = 0; i < 8; i++) {
    ctx.rotate(Math.PI / 4);
    ctx.beginPath(); ctx.ellipse(0, -r * 0.72, r * 0.24, r * 0.5, 0, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = `rgba(232,190,92,${alpha})`;
  ctx.beginPath(); ctx.arc(0, 0, r * 0.28, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

/* Frame + grade the main (person) photo for the selected style. */
function drawMainPhoto(ctx, key, img, x, y, w, h) {
  const st = STYLES[key];
  ctx.save();
  // soft drop shadow under the print
  ctx.shadowColor = 'rgba(35,24,10,.30)';
  ctx.shadowBlur = 34; ctx.shadowOffsetY = 20;
  ctx.fillStyle = '#FFFDF8';
  ctx.fillRect(x - 16, y - 16, w + 32, h + 32);
  ctx.shadowColor = 'transparent'; ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;

  if (st.frame === 'film') {
    // film edge (dark) + sprocket holes top & bottom
    ctx.fillStyle = '#2A241D';
    ctx.fillRect(x - 16, y - 16, w + 32, h + 32);
    ctx.save();
    ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
    coverDraw(ctx, img, x, y, w, h, 0.5, 0.32);
    gradePhoto(ctx, key, x, y, w, h);
    ctx.restore();
    ctx.fillStyle = 'rgba(239,229,209,.9)';
    for (let sx = x + 8; sx < x + w - 12; sx += 34) {
      rr(ctx, sx, y - 12, 18, 9, 2.5); ctx.fill();
      rr(ctx, sx, y + h + 3, 18, 9, 2.5); ctx.fill();
    }
    ctx.fillStyle = st.mark;
    ctx.font = "600 24px 'Courier New', monospace";
    ctx.textAlign = 'right'; ctx.textBaseline = 'alphabetic';
    ctx.fillText("'25  07  12", x + w - 10, y - 22);
  } else if (st.frame === 'mat') {
    // studio mat: white border, thin inner line
    ctx.fillStyle = '#FFFDF8';
    ctx.fillRect(x - 16, y - 16, w + 32, h + 32);
    ctx.save();
    ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
    coverDraw(ctx, img, x, y, w, h, 0.5, 0.34);
    gradePhoto(ctx, key, x, y, w, h);
    ctx.restore();
    ctx.strokeStyle = 'rgba(41,65,52,.28)'; ctx.lineWidth = 2;
    ctx.strokeRect(x - 8, y - 8, w + 16, h + 16);
    ctx.fillStyle = st.mark; ctx.font = "600 22px 'Pretendard Variable', Pretendard, sans-serif";
    ctx.textAlign = 'right'; ctx.textBaseline = 'alphabetic';
    ctx.fillText('STUDIO · 1 OF 1', x + w, y - 34);
  } else if (st.frame === 'postcard') {
    ctx.fillStyle = '#FFFDF8';
    ctx.fillRect(x - 16, y - 16, w + 32, h + 32);
    ctx.save();
    ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
    coverDraw(ctx, img, x, y, w, h, 0.5, 0.32);
    gradePhoto(ctx, key, x, y, w, h);
    ctx.restore();
    drawCornerMarks(ctx, x, y, w, h, 'rgba(51,48,42,.35)');
    // postmark
    ctx.save();
    ctx.translate(x + w - 74, y + 74); ctx.rotate(-0.18);
    ctx.strokeStyle = 'rgba(51,48,42,.36)'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(0, 0, 44, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, 0, 32, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = 'rgba(51,48,42,.4)'; ctx.font = "600 18px Georgia, serif"; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('OLD TOWN', 0, 0);
    ctx.restore();
  } else if (st.frame === 'gallery') {
    // dark wall + gilded inner frame
    ctx.fillStyle = '#141C15';
    ctx.fillRect(x - 22, y - 22, w + 44, h + 44);
    ctx.save();
    ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
    coverDraw(ctx, img, x, y, w, h, 0.5, 0.30);
    gradePhoto(ctx, key, x, y, w, h);
    ctx.restore();
    ctx.strokeStyle = '#C9A96B'; ctx.lineWidth = 7;
    ctx.strokeRect(x - 12, y - 12, w + 24, h + 24);
    ctx.strokeStyle = 'rgba(201,169,107,.45)'; ctx.lineWidth = 2;
    ctx.strokeRect(x - 22, y - 22, w + 44, h + 44);
  } else if (st.frame === 'soft') {
    ctx.fillStyle = '#FFFDF8';
    rr(ctx, x - 16, y - 16, w + 32, h + 32, 26); ctx.fill();
    ctx.save();
    rr(ctx, x, y, w, h, 16); ctx.clip();
    coverDraw(ctx, img, x, y, w, h, 0.5, 0.34);
    gradePhoto(ctx, key, x, y, w, h);
    ctx.restore();
    ctx.strokeStyle = 'rgba(201,123,146,.35)'; ctx.lineWidth = 2;
    rr(ctx, x - 8, y - 8, w + 16, h + 16, 20); ctx.stroke();
  } else {
    // memorial: cream archive border, warm glow
    ctx.fillStyle = '#FFFDF7';
    ctx.fillRect(x - 22, y - 22, w + 44, h + 44);
    ctx.save();
    ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
    coverDraw(ctx, img, x, y, w, h, 0.5, 0.34);
    gradePhoto(ctx, key, x, y, w, h);
    ctx.restore();
    ctx.strokeStyle = 'rgba(184,135,58,.5)'; ctx.lineWidth = 2.5;
    ctx.strokeRect(x - 12, y - 12, w + 24, h + 24);
    drawDaisy(ctx, x + w - 4, y - 6, 20, 0.95);
    drawDaisy(ctx, x + w - 54, y - 2, 13, 0.8);
  }
  ctx.restore();
}

function drawPolaroid(ctx, key, img, cx, cy, cw, ch, rot, caption) {
  const st = STYLES[key];
  const pad = 20, bottom = 92;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(rot);
  ctx.shadowColor = 'rgba(35,22,8,.32)';
  ctx.shadowBlur = 40; ctx.shadowOffsetY = 22;
  ctx.fillStyle = '#FFFDF8';
  ctx.fillRect(-cw / 2, -ch / 2, cw, ch);
  ctx.shadowColor = 'transparent'; ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
  ctx.strokeStyle = 'rgba(60,45,25,.12)'; ctx.lineWidth = 2;
  ctx.strokeRect(-cw / 2 + 1, -ch / 2 + 1, cw - 2, ch - 2);

  const ix = -cw / 2 + pad, iy = -ch / 2 + pad, iw = cw - pad * 2, ih = ch - pad - bottom;
  ctx.save();
  ctx.beginPath(); ctx.rect(ix, iy, iw, ih); ctx.clip();
  coverDraw(ctx, img, ix, iy, iw, ih, 0.5, 0.42);
  gradePhoto(ctx, key, ix, iy, iw, ih);
  ctx.restore();

  ctx.fillStyle = '#4A3F31';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const py = ch / 2 - bottom / 2 + 2;
  if (caption) {
    ctx.font = "600 36px 'Noto Serif KR', 'Nanum Myeongjo', serif";
    ctx.fillText(caption, 0, py, cw - pad * 2 - 16);
  } else {
    ctx.font = "500 26px 'Noto Serif KR', 'Nanum Myeongjo', serif";
    ctx.fillStyle = 'rgba(74,63,49,.55)';
    ctx.fillText('with my family', 0, py);
  }
  ctx.restore();
}

function drawWatermark(ctx, key) {
  const isDark = key === 'oil';
  ctx.save();
  ctx.translate(W / 2, H / 2 + 30);
  ctx.rotate(-Math.PI / 7.4);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = isDark ? 'rgba(250,240,215,.22)' : 'rgba(31,27,22,.13)';
  ctx.font = "800 82px 'Pretendard Variable', Pretendard, 'Malgun Gothic', sans-serif";
  ctx.fillText(CONFIG.brandName + ' PREVIEW', 0, -34);
  ctx.font = "600 24px 'Pretendard Variable', Pretendard, sans-serif";
  ctx.fillStyle = isDark ? 'rgba(250,240,215,.30)' : 'rgba(31,27,22,.20)';
  ctx.fillText('체험용 배치 시안 · 실제 AI 합성 전', 0, 34);
  ctx.restore();
}

/* Main renderer: draws one 1080x1350 preview canvas */
function renderPreview(key, personImg, petImg, opts) {
  const st = STYLES[key];
  const canvas = document.createElement('canvas');
  canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext('2d');

  // --- background paper ---
  ctx.fillStyle = st.paper;
  ctx.fillRect(0, 0, W, H);
  if (st.frame === 'gallery') {
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#27352A'); g.addColorStop(1, '#161F18');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  } else if (key === 'beach') {
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#F2E8D4'); g.addColorStop(1, '#E9DDC5');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  } else if (key === 'cherry') {
    const g = ctx.createLinearGradient(0, 0, W, H);
    g.addColorStop(0, '#FCEFEF'); g.addColorStop(1, '#F6E3E6');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  }
  // subtle paper grain (deterministic dots)
  ctx.save();
  let seed = 11;
  const rnd = () => { seed = (seed * 9301 + 49297) % 233280; return seed / 233280; };
  ctx.fillStyle = st.frame === 'gallery' ? 'rgba(255,240,210,.035)' : 'rgba(80,60,35,.035)';
  for (let i = 0; i < 1400; i++) {
    ctx.fillRect(rnd() * W, rnd() * H, 2, 2);
  }
  ctx.restore();

  // --- header ---
  ctx.textBaseline = 'middle';
  ctx.fillStyle = st.sub;
  ctx.font = "600 20px 'Pretendard Variable', Pretendard, sans-serif";
  ctx.textAlign = 'left';
  ctx.fillText(spaced(st.en), 60, 74);
  ctx.textAlign = 'right';
  ctx.fillStyle = st.accent;
  ctx.font = "600 26px 'Noto Serif KR', 'Nanum Myeongjo', serif";
  ctx.fillText(CONFIG.brandName, W - 60, 74);

  // thin rule under header
  ctx.strokeStyle = st.frame === 'gallery' ? 'rgba(201,169,107,.38)' : 'rgba(70,55,30,.18)';
  ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.moveTo(60, 104); ctx.lineTo(W - 60, 104); ctx.stroke();

  // --- photos ---
  drawMainPhoto(ctx, key, personImg, 56, 152, 648, 560);
  drawPolaroid(ctx, key, petImg, 742, 826, 540, 516, -0.045, (opts.petName || '').trim());

  // --- per-style accents ---
  if (key === 'cherry') drawPetals(ctx);
  if (key === 'garden') {
    drawDaisy(ctx, 96, 156, 26, 0.9);
    drawDaisy(ctx, 132, 196, 15, 0.75);
    drawDaisy(ctx, 984, 1120, 22, 0.85);
  }
  if (key === 'alley') {
    ctx.save();
    ctx.strokeStyle = 'rgba(51,48,42,.28)'; ctx.lineWidth = 2;
    ctx.setLineDash([3, 7]);
    ctx.beginPath(); ctx.moveTo(60, 1128); ctx.lineTo(1020, 1128); ctx.stroke();
    ctx.restore();
  }

  // --- caption ---
  const cx = W / 2;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.strokeStyle = st.accent; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(cx - 34, 1146); ctx.lineTo(cx + 34, 1146); ctx.stroke();

  const petName = (opts.petName || '').trim();
  const memo = (opts.memo || '').trim();
  const title = petName ? petName : '우리, 함께한 한 장';
  ctx.fillStyle = st.ink;
  fitText(ctx, title, W - 160, 54, 32, (px) => `600 ${px}px 'Noto Serif KR', 'Nanum Myeongjo', serif`);
  ctx.fillText(title, cx, 1204);

  if (memo) {
    ctx.fillStyle = st.sub;
    fitText(ctx, memo, W - 180, 28, 19, (px) => `400 ${px}px 'Noto Serif KR', 'Nanum Myeongjo', serif`);
    ctx.fillText(memo, cx, 1262);
  } else {
    ctx.fillStyle = st.sub;
    ctx.font = "400 24px 'Noto Serif KR', 'Nanum Myeongjo', serif";
    ctx.fillText(st.name + ' · ' + CONFIG.brandNameEn.toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase()), cx, 1262);
  }

  // footer line
  ctx.fillStyle = st.frame === 'gallery' ? 'rgba(239,227,200,.5)' : 'rgba(80,65,45,.5)';
  ctx.font = "500 20px 'Pretendard Variable', Pretendard, sans-serif";
  ctx.fillText(CONFIG.brandName + ' · 체험용 배치 시안 (실제 AI 합성 전) · 무료 미리보기', cx, 1318);

  drawWatermark(ctx, key);
  return canvas;
}

function spaced(str) {
  return str.split('').join('\u2009');
}

/* --------------------------------------------------------------------------
   Studio experience
   -------------------------------------------------------------------------- */
const state = {
  person: null, personLabel: '',
  pet: null, petLabel: '',
  styles: [],
};

function loadImageFromFile(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('파일을 읽지 못했어요.'));
    reader.onload = () => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error('이미지 형식을 열 수 없어요. JPG·PNG 사진을 올려 주세요.'));
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

function loadImageFromUrl(url) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('예시 사진을 불러오지 못했어요.'));
    img.src = url;
  });
}

async function setPhoto(kind, file) {
  if (!file) return;
  if (!file.type || !file.type.startsWith('image/')) {
    showToast('이미지 파일(JPG, PNG 등)만 올릴 수 있어요.');
    return;
  }
  if (file.size > 25 * 1024 * 1024) {
    showToast('사진은 25MB 이하로 올려 주세요.');
    return;
  }
  try {
    const img = await loadImageFromFile(file);
    applyPhoto(kind, img, file.name);
  } catch (err) {
    showToast(err.message);
  }
}

function applyPhoto(kind, img, label) {
  state[kind] = img;
  state[kind + 'Label'] = label;
  const thumb = document.querySelector(`[data-thumb="${kind}"]`);
  const placeholder = document.querySelector(`[data-drop="${kind}"] .dz-placeholder`);
  const change = document.querySelector(`[data-change="${kind}"]`);
  const hint = document.querySelector(`[data-filename="${kind}"]`);
  if (thumb) {
    thumb.src = img.src;
    thumb.hidden = false;
    thumb.alt = kind === 'person' ? '올린 내 사진 미리보기' : '올린 반려동물 사진 미리보기';
  }
  if (placeholder) placeholder.hidden = true;
  if (change) change.hidden = false;
  if (hint) hint.textContent = `${label} · 이 브라우저 안에서만 사용돼요`;
  const alert = $('#compose-alert');
  if (alert) alert.hidden = true;
}

function initStudio() {
  // file inputs & drop zones
  $$('.dropzone').forEach((zone) => {
    const kind = zone.dataset.drop;
    const input = document.querySelector(`[data-input="${kind}"]`);
    zone.addEventListener('click', (e) => {
      if (e.target === input) return;
      input.click();
    });
    zone.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); input.click(); }
    });
    input.addEventListener('change', () => {
      const file = input.files && input.files[0];
      setPhoto(kind, file);
      input.value = '';
    });
    ['dragenter', 'dragover'].forEach((ev) => zone.addEventListener(ev, (e) => {
      e.preventDefault(); e.stopPropagation(); zone.classList.add('is-drag');
    }));
    ['dragleave', 'drop'].forEach((ev) => zone.addEventListener(ev, (e) => {
      e.preventDefault(); e.stopPropagation(); zone.classList.remove('is-drag');
    }));
    zone.addEventListener('drop', (e) => {
      const file = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
      setPhoto(kind, file);
    });
  });

  // style picker
  const checkboxes = $$('#style-options input[type="checkbox"]');
  const countEl = $('#style-count');
  const refresh = () => {
    state.styles = [];
    checkboxes.forEach((cb) => {
      const badge = cb.parentElement.querySelector('.opt-check');
      if (cb.checked) {
        state.styles.push(cb.value);
        if (badge) badge.textContent = String(state.styles.length);
      }
    });
    countEl.textContent = String(state.styles.length);
  };
  checkboxes.forEach((cb) => cb.addEventListener('change', () => {
    if (cb.checked) {
      const checkedCount = checkboxes.filter((c) => c.checked).length;
      if (checkedCount > CONFIG.maxStyles) {
        cb.checked = false;
        showToast(`스타일은 최대 ${CONFIG.maxStyles}개까지 고를 수 있어요.`);
      }
    }
    refresh();
  }));

  // "예시 사진으로 채워 보기"
  $('#use-sample').addEventListener('click', async () => {
    try {
      const [p, d] = await Promise.all([
        loadImageFromUrl('assets/showcase-beach-person.webp'),
        loadImageFromUrl('assets/showcase-beach-dog.webp'),
      ]);
      applyPhoto('person', p, '예시 사진 · 내 사진');
      applyPhoto('pet', d, '예시 사진 · 골든리트리버');
      if (state.styles.length === 0) {
        const beach = checkboxes.find((c) => c.value === 'beach');
        if (beach) { beach.checked = true; refresh(); }
      }
      showToast('예시 사진을 채웠어요. 아래 “무료 시안 구성하기”를 눌러 보세요.');
    } catch (err) {
      showToast(err.message);
    }
  });

  // compose
  const composeBtn = $('#compose-btn');
  composeBtn.addEventListener('click', async () => {
    const alertEl = $('#compose-alert');
    const fail = (msg) => { alertEl.textContent = msg; alertEl.hidden = false; };
    if (!state.person) return fail('01 · 내 사진을 먼저 올려 주세요.');
    if (!state.pet) return fail('02 · 반려동물 사진을 올려 주세요.');
    if (state.styles.length === 0) return fail('03 · 스타일을 하나 이상 골라 주세요.');
    alertEl.hidden = true;
    composeBtn.disabled = true;
    const original = composeBtn.innerHTML;
    composeBtn.textContent = '시안을 구성하는 중…';
    try {
      if (document.fonts && document.fonts.ready) {
        await Promise.race([document.fonts.ready, new Promise((r) => setTimeout(r, 1800))]);
      }
      const opts = { petName: $('#pet-name').value, memo: $('#memo').value };
      const host = $('#canvases');
      host.innerHTML = '';
      state.styles.forEach((key) => {
        const canvas = renderPreview(key, state.person, state.pet, opts);
        canvas.setAttribute('role', 'img');
        canvas.setAttribute('aria-label', `${STYLES[key].name} 스타일의 체험용 배치 시안`);
        host.appendChild(canvas);
      });
      host.dataset.count = String(state.styles.length);
      $('#result-title').textContent = state.styles.length === 1
        ? '체험용 시안이 완성됐어요'
        : `체험용 시안 ${state.styles.length}장이 완성됐어요`;
      const result = $('#studio-result');
      result.hidden = false;
      result.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } catch (err) {
      fail('시안을 만드는 중 문제가 생겼어요. 다른 사진으로 다시 시도해 주세요.');
    } finally {
      composeBtn.disabled = false;
      composeBtn.innerHTML = original;
    }
  });

  $('#back-to-edit').addEventListener('click', () => {
    $('.style-picker').scrollIntoView({ behavior: 'smooth', block: 'center' });
  });

  $('#result-to-waitlist').addEventListener('click', () => {
    // 정원 스타일을 골랐다면 용도를 '펫로스 추모'로 미리 선택
    if (state.styles.includes('garden')) {
      const r = document.querySelector('input[name="purpose"][value="memorial"]');
      if (r) r.checked = true;
    }
  });
}

/* --------------------------------------------------------------------------
   Waitlist (localStorage + optional endpoint)
   -------------------------------------------------------------------------- */
function loadEntries() {
  try {
    const raw = localStorage.getItem(CONFIG.waitlistStorageKey);
    const arr = raw ? JSON.parse(raw) : [];
    return Array.isArray(arr) ? arr : [];
  } catch (e) {
    return [];
  }
}
function saveEntries(list) {
  try { localStorage.setItem(CONFIG.waitlistStorageKey, JSON.stringify(list)); return true; }
  catch (e) { return false; }
}

function validateContact(raw) {
  const v = (raw || '').trim();
  if (!v) return '연락처를 입력해 주세요.';
  if (v.startsWith('@')) {
    if (!/^@[A-Za-z0-9._]{2,30}$/.test(v)) return '인스타그램 ID는 @로 시작하고 영문·숫자·._ 만 쓸 수 있어요. (예: @my_dog_daily)';
    return '';
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v)) return '이메일 주소나 @로 시작하는 인스타그램 ID를 입력해 주세요.';
  return '';
}

function initWaitlist() {
  const form = $('#waitlist-form');
  const alertEl = $('#waitlist-alert');
  const contactInput = $('#contact');
  const contactError = $('#contact-error');

  contactInput.addEventListener('input', () => { contactError.hidden = true; alertEl.hidden = true; });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    alertEl.hidden = true;
    contactError.hidden = true;

    const price = (form.querySelector('input[name="price"]:checked') || {}).value || '';
    const purpose = (form.querySelector('input[name="purpose"]:checked') || {}).value || '';
    const contact = contactInput.value.trim();
    const consent = $('#consent').checked;

    const contactErr = validateContact(contact);
    if (contactErr) {
      contactError.textContent = contactErr;
      contactError.hidden = false;
      contactInput.focus();
      return;
    }
    if (!price) { alertEl.textContent = '선호하는 가격대를 하나 골라 주세요.'; alertEl.hidden = false; return; }
    if (!purpose) { alertEl.textContent = '가장 만들고 싶은 용도를 하나 골라 주세요.'; alertEl.hidden = false; return; }
    if (!consent) { alertEl.textContent = '연락처 수집·이용 동의에 체크해 주세요.'; alertEl.hidden = false; return; }

    const entry = {
      id: 'w_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
      createdAt: new Date().toISOString(),
      price,
      priceLabel: PRICE_LABELS[price] || price,
      purpose,
      purposeLabel: PURPOSE_LABELS[purpose] || purpose,
      contact,
      consent: true,
      previewStyles: state.styles.slice(),
      petName: ($('#pet-name').value || '').trim(),
      anniversaryMemo: ($('#memo') ? $('#memo').value || '' : '').trim(),
      source: 'hamkke-web-mvp',
      synced: false,
    };

    const entries = loadEntries();
    entries.push(entry);
    const stored = saveEntries(entries);

    let synced = false;
    let serverError = false;
    let duplicate = false;
    let serverMessage = '';
    if (CONFIG.waitlistEndpoint) {
      try {
        // Google Apps Script 웹앱은 application/json 요청에 CORS preflight(OPTIONS)를
        // 거부할 수 있으므로, preflight 가 없는 text/plain 으로 JSON 문자열을 그대로 보냅니다.
        // (Apps Script 의 doPost 에서 e.postData.contents 를 JSON.parse 하는 방식과 짝)
        const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
        const timer = ctrl ? setTimeout(() => ctrl.abort(), 15000) : null;
        let res;
        try {
          res = await fetch(CONFIG.waitlistEndpoint, {
            method: 'POST',
            headers: { 'Content-Type': 'text/plain;charset=utf-8' },
            body: JSON.stringify(entry),
            redirect: 'follow',
            signal: ctrl ? ctrl.signal : undefined,
          });
        } finally {
          if (timer) clearTimeout(timer);
        }
        let data = null;
        try { data = await res.json(); } catch (_) { data = null; }
        if (res.ok && (!data || data.ok !== false)) {
          synced = true;
          duplicate = !!(data && data.duplicate);
          entry.synced = true;
          const list = loadEntries();
          const idx = list.findIndex((x) => x.id === entry.id);
          if (idx >= 0) { list[idx].synced = true; saveEntries(list); }
        } else {
          serverError = true;
          if (data && data.message) serverMessage = String(data.message);
        }
      } catch (err) {
        serverError = true;
      }
    }

    // confirmation screen
    $('#done-order').innerHTML = synced
      ? `대기 명단에 <strong>${entries.length}번째</strong>로 접수됐어요.`
      : (stored
        ? `이 브라우저의 대기 명단에 <strong>${entries.length}번째</strong>로 저장됐어요.`
        : '대기 명단에 기록했어요.');
    const rows = [
      ['연락처', contact],
      ['선호 가격대', PRICE_LABELS[price] || price],
      ['만들고 싶은 용도', PURPOSE_LABELS[purpose] || purpose],
    ];
    if (state.styles.length) rows.push(['체험한 스타일', state.styles.map((k) => STYLES[k].name).join(', ')]);
    if (entry.anniversaryMemo) rows.push(['기념일 메모', entry.anniversaryMemo]);
    const dl = $('#done-summary');
    dl.innerHTML = '';
    rows.forEach(([k, v]) => {
      const dt = document.createElement('dt'); dt.textContent = k;
      const dd = document.createElement('dd'); dd.textContent = v;
      dl.append(dt, dd);
    });

    const note = $('#done-note');
    if (synced) {
      note.textContent = duplicate
        ? '이미 신청된 연락처라 새로 추가하지 않았어요. 명단에 그대로 들어가 있으니 안심하세요.'
        : '신청이 정상 접수됐어요. 오픈 준비가 끝나는 대로 이 연락처로 가장 먼저 알려 드릴게요.';
    } else if (serverError) {
      note.textContent = serverMessage || '지금은 서버 전송이 안 돼 이 기기에만 저장됐어요. 잠시 후 다시 시도하거나, 운영자에게 이 화면을 보여 주세요.';
    } else {
      note.textContent = '지금은 서버 없는 베타 반응 테스트 단계라 이 기기의 브라우저 저장소에만 임시로 보관돼요. 정식 오픈 폼이 연결되면 운영자에게 바로 전달돼요.';
    }

    form.hidden = true;
    $('#waitlist-done').hidden = false;
    $('#waitlist-done').scrollIntoView({ behavior: 'smooth', block: 'center' });
  });

  $('#done-again').addEventListener('click', () => {
    form.reset();
    contactError.hidden = true;
    alertEl.hidden = true;
    $('#waitlist-done').hidden = true;
    form.hidden = false;
    contactInput.focus();
  });
}

/* --------------------------------------------------------------------------
   Operator export dialog
   -------------------------------------------------------------------------- */
function initAdmin() {
  const dlg = $('#admin-dialog');
  const preview = $('#admin-preview');
  const count = $('#admin-count');

  const refresh = () => {
    const list = loadEntries();
    count.textContent = `저장된 신청 ${list.length}건`;
    preview.textContent = list.length ? JSON.stringify(list, null, 2) : '[]  (아직 이 기기에 저장된 신청이 없어요)';
  };

  $('#open-admin').addEventListener('click', () => { refresh(); if (dlg.showModal) dlg.showModal(); else dlg.setAttribute('open', ''); });
  $('#admin-close').addEventListener('click', () => dlg.close());
  dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });

  const stamp = () => {
    const d = new Date();
    const p = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}`;
  };
  const download = (name, content, type) => {
    const blob = new Blob([content], { type });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  };

  $('#export-json').addEventListener('click', () => {
    const list = loadEntries();
    if (!list.length) return showToast('내보낼 신청 내역이 없어요.');
    download(`hamkke-waitlist-${stamp()}.json`, JSON.stringify(list, null, 2), 'application/json');
    showToast(`JSON ${list.length}건을 내려받았어요.`);
  });

  $('#export-csv').addEventListener('click', () => {
    const list = loadEntries();
    if (!list.length) return showToast('내보낼 신청 내역이 없어요.');
    const esc = (v) => '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"';
    const header = ['번호', '신청시각', '연락처', '선호가격대', '용도', '반려동물이름', '기념일메모', '체험스타일', '동의', '서버전송'];
    const lines = [header.map(esc).join(',')];
    list.forEach((it, i) => {
      lines.push([
        i + 1,
        it.createdAt || '',
        it.contact || '',
        it.priceLabel || it.price || '',
        it.purposeLabel || it.purpose || '',
        it.petName || '',
        it.anniversaryMemo || '',
        (it.previewStyles || []).map((k) => (STYLES[k] ? STYLES[k].name : k)).join(' / '),
        it.consent ? 'Y' : 'N',
        it.synced ? 'Y' : 'N',
      ].map(esc).join(','));
    });
    download(`hamkke-waitlist-${stamp()}.csv`, '\ufeff' + lines.join('\r\n'), 'text/csv;charset=utf-8');
    showToast(`CSV ${list.length}건을 내려받았어요.`);
  });

  $('#clear-entries').addEventListener('click', () => {
    if (!loadEntries().length) return showToast('비울 내역이 없어요.');
    if (!window.confirm('이 브라우저에 저장된 대기 명단을 모두 지울까요? 되돌릴 수 없어요.')) return;
    localStorage.removeItem(CONFIG.waitlistStorageKey);
    refresh();
    showToast('이 기기의 대기 명단을 비웠어요.');
  });
}

/* --------------------------------------------------------------------------
   Boot
   -------------------------------------------------------------------------- */
document.addEventListener('DOMContentLoaded', () => {
  initStudio();
  initWaitlist();
  initAdmin();
});
