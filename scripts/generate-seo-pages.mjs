import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';

const origin = 'https://importacionesebc.store';
const catalogUrl = process.env.SEO_CATALOG_URL || `${origin}/storeadmin/api/public/catalog`;
const dist = join(process.cwd(), 'dist');
const sourceHtml = await readFile(join(dist, 'index.html'), 'utf8');
const response = await fetch(catalogUrl, { headers: { accept: 'application/json' } });
if (!response.ok) throw new Error(`No se pudo obtener el catálogo público para las páginas SEO (${response.status}).`);
const catalog = await response.json();

const esc = value => String(value ?? '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
const xmlEsc = value => String(value ?? '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' })[char]);
const slugify = value => String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'producto';
const productPath = product => `/productos/${slugify(product.name)}--${product.id}/`;
const categoryPath = category => `/categorias/${slugify(category.name)}--${category.id}/`;
const publicProducts = (catalog.products || []).filter(product => product.active && product.available && product.visibleInStore);
const publicCategories = (catalog.categories || []).filter(category => category.active && publicProducts.some(product => product.categoryId === category.id));
const absoluteImage = value => {
  if (!value) return `${origin}/logo.webp`;
  try { return new URL(value, origin).href; } catch { return `${origin}/logo.webp`; }
};
const cleanDescription = value => String(value || '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
const homepageTitle = 'Importaciones EBC | De Estados Unidos para ti';
const homepageDescription = 'Productos de Estados Unidos en Importaciones EBC. Consulta disponibilidad y coordina tu pedido por WhatsApp.';

function setMeta(html, { title, description, canonical, image, type = 'website', jsonLd = null, robots = 'index,follow' }) {
  const replacements = [
    [/<title>[\s\S]*?<\/title>/i, `<title>${esc(title)}</title>`],
    [/\s*<meta name="description"[^>]*\/?\s*>/i, ''],
    [/\s*<link rel="canonical"[^>]*\/?\s*>/i, ''],
    [/\s*<meta property="og:type"[^>]*\/?\s*>/i, ''],
    [/\s*<meta property="og:site_name"[^>]*\/?\s*>/i, ''],
    [/\s*<meta property="og:title"[^>]*\/?\s*>/i, ''],
    [/\s*<meta property="og:description"[^>]*\/?\s*>/i, ''],
    [/\s*<meta property="og:url"[^>]*\/?\s*>/i, ''],
    [/\s*<meta property="og:image"[^>]*\/?\s*>/i, ''],
    [/\s*<meta property="og:image:alt"[^>]*\/?\s*>/i, ''],
    [/\s*<meta name="twitter:card"[^>]*\/?\s*>/i, ''],
    [/\s*<meta name="twitter:title"[^>]*\/?\s*>/i, ''],
    [/\s*<meta name="twitter:description"[^>]*\/?\s*>/i, ''],
    [/\s*<meta name="twitter:image"[^>]*\/?\s*>/i, ''],
    [/\s*<meta name="robots"[^>]*\/?\s*>/i, ''],
    [/\s*<script type="application\/ld\+json">[\s\S]*?<\/script>/gi, '']
  ];
  for (const [pattern, replacement] of replacements) html = html.replace(pattern, replacement);
  const headTags = [
    `<meta name="description" content="${esc(description)}" />`,
    `<link rel="canonical" href="${esc(canonical)}" />`,
    `<meta name="robots" content="${esc(robots)}" />`,
    `<meta property="og:type" content="${esc(type)}" />`,
    '<meta property="og:site_name" content="Importaciones EBC" />',
    `<meta property="og:title" content="${esc(title)}" />`,
    `<meta property="og:description" content="${esc(description)}" />`,
    `<meta property="og:url" content="${esc(canonical)}" />`,
    `<meta property="og:image" content="${esc(image || `${origin}/logo.webp`)}" />`,
    `<meta property="og:image:alt" content="${esc(title)}" />`,
    '<meta name="twitter:card" content="summary_large_image" />',
    `<meta name="twitter:title" content="${esc(title)}" />`,
    `<meta name="twitter:description" content="${esc(description)}" />`,
    `<meta name="twitter:image" content="${esc(image || `${origin}/logo.webp`)}" />`,
    jsonLd ? `<script type="application/ld+json">${JSON.stringify(jsonLd).replace(/</g, '\\u003c')}</script>` : ''
  ].filter(Boolean).join('\n    ');
  return html.replace('</head>', `    ${headTags}\n  </head>`);
}

function renderStaticShell(content, meta) {
  return setMeta(sourceHtml.replace('<div id="root"></div>', `<div id="root">${content}</div>`), meta);
}

function renderProduct(product) {
  const category = catalog.categories?.find(item => item.id === product.categoryId);
  const description = cleanDescription(product.description) || `Consulta con Importaciones EBC los detalles confirmados, disponibilidad y precio final de ${product.name}.`;
  const canonical = `${origin}${productPath(product)}`;
  const image = absoluteImage(product.imageUrl);
  const availability = product.trackInventory && Number(product.stock) <= 0 ? 'https://schema.org/OutOfStock' : 'https://schema.org/InStock';
  const jsonLd = {
    '@context': 'https://schema.org', '@type': 'Product', name: product.name,
    ...(product.brand ? { brand: { '@type': 'Brand', name: product.brand } } : {}),
    ...(product.sku ? { sku: product.sku } : {}), image: [image], description,
    ...(category ? { category: category.name } : {}),
    ...(Number(product.price) > 0 ? { offers: { '@type': 'Offer', url: canonical, priceCurrency: 'COP', price: String(Math.round(Number(product.price))), availability, itemCondition: 'https://schema.org/NewCondition' } } : {})
  };
  const availabilityMessage = availability.endsWith('OutOfStock')
    ? 'Este producto está agotado. Escríbenos por WhatsApp para consultar alternativas.'
    : 'Confirma disponibilidad y detalles de entrega con nuestro equipo por WhatsApp.';
  const content = `<header class="seo-page-header"><a href="/" aria-label="Importaciones EBC, inicio"><img src="/logo.webp" alt="Importaciones EBC"/><span>Importaciones EBC</span></a><a href="/">Volver al catálogo</a></header><main class="seo-product-page"><nav aria-label="Ruta de navegación"><a href="/">Inicio</a>${category ? ` / <a href="${categoryPath(category)}">${esc(category.name)}</a>` : ''} / ${esc(product.name)}</nav><article class="seo-product-card"><div class="seo-product-image"><img src="${esc(image)}" alt="${esc(product.name)}" fetchpriority="high"/></div><div>${product.brand ? `<p class="seo-product-brand">${esc(product.brand)}</p>` : ''}<h1>${esc(product.name)}</h1><section class="seo-product-description" aria-label="Descripción del producto"><h2>Descripción</h2><p>${esc(description)}</p></section><p class="seo-product-price">${Number(product.price) <= 0 ? 'Consultar precio' : new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 }).format(Number(product.price))}</p><p class="seo-product-help">${esc(availabilityMessage)}</p><a class="seo-product-cta" href="https://wa.me/${esc(catalog.settings?.whatsappNumber || '573178335720')}?text=${encodeURIComponent(String(product.priceInquiryMessage || publicCategories.find(category => category.id === product.categoryId)?.priceInquiryMessage || 'Hola, quiero consultar el precio y la disponibilidad de {productName}. Gracias.').replaceAll('{productName}', product.name || '').replaceAll('{storeName}', catalog.settings?.storeName || 'Importaciones EBC'))}" target="_blank" rel="noopener noreferrer">${Number(product.price) <= 0 ? '◉ Consultar precio por WhatsApp' : 'Consultar por WhatsApp'}</a></div></article></main><footer class="seo-page-footer">Importaciones EBC · Pedidos y atención por WhatsApp</footer>`;
  return renderStaticShell(content, { title: `${product.name} | Importaciones EBC`, description, canonical, image, type: 'product', jsonLd });
}

function renderCategory(category) {
  const products = publicProducts.filter(product => product.categoryId === category.id);
  const description = cleanDescription(category.description) || `Explora productos de ${category.name} en Importaciones EBC. Consulta disponibilidad y coordina tu pedido por WhatsApp.`;
  const canonical = `${origin}${categoryPath(category)}`;
  const content = `<header class="seo-page-header"><a href="/" aria-label="Importaciones EBC, inicio"><img src="/logo.webp" alt="Importaciones EBC"/><span>Importaciones EBC</span></a><a href="/">Volver al catálogo</a></header><main class="seo-category-page"><nav aria-label="Ruta de navegación"><a href="/">Inicio</a> / ${esc(category.name)}</nav><h1>${esc(category.name)}</h1>${cleanDescription(category.description) ? `<p>${esc(cleanDescription(category.description))}</p>` : ''}<div class="seo-category-grid">${products.map(product => `<a href="${productPath(product)}"><img src="${esc(absoluteImage(product.imageUrl))}" alt="${esc(product.name)}" loading="lazy" decoding="async"/><strong>${esc(product.name)}</strong><span>${Number(product.price) <= 0 ? 'Consultar precio' : new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 }).format(Number(product.price))}</span></a>`).join('')}</div></main><footer class="seo-page-footer">Importaciones EBC · Pedidos y atención por WhatsApp</footer>`;
  return renderStaticShell(content, { title: `${category.name} | Importaciones EBC`, description, canonical, image: absoluteImage(category.imageUrl) });
}

const homeLinks = [...publicCategories.map(category => `<li><a href="${categoryPath(category)}">${esc(category.name)}</a></li>`).join(''), ...publicProducts.map(product => `<li><a href="${productPath(product)}">${esc(product.name)}</a></li>`).join('')].join('');
const homeContent = `<header class="seo-page-header"><a href="/" aria-label="Importaciones EBC, inicio"><img src="/logo.webp" alt="Importaciones EBC"/><span>Importaciones EBC</span></a><a href="/">Catálogo</a></header><main class="seo-home-content"><h1>De Estados Unidos para ti</h1><p>${esc(catalog.settings?.heroDescription || homepageDescription)}</p><p>Disponibilidad, tiempos y cobertura de envío, medios de pago, cambios/devoluciones y privacidad están sujetos a confirmación del vendedor. <a href="https://wa.me/${esc(catalog.settings?.whatsappNumber || '573178335720')}?text=${encodeURIComponent('Hola, quisiera más información sobre disponibilidad, tiempos y cobertura de envío, medios de pago, cambios/devoluciones y privacidad. Gracias.')}">Solicita más información por WhatsApp</a>.</p><h2>Explora el catálogo de Importaciones EBC</h2><ul>${homeLinks}</ul></main><footer class="seo-page-footer">Importaciones EBC · Pedidos y atención por WhatsApp</footer>`;
const homepageSchema = {
  '@context': 'https://schema.org',
  '@graph': [
    { '@type': 'Organization', '@id': `${origin}/#organization`, name: 'Importaciones EBC', url: `${origin}/`, logo: absoluteImage(catalog.settings?.logoUrl) },
    { '@type': 'WebSite', '@id': `${origin}/#website`, name: 'Importaciones EBC', url: `${origin}/`, inLanguage: 'es-CO', publisher: { '@id': `${origin}/#organization` } }
  ]
};
const homeHtml = renderStaticShell(homeContent, { title: homepageTitle, description: homepageDescription, canonical: `${origin}/`, image: absoluteImage(catalog.settings?.logoUrl), jsonLd: homepageSchema });
await writeFile(join(dist, 'index.html'), homeHtml);

for (const product of publicProducts) {
  const pagePath = join(dist, productPath(product).slice(1), 'index.html');
  await mkdir(dirname(pagePath), { recursive: true });
  await writeFile(pagePath, renderProduct(product));
}
for (const category of publicCategories) {
  const pagePath = join(dist, categoryPath(category).slice(1), 'index.html');
  await mkdir(dirname(pagePath), { recursive: true });
  await writeFile(pagePath, renderCategory(category));
}

const sitemapEntries = [{ loc: `${origin}/`, lastmod: new Date().toISOString().slice(0, 10) },
  ...publicCategories.map(category => ({ loc: `${origin}${categoryPath(category)}`, lastmod: category.updatedAt })),
  ...publicProducts.map(product => ({ loc: `${origin}${productPath(product)}`, lastmod: product.updatedAt }))];
const sitemap = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${sitemapEntries.map(entry => `  <url><loc>${xmlEsc(entry.loc)}</loc>${entry.lastmod ? `<lastmod>${xmlEsc(new Date(entry.lastmod).toISOString().slice(0, 10))}</lastmod>` : ''}</url>`).join('\n')}\n</urlset>\n`;
await writeFile(join(dist, 'sitemap.xml'), sitemap);
const notFound = renderStaticShell('<main class="seo-not-found"><h1>No encontramos esta página</h1><p>Puede que el enlace haya cambiado o que el producto ya no esté disponible.</p><a href="/">Explorar el catálogo</a></main>', { title: 'Página no encontrada | Importaciones EBC', description: 'No encontramos esta página. Explora el catálogo de Importaciones EBC.', canonical: `${origin}/404.html`, robots: 'noindex,follow' });
await writeFile(join(dist, '404.html'), notFound);
console.log(`Páginas SEO generadas: ${publicProducts.length} productos, ${publicCategories.length} categorías; ${sitemapEntries.length} URLs en sitemap.`);
