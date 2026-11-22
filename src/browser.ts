import fs from 'node:fs';
import path from 'node:path';
import { chromium, type Browser } from 'playwright-core';
import { randomUUID } from 'node:crypto';
import { getConfig, MEDIA_DIR } from './config.js';

const CANDIDATE_BROWSERS = [
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
  '/usr/bin/chromium',
  '/usr/bin/chromium-browser',
  '/usr/bin/google-chrome',
];

export function findBrowserExecutable(): string | null {
  const envPath = (process.env.CHROME_PATH || '').trim();
  if (envPath && fs.existsSync(envPath)) return envPath;
  for (const p of CANDIDATE_BROWSERS) {
    if (fs.existsSync(p)) return p;
  }
  return null;
}

async function withBrowser<T>(fn: (browser: Browser) => Promise<T>): Promise<T> {
  const exe = findBrowserExecutable();
  if (!exe) {
    throw new Error('No local Chrome or Chromium browser executable found.');
  }
  const browser = await chromium.launch({
    executablePath: exe,
    headless: true,
    args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage'],
  });
  try {
    return await fn(browser);
  } finally {
    await browser.close();
  }
}

export async function renderPdfFromHtml(html: string, outPath: string): Promise<void> {
  await withBrowser(async (browser) => {
    const page = await browser.newPage();
    await page.setContent(html, { waitUntil: 'load' });
    await page.pdf({
      path: outPath,
      format: 'A4',
      printBackground: true,
    });
  });
}

export async function renderHtmlToPng(html: string, width = 768, height = 768): Promise<Buffer> {
  return withBrowser(async (browser) => {
    const page = await browser.newPage({ viewport: { width, height } });
    await page.setContent(html, { waitUntil: 'load' });
    const buf = await page.screenshot({ type: 'png', omitBackground: true });
    return Buffer.from(buf);
  });
}

export interface WebsiteAuditResult {
  url: string;
  finalUrl: string;
  title: string;
  status: number | null;
  desktopTextPreview: string;
  buttonsCount: number;
  linksCount: number;
  sampleButtons: string[];
  sampleLinks: Array<{ text: string; href: string }>;
  consoleErrors: string[];
  mobileOverflowPx: number;
  desktopScreenshotPath: string;
  mobileScreenshotPath: string;
}

export async function auditWebsite(url: string): Promise<WebsiteAuditResult> {
  const target = /^https?:\/\//i.test(url) ? url : `https://${url}`;
  const id = randomUUID().slice(0, 8);
  const desktopShot = path.join(MEDIA_DIR, `audit_desktop_${id}.png`);
  const mobileShot = path.join(MEDIA_DIR, `audit_mobile_${id}.png`);

  return withBrowser(async (browser) => {
    const consoleErrors: string[] = [];

    const desktopCtx = await browser.newContext({ viewport: { width: 1366, height: 768 } });
    const page = await desktopCtx.newPage();
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });
    page.on('pageerror', (err) => consoleErrors.push(err.message));

    const resp = await page.goto(target, { waitUntil: 'networkidle', timeout: 25_000 }).catch(async () => {
      return page.goto(target, { waitUntil: 'domcontentloaded', timeout: 20_000 });
    });
    await page.waitForTimeout(1000);
    await page.screenshot({ path: desktopShot, fullPage: false });

    const desktopInfo = await page.evaluate(() => {
      const buttons = Array.from(document.querySelectorAll('button, [role="button"]'))
        .map((b) => (b.textContent || '').trim())
        .filter(Boolean);
      const links = Array.from(document.querySelectorAll('a[href]'))
        .map((a) => ({
          text: (a.textContent || '').trim(),
          href: (a as HTMLAnchorElement).href,
        }))
        .filter((l) => l.href);
      const bodyText = (document.body?.innerText || '').replace(/\s+/g, ' ').trim();
      return {
        title: document.title || '',
        bodyText: bodyText.slice(0, 4000),
        buttonsCount: buttons.length,
        linksCount: links.length,
        sampleButtons: buttons.slice(0, 12),
        sampleLinks: links.slice(0, 15),
      };
    });
    const finalUrl = page.url();
    await desktopCtx.close();

    const mobileCtx = await browser.newContext({ viewport: { width: 375, height: 812 } });
    const mPage = await mobileCtx.newPage();
    await mPage.goto(target, { waitUntil: 'domcontentloaded', timeout: 20_000 });
    await mPage.waitForTimeout(800);
    const mobileOverflowPx = await mPage.evaluate(() => {
      return Math.max(0, document.documentElement.scrollWidth - window.innerWidth);
    });
    await mPage.screenshot({ path: mobileShot, fullPage: false });
    await mobileCtx.close();

    return {
      url: target,
      finalUrl,
      title: desktopInfo.title,
      status: resp ? resp.status() : null,
      desktopTextPreview: desktopInfo.bodyText,
      buttonsCount: desktopInfo.buttonsCount,
      linksCount: desktopInfo.linksCount,
      sampleButtons: desktopInfo.sampleButtons,
      sampleLinks: desktopInfo.sampleLinks,
      consoleErrors: consoleErrors.slice(0, 10),
      mobileOverflowPx,
      desktopScreenshotPath: desktopShot,
      mobileScreenshotPath: mobileShot,
    };
  });
}

export interface SearchResult {
  title: string;
  url: string;
  snippet: string;
}

export async function smartWebSearch(
  query: string,
  limit = 6,
  opts?: { topic?: 'general' | 'news' | 'finance'; timeRange?: 'day' | 'week' | 'month' | 'year' }
): Promise<{ engine: string; answer?: string; results: SearchResult[] }> {
  const cfg = getConfig();
  const topic = opts?.topic || 'general';
  const timeRange = opts?.timeRange;

  // Tier 1: Tavily (1,000 free AI searches/month, no card)
  if (cfg.tavilyApiKey) {
    try {
      const payload: Record<string, unknown> = {
        api_key: cfg.tavilyApiKey,
        query,
        max_results: limit,
        include_answer: true,
        search_depth: 'basic',
        topic,
      };
      if (timeRange) payload.time_range = timeRange;

      const res = await fetch('https://api.tavily.com/search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(15_000),
      });
      if (res.ok) {
        const j = (await res.json()) as {
          answer?: string;
          results?: Array<{ title?: string; url?: string; content?: string }>;
        };
        if (j.results?.length) {
          return {
            engine: `tavily:${topic}`,
            answer: j.answer,
            results: j.results.map((r) => ({
              title: r.title || '',
              url: r.url || '',
              snippet: r.content || '',
            })),
          };
        }
      }
    } catch {
      // fall through
    }
  }

  // Tier 2: Serper Google SERP / News (2,500 free searches)
  if (cfg.serperApiKey) {
    try {
      const endpoint = topic === 'news' ? 'https://google.serper.dev/news' : 'https://google.serper.dev/search';
      const tbsMap = { day: 'qdr:d', week: 'qdr:w', month: 'qdr:m', year: 'qdr:y' } as const;
      const bodyObj: Record<string, unknown> = {
        q: query,
        num: limit,
        hl: /[\u0600-\u06FF]/.test(query) ? 'ar' : 'en',
      };
      if (timeRange && tbsMap[timeRange]) bodyObj.tbs = tbsMap[timeRange];

      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'X-API-KEY': cfg.serperApiKey, 'Content-Type': 'application/json' },
        body: JSON.stringify(bodyObj),
        signal: AbortSignal.timeout(15_000),
      });
      if (res.ok) {
        const j = (await res.json()) as {
          organic?: Array<{ title?: string; link?: string; snippet?: string }>;
          news?: Array<{ title?: string; link?: string; snippet?: string }>;
        };
        const items = topic === 'news' ? (j.news || j.organic || []) : (j.organic || j.news || []);
        if (items.length > 0) {
          return {
            engine: topic === 'news' ? 'serper:news' : 'serper',
            results: items.slice(0, limit).map((r) => ({
              title: r.title || '',
              url: r.link || '',
              snippet: r.snippet || '',
            })),
          };
        }
      }
    } catch {
      // fall through
    }
  }

  // Tier 3: Jina Search (s.jina.ai) when JINA_API_KEY is configured
  if (cfg.jinaApiKey) {
    try {
      const res = await fetch(`https://s.jina.ai/${encodeURIComponent(query)}`, {
        headers: {
          Authorization: `Bearer ${cfg.jinaApiKey}`,
          Accept: 'application/json',
        },
        signal: AbortSignal.timeout(18_000),
      });
      if (res.ok) {
        const j = (await res.json()) as {
          data?: Array<{ title?: string; url?: string; description?: string; content?: string }>;
        };
        if (j.data?.length) {
          return {
            engine: 'jina-search',
            results: j.data.slice(0, limit).map((r) => ({
              title: r.title || '',
              url: r.url || '',
              snippet: (r.description || r.content || '').slice(0, 400),
            })),
          };
        }
      }
    } catch {
      // fall through
    }
  }

  // Tier 4: Keyless Bing RSS search
  try {
    const bingResults = await bingRssSearch(query, limit);
    if (bingResults.length > 0) {
      return { engine: 'bing-rss', results: bingResults };
    }
  } catch {
    // fall through
  }

  // Tier 5: Keyless DuckDuckGo HTML fallback
  const ddgResults = await duckDuckGoSearch(query, limit).catch(() => []);
  return { engine: 'duckduckgo', results: ddgResults };
}

export async function bingRssSearch(query: string, limit = 6): Promise<SearchResult[]> {
  const url = `https://www.bing.com/search?format=rss&q=${encodeURIComponent(query)}`;
  const res = await fetch(url, {
    headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)' },
    signal: AbortSignal.timeout(12_000),
  });
  if (!res.ok) throw new Error(`Bing RSS HTTP ${res.status}`);
  const xml = await res.text();
  const items = xml.split(/<item>/gi).slice(1);
  const results: SearchResult[] = [];
  for (const item of items) {
    if (results.length >= limit) break;
    const title = decodeXml((item.match(/<title>([\s\S]*?)<\/title>/i) || [])[1] || '');
    const link = decodeXml((item.match(/<link>([\s\S]*?)<\/link>/i) || [])[1] || '');
    const snippet = decodeXml((item.match(/<description>([\s\S]*?)<\/description>/i) || [])[1] || '');
    if (title && link.startsWith('http')) {
      results.push({ title, url: link, snippet });
    }
  }
  return results;
}

export async function readWebpageMarkdown(targetUrl: string, maxChars = 14_000): Promise<string> {
  const cfg = getConfig();
  const cleanUrl = /^https?:\/\//i.test(targetUrl) ? targetUrl : `https://${targetUrl}`;
  const headers: Record<string, string> = {
    Accept: 'text/plain',
    'X-Return-Format': 'markdown',
    'X-Timeout': '20',
    'X-Token-Budget': '8000',
  };
  if (cfg.jinaApiKey) {
    headers.Authorization = `Bearer ${cfg.jinaApiKey}`;
  }

  try {
    const res = await fetch(`https://r.jina.ai/${cleanUrl}`, {
      headers,
      signal: AbortSignal.timeout(22_000),
    });
    if (res.ok) {
      const md = await res.text();
      if (md.trim()) return md.slice(0, maxChars).trim();
    }
  } catch {
    // fallback to Tavily Extract below
  }

  if (cfg.tavilyApiKey) {
    const extRes = await fetch('https://api.tavily.com/extract', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        api_key: cfg.tavilyApiKey,
        urls: [cleanUrl],
        format: 'markdown',
        extract_depth: 'basic',
      }),
      signal: AbortSignal.timeout(20_000),
    });
    if (extRes.ok) {
      const j = (await extRes.json()) as {
        results?: Array<{ raw_content?: string; content?: string }>;
      };
      const txt = j.results?.[0]?.raw_content || j.results?.[0]?.content || '';
      if (txt.trim()) return txt.slice(0, maxChars).trim();
    }
  }

  throw new Error(`Could not extract readable Markdown from ${cleanUrl}`);
}

export async function duckDuckGoSearch(query: string, limit = 6): Promise<SearchResult[]> {
  const url = `https://html.duckduckgo.com/html/?q=${encodeURIComponent(query)}`;
  const res = await fetch(url, {
    headers: {
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
      'Accept-Language': 'en-US,en;q=0.9,ar;q=0.8',
    },
    signal: AbortSignal.timeout(15_000),
  });
  if (!res.ok) {
    throw new Error(`Search HTTP ${res.status}`);
  }
  const html = await res.text();
  const results: SearchResult[] = [];

  const blocks = html.split(/class="result results_links/g).slice(1);
  for (const block of blocks) {
    if (results.length >= limit) break;
    const titleMatch = block.match(/class="result__a"[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/i);
    if (!titleMatch) continue;
    let rawHref = titleMatch[1].replace(/&amp;/g, '&');
    const uddg = rawHref.match(/[?&]uddg=([^&]+)/);
    if (uddg) {
      try {
        rawHref = decodeURIComponent(uddg[1]);
      } catch {
        // keep rawHref
      }
    }
    const title = stripTags(titleMatch[2]);
    const snipMatch = block.match(/class="result__snippet"[^>]*>([\s\S]*?)<\/a>/i) ||
      block.match(/class="result__snippet"[^>]*>([\s\S]*?)<\/div>/i);
    const snippet = snipMatch ? stripTags(snipMatch[1]) : '';
    if (title && rawHref.startsWith('http')) {
      results.push({ title, url: rawHref, snippet });
    }
  }
  return results;
}

function decodeXml(s: string): string {
  return s
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .trim();
}

function stripTags(s: string): string {
  return s
    .replace(/<[^>]+>/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#x27;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/\s+/g, ' ')
    .trim();
}
