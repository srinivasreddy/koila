const AMAZON_DOMAINS = {
  US: 'amazon.com',    CA: 'amazon.ca',        MX: 'amazon.com.mx',
  BR: 'amazon.com.br', GB: 'amazon.co.uk',      IE: 'amazon.co.uk',
  DE: 'amazon.de',     FR: 'amazon.fr',          ES: 'amazon.es',
  IT: 'amazon.it',     NL: 'amazon.nl',          SE: 'amazon.se',
  PL: 'amazon.pl',     BE: 'amazon.com.be',      IN: 'amazon.in',
  JP: 'amazon.co.jp',  AU: 'amazon.com.au',      SG: 'amazon.sg',
  TR: 'amazon.com.tr', AE: 'amazon.ae',           SA: 'amazon.sa',
  EG: 'amazon.eg',
};

function amazonDomain(countryCode) {
  return AMAZON_DOMAINS[countryCode] || 'amazon.com';
}

function buildSearchUrl(domain, title, author, tag) {
  const q = [title, author].filter(Boolean).join(' ').trim();
  const tagParam = tag ? `&tag=${encodeURIComponent(tag)}` : '';
  if (!q) return `https://www.${domain}/books${tag ? `?tag=${encodeURIComponent(tag)}` : ''}`;
  return `https://www.${domain}/s?k=${encodeURIComponent(q)}&i=stripbooks${tagParam}`;
}

// ── Country detection ──────────────────────────────────────────────────────

async function getCountryCode() {
  try {
    const res = await fetch('https://ipapi.co/json/', {
      signal: AbortSignal.timeout(4000),
    });
    const data = await res.json();
    return (data.country_code || 'US').toUpperCase();
  } catch {
    const lang = navigator.language || 'en-US';
    return (lang.split('-')[1] || 'US').toUpperCase();
  }
}

// ── Claude vision ──────────────────────────────────────────────────────────

async function imageToBase64(url) {
  const res = await fetch(url, { signal: AbortSignal.timeout(10000) });
  const blob = await res.blob();
  const buf = await blob.arrayBuffer();
  const bytes = new Uint8Array(buf);
  let binary = '';
  const CHUNK = 8192;
  for (let i = 0; i < bytes.byteLength; i += CHUNK) {
    binary += String.fromCharCode.apply(null, bytes.subarray(i, i + CHUNK));
  }
  return { base64: btoa(binary), mediaType: blob.type || 'image/jpeg' };
}

const VISION_PROMPT =
  'Does this image contain a physical book or book cover? ' +
  'If yes, identify the title and author if they are readable. ' +
  'Reply ONLY with valid JSON — no markdown, no explanation:\n' +
  '{"hasBook":true,"title":"exact title","author":"author or null"}\n' +
  'or\n' +
  '{"hasBook":false,"title":null,"author":null}';

async function callClaude(imageUrl, apiKey) {
  const { base64, mediaType } = await imageToBase64(imageUrl);

  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    signal: AbortSignal.timeout(30000),
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': apiKey,
      'anthropic-version': '2023-06-01',
      'anthropic-dangerous-direct-browser-access': 'true',
    },
    body: JSON.stringify({
      model: 'claude-haiku-4-5-20251001',
      max_tokens: 200,
      messages: [{
        role: 'user',
        content: [
          { type: 'image', source: { type: 'base64', media_type: mediaType, data: base64 } },
          { type: 'text', text: VISION_PROMPT },
        ],
      }],
    }),
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err?.error?.message || `API error ${res.status}`);
  }

  const data = await res.json();
  const raw = (data.content?.[0]?.text || '').trim();

  try {
    return JSON.parse(raw);
  } catch {
    const m = raw.match(/\{[\s\S]*\}/);
    if (m) return JSON.parse(m[0]);
    return { hasBook: false, title: null, author: null };
  }
}

async function findBook(imageUrls, apiKey) {
  for (const url of imageUrls) {
    try {
      const result = await callClaude(url, apiKey);
      if (result.hasBook) return result;
    } catch (e) {
      console.warn('[BookFinder] image skipped:', url, e.message);
    }
  }
  return { hasBook: false, title: null, author: null };
}

// ── DOM helpers ────────────────────────────────────────────────────────────

const $content = () => document.getElementById('content');

function esc(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;')
    .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function setHTML(html) {
  $content().innerHTML = html;
}

function showSpinner(text) {
  setHTML(`<div class="status"><div class="spinner"></div><span>${esc(text)}</span></div>`);
}

function openTab(url) {
  chrome.tabs.create({ url });
  window.close();
}

// ── Render states ──────────────────────────────────────────────────────────

function renderNoApiKey() {
  setHTML(`
    <p class="msg error">API key not configured.</p>
    <button class="btn btn-muted" id="btn-opts">Open Options &#8594;</button>
  `);
  document.getElementById('btn-opts').onclick = () => chrome.runtime.openOptionsPage();
}

function renderNotOnX() {
  setHTML('<p class="not-on-x">Open x.com to use this extension.</p>');
}

function renderNoImages(domain, countryCode, tag) {
  const homeUrl = buildSearchUrl(domain, null, null, tag);
  setHTML(`
    <p class="msg">No tweet images found in view.</p>
    <button class="btn btn-secondary" id="btn-home">Open ${esc(domain)}</button>
    <p class="country-note">Region: ${esc(countryCode)}</p>
  `);
  document.getElementById('btn-home').onclick = () => openTab(homeUrl);
}

function renderResult({ hasBook, title, author }, amazonUrl, domain, countryCode, tag) {
  if (hasBook && title) {
    setHTML(`
      <div class="book-card">
        <div class="book-label">Book detected</div>
        <div class="book-title">${esc(title)}</div>
        ${author ? `<div class="book-author">by ${esc(author)}</div>` : ''}
      </div>
      <button class="btn btn-primary" id="btn-amz">Search on ${esc(domain)}</button>
      <p class="country-note">Region: ${esc(countryCode)}</p>
    `);
    document.getElementById('btn-amz').onclick = () => openTab(amazonUrl);
  } else {
    const homeUrl = buildSearchUrl(domain, null, null, tag);
    setHTML(`
      <p class="msg">No book detected in visible tweets.</p>
      <button class="btn btn-secondary" id="btn-home">Open ${esc(domain)}</button>
      <p class="country-note">Region: ${esc(countryCode)}</p>
    `);
    document.getElementById('btn-home').onclick = () => openTab(homeUrl);
  }
}

function renderError(msg) {
  setHTML(`
    <p class="msg error">${esc(msg)}</p>
    <button class="btn btn-muted" id="btn-retry">Retry</button>
  `);
  document.getElementById('btn-retry').onclick = () => location.reload();
}

// ── Main ───────────────────────────────────────────────────────────────────

async function main() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });

  if (!tab?.url?.match(/^https:\/\/(x|twitter)\.com/)) {
    renderNotOnX();
    return;
  }

  const { apiKey } = await chrome.storage.sync.get('apiKey');
  if (!apiKey) {
    renderNoApiKey();
    return;
  }

  showSpinner('Scanning tweet images…');

  let imageUrls = [];
  try {
    const resp = await chrome.tabs.sendMessage(tab.id, { type: 'GET_IMAGES' });
    imageUrls = resp?.imageUrls ?? [];
  } catch {
    renderError('Could not read the page. Try refreshing x.com.');
    return;
  }

  const countryCode = await getCountryCode();
  const domain = amazonDomain(countryCode);

  if (!imageUrls.length) {
    renderNoImages(domain, countryCode);
    return;
  }

  showSpinner(`Analyzing ${imageUrls.length} image${imageUrls.length !== 1 ? 's' : ''}…`);

  try {
    const bookResult = await findBook(imageUrls, apiKey);
    const amazonUrl = buildSearchUrl(domain, bookResult.title, bookResult.author);
    renderResult(bookResult, amazonUrl, domain, countryCode);
  } catch (e) {
    renderError(e.message || 'Something went wrong.');
  }
}

main();
