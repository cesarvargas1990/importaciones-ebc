import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import SeoRoute, { productPath } from './SeoPages.jsx';
import { DEFAULT_INSTAGRAM_URL } from './config.js';
import { persistCart, readCart } from './cart-storage.js';

const AdminApp = lazy(() => import('./Admin.jsx'));
const API = import.meta.env.VITE_STORE_ADMIN_API || 'https://importacionesebc.store/storeadmin/api';
const STORE = import.meta.env.VITE_STORE_ID || 'importaciones-ebc';
const SalesPOS = lazy(() => import('./pos/SalesPOS.jsx'));
const INVENTORY_MOCK = import.meta.env.VITE_INVENTORY_MOCK === '1';
const fallback = { brands: [], categories: [], products: [], featuredProducts: [], settings: { storeName: 'Importaciones EBC', instagramUrl: DEFAULT_INSTAGRAM_URL, logoUrl: '/logo.webp', heroImageUrl: '/hero.webp', heroMobileImageUrl: '/hero.webp', topbarText: 'Envíos a toda Colombia · Atención personalizada por WhatsApp', heroEyebrow: 'Importaciones EBC · USA → Colombia', heroTitle: 'De Estados Unidos para ti.', heroDescription: 'Encuentra productos seleccionados, arma tu pedido y déjanos coordinar contigo por WhatsApp.', whatsappNumber: '573189330624', whatsappMessage: 'Hola, Importaciones EBC. Quiero solicitar este pedido y confirmar disponibilidad, envío y forma de pago:', whatsappGreeting: 'Hola, Importaciones EBC. Quiero conocer sus productos y recibir asesoría, por favor.', shippingNotice: 'Precios de referencia. Confirma disponibilidad, envío y valor final directamente con nuestro equipo.', purchaseInstructions: 'Disponibilidad, tiempos y cobertura de envío, medios de pago, cambios/devoluciones y privacidad están sujetos a confirmación. Solicita más información al vendedor por WhatsApp.' } };
const optimizedAssetMap = { '/category-belleza.png': '/category-belleza.webp', '/category-hogar.png': '/category-hogar.webp', '/category-moda.png': '/category-moda.webp', '/category-tecnologia.png': '/category-tecnologia.webp', '/logo.png': '/logo.webp', '/hero.png': '/hero.webp' };
const brandCategories = new Set(['Ariana Grande', 'Bath and Body Works', 'EOS', 'iPhone', 'Kiko Milano', 'sol de janeiro', 'Vaseline', 'Victoria Secret - PINK']);
const brandAliases = { iPhone: 'Apple' };
const brandImageOverrides = { Apple: '/brand-apple.svg' };
const brandLogoOverrides = {
  'Victoria Secret - PINK': 'victoriassecret.com',
  'Bath and Body Works': 'bathandbodyworks.com',
  Vaseline: 'vaseline.com',
  Elizavecca: 'elizavecca.com',
  'Tree Hut': 'treehutshea.com',
  'Ariana Grande': 'arianagrande.com',
  Truly: 'trulybeauty.com',
  EOS: 'eosproducts.com',
  'Kiko Milano': 'kikocosmetics.com',
  'Vagiisl': 'vagisil.com',
  'The Ordinary': 'theordinary.com',
  'Stop Chafe': 'stopchafe.com',
  'Sol de Janeiro': 'soldejaneiro.com',
  Centrum: 'centrum.com'
};
const brandLogoUrl = brand => `https://www.google.com/s2/favicons?domain=${brandLogoOverrides[brand]}&sz=128`;
Object.keys(brandLogoOverrides).forEach(brand => { brandImageOverrides[brand] = brandLogoUrl(brand); });
function publicHttpUrl(value) {
  try {
    const url = new URL(String(value || ''));
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.href : '';
  } catch {
    return '';
  }
}

function InstagramIcon() {
  return <svg className="footer-icon instagram-icon" viewBox="0 0 24 24" aria-hidden="true"><defs><linearGradient id="instagram-gradient" x1="0" y1="1" x2="1" y2="0"><stop offset="0%" stopColor="#FFD521" /><stop offset="48%" stopColor="#FF3A44" /><stop offset="100%" stopColor="#B52BCA" /></linearGradient></defs><rect x="3" y="3" width="18" height="18" rx="5" fill="none" stroke="url(#instagram-gradient)" strokeWidth="2" /><circle cx="12" cy="12" r="4" fill="none" stroke="url(#instagram-gradient)" strokeWidth="2" /><circle cx="17.6" cy="6.7" r="1.2" fill="#FF3A44" /></svg>;
}

function googleMapsUrl(value) {
  if (!value) return '';
  try {
    const url = new URL(value);
    const host = url.hostname.toLowerCase();
    const isGoogleMaps = host === 'maps.app.goo.gl' || host === 'goo.gl' || host === 'maps.google.com' || host.endsWith('.google.com') || /^www\.google\.[a-z.]+$/.test(host);
    return ['https:', 'http:'].includes(url.protocol) && isGoogleMaps ? url.toString() : '';
  } catch { return ''; }
}

function LocationIcon() {
  return <svg className="footer-icon location-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0Z" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" /><circle cx="12" cy="10" r="2.5" fill="none" stroke="currentColor" strokeWidth="2" /></svg>;
}
function productBrand(product, categories) { const category = categories.find(item => item.id === product.categoryId); return String(product.brand || brandAliases[category?.name] || (brandCategories.has(category?.name) ? category.name : '')).trim(); }
// Píxeles por segundo de cada opción del panel de administración. 0 deja la cuadrícula fija.
const BRAND_CAROUSEL_SPEEDS = { off: 0, slow: 35, normal: 55, fast: 85 };
// Desplaza las marcas en bucle. Usa el scroll nativo para que también se pueda deslizar a mano.
function useAutoScroll(ref, itemCount, speed) {
  useEffect(() => {
    const track = ref.current;
    if (!track || !speed || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;
    track.classList.add('is-moving');
    let position = track.scrollLeft, previous = null, frame = 0, resumeAt = 0, hovered = false, touching = false;
    const step = time => {
      const elapsed = previous === null ? 0 : Math.min(time - previous, 100);
      previous = time;
      const first = track.children[0], clone = track.children[itemCount];
      track.classList.remove('is-static');
      const loop = clone.offsetLeft - first.offsetLeft;
      // Si todas las marcas caben en pantalla no hay nada que desplazar.
      track.classList.toggle('is-static', loop <= track.clientWidth);
      if (Math.abs(track.scrollLeft - position) > 2) { position = track.scrollLeft; resumeAt = time + 1500; }
      if (loop > track.clientWidth && !hovered && !touching && !track.querySelector(':focus-visible') && time >= resumeAt) {
        position = (position + speed * elapsed / 1000) % loop;
        track.scrollLeft = position;
      }
      frame = requestAnimationFrame(step);
    };
    const enter = event => { if (event.pointerType === 'mouse') hovered = true; };
    const leave = () => { hovered = false; };
    const touchStart = () => { touching = true; };
    const touchEnd = () => { touching = false; resumeAt = performance.now() + 1500; };
    const listeners = [['pointerenter', enter], ['pointerleave', leave], ['touchstart', touchStart], ['touchend', touchEnd], ['touchcancel', touchEnd]];
    listeners.forEach(([type, handler]) => track.addEventListener(type, handler, { passive: true }));
    frame = requestAnimationFrame(step);
    return () => {
      cancelAnimationFrame(frame);
      listeners.forEach(([type, handler]) => track.removeEventListener(type, handler));
      track.classList.remove('is-moving', 'is-static');
    };
  }, [ref, itemCount, speed]);
}
function BrandStrip({ brands, speed, onSelect }) {
  const trackRef = useRef(null);
  useAutoScroll(trackRef, brands.length, BRAND_CAROUSEL_SPEEDS[speed] ?? BRAND_CAROUSEL_SPEEDS.normal);
  if (!brands.length) return null;
  // La segunda copia solo sirve para que el bucle no tenga cortes.
  const card = (brand, isClone) => <button className={isClone ? 'brand-card brand-card-clone' : 'brand-card'} type="button" key={isClone ? `copy-${brand.name}` : brand.name} aria-hidden={isClone || undefined} tabIndex={isClone ? -1 : undefined} onClick={() => onSelect(brand.name)}>{brand.imageUrl ? <img className="brand-image" src={brand.imageUrl} alt={`Productos ${brand.name}`} /> : <span className="brand-monogram">{brand.name.slice(0, 2).toUpperCase()}</span>}<strong>{brand.name}</strong><small>{brand.count} productos</small></button>;
  return <section className="brand-section" aria-labelledby="brand-section-title"><div className="section-head"><div><p className="section-kicker">Marcas destacadas</p><h2 id="brand-section-title">Nuestras marcas</h2></div><button className="text-link" type="button" onClick={() => document.getElementById('productos')?.scrollIntoView({ behavior: 'smooth' })}>Ver todas las marcas →</button></div><div className="brand-grid" ref={trackRef}>{brands.map(brand => card(brand, false))}{brands.map(brand => card(brand, true))}</div></section>;
}
function CatalogFilters({ brands, categories, selectedBrands, selectedCategories, priceMax, priceLimit, onBrandChange, onCategoryChange, onPriceChange, onClear }) { const [open, setOpen] = useState(false); return <aside onClick={event => { if (open && event.target === event.currentTarget) setOpen(false); }} className={`catalog-sidebar ${open ? 'is-open' : ''}`} aria-label="Filtros del catálogo"><button className="mobile-filter-toggle" type="button" onClick={() => setOpen(value => !value)} aria-expanded={open}>Filtros <span>{open ? '−' : '+'}</span></button><div className="catalog-sidebar-content"><div className="filter-heading"><h3>Filtrar por</h3>{(selectedBrands.length || selectedCategories.length || priceMax < priceLimit) > 0 && <button type="button" onClick={onClear}>Limpiar</button>}</div><fieldset><legend>Marca</legend>{brands.map(brand => <label className="filter-option" key={brand.name}><input type="checkbox" checked={selectedBrands.includes(brand.name)} onChange={() => onBrandChange(brand.name)} /><span>{brand.name}</span><small>({brand.count})</small></label>)}</fieldset><fieldset><legend>Categoría</legend>{categories.map(category => <label className="filter-option" key={category.id}><input type="checkbox" checked={selectedCategories.includes(category.id)} onChange={() => onCategoryChange(category.id)} /><span>{category.name}</span></label>)}</fieldset><fieldset className="price-filter"><legend>Precio</legend><input type="range" min="0" max={priceLimit} step="1000" value={priceMax} onChange={event => onPriceChange(Number(event.target.value))} /><div className="price-range-values"><span>{money(0)}</span><span>{money(priceMax)}</span></div></fieldset></div></aside>; }
function assetUrl(value) { if (!value || value.startsWith('data:')) return value; const path = value.startsWith('http') ? new URL(value).pathname : value; if (optimizedAssetMap[path]) return optimizedAssetMap[path]; if (value.startsWith('http')) return value; return value.startsWith('/uploads/') ? new URL(value, new URL(API, window.location.origin)).toString() : value; }
const money = value => new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 }).format(value);
async function loadCatalog() { const controller = new AbortController(); const timeout = setTimeout(() => controller.abort(), 12000); try { const res = await fetch(`${API}/public/catalog`, { signal: controller.signal }); if (!res.ok) throw new Error(); const data = await res.json(); const products = (data.products || []).map(product => ({ ...product, imageUrl: assetUrl(product.imageUrl) })); const brands = (data.brands || []).map(brand => ({ ...brand, imageUrl: assetUrl(brand.imageUrl) })); const featuredProducts = (data.featuredProducts || products.filter(product => product.featured)).map(product => ({ ...product, imageUrl: assetUrl(product.imageUrl) })); const desktopHero = assetUrl(data.settings?.heroImageUrl || fallback.settings.heroImageUrl); const mobileHero = assetUrl(data.settings?.heroMobileImageUrl || data.settings?.heroImageUrl || fallback.settings.heroMobileImageUrl); if (typeof document !== 'undefined') document.documentElement.style.setProperty('--hero-mobile-image', `url(${mobileHero})`); return { ...data, settings: { ...fallback.settings, ...data.settings, logoUrl: assetUrl(data.settings?.logoUrl || fallback.settings.logoUrl), heroImageUrl: desktopHero, heroMobileImageUrl: mobileHero }, categories: (data.categories || []).map(category => ({ ...category, imageUrl: assetUrl(category.imageUrl) })), brands, products, featuredProducts }; } finally { clearTimeout(timeout); } }
function whatsappUrl(items, settings, reference) { const lines = items.map(item => `• ${item.name} x${item.quantity} — ${money(item.price * item.quantity)}`); const total = items.reduce((sum, item) => sum + item.price * item.quantity, 0); const message = settings.whatsappMessage || `Hola, ${settings.storeName}. Quiero solicitar este pedido:`; const text = `${message.replaceAll('{storeName}', settings.storeName || '')}\n\n${lines.join('\n')}\n\nTotal estimado: ${money(total)}${reference ? `\nReferencia del pedido: ${reference}` : ''}\n\nDisponibilidad, tiempos y cobertura de envío, medios de pago, cambios/devoluciones y privacidad están sujetos a confirmación. Por favor, solicito más información al vendedor.`; return `https://wa.me/${settings.whatsappNumber}?text=${encodeURIComponent(text)}`; }
function inventoryTracked(product) { return product.trackInventory === true; }
function effectiveLowStockThreshold(product, category) { const own = product.lowStockThreshold; const value = own === null || own === undefined || own === '' ? category?.lowStockThreshold : own; const threshold = Number(value); return Number.isInteger(threshold) && threshold > 0 ? Math.min(threshold, 999) : 0; }
function stockMessage(product, category) { if (!inventoryTracked(product) || product.stock === null || product.stock === undefined || product.stock === '' || !Number.isFinite(Number(product.stock))) return ''; const stock = Number(product.stock); if (stock <= 0) return 'Agotado'; const threshold = effectiveLowStockThreshold(product, category); return threshold > 0 && stock <= threshold ? (stock === 1 ? '¡Última unidad!' : `¡Últimas ${stock} unidades!`) : ''; }
function whatsappGreetingUrl(settings) { const message = (settings.whatsappGreeting || `Hola, ${settings.storeName}. Quiero conocer sus productos y recibir asesoría, por favor.`).replaceAll('{storeName}', settings.storeName || ''); return `https://wa.me/${settings.whatsappNumber}?text=${encodeURIComponent(message)}`; }
function productInquiryUrl(product, category, settings) { const template = String(product.priceInquiryMessage || category?.priceInquiryMessage || 'Hola, quiero consultar el precio y la disponibilidad de {productName}. Gracias.'); const message = template.replaceAll('{productName}', product.name || '').replaceAll('{storeName}', settings.storeName || 'Importaciones EBC'); return `https://wa.me/${settings.whatsappNumber}?text=${encodeURIComponent(message)}`; }
function normalizeSearch(value) { return String(value || '').toLocaleLowerCase('es-CO').normalize('NFD').replace(/[\u0300-\u036f]/g, ''); }
function sanitizeProductHtml(value) { return String(value || '').replace(/<\/?(script|style)[^>]*>/gi, '').replace(/<(\/)?(p|h3|ul|ol|li|strong|em|br)\b[^>]*>/gi, '<$1$2>'); }
function generatedDetails(product) { const short = String(product.description || '').replace(/<[^>]*>/g, '').trim(); if (short) return `<p>${short}</p><h3>Compra acompañada</h3><p>Confirma disponibilidad, envío y valor final con nuestro equipo por WhatsApp antes de completar tu pedido.</p>`; return `<p>Consulta con nuestro equipo los detalles confirmados, disponibilidad y precio final de ${product.name} antes de completar tu pedido.</p><h3>Atención por WhatsApp</h3><p>Te ayudamos a resolver tus dudas y coordinar la entrega en Colombia.</p>`; }
function ProductCard({ product, category, settings, onAdd }) { const availability = stockMessage(product, category); const soldOut = inventoryTracked(product) && Number(product.stock) <= 0; const inquire = Number(product.price) <= 0; return <article className="product"><a className="product-art product-art-button" href={productPath(product)} aria-label={`Ver detalles de ${product.name}`}>{product.imageUrl ? <img src={product.imageUrl} alt={product.name} loading="lazy" decoding="async" /> : <span className="product-emoji">{product.fallback || '🛍️'}</span>}{product.badge && <span>{product.badge}</span>}<small>Ver detalles</small></a><div className="product-body"><div className="product-category">{product.brand || brandAliases[category?.name] || category?.name}</div><h3><a className="product-title-link" href={productPath(product)}>{product.name}</a></h3>{product.description && <p className="product-description">{product.description}</p>}{availability && <p className="inventory-note" aria-live="polite">{availability}</p>}<div className="price">{inquire ? <strong>Consultar precio</strong> : <>{Number(product.previousPrice) > Number(product.price) && <del className="previous-price">{money(product.previousPrice)}</del>}<strong>{money(product.price)}</strong></>}</div>{inquire ? <a className="add price-inquiry" href={productInquiryUrl(product, category, settings)} target="_blank" rel="noopener noreferrer"><WhatsAppIcon /> Consultar precio</a> : <button className="add" disabled={soldOut} onClick={() => onAdd(product)}>{soldOut ? 'Agotado' : 'Agregar al carrito'}</button>}</div></article>; }
function ProductDetailLegacy({ product, category, onClose, onAdd }) { const details = sanitizeProductHtml(product.detailsHtml || generatedDetails(product, category)); return <div className="product-detail-backdrop" onClick={event => event.target === event.currentTarget && onClose()}><article className="product-detail"><button className="product-detail-close" type="button" onClick={onClose} aria-label="Cerrar detalles">×</button><div className="product-detail-media">{product.imageUrl ? <img src={product.imageUrl} alt={product.name} /> : <span>{product.fallback || '🛍️'}</span>}</div><div className="product-detail-content"><div className="product-category">{category?.name}</div><h2>{product.name}</h2><div className="product-detail-price">{Number(product.previousPrice) > Number(product.price) && <del className="previous-price">{money(product.previousPrice)}</del>}<strong>{money(product.price)}</strong></div><div className="product-detail-copy" dangerouslySetInnerHTML={{ __html: details }} />{availability && <p className="inventory-note">{availability}</p>}<button className="product-detail-add" type="button" disabled={soldOut} onClick={() => { onAdd(product); onClose(); }}>{soldOut ? 'Agotado' : 'Agregar al carrito'}</button></div></article></div>; }
function WhatsAppIcon() { return <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.5 3.5A11.9 11.9 0 0 0 12.05 0C5.48 0 .13 5.34.13 11.91c0 2.1.55 4.15 1.6 5.96L.03 24l6.27-1.64a11.88 11.88 0 0 0 5.75 1.47h.01c6.57 0 11.92-5.34 11.92-11.91 0-3.18-1.24-6.17-3.48-8.42Zm-8.45 18.3h-.01a9.9 9.9 0 0 1-5.05-1.38l-.36-.21-3.72.98.99-3.63-.23-.37a9.88 9.88 0 0 1-1.52-5.28C2.15 6.45 6.58 2.03 12.05 2.03c2.65 0 5.14 1.03 7.01 2.9a9.85 9.85 0 0 1 2.91 7.01c0 5.47-4.45 9.9-9.92 9.9Zm5.43-7.42c-.3-.15-1.78-.88-2.05-.98-.27-.1-.47-.15-.67.15-.2.3-.77.98-.94 1.18-.17.2-.35.22-.65.07-.3-.15-1.25-.46-2.38-1.47-.88-.79-1.47-1.77-1.64-2.07-.17-.3-.02-.46.13-.61.13-.13.3-.35.45-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.02-.52-.07-.15-.67-1.62-.92-2.22-.24-.58-.48-.5-.67-.51h-.57c-.2 0-.52.07-.79.37-.27.3-1.04 1.02-1.04 2.5s1.07 2.9 1.22 3.1c.15.2 2.1 3.21 5.09 4.5.71.31 1.26.49 1.69.63.71.23 1.36.2 1.87.12.57-.08 1.78-.73 2.03-1.43.25-.7.25-1.3.17-1.43-.07-.12-.27-.2-.57-.35Z" /></svg>; }
function CartIcon() { return <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="9" cy="20" r="1" /><circle cx="18" cy="20" r="1" /><path d="M3 4h2l2.4 11.2a2 2 0 0 0 2 1.6h7.8a2 2 0 0 0 1.9-1.4L21 8H6" /></svg>; }
function CartDrawer({ cart, onClose, onChange, onRemove, settings, onCheckout, checkoutError, checkingOut, notice }) { const total = cart.reduce((sum, item) => sum + item.price * item.quantity, 0); return <div className="drawer-backdrop" onClick={event => event.target === event.currentTarget && onClose()}><aside className="drawer"><div className="drawer-head"><h2>Tu carrito</h2><button className="close" onClick={onClose}>×</button></div>{!cart.length ? <div className="cart-empty">Aún no has agregado productos.<br /><br />Explora el catálogo y arma tu pedido.</div> : <>{cart.map(item => <div className="cart-row" key={item.id}><div className="cart-icon">{item.imageUrl ? <img src={item.imageUrl} alt="" /> : item.fallback}</div><div><div className="cart-name">{item.name}</div><div className="cart-price">{money(item.price)}</div><div className="qty"><button onClick={() => onChange(item.id, -1)}>−</button><span>{item.quantity}</span><button onClick={() => onChange(item.id, 1)} disabled={inventoryTracked(item) && item.quantity >= Number(item.stock)}>+</button><button className="remove" onClick={() => onRemove(item.id)}>Quitar</button></div>{inventoryTracked(item) && item.quantity >= Number(item.stock) && <small className="inventory-note">Alcanzaste el máximo disponible ({item.stock}).</small>}</div><strong>{money(item.price * item.quantity)}</strong></div>)}<div className="cart-total"><span>Total estimado</span><span>{money(total)}</span></div>{notice && <p className="inventory-note" role="status">{notice}</p>}{checkoutError && <p className="checkout-error" role="alert">{checkoutError}</p>}<button className="checkout" type="button" disabled={checkingOut} onClick={onCheckout}>{checkingOut ? 'Validando disponibilidad…' : 'Pedir por WhatsApp'}</button><p className="checkout-note">{settings.purchaseInstructions} <a href={`https://wa.me/${settings.whatsappNumber}?text=${encodeURIComponent('Hola, quisiera más información sobre disponibilidad, envío, medios de pago, cambios/devoluciones y privacidad.')}`} target="_blank" rel="noopener noreferrer">Consultar al vendedor por WhatsApp</a></p></>}</aside></div>; }

function BenefitIcon({ type }) { const paths = { safe: 'M12 2 19 5v5c0 5-3 9-7 12-4-3-7-7-7-12V5l7-3Z', shipping: 'M3 6h11v9H3zM14 9h4l3 3v3h-7zM7 18a2 2 0 1 0 0 .01M18 18a2 2 0 1 0 0 .01', support: 'M4 13v-1a8 8 0 0 1 16 0v1M4 13h3v5H5a1 1 0 0 1-1-1v-4ZM20 13h-3v5h2a1 1 0 0 0 1-1v-4ZM12 21h3', quality: 'm12 2 2.9 6 6.6.8-4.8 4.6 1.2 6.6-5.9-3.1-5.9 3.1 1.2-6.6-4.8-4.6 6.6-.8L12 2Z' }; return <svg className="benefit-icon" viewBox="0 0 24 24" aria-hidden="true"><path d={paths[type]} /></svg>; } function renderHeroTitle(value) { const title = String(value || ""); const match = title.match(/^(.*?)(?:\s+para ti\.?$)/i); return match ? <>{match[1]} <em>para ti.</em></> : title; } function HeaderScrollState() {
  useEffect(() => {
    const header = document.querySelector('#root header');
    if (!header) return undefined;
    const update = () => header.classList.toggle('is-scrolled', window.scrollY > 32);
    update();
    window.addEventListener('scroll', update, { passive: true });
    return () => window.removeEventListener('scroll', update);
  }, []);
  return null;
}

function scrollToFirstProduct({ mobileOnly = false } = {}) {
  if (mobileOnly && !window.matchMedia('(max-width: 800px)').matches) return;
  requestAnimationFrame(() => requestAnimationFrame(() => {
    const target = document.querySelector('#productos .catalog-results .product, #productos .catalog-empty');
    if (!target) return;
    const header = document.querySelector('#root > header');
    const headerOffset = header ? header.getBoundingClientRect().height : 0;
    const top = target.getBoundingClientRect().top + window.scrollY - headerOffset - 12;
    window.scrollTo({ top: Math.max(0, top), behavior: 'smooth' });
  }));
}

function Storefront() { const [catalog, setCatalog] = useState(fallback); const [cart, setCart] = useState(readCart); const [open, setOpen] = useState(false); const [detail, setDetail] = useState(null); const [activeCategory, setActiveCategory] = useState('Todas'); const [activeBrand, setActiveBrand] = useState(''); const [selectedBrands, setSelectedBrands] = useState([]); const [selectedCategories, setSelectedCategories] = useState([]); const [priceMax, setPriceMax] = useState(Number.POSITIVE_INFINITY); const [search, setSearch] = useState(''); const [searchOpen, setSearchOpen] = useState(false); const [sortOrder, setSortOrder] = useState('relevance'); const [page, setPage] = useState(1); const [error, setError] = useState(''); const [checkoutError, setCheckoutError] = useState(''); const [checkoutNotice, setCheckoutNotice] = useState(''); const [checkingOut, setCheckingOut] = useState(false); const [loading, setLoading] = useState(true); const pageSize = 8; useEffect(() => { loadCatalog().then(data => { setCatalog(data); setLoading(false); }).catch(() => { setError('Estamos actualizando el catálogo. Intenta nuevamente en unos minutos.'); setLoading(false); }); }, []); useEffect(() => { persistCart(cart); }, [cart]); const { settings } = catalog; const instagramUrl = publicHttpUrl(settings.instagramUrl); const locationMapUrl = googleMapsUrl(settings.locationMapUrl); const categories = catalog.categories; const products = catalog.products; const featuredProducts = catalog.featuredProducts || products.filter(product => product.featured); const brands = catalog.brands.length ? catalog.brands.filter(brand => brand.active).map(brand => ({ ...brand, count: products.filter(product => productBrand(product, categories) === brand.name).length, imageUrl: assetUrl(brand.imageUrl) || brandImageOverrides[brand.name] || assetUrl(products.find(product => productBrand(product, categories) === brand.name && product.imageUrl)?.imageUrl) })) : [...new Set(products.map(product => productBrand(product, categories)).filter(Boolean))].map(name => { const brandProducts = products.filter(product => productBrand(product, categories) === name); return { name, count: brandProducts.length, imageUrl: brandImageOverrides[name] || assetUrl(brandProducts.find(product => product.imageUrl)?.imageUrl) }; }); const activeBrands = brands.filter(brand => brand.count > 0); const add = product => { if (Number(product.price) <= 0) return; const stockLimited = inventoryTracked(product); if (stockLimited && Number(product.stock) <= 0) return; setCheckoutNotice(''); setCart(current => { const found = current.find(item => item.id === product.id); if (found && stockLimited && found.quantity >= Number(product.stock)) { setCheckoutNotice(`Alcanzaste el máximo disponible de ${product.name} (${product.stock}).`); return current; } return found ? current.map(item => item.id === product.id ? { ...item, ...product, quantity: item.quantity + 1 } : item) : [...current, { ...product, quantity: 1 }]; }); }; const change = (id, amount) => { setCheckoutNotice(''); setCart(current => current.map(item => { if (item.id !== id) return item; const fresh = products.find(product => product.id === id) || item; const quantity = amount > 0 && inventoryTracked(fresh) ? Math.min(Number(fresh.stock) || 0, item.quantity + amount) : item.quantity + amount; if (amount > 0 && quantity === item.quantity) setCheckoutNotice(`Alcanzaste el máximo disponible de ${item.name} (${fresh.stock}).`); return { ...item, ...fresh, quantity }; }).filter(item => item.quantity > 0)); }; const count = cart.reduce((sum, item) => sum + item.quantity, 0); const checkout = async () => { if (!cart.length || checkingOut) return; setCheckoutError(''); setCheckoutNotice(''); setCheckingOut(true); try { const orderItems = cart.map(item => ({ productId: item.id, quantity: item.quantity })); let response; let data; if (INVENTORY_MOCK) { const unavailable = cart.filter(item => inventoryTracked(item) && item.quantity > Number(item.stock)).map(item => ({ productId: item.id, available: Number(item.stock) || 0 })); response = { status: unavailable.length ? 409 : 200, ok: !unavailable.length }; data = unavailable.length ? { items: unavailable } : { reference: `DEMO-${Date.now()}` }; } else { response = await fetch(`${API}/public/orders`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ storeSlug: STORE, items: orderItems }) }); data = await response.json().catch(() => ({})); } if (response.status === 409 || (response.status === 404 && Array.isArray(data.items))) { const unavailable = response.status === 404; const issues = (data.items || []).map(issue => { const item = cart.find(entry => String(entry.id) === String(issue.productId)); if (!item) return ''; const available = Math.max(0, Number(issue.available) || 0); if (unavailable) setCart(current => current.filter(entry => String(entry.id) !== String(item.id))); else setCart(current => current.map(entry => entry.id === item.id ? { ...entry, stock: available, trackInventory: true, quantity: Math.min(entry.quantity, available) } : entry).filter(entry => entry.quantity > 0)); return unavailable ? `${item.name}: producto oculto o no disponible y retirado del carrito` : `${item.name}: disponibles ${available}`; }).filter(Boolean); setCheckoutError(unavailable ? `No se puede pedir: ${issues.join('; ') || data.error || 'uno o más productos no están disponibles'}. Los retiramos del carrito; revisa tu pedido.` : `No hay suficiente inventario para: ${issues.join('; ') || 'uno o más productos'}. Ajustamos tu carrito; revisa las cantidades e intenta de nuevo.`); return; } if (!response.ok) throw new Error(data.error || `El servidor respondió ${response.status}.`); const url = whatsappUrl(cart, settings, data.reference); persistCart([]); setCart([]); setOpen(false); window.location.assign(url); } catch (err) { setCheckoutError(`No pudimos validar el inventario. ${err.message || 'Revisa tu conexión e intenta nuevamente.'}`); } finally { setCheckingOut(false); } }; const normalizedSearch = normalizeSearch(search.trim()); const priceLimit = Math.max(500000, ...products.map(product => Number(product.price) || 0)); const brandFilters = selectedBrands.length ? selectedBrands : (activeBrand ? [activeBrand] : []); const categoryFilters = selectedCategories.length ? selectedCategories : (activeCategory !== 'Todas' ? [activeCategory] : []); const visibleCategories = categories.filter(category => products.some(product => product.categoryId === category.id && product.active !== false && product.available !== false && product.visibleInStore !== false)); const filtered = products.filter(product => { const categoryName = categories.find(c => c.id === product.categoryId)?.name || ''; const brand = productBrand(product, categories); const haystack = normalizeSearch(`${product.name} ${product.description} ${categoryName} ${brand}`); const matchesBrand = !brandFilters.length || brandFilters.includes(brand); const matchesCategory = !categoryFilters.length || categoryFilters.includes(product.categoryId); const matchesPrice = Number(product.price) <= priceMax; const matchesSearch = !normalizedSearch || haystack.includes(normalizedSearch); return normalizedSearch ? matchesSearch && matchesPrice : matchesBrand && matchesCategory && matchesPrice; }); const sorted = [...filtered].sort((a, b) => sortOrder === 'price-asc' ? Number(a.price) - Number(b.price) : sortOrder === 'price-desc' ? Number(b.price) - Number(a.price) : 0); const suggestions = search.trim() ? filtered.slice(0, 6) : []; const pageCount = Math.max(1, Math.ceil(sorted.length / pageSize)); const safePage = Math.min(page, pageCount); const visible = sorted.slice((safePage - 1) * pageSize, safePage * pageSize); const select = category => { setSearch(''); setSearchOpen(false); setActiveBrand(''); setSelectedBrands([]); setActiveCategory(category); setSelectedCategories(category === 'Todas' ? [] : [category]); setPage(1); scrollToFirstProduct(); }; const toggleBrand = brand => { setSearch(''); setSearchOpen(false); setSelectedCategories([]); setActiveCategory('Todas'); setSelectedBrands(current => current.includes(brand) ? current.filter(item => item !== brand) : [...current, brand]); setActiveBrand(''); setPage(1); }; const toggleCategory = category => { setSearch(''); setSearchOpen(false); setSelectedBrands([]); setActiveBrand(''); setSelectedCategories(current => current.includes(category) ? current.filter(item => item !== category) : [...current, category]); setActiveCategory('Todas'); setPage(1); }; const clearFilters = () => { setActiveBrand(''); setActiveCategory('Todas'); setSelectedBrands([]); setSelectedCategories([]); setPriceMax(priceLimit); setPage(1); }; const selectBrand = brand => { setActiveBrand(brand); setSelectedBrands([brand]); setSelectedCategories([]); setActiveCategory('Todas'); setSearch(''); setSearchOpen(false); setPage(1); scrollToFirstProduct(); }; const updateSearch = value => { setSearch(value); setSearchOpen(true); setActiveBrand(''); setSelectedBrands([]); setActiveCategory('Todas'); setSelectedCategories([]); setPage(1); }; const clearSearch = () => { setSearch(''); setSearchOpen(false); setPage(1); }; const submitSearch = event => { if (event.key === 'Enter') { event.preventDefault(); setSearchOpen(false); scrollToFirstProduct(); } }; const productCard = product => <ProductCard key={product.id} product={product} category={categories.find(c => c.id === product.categoryId)} settings={settings} onAdd={p => { add(p); setOpen(true); }} />; return <><HeaderScrollState /><div className="topbar"><span className="topbar-marquee">{settings.topbarText}</span></div><header><a className="brand" href="#inicio"><img className="brand-logo" src={settings.logoUrl} alt={settings.storeName} /><span>{settings.storeName}</span></a><nav><a href="#productos">Productos</a><a href="#categorias">Categorías</a><a href="#como-comprar">Cómo comprar</a></nav><label className="header-search"><span>Buscar productos</span><span className="header-search-control"><input type="search" value={search} onChange={event => updateSearch(event.target.value)} onFocus={() => setSearchOpen(true)} onKeyDown={submitSearch} placeholder="¿Qué estás buscando?" aria-label="Buscar productos" />{search && <button type="button" className="search-clear" onClick={clearSearch} aria-label="Limpiar búsqueda">×</button>}{searchOpen && suggestions.length > 0 && <div className="search-suggestions" role="listbox">{suggestions.map(product => <button type="button" key={product.id} onClick={() => { updateSearch(product.name); setSearchOpen(false); scrollToFirstProduct(); }}><span>{product.name}</span><small>{money(product.price)}</small></button>)}</div>}</span></label><MobileToolbarProxy /><button type="button" className="cart-button seo-cart-button" onClick={() => setOpen(true)} aria-label={`Abrir carrito, ${count} productos`}><CartIcon />{count > 0 && <span aria-hidden="true">{count}</span>}</button></header>{error && <div className="catalog-error">{error}</div>}<section className="hero" id="inicio" style={{ '--hero-image': `url(${settings.heroImageUrl})` }}><div className="hero-content"><div className="eyebrow">{settings.heroEyebrow}</div><h1>{renderHeroTitle(settings.heroTitle)}</h1><p className="hero-copy">{settings.heroDescription}</p><div className="hero-actions"><a className="primary" href="#productos">{settings.primaryButtonText || 'Ver productos'}</a><a className="secondary" href={`https://wa.me/${settings.whatsappNumber}`} target="_blank" rel="noreferrer">{settings.secondaryButtonText || 'Hablar por WhatsApp'}</a></div></div></section><section className="hero-benefits" aria-label="Beneficios de la tienda"><div><strong><BenefitIcon type="safe" /></strong><span>Compra segura<br /><small>y confiable</small></span></div><div><strong>✈</strong><span>Envíos a todo<br /><small>Colombia</small></span></div><div><strong className="benefit-whatsapp"><WhatsAppIcon /></strong><span>Atención personalizada<br /><small>por WhatsApp</small></span></div><div><strong><BenefitIcon type="quality" /></strong><span>Productos de<br /><small>calidad</small></span></div></section>{loading && <CatalogSkeleton />}<main><BrandStrip brands={activeBrands} speed={settings.brandCarouselSpeed} onSelect={selectBrand} /><section id="categorias"><div className="section-head"><div><p className="section-kicker">Explora {activeBrand ? `· ${activeBrand}` : ''}</p><h2>Categorías principales</h2></div><button className="text-link" type="button" onClick={clearFilters}>Ver todas las categorías →</button></div><p className="section-note">Elige una categoría para filtrar el catálogo.</p><div className="category-grid">{visibleCategories.map(category => <button className={`category ${activeCategory === category.id ? 'is-active' : ''}`} type="button" onClick={() => select(category.id)} key={category.id}><span className="category-art" style={{ backgroundImage: `url(${category.imageUrl || assetUrl(products.find(product => product.categoryId === category.id && product.imageUrl)?.imageUrl) || ""})` }} /><span className="category-copy"><strong>{category.name}</strong><span>{category.description} · {products.filter(p => p.categoryId === category.id && (!brandFilters.length || brandFilters.includes(productBrand(p, categories)))).length} productos</span></span></button>)}</div></section>{activeCategory === 'Todas' && !activeBrand && !normalizedSearch && featuredProducts.length > 0 && <section className="featured-section" aria-labelledby="featured-title"><div className="section-head"><div><p className="section-kicker">Selección de la tienda</p><h2 id="featured-title">{settings.featuredTitle || 'Productos destacados'}</h2></div><p className="section-note">Nuestros productos seleccionados para ti.</p></div><div className="product-grid featured-grid">{featuredProducts.map(productCard)}</div></section>}<section id="productos" className="products-section"><div className="section-head"><div><p className="section-kicker">Catálogo</p><h2>{activeCategory === 'Todas' ? 'Todos los productos' : categories.find(c => c.id === activeCategory)?.name}</h2></div><div className="catalog-tools"><p className="section-note">{settings.shippingNotice}</p>{activeCategory !== 'Todas' && <button className="show-all" onClick={() => select('Todas')}>Ver todos</button>}</div></div><div className="catalog-layout"><CatalogFilters brands={activeBrands} categories={categories} selectedBrands={brandFilters} selectedCategories={categoryFilters} priceMax={Math.min(priceMax, priceLimit)} priceLimit={priceLimit} onBrandChange={toggleBrand} onCategoryChange={toggleCategory} onPriceChange={value => { setPriceMax(value); setPage(1); }} onClear={clearFilters} /><div className="catalog-results"><div className="catalog-filter"><label className="catalog-sort"><span>Ordenar por</span><select value={sortOrder} onChange={event => { setSortOrder(event.target.value); setPage(1); }}><option value="relevance">Relevancia</option><option value="price-asc">Precio: menor a mayor</option><option value="price-desc">Precio: mayor a menor</option></select></label><span className="catalog-count">{filtered.length} {filtered.length === 1 ? 'producto' : 'productos'}</span></div>{visible.length ? <div className="product-grid">{visible.map(productCard)}</div> : <div className="catalog-empty"><strong>No encontramos productos</strong><span>Prueba con otro término o revisa todas las categorías.</span></div>}{filtered.length > pageSize && <nav className="pagination" aria-label="Paginación del catálogo"><button type="button" className="pagination-arrow" onClick={() => { setPage(current => Math.max(1, current - 1)); scrollToFirstProduct({ mobileOnly: true }); }} disabled={safePage === 1} aria-label="Página anterior">←</button>{Array.from({ length: pageCount }, (_, index) => index + 1).map(number => <button type="button" key={number} className={number === safePage ? 'is-current' : ''} onClick={() => { setPage(number); scrollToFirstProduct({ mobileOnly: true }); }} aria-current={number === safePage ? 'page' : undefined}>{number}</button>)}<button type="button" className="pagination-arrow" onClick={() => { setPage(current => Math.min(pageCount, current + 1)); scrollToFirstProduct({ mobileOnly: true }); }} disabled={safePage === pageCount} aria-label="Página siguiente">→</button></nav>}</div></div></section><section className="trust" id="como-comprar">{[['✓', 'Productos seleccionados', 'Revisamos contigo la disponibilidad antes de confirmar.'], ['✈', 'Envíos a Colombia', 'Coordinamos la entrega por WhatsApp.'], ['◉', 'Compra acompañada', 'Tu pedido se gestiona de forma directa y personalizada.']].map(([icon, title, note]) => <div className="trust-item" key={title}><div className="trust-icon">{icon}</div><b>{title}</b><span>{note}</span></div>)}</section><section className="callout"><div><p className="section-kicker">¿Buscas algo específico?</p><h2>{settings.calloutTitle || 'Lo importamos para ti.'}</h2><p>{settings.calloutText || 'Escríbenos por WhatsApp y cuéntanos qué producto estás buscando.'}</p><p className="purchase-terms-note">Disponibilidad, tiempos y cobertura de envío, medios de pago, cambios/devoluciones y privacidad están sujetos a confirmación del vendedor.</p><a className="whatsapp" href={`https://wa.me/${settings.whatsappNumber}?text=${encodeURIComponent('Hola, quisiera más información sobre disponibilidad, tiempos y cobertura de envío, medios de pago, cambios/devoluciones y privacidad. Gracias.')}`} target="_blank" rel="noreferrer">◉&nbsp; Consultar condiciones por WhatsApp</a></div><div className="callout-art" style={{ backgroundImage: `url(${settings.heroImageUrl})` }} /></section></main><footer><span className="footer-brand">{settings.storeName}</span><span>De Estados Unidos para ti · Pedidos por WhatsApp</span>{instagramUrl && <a className="footer-social" href={instagramUrl} target="_blank" rel="noopener noreferrer"><InstagramIcon /><span>Instagram</span></a>}{settings.locationAddress && <address className="footer-location"><strong><LocationIcon /><span>{settings.locationTitle || 'Ubicación'}</span></strong>{locationMapUrl ? <a href={locationMapUrl} target="_blank" rel="noopener noreferrer">{settings.locationAddress}</a> : <span>{settings.locationAddress}</span>}</address>}</footer><WhatsAppFloat settings={settings} />{detail && <ProductDetail product={detail} category={categories.find(c => c.id === detail.categoryId)} settings={settings} onClose={() => setDetail(null)} onAdd={p => { add(p); setOpen(true); }} />}{open && <CartDrawer cart={cart} onClose={() => setOpen(false)} onChange={change} onRemove={id => setCart(current => current.filter(item => item.id !== id))} settings={settings} onCheckout={checkout} checkoutError={checkoutError} checkingOut={checkingOut} notice={checkoutNotice} />}</>; }
export default function App() {
  const path = window.location.pathname;
  const isAdmin = path === '/admin' || path.startsWith('/admin/');
  const isSales = path === '/sales' || path.startsWith('/sales/');
  if (isAdmin) return <Suspense fallback={<div className="admin-loading">Cargando administración…</div>}><AdminApp /></Suspense>;
  if (isSales) return <Suspense fallback={<div className="pos-loading">Cargando punto de venta…</div>}><SalesPOS /></Suspense>;
  if (path === '/' || path === '/index.html') return <Storefront />;
  return <SeoRoute pathname={path} />;
}

function MobileToolbarProxy() {
  useEffect(() => {
    const header = document.querySelector('#root > header');
    const section = document.getElementById('productos');
    if (!header || !section) return undefined;
    let visible = false;
    let frame = 0;
    const update = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        if (!window.matchMedia('(max-width: 800px)').matches) {
          visible = false;
          header.classList.remove('catalog-tools-visible');
          return;
        }
        const bounds = section.getBoundingClientRect();
        const headerHeight = header.getBoundingClientRect().height - (visible ? 48 : 0);
        const next = visible
          ? bounds.top <= headerHeight + 80 && bounds.bottom > headerHeight + 16
          : bounds.top <= headerHeight + 40 && bounds.bottom > headerHeight + 40;
        if (next !== visible) {
          visible = next;
          header.classList.toggle('catalog-tools-visible', visible);
        }
      });
    };
    update();
    window.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
      header.classList.remove('catalog-tools-visible');
    };
  }, []);
  return <div className="mobile-header-toolbar mobile-header-toolbar-proxy"><button type="button" onClick={() => document.querySelector('.catalog-layout .mobile-filter-toggle')?.click()}>Filtros <b>+</b></button><label className="mobile-proxy-sort"><span>Ordenar por</span><select defaultValue="relevance" onChange={event => { const target = document.querySelector('.catalog-layout .catalog-sort select'); if (target) { target.value = event.target.value; target.dispatchEvent(new Event('change', { bubbles: true })); } }}><option value="relevance">Relevancia</option><option value="price-asc">Precio menor</option><option value="price-desc">Precio mayor</option></select><b>+</b></label></div>;
}
function CatalogSkeleton() {
  return <section className="catalog-loading" aria-live="polite" aria-label="Cargando catálogo">
    <div className="skeleton-heading"><span /><span /></div>
    <div className="skeleton-categories">{Array.from({ length: 4 }, (_, index) => <div className="skeleton-block skeleton-category" key={index} />)}</div>
    <div className="skeleton-heading"><span /><span /></div>
    <div className="skeleton-products">{Array.from({ length: 4 }, (_, index) => <div className="skeleton-card" key={index}><div className="skeleton-block skeleton-image" /><div className="skeleton-line wide" /><div className="skeleton-line" /><div className="skeleton-line short" /></div>)}</div>
  </section>;
}

function sanitizePublishedDetails(value) {
  if (typeof window === 'undefined') return String(value || '');
  const documentFragment = new DOMParser().parseFromString(String(value || ''), 'text/html');
  documentFragment.querySelectorAll('script,style,iframe,object,embed,form,input,button,meta,link').forEach(node => node.remove());
  const allowed = new Set(['p', 'h2', 'h3', 'ul', 'ol', 'li', 'strong', 'em', 'u', 's', 'br', 'a', 'img', 'blockquote', 'table', 'thead', 'tbody', 'tfoot', 'tr', 'th', 'td']);
  documentFragment.body.querySelectorAll('*').forEach(node => {
    const tag = node.tagName.toLowerCase();
    if (!allowed.has(tag)) {
      node.replaceWith(...Array.from(node.childNodes));
      return;
    }
    Array.from(node.attributes).forEach(attribute => {
      const name = attribute.name.toLowerCase();
      const keep = (tag === 'a' && ['href', 'target', 'rel'].includes(name))
        || (tag === 'img' && ['src', 'alt', 'width', 'height'].includes(name))
        || (['th', 'td'].includes(tag) && ['colspan', 'rowspan'].includes(name));
      if (!keep) node.removeAttribute(attribute.name);
    });
    if (tag === 'a' && node.getAttribute('href')) {
      node.setAttribute('target', '_blank');
      node.setAttribute('rel', 'noopener noreferrer');
    }
    if (tag === 'img') {
      node.setAttribute('loading', 'lazy');
      node.setAttribute('decoding', 'async');
    }
  });
  return documentFragment.body.innerHTML;
}

function MobileCatalogToolbar({ brands, categories, selectedBrands, selectedCategories, priceMax, priceLimit, onBrandChange, onCategoryChange, onPriceChange, onClear, sortOrder, onSortChange }) { return <div className="mobile-header-toolbar"><CatalogFilters brands={activeBrands} categories={categories} selectedBrands={selectedBrands} selectedCategories={selectedCategories} priceMax={priceMax} priceLimit={priceLimit} onBrandChange={onBrandChange} onCategoryChange={onCategoryChange} onPriceChange={onPriceChange} onClear={onClear} /><label className="mobile-header-sort"><span>Ordenar por</span><select value={sortOrder} onChange={event => onSortChange(event.target.value)}><option value="relevance">Relevancia</option><option value="price-asc">Precio: menor a mayor</option><option value="price-desc">Precio: mayor a menor</option></select><b>+</b></label></div>; }
function WhatsAppFloat({ settings }) {
  const [coveredAction, setCoveredAction] = useState(false);
  useEffect(() => {
    if (!('IntersectionObserver' in window)) return undefined;
    const visibleActions = new Map();
    const observedActions = new WeakSet();
    const observer = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (entry.isIntersecting && entry.intersectionRatio > 0) visibleActions.set(entry.target, entry.boundingClientRect);
        else visibleActions.delete(entry.target);
      });
      const float = document.querySelector('.whatsapp-float');
      const floatRect = float?.getBoundingClientRect();
      setCoveredAction(Boolean(floatRect && [...visibleActions.values()].some(rect => rect.left < floatRect.right && rect.right > floatRect.left && rect.top < floatRect.bottom && rect.bottom > floatRect.top)));
    }, { threshold: 0.01 });
    const observeActions = () => {
      document.querySelectorAll('.hero-actions .primary, .product .add, .product-detail-add, .checkout').forEach(action => {
        if (observedActions.has(action)) return;
        observedActions.add(action);
        observer.observe(action);
      });
    };
    observeActions();
    const mutations = new MutationObserver(observeActions);
    mutations.observe(document.body, { childList: true, subtree: true });
    return () => { mutations.disconnect(); observer.disconnect(); };
  }, []);
  return <a className={`whatsapp-float${coveredAction ? ' is-obscured' : ''}`} href={whatsappGreetingUrl(settings)} target="_blank" rel="noopener noreferrer" aria-label="Abrir chat directo por WhatsApp"><WhatsAppIcon /></a>;
}
function ProductDetail({ product, category, settings, onClose, onAdd }) {
  const sourceDetails = product.details_html || product.detailsHtml || generatedDetails(product, category);
  const details = sanitizePublishedDetails(sourceDetails);
  const availability = stockMessage(product, category); const soldOut = inventoryTracked(product) && Number(product.stock) <= 0; const inquire = Number(product.price) <= 0;
  return <div className="product-detail-backdrop" onClick={event => event.target === event.currentTarget && onClose()}><article className="product-detail"><button className="product-detail-close" type="button" onClick={onClose} aria-label="Cerrar detalles">×</button><div className="product-detail-media">{product.imageUrl ? <img src={product.imageUrl} alt={product.name} /> : <span>{product.fallback || '🛍️'}</span>}</div><div className="product-detail-content"><div className="product-category">{category?.name}</div><h2>{product.name}</h2><div className="product-detail-price">{inquire ? 'Consultar precio' : <>{Number(product.previousPrice) > Number(product.price) && <del className="previous-price">{money(product.previousPrice)}</del>}<strong>{money(product.price)}</strong></>}</div><div className="product-detail-copy" dangerouslySetInnerHTML={{ __html: details }} />{availability && <p className="inventory-note">{availability}</p>}{inquire ? <a className="product-detail-add price-inquiry" href={productInquiryUrl(product, category, settings)} target="_blank" rel="noopener noreferrer"><WhatsAppIcon /> Consultar precio</a> : <button className="product-detail-add" type="button" disabled={soldOut} onClick={() => { onAdd(product); onClose(); }}>{soldOut ? 'Agotado' : 'Agregar al carrito'}</button>}</div></article></div>;
}
