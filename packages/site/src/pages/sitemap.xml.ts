import type { APIRoute } from 'astro';

const pages = import.meta.glob('./**/*.astro');

const path = (file: string): string =>
  `/${file
    .replace(/^\.\//, '')
    .replace(/\.astro$/, '')
    .replace(/(^|\/)index$/, '$1')}${file.endsWith('index.astro') ? '' : '/'}`;

const escape = (text: string): string =>
  text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

export const GET: APIRoute = ({ site }) => {
  const urls = Object.keys(pages)
    .map((file) => new URL(path(file), site).href)
    .toSorted()
    .map((href) => `  <url><loc>${escape(href)}</loc></url>`);
  const xml = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...urls,
    '</urlset>',
    '',
  ].join('\n');
  return new Response(xml, {
    headers: { 'Content-Type': 'application/xml; charset=utf-8' },
  });
};
