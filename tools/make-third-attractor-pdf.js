#!/usr/bin/env node
// Render "Still In Search of the Third Attractor?", the essay on Substack,
// as pdf/still-in-search-of-the-third-attractor.pdf: the file its PDF button
// on the main page and in the library opens. Set as the other papers' PDFs
// are (their sites' tools/make-pdf.js): A4, the site's typefaces, the title
// on a page of its own, the footnotes as endnotes.
//
// The essay is read from tools/third-attractor.json (from Substack's
// api/v1/posts/<slug>), its picture from tools/third-attractor-figure.jpg.
// Usage (from the repository root): node tools/make-third-attractor-pdf.js
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const ROOT = path.resolve(__dirname, '..');
const OUT = path.join(ROOT, 'pdf', 'still-in-search-of-the-third-attractor.pdf');
const ACCENT = '#d9352b';

const CSS = `
  @font-face { font-family: 'ET Bembo'; src: url('fonts/ETBembo-RomanOSF.woff2') format('woff2'); font-weight: 400; font-style: normal; }
  @font-face { font-family: 'ET Bembo'; src: url('fonts/ETBembo-SemiBoldOSF.woff2') format('woff2'); font-weight: 600; font-style: normal; }
  @font-face { font-family: 'ET Bembo'; src: url('fonts/et-book-bold-line-figures.woff') format('woff'); font-weight: 700; font-style: normal; }
  @font-face { font-family: 'ET Bembo'; src: url('fonts/ETBembo-DisplayItalic.woff2') format('woff2'); font-weight: 400; font-style: italic; }
  @page {
    size: A4;
    margin: 24mm 24mm 22mm;
    @bottom-left { content: 'the civilisational papers'; font-family: 'IBM Plex Sans', sans-serif; font-size: 8pt; color: ${ACCENT}; vertical-align: middle; }
    @bottom-right { content: counter(page); font-family: 'IBM Plex Sans', sans-serif; font-size: 8pt; color: #777; vertical-align: middle; }
  }
  @page :first {
    @top-right { content: 'The\\A Civilisational\\A Papers'; white-space: pre; font-family: 'IBM Plex Sans', sans-serif; font-weight: 500; font-size: 10pt; line-height: 1.15; letter-spacing: 0.06em; text-transform: uppercase; text-align: right; vertical-align: bottom; padding-bottom: 2mm; color: #000; }
  }
  html { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  body { margin: 0; font-family: 'ET Bembo', Georgia, serif; font-size: 13.5pt; line-height: 1.42; color: #000; }
  a { color: ${ACCENT}; text-decoration: none; }
  .title-page { padding-top: 80mm; break-after: page; }
  .author { margin: 0 0 18pt; font-family: 'IBM Plex Sans', sans-serif; font-size: 10pt; color: #8c8c8c; }
  h1 { margin: 0 0 14pt; font-family: 'Inter', sans-serif; font-weight: 700; letter-spacing: -0.02em; font-size: 29pt; line-height: 1.08; }
  .subtitle { margin: 0; font-weight: 600; font-size: 14.5pt; line-height: 1.3; }
  .published { margin: 22pt 0 0; font-family: 'IBM Plex Sans', sans-serif; font-size: 9pt; color: #8c8c8c; }
  .published a { color: inherit; }
  h2 { margin: 28pt 0 9pt; font-size: 20pt; font-weight: 600; line-height: 1.2; break-after: avoid; }
  .body > h2:first-child { margin-top: 0; }
  p { margin: 0 0 9pt; orphans: 3; widows: 3; }
  ol, ul { margin: 6pt 0 10pt; padding-left: 1.4em; }
  li { margin: 0 0 4pt; }
  li p { margin: 0; }
  blockquote { margin: 12pt 0 12pt 1.2em; padding-left: 0.9em; border-left: 0.75pt solid #999; }
  blockquote p { font-size: 0.9em; line-height: 1.35; }
  figure { margin: 14pt 0; break-inside: avoid; }
  figure img { display: block; width: 100%; height: auto; }
  sup.note-ref { font-family: 'IBM Plex Sans', sans-serif; font-size: 0.55em; line-height: 0; color: ${ACCENT}; }
  .endnotes { break-before: page; }
  .endnotes ol { margin: 0; padding-left: 1.6em; font-size: 10.5pt; line-height: 1.4; }
  .endnotes li { margin: 0 0 6pt; }
  .endnotes li p { margin: 0 0 4pt; }
`;

(async () => {
  const post = JSON.parse(fs.readFileSync(path.join(__dirname, 'third-attractor.json'), 'utf8'));
  const browser = await chromium.launch();
  const page = await browser.newPage();
  // opened from a file, so the page may load the fonts and picture from disk
  await page.goto('file://' + path.join(ROOT, 'index.html'), { waitUntil: 'domcontentloaded' });
  await page.route(/^https?:\/\/(?!fonts\.(googleapis|gstatic)\.com)/, (r) => r.abort());
  // the essay, less Substack's furniture: its picture as a plain figure, its
  // footnotes numbered in the text and gathered at the end
  const body = await page.evaluate((html) => {
    const d = document.createElement('div');
    d.innerHTML = html;
    d.querySelectorAll('.captioned-image-container').forEach((c) => {
      const cap = c.querySelector('figcaption');
      c.outerHTML = '<figure><img src="tools/third-attractor-figure.jpg" alt="">' + (cap ? cap.outerHTML : '') + '</figure>';
    });
    const notes = [];
    d.querySelectorAll('.footnote').forEach((f) => {
      const c = f.querySelector('.footnote-content');
      notes.push(c ? c.innerHTML : '');
      f.remove();
    });
    d.querySelectorAll('a.footnote-anchor').forEach((a) => {
      const s = document.createElement('sup');
      s.className = 'note-ref';
      s.textContent = a.textContent.trim();
      a.replaceWith(s);
    });
    d.querySelectorAll('[style]').forEach((n) => n.removeAttribute('style'));
    d.querySelectorAll('[data-component-name], [data-attrs]').forEach((n) => {
      n.removeAttribute('data-component-name');
      n.removeAttribute('data-attrs');
    });
    return d.innerHTML + (notes.length ? '<section class="endnotes"><h2>Notes</h2><ol>' + notes.map((h) => '<li>' + h + '</li>').join('') + '</ol></section>' : '');
  }, post.body_html);
  const date = new Date(post.post_date).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
  const doc = '<!doctype html><html><head><meta charset="utf-8"><base href="file://' + ROOT + '/">' +
    '<title>' + post.title + '</title>' +
    '<link href="https://fonts.googleapis.com/css2?family=IBM+Plex+Sans:wght@400;500;600&family=Inter:wght@700&display=swap" rel="stylesheet">' +
    '<style>' + CSS + '</style></head><body>' +
    '<div class="title-page"><p class="author">Max Ramsahoye</p><h1>' + post.title + '</h1>' +
    '<p class="subtitle">' + post.subtitle.trim() + '</p>' +
    '<p class="published">First published in <a href="' + post.canonical_url + '">Global Maxima</a>, ' + date + '</p></div>' +
    '<div class="body">' + body + '</div></body></html>';
  await page.setContent(doc, { waitUntil: 'load', timeout: 20000 }).catch(() => page.setContent(doc, { waitUntil: 'domcontentloaded' }));
  await page.evaluate(() => Promise.all(['400 8pt "IBM Plex Sans"', '500 10pt "IBM Plex Sans"', '700 29pt "Inter"'].map((f) => document.fonts.load(f))).then(() => document.fonts.ready));
  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  await page.pdf({ path: OUT, format: 'A4', preferCSSPageSize: true, printBackground: true });
  await browser.close();
  console.log('Wrote ' + path.relative(ROOT, OUT));
})().catch((e) => { console.error(e); process.exit(1); });
