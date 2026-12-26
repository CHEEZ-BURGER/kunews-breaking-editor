'use strict';

// 모든 좌표는 각 형식의 원본 캔버스 기준.
// 레이어 순서: 흰 바탕 → base → 사진 → overlay → 제목
// defaultPhoto는 기본 배경, defaultCrop은 그 사진의 시안상 위치
const FORMATS = {
  insta: {
    label: '인스타그램', W: 1500, H: 2000,
    base: './assets/web-base.png',       // 같은 그라데이션을 세로로 늘려 쓴다
    overlay: './assets/insta-overlay.png',
    defaultPhoto: './assets/insta-photo.png',
    defaultCrop: { zoom: 1, fx: 0.5, fy: 0.5 },
    photo: { x: 0, y: 0, w: 1516, h: 1985, opacity: 0.5 },
    text: {
      x: 154, top: 868,
      baseline: 97,       // 상자 상단 → 첫 줄 기준선
      size: 137.7, lineHeight: 150,
      maxWidth: 1192,     // 좌우 여백 154
      bottom: 1710,       // 마지막 줄 기준선 한계 (로고 위)
      minSize: 40,
    },
  },
  web: {
    label: '웹 썸네일', W: 3000, H: 2000,
    base: './assets/web-base.png',
    overlay: './assets/web-overlay.png',
    defaultPhoto: './assets/web-photo.png',
    defaultCrop: { zoom: 1.031, fx: 0.5, fy: 1 },
    photo: { x: 0, y: 0, w: 3000, h: 2000, opacity: 0.2 },
    text: {
      x: 252, top: 887,
      baseline: 146.1,    // 상자 높이 373 = 146.1 + 줄높이 225.9
      size: 207.39, lineHeight: 225.9,
      maxWidth: 2145,
      bottom: 1750,
      minSize: 60,
    },
  },
};
// 글자 조절 기본값과 범위. 크기는 시안 크기 대비 배율, 자간은 글자 크기 대비 비율.
const STYLE_DEFAULT = { scale: 1, tracking: -0.04 };   // 시안: 자간 -4%
const PLACEHOLDER = 'ㅇㅇㅇㅇ';
const FONT_FAMILY = 'BreakingGoshin';
const FALLBACK = '"Pretendard", "Apple SD Gothic Neo", "Malgun Gothic", sans-serif';

const $ = (id) => document.getElementById(id);
const canvas = $('canvas');
// 항상 같은 방식(CPU)으로 그려 미리보기와 내보낸 PNG의 픽셀이 일치하게 한다.
const ctx = canvas.getContext('2d', { willReadFrequently: true });
const titleEl = $('title');

// 제목과 사진 파일은 두 형식이 함께 쓰고, 사진 농도·크롭은 형식별로 따로 기억한다.
const images = {};   // 형식별 { base, overlay, photo }
const state = { photo: null, fits: true };   // photo: 사용자가 고른 사진 (없으면 기본 배경)
const defaultCrop = (key) => ({
  opacity: FORMATS[key].photo.opacity,
  ...(state.photo ? { zoom: 1, fx: 0.5, fy: 0.5 } : FORMATS[key].defaultCrop),
});
const crops = { insta: defaultCrop('insta'), web: defaultCrop('web') };
let formatKey = 'insta';
const format = () => FORMATS[formatKey];
const crop = () => crops[formatKey];
const styles = { insta: { ...STYLE_DEFAULT }, web: { ...STYLE_DEFAULT } };   // 형식별 글자 조절
const style = () => styles[formatKey];
const chosenSize = () => format().text.size * style().scale;
const activePhoto = () => state.photo || images[formatKey]?.photo || null;

/* ---------- 글꼴 ---------- */
async function loadFont() {
  const sources = [
    "url('./assets/fonts/GoshinGothic-Bold.ttf')",
    "local('GoshinGothic Bold'), local('GoshinGothic-Bold')",
  ];
  for (const source of sources) {
    try {
      const face = await new FontFace(FONT_FAMILY, source, { weight: '700' }).load();
      document.fonts.add(face);
      return true;
    } catch { /* 다음 후보 */ }
  }
  return false;
}

/* ---------- 텍스트 배치 ---------- */
const nativeSpacing = 'letterSpacing' in ctx;

function setFont(size) {
  ctx.font = `700 ${size}px "${FONT_FAMILY}", ${FALLBACK}`;
  if (nativeSpacing) ctx.letterSpacing = `${size * style().tracking}px`;
}

const graphemes = (s) =>
  Intl.Segmenter ? Array.from(new Intl.Segmenter('ko').segment(s), (g) => g.segment) : Array.from(s);

function widthOf(s, size) {
  const w = ctx.measureText(s).width;
  return nativeSpacing ? w : w + graphemes(s).length * size * style().tracking;
}

// 매달린 구두점: 줄 첫머리의 따옴표는 여백 밖으로 내고, 글자를 제목 시작선에 맞춘다.
function hangOf(line, size) {
  const quotes = line.match(/^[“‘”’]+/)?.[0];
  return quotes ? widthOf(line, size) - widthOf(line.slice(quotes.length), size) : 0;
}

// 줄 폭에는 매달린 따옴표를 넣지 않는다.
const bodyWidth = (line, size) => widthOf(line, size) - hangOf(line, size);

// 자동 줄바꿈은 하지 않고 Enter로 나눈 줄만 쓴다.
// 폭이나 높이가 영역을 넘으면 잘리지 않도록 글자 크기를 줄인다.
function layout(text) {
  const t = format().text;
  const lines = text.split('\n');
  let size = chosenSize();
  for (;;) {
    setFont(size);
    const k = size / t.size;
    const first = t.top + t.baseline * k;
    const step = t.lineHeight * k;
    const fits = first + (lines.length - 1) * step <= t.bottom
      && lines.every((line) => bodyWidth(line, size) <= t.maxWidth);
    if (fits || size <= t.minSize) return { lines, size, first, step, fits };
    size = Math.max(t.minSize, size - 1);
  }
}

function drawLine(line, x, y, size) {
  if (nativeSpacing) { ctx.fillText(line, x, y); return; }
  for (const ch of graphemes(line)) {
    ctx.fillText(ch, x, y);
    x += ctx.measureText(ch).width + size * style().tracking;
  }
}

/* ---------- 사진 크롭 ---------- */
function photoRect() {
  const box = format().photo, c = crop();
  const { naturalWidth: iw, naturalHeight: ih } = activePhoto();
  const scale = Math.max(box.w / iw, box.h / ih) * c.zoom;
  const w = iw * scale, h = ih * scale;
  return { x: box.x - (w - box.w) * c.fx, y: box.y - (h - box.h) * c.fy, w, h };
}

/* ---------- 그리기: 미리보기 = 내보내기 ---------- */
// 곧은 따옴표(" ')를 둥근 따옴표(“ ” ‘ ’)로 바꾼다. 미리보기·PNG·파일명에 함께 적용된다.
function smartQuotes(text) {
  const opensAfter = (ch) => ch === '' || /[\s([{<〈《「『“‘…·\-–—\/]/.test(ch);
  const open = { '"': 0, "'": 0 };
  const chars = Array.from(text);
  return chars.map((ch, i) => {
    if (ch === '“') open['"']++;
    else if (ch === '”') open['"'] = Math.max(0, open['"'] - 1);
    else if (ch === '‘') open["'"]++;
    else if (ch === '’') open["'"] = Math.max(0, open["'"] - 1);
    if (ch !== '"' && ch !== "'") return ch;

    const prev = chars[i - 1] ?? '';
    const rest = chars.slice(i + 1).join('');
    if (ch === "'") {
      if (/[A-Za-z]/.test(prev) && /^[A-Za-z]/.test(rest)) return '’';        // KU's
      // '27학년도처럼 연도를 줄인 표기 (뒤에 닫는 따옴표가 없을 때)
      if (opensAfter(prev) && /^\d\d(?!\d)/.test(rest) && !/['’]/.test(rest)) return '’';
    }
    const opening = opensAfter(prev) || open[ch] === 0;
    open[ch] = Math.max(0, open[ch] + (opening ? 1 : -1));
    if (ch === '"') return opening ? '“' : '”';
    return opening ? '‘' : '’';
  }).join('');
}

const currentText = () =>
  smartQuotes(titleEl.value.normalize('NFC').replace(/\r\n?/g, '\n').trimEnd());

function render() {
  const { W, H, photo: box, text: t } = format();
  const { base, overlay } = images[formatKey] || {};
  if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }

  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, W, H);
  ctx.imageSmoothingQuality = 'high';
  if (base) ctx.drawImage(base, 0, 0, W, H);

  const picture = activePhoto();
  if (picture) {
    const r = photoRect();
    ctx.save();
    ctx.beginPath();
    ctx.rect(box.x, box.y, box.w, box.h);
    ctx.clip();
    ctx.globalAlpha = crop().opacity;
    ctx.drawImage(picture, r.x, r.y, r.w, r.h);
    ctx.restore();
  }

  if (overlay) ctx.drawImage(overlay, 0, 0, W, H);

  const text = currentText();
  ctx.save();
  const l = layout(text || PLACEHOLDER);
  ctx.fillStyle = '#fff';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.shadowColor = 'rgba(0, 0, 0, 0.25)';
  ctx.shadowOffsetX = 0;
  ctx.shadowOffsetY = 4;
  ctx.shadowBlur = 4;
  l.lines.forEach((line, i) => drawLine(line, t.x - hangOf(line, l.size), l.first + i * l.step, l.size));
  ctx.restore();

  state.fits = l.fits;
  updateUi(text, l);
}

/* ---------- 모션 (화면에만 적용되며 PNG에는 영향 없음) ---------- */
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

function fadeIn(element) {
  if (reducedMotion.matches || !element.animate) return;
  element.animate([{ opacity: 0.6 }, { opacity: 1 }], { duration: 300, easing: 'cubic-bezier(.32, .72, 0, 1)' });
}

/* ---------- 파일명·안내 ---------- */
function fileName(text) {
  let base = text
    .replace(/\s+/g, ' ')
    .replace(/[\\/:*?"<>|\u0000-\u001f\u007f]/g, '')
    .trim()
    .replace(/^\.+/, '');
  // macOS 파일명 길이 제한(255바이트)에 맞춘다.
  const encoder = new TextEncoder();
  const chars = graphemes(base);
  while (encoder.encode(chars.join('').normalize('NFD')).length > 230) chars.pop();
  base = chars.join('').trim();
  return base ? `(속보) ${base}.png` : '';
}

function updateUi(text, l) {
  const note = $('textNote');
  let message = '';
  if (text && !l.fits) message = '제목이 화면을 벗어납니다. Enter로 줄을 나누거나 줄여 주세요.';
  else if (text && l.size < chosenSize()) message = `영역에 맞춰 글자 크기를 ${Math.round(l.size)}px로 줄였습니다. Enter로 줄을 나누면 커집니다.`;
  note.textContent = message;
  note.classList.toggle('warn', Boolean(text) && !l.fits);

  const name = fileName(text);
  $('export').disabled = !(images[formatKey]?.overlay && name && l.fits);
  $('export').textContent = `PNG 내보내기 (${format().W}×${format().H})`;
  $('fileName').textContent = name ? `저장 이름: ${name}` : '제목을 입력하면 내보낼 수 있습니다.';
}

function setStatus(message, warn = false) {
  $('status').textContent = message;
  $('status').classList.toggle('warn', warn);
}

/* ---------- 입력 ---------- */
titleEl.addEventListener('input', render);

function syncCrop() {
  const c = crop();
  $('opacity').value = c.opacity;
  $('opacityOut').textContent = `${Math.round(c.opacity * 100)}%`;
  $('zoom').value = c.zoom;
  $('posX').value = c.fx;
  $('posY').value = c.fy;
  $('zoomOut').textContent = `${c.zoom.toFixed(2)}×`;
  $('posXOut').textContent = `${Math.round(c.fx * 100)}%`;
  $('posYOut').textContent = `${Math.round(c.fy * 100)}%`;
  paintRanges();
  $('crop').disabled = !activePhoto();
  $('removePhoto').disabled = !state.photo;
  canvas.classList.toggle('draggable', Boolean(activePhoto()));
}

// 슬라이더에서 손잡이 왼쪽을 채우기 위한 위치값
function paintRanges() {
  for (const input of document.querySelectorAll('input[type="range"]')) {
    const { min, max, value } = input;
    input.style.setProperty('--p', (value - min) / (max - min));
  }
}

function syncStyle() {
  $('fontScale').value = style().scale;
  $('fontScaleOut').textContent = `${Math.round(chosenSize())}px`;
  $('tracking').value = style().tracking * 100;
  $('trackingOut').textContent = `${+(style().tracking * 100).toFixed(1)}%`;
  paintRanges();
}

$('fontScale').addEventListener('input', (e) => { style().scale = Number(e.target.value); syncStyle(); render(); });
$('tracking').addEventListener('input', (e) => { style().tracking = Number(e.target.value) / 100; syncStyle(); render(); });
$('resetStyle').addEventListener('click', () => { Object.assign(style(), STYLE_DEFAULT); syncStyle(); render(); });

function resetCrop(keys = [formatKey]) {
  for (const key of keys) Object.assign(crops[key], defaultCrop(key));
  syncCrop();
  render();
}

function selectFormat(key) {
  formatKey = key;
  drag = null;
  canvas.style.setProperty('--ratio', format().W / format().H);
  document.body.dataset.format = key;
  syncStyle();
  syncCrop();
  render();
}

for (const radio of document.querySelectorAll('input[name="format"]')) {
  radio.addEventListener('change', () => { selectFormat(radio.value); fadeIn(canvas); });
}

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(src));
    img.src = src;
  });
}

let photoRequest = 0;

$('photo').addEventListener('change', async (e) => {
  const file = e.target.files[0];
  if (!file) return;
  const request = ++photoRequest;
  const url = URL.createObjectURL(file);
  const note = $('photoNote');
  try {
    const img = await loadImage(url);
    if (request !== photoRequest) return;
    state.photo = img;
    note.textContent = `${file.name} (${img.naturalWidth}×${img.naturalHeight})`;
    note.classList.remove('warn');
    resetCrop(Object.keys(FORMATS));
    fadeIn(canvas);
  } catch {
    note.textContent = '이 브라우저에서 열 수 없는 이미지입니다. JPG, PNG, WebP를 사용해 주세요.';
    note.classList.add('warn');
  } finally {
    URL.revokeObjectURL(url);
  }
});

for (const [id, key] of [['opacity', 'opacity'], ['zoom', 'zoom'], ['posX', 'fx'], ['posY', 'fy']]) {
  $(id).addEventListener('input', (e) => { crop()[key] = Number(e.target.value); syncCrop(); render(); });
}

$('resetCrop').addEventListener('click', () => resetCrop());
$('removePhoto').addEventListener('click', () => {
  photoRequest++;
  state.photo = null;
  $('photo').value = '';
  $('photoNote').textContent = '기본 배경으로 되돌렸습니다.';
  resetCrop(Object.keys(FORMATS));
});

let drag = null;
const clamp = (v) => Math.min(1, Math.max(0, v));

canvas.addEventListener('pointerdown', (e) => {
  if (!activePhoto()) return;
  drag = { x: e.clientX, y: e.clientY, fx: crop().fx, fy: crop().fy };
  canvas.setPointerCapture(e.pointerId);
});
canvas.addEventListener('pointermove', (e) => {
  if (!drag || !activePhoto()) return;
  const k = format().W / canvas.getBoundingClientRect().width;
  const r = photoRect();
  const overX = r.w - format().photo.w, overY = r.h - format().photo.h;
  if (overX > 0.5) crop().fx = clamp(drag.fx - (e.clientX - drag.x) * k / overX);
  if (overY > 0.5) crop().fy = clamp(drag.fy - (e.clientY - drag.y) * k / overY);
  syncCrop();
  render();
});
for (const type of ['pointerup', 'pointercancel']) canvas.addEventListener(type, () => { drag = null; });

$('export').addEventListener('click', () => {
  render();
  const name = fileName(currentText());
  if (!name || !state.fits) return;
  try {
    canvas.toBlob((blob) => {
      if (!blob) { setStatus('PNG를 만들지 못했습니다.', true); return; }
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = name;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 10000);
      setStatus(`내보냈습니다: ${name}`);
    }, 'image/png');
  } catch {
    setStatus('내보내기가 차단되었습니다. 파일을 직접 열지 말고 로컬 서버로 실행해 주세요.', true);
  }
});

/* ---------- 시작 ---------- */
(async () => {
  if (location.protocol === 'file:') {
    setStatus('index.html을 직접 열면 내보낼 수 없습니다. README의 로컬 서버 방법으로 실행해 주세요.', true);
    return;
  }
  const loadLayers = async (key) => {
    const { base, overlay, defaultPhoto } = FORMATS[key];
    try {
      const [b, o, p] = await Promise.all([base, overlay, defaultPhoto].map(loadImage));
      images[key] = { base: b, overlay: o, photo: p };
      return true;
    } catch { return false; }
  };
  const [fontOk, ...loaded] = await Promise.all([loadFont(), ...Object.keys(FORMATS).map(loadLayers)]);
  if (loaded.includes(false)) setStatus('assets/의 템플릿 이미지를 불러오지 못했습니다.', true);
  else if (!fontOk) setStatus('GoshinGothic Bold가 없어 대체 글꼴을 사용 중입니다. assets/fonts/를 확인해 주세요.', true);
  else setStatus('GoshinGothic Bold 적용됨');
  // 새로고침 때 브라우저가 복원한 선택을 따른다.
  selectFormat(document.querySelector('input[name="format"]:checked').value);
  return;
})();
