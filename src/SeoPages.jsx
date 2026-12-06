import { useEffect, useState } from 'react';

const API = import.meta.env.VITE_STORE_ADMIN_API || 'https://importacionesebc.store/storeadmin/api';
const ORIGIN = 'https://importacionesebc.store';

function slugify(value) {
  return String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'producto';
}

export function productPath(product) { return `/productos/${slugify(product.name)}--${product.id}/`; }
export function categoryPath(category) { return `/categorias/${slugify(category.name)}--${category.id}/`; }

function setPageMetadata({ title, description, canonical, image, noindex = false }) {
  document.title = title;
  const ensureMeta = (attribute, value, content) => {
    let node = document.head.querySelector(`meta[${attribute}="${value}"]`);
    if (!node) { node = document.createElement('meta'); node.setAttribute(attribute, value); document.head.append(node); }
    node.content = content;
  };
  ensureMeta('name', 'robots', noindex ? 'noindex,follow' : 'index,follow');
  ensureMeta('name', 'description', description);
  ensureMeta('property', 'og:title', title);
  ensureMeta('property', 'og:description', description);
  ensureMeta('property', 'og:url', canonical);
  ensureMeta('property', 'og:image', image || `${ORIGIN}/logo.webp`);
  let link = document.head.querySelector('link[rel="canonical"]');
  if (!link) { link = document.createElement('link'); link.rel = 'canonical'; document.head.append(link); }
  link.href = canonical;
}

function useCatalog() {
  const [catalog, setCatalog] = useState(null);
  useEffect(() => {
    let active = true;
    fetch(`${API}/public/catalog`).then(response => {
      if (!response.ok) throw new Error('No fue posible cargar el catálogo.');
      return response.json();
    }).then(data => { if (active) setCatalog(data); }).catch(() => { if (active) setCatalog({ error: true }); });
    return () => { active = false; };
  }, []);
  return catalog;
}

function imageUrl(value) {
  if (!value) return '/logo.webp';
  try { return new URL(value, window.location.origin).href; } catch { return '/logo.webp'; }
}

function SeoPageShell({ children }) {
  return <div className="seo-page">
    <header className="seo-page-header"><a href="/" aria-label="Importaciones EBC, inicio"><img src="/logo.webp" alt="Importaciones EBC" /><span>Importaciones EBC</span></a><a href="/">Volver al catálogo</a></header>
    {children}
    <footer className="seo-page-footer">Importaciones EBC · Pedidos y atención por WhatsApp</footer>
  </div>;
}

function NotFoundPage() {
  useEffect(() => setPageMetadata({ title: 'Página no encontrada | Importaciones EBC', description: 'No encontramos esta página. Explora el catálogo de Importaciones EBC.', canonical: `${ORIGIN}${window.location.pathname}`, noindex: true }), []);
  return <SeoPageShell><main className="seo-not-found"><h1>No encontramos esta página</h1><p>Puede que el enlace haya cambiado o que el producto ya no esté disponible.</p><a href="/">Explorar el catálogo</a></main></SeoPageShell>;
}

function ProductPage({ id }) {
  const catalog = useCatalog();
  const product = catalog?.products?.find(item => item.id === id && item.active && item.available && item.visibleInStore);
  const category = catalog?.categories?.find(item => item.id === product?.categoryId);
  const canonical = product ? `${ORIGIN}${productPath(product)}` : `${ORIGIN}${window.location.pathname}`;
  useEffect(() => {
    if (!product) return;
    const description = String(product.description || `${product.name}${product.brand ? ` de ${product.brand}` : ''}. Producto disponible en Importaciones EBC con atención personalizada por WhatsApp.`).replace(/\s+/g, ' ').trim().slice(0, 300);
    setPageMetadata({ title: `${product.name} | Importaciones EBC`, description, canonical, image: imageUrl(product.imageUrl) });
  }, [product, canonical]);
  if (catalog?.error || (catalog && !product)) return <NotFoundPage />;
  if (!product) return <SeoPageShell><main className="seo-product-page"><p role="status">Cargando producto…</p></main></SeoPageShell>;
  const description = String(product.description || '').replace(/<[^>]*>/g, '').trim();
  const phone = catalog.settings?.whatsappNumber || '573178335720';
  const message = encodeURIComponent(`Hola, Importaciones EBC. Quiero consultar por ${product.name}.`);
  return <SeoPageShell><main className="seo-product-page">
    <nav aria-label="Ruta de navegación"><a href="/">Inicio</a>{category && <> / <a href={categoryPath(category)}>{category.name}</a></>} / {product.name}</nav>
    <article className="seo-product-card"><div className="seo-product-image">{product.imageUrl && <img src={imageUrl(product.imageUrl)} alt={product.name} fetchPriority="high" />}</div><div>
      {product.brand && <p className="seo-product-brand">{product.brand}</p>}<h1>{product.name}</h1>{description && <p>{description}</p>}
      <p className="seo-product-price">{new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 }).format(Number(product.price) || 0)}</p>
      <p>{product.trackInventory && Number(product.stock) <= 0 ? 'Agotado' : 'Consulta disponibilidad y entrega con nuestro equipo.'}</p>
      <a className="seo-product-cta" href={`https://wa.me/${phone}?text=${message}`} target="_blank" rel="noopener noreferrer">Consultar por WhatsApp</a>
    </div></article>
  </main></SeoPageShell>;
}

function CategoryPage({ id }) {
  const catalog = useCatalog();
  const category = catalog?.categories?.find(item => item.id === id && item.active);
  const products = catalog?.products?.filter(item => item.categoryId === id && item.active && item.available && item.visibleInStore) || [];
  const canonical = category ? `${ORIGIN}${categoryPath(category)}` : `${ORIGIN}${window.location.pathname}`;
  useEffect(() => { if (category) setPageMetadata({ title: `${category.name} | Importaciones EBC`, description: category.description || `Explora productos de ${category.name} en Importaciones EBC. Consulta disponibilidad y coordina tu pedido por WhatsApp.`, canonical, image: imageUrl(category.imageUrl) }); }, [category, canonical]);
  if (catalog?.error || (catalog && !category)) return <NotFoundPage />;
  if (!category) return <SeoPageShell><main className="seo-product-page"><p role="status">Cargando categoría…</p></main></SeoPageShell>;
  return <SeoPageShell><main className="seo-category-page"><nav aria-label="Ruta de navegación"><a href="/">Inicio</a> / {category.name}</nav><h1>{category.name}</h1>{category.description && <p>{category.description}</p>}<div className="seo-category-grid">{products.map(product => <a href={productPath(product)} key={product.id}><img src={imageUrl(product.imageUrl)} alt={product.name} loading="lazy" decoding="async" /><strong>{product.name}</strong><span>{new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 }).format(Number(product.price) || 0)}</span></a>)}</div></main></SeoPageShell>;
}

export default function SeoRoute({ pathname }) {
  const productMatch = pathname.match(/^\/productos\/[^/]*--([0-9a-f-]{36})\/?$/i);
  const categoryMatch = pathname.match(/^\/categorias\/[^/]*--([0-9a-f-]{36})\/?$/i);
  if (productMatch) return <ProductPage id={productMatch[1]} />;
  if (categoryMatch) return <CategoryPage id={categoryMatch[1]} />;
  return <NotFoundPage />;
}
