import { useEffect, useState } from 'react';
import { persistCart, readCart } from './cart-storage.js';

const API = import.meta.env.VITE_STORE_ADMIN_API || 'https://importacionesebc.store/storeadmin/api';
const ORIGIN = 'https://importacionesebc.store';
const STORE = import.meta.env.VITE_STORE_ID || 'importaciones-ebc';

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

function SeoPageShell({ children, headerActions }) {
  return <div className="seo-page">
    <header className="seo-page-header"><a href="/" aria-label="Importaciones EBC, inicio"><img src="/logo.webp" alt="Importaciones EBC" /><span>Importaciones EBC</span></a><div className="seo-page-header-actions">{headerActions || <a href="/">Volver al catálogo</a>}</div></header>
    {children}
    <footer className="seo-page-footer">Importaciones EBC · Pedidos y atención por WhatsApp</footer>
  </div>;
}

function NotFoundPage() {
  useEffect(() => setPageMetadata({ title: 'Página no encontrada | Importaciones EBC', description: 'No encontramos esta página. Explora el catálogo de Importaciones EBC.', canonical: `${ORIGIN}${window.location.pathname}`, noindex: true }), []);
  return <SeoPageShell><main className="seo-not-found"><h1>No encontramos esta página</h1><p>Puede que el enlace haya cambiado o que el producto ya no esté disponible.</p><a href="/">Explorar el catálogo</a></main></SeoPageShell>;
}

const money = value => new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 }).format(Number(value) || 0);

function ProductCartDrawer({ cart, products, settings, onClose, onChange, onRemove, onCheckout, checkingOut, checkoutError }) {
  const total = cart.reduce((sum, item) => sum + Number(item.price || 0) * item.quantity, 0);
  return <div className="drawer-backdrop seo-cart-backdrop" onClick={event => event.target === event.currentTarget && onClose()}>
    <aside className="drawer seo-cart-drawer" aria-label="Carrito de compras">
      <div className="drawer-head"><h2>Tu carrito</h2><button className="close" type="button" onClick={onClose} aria-label="Cerrar carrito">×</button></div>
      {!cart.length ? <div className="cart-empty">Aún no has agregado productos.<br /><br />Puedes volver al catálogo y seguir explorando.</div> : <>
        {cart.map(item => <div className="cart-row" key={item.id}>
          <div className="cart-icon">{item.imageUrl ? <img src={item.imageUrl} alt="" /> : '🛍️'}</div>
          <div><div className="cart-name">{item.name}</div><div className="cart-price">{money(item.price)}</div>
            <div className="qty"><button type="button" onClick={() => onChange(item.id, -1)} aria-label={`Disminuir ${item.name}`}>−</button><span>{item.quantity}</span><button type="button" onClick={() => onChange(item.id, 1)} aria-label={`Aumentar ${item.name}`}>+</button><button className="remove" type="button" onClick={() => onRemove(item.id)}>Quitar</button></div>
          </div><strong>{money(item.price * item.quantity)}</strong>
        </div>)}
        <div className="cart-total"><span>Total estimado</span><span>{money(total)}</span></div>
        {checkoutError && <p className="checkout-error" role="alert">{checkoutError}</p>}
        <button className="checkout" type="button" disabled={checkingOut} onClick={onCheckout}>{checkingOut ? 'Validando disponibilidad…' : 'Pedir por WhatsApp'}</button>
        <p className="checkout-note">{settings?.purchaseInstructions || 'Confirmaremos disponibilidad, envío y forma de pago por WhatsApp.'}</p>
      </>}
    </aside>
  </div>;
}

function ProductPage({ id }) {
  const catalog = useCatalog();
  const [cart, setCart] = useState(readCart);
  const [cartOpen, setCartOpen] = useState(false);
  const [quantity, setQuantity] = useState(1);
  const [cartMessage, setCartMessage] = useState('');
  const [checkoutError, setCheckoutError] = useState('');
  const [checkingOut, setCheckingOut] = useState(false);
  const product = catalog?.products?.find(item => item.id === id && item.active && item.available && item.visibleInStore);
  const category = catalog?.categories?.find(item => item.id === product?.categoryId);
  useEffect(() => { persistCart(cart); }, [cart]);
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
  const inquiryTemplate = String(product.priceInquiryMessage || category?.priceInquiryMessage || 'Hola, quiero consultar el precio y la disponibilidad de {productName}. Gracias.');
  const message = encodeURIComponent(inquiryTemplate.replaceAll('{productName}', product.name || '').replaceAll('{storeName}', catalog.settings?.storeName || 'Importaciones EBC'));
  const inquiry = Number(product.price) <= 0;
  const tracked = product.trackInventory === true;
  const soldOut = tracked && Number(product.stock) <= 0;
  const inCart = cart.find(item => String(item.id) === String(product.id))?.quantity || 0;
  const maxAdd = tracked ? Math.max(0, Math.min(99, Number(product.stock) - inCart)) : 99;
  const cartCount = cart.reduce((sum, item) => sum + Number(item.quantity || 0), 0);
  const addToCart = () => {
    const amount = Math.max(1, Math.min(99, Math.trunc(Number(quantity) || 1)));
    if (inquiry || soldOut) return;
    if (tracked && amount > maxAdd) { setCartMessage(`Solo puedes agregar ${maxAdd} unidad${maxAdd === 1 ? '' : 'es'} más de este producto.`); return; }
    setCart(current => {
      const existing = current.find(item => String(item.id) === String(product.id));
      return existing
        ? current.map(item => String(item.id) === String(product.id) ? { ...item, ...product, imageUrl: imageUrl(product.imageUrl), quantity: item.quantity + amount } : item)
        : [...current, { ...product, imageUrl: imageUrl(product.imageUrl), quantity: amount }];
    });
    setQuantity(1);
    setCartMessage(`${amount} ${amount === 1 ? 'unidad agregada' : 'unidades agregadas'} al carrito.`);
    setCheckoutError('');
    setCartOpen(true);
  };
  const changeCartQuantity = (itemId, delta) => {
    const item = cart.find(entry => String(entry.id) === String(itemId));
    const fresh = catalog.products.find(entry => String(entry.id) === String(itemId)) || item;
    if (!item || !fresh) return;
    const next = item.quantity + delta;
    if (next < 1) { setCart(current => current.filter(entry => String(entry.id) !== String(itemId))); return; }
    if (fresh.trackInventory === true && next > Number(fresh.stock)) {
      setCheckoutError(`Solo hay ${Number(fresh.stock) || 0} unidades disponibles de ${fresh.name}.`);
      return;
    }
    setCheckoutError('');
    setCart(current => current.map(entry => String(entry.id) === String(itemId) ? { ...entry, ...fresh, imageUrl: imageUrl(fresh.imageUrl), quantity: next } : entry));
  };
  const checkout = async () => {
    if (!cart.length || checkingOut) return;
    setCheckingOut(true);
    setCheckoutError('');
    try {
      const response = await fetch(`${API}/public/orders`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ storeSlug: STORE, items: cart.map(item => ({ productId: item.id, quantity: item.quantity })) }) });
      const data = await response.json().catch(() => ({}));
      if (response.status === 409 || (response.status === 404 && Array.isArray(data.items))) {
        const unavailable = response.status === 404;
        const messages = (data.items || []).map(issue => {
          const item = cart.find(entry => String(entry.id) === String(issue.productId));
          if (!item) return '';
          const available = Math.max(0, Number(issue.available) || 0);
          if (unavailable) setCart(current => current.filter(entry => String(entry.id) !== String(issue.productId)));
          else setCart(current => current.map(entry => String(entry.id) === String(issue.productId) ? { ...entry, stock: available, trackInventory: true, quantity: Math.min(entry.quantity, available) } : entry).filter(entry => entry.quantity > 0));
          return unavailable ? `${item.name}: ya no está disponible` : `${item.name}: quedan ${available}`;
        }).filter(Boolean);
        setCheckoutError(unavailable ? `No se puede completar el pedido: ${messages.join('; ') || data.error || 'un producto ya no está disponible'}.` : `Ajustamos las cantidades por inventario: ${messages.join('; ') || data.error || 'revisa el carrito e inténtalo de nuevo'}.`);
        return;
      }
      if (!response.ok) throw new Error(data.error || `El servidor respondió ${response.status}.`);
      const storeName = catalog.settings?.storeName || 'Importaciones EBC';
      const intro = String(catalog.settings?.whatsappMessage || `Hola, ${storeName}. Quiero solicitar este pedido:`).replaceAll('{storeName}', storeName);
      const lines = cart.map(item => `• ${item.name} x${item.quantity} — ${money(Number(item.price) * item.quantity)}`);
      const total = cart.reduce((sum, item) => sum + Number(item.price) * item.quantity, 0);
      const text = `${intro}\n\n${lines.join('\n')}\n\nTotal estimado: ${money(total)}${data.reference ? `\nReferencia del pedido: ${data.reference}` : ''}\n\n${catalog.settings?.purchaseInstructions || 'Confirmaremos disponibilidad, envío y forma de pago por WhatsApp.'}`;
      const phone = String(catalog.settings?.whatsappNumber || '573189330624').replace(/\D/g, '');
      persistCart([]);
      setCart([]);
      window.location.assign(`https://wa.me/${phone}?text=${encodeURIComponent(text)}`);
    } catch (error) {
      setCheckoutError(`No pudimos validar el inventario. ${error.message || 'Revisa tu conexión e inténtalo nuevamente.'}`);
    } finally {
      setCheckingOut(false);
    }
  };
  const headerActions = <><a href="/">Volver al catálogo</a><button type="button" className="seo-cart-button" onClick={() => setCartOpen(true)} aria-label={`Abrir carrito, ${cartCount} productos`}><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="9" cy="20" r="1" /><circle cx="18" cy="20" r="1" /><path d="M3 4h2l2.4 11.2a2 2 0 0 0 2 1.6h7.8a2 2 0 0 0 1.9-1.4L21 8H6" /></svg>{cartCount > 0 && <span aria-hidden="true">{cartCount}</span>}</button></>;
  return <SeoPageShell headerActions={headerActions}><main className="seo-product-page">
    <nav aria-label="Ruta de navegación"><a href="/">Inicio</a>{category && <> / <a href={categoryPath(category)}>{category.name}</a></>} / {product.name}</nav>
    <article className="seo-product-card"><div className="seo-product-image">{product.imageUrl && <img src={imageUrl(product.imageUrl)} alt={product.name} fetchPriority="high" />}</div><div className="seo-product-content">
      {product.brand && <p className="seo-product-brand">{product.brand}</p>}<h1>{product.name}</h1>{description && <section className="seo-product-description" aria-label="Descripción del producto"><h2>Descripción</h2><p>{description}</p></section>}
      <p className="seo-product-price">{inquiry ? 'Consultar precio' : new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 }).format(Number(product.price))}</p>
      <p className="seo-product-help">{product.trackInventory && Number(product.stock) <= 0 ? 'Este producto está agotado. Escríbenos por WhatsApp para consultar alternativas.' : 'Confirma disponibilidad y detalles de entrega con nuestro equipo por WhatsApp.'}</p>
      {!inquiry && <div className="seo-product-cart-controls"><div className="seo-product-quantity"><button type="button" onClick={() => setQuantity(value => Math.max(1, value - 1))} disabled={quantity <= 1} aria-label="Disminuir cantidad">−</button><input type="number" min="1" max={Math.max(1, maxAdd)} value={quantity} onChange={event => setQuantity(Math.max(1, Math.min(99, Math.trunc(Number(event.target.value) || 1))))} aria-label="Cantidad a agregar" /><button type="button" onClick={() => setQuantity(value => Math.min(Math.max(1, maxAdd), value + 1))} disabled={quantity >= maxAdd || maxAdd === 0} aria-label="Aumentar cantidad">+</button></div><button className="seo-product-add" type="button" onClick={addToCart} disabled={soldOut || maxAdd === 0}>{soldOut ? 'Agotado' : maxAdd === 0 ? 'Máximo disponible en el carrito' : 'Agregar al carrito'}</button></div>}
      {cartMessage && <p className="seo-cart-message" role="status">{cartMessage}</p>}
      <a className="seo-product-cta" href={`https://wa.me/${phone}?text=${message}`} target="_blank" rel="noopener noreferrer">{inquiry ? '◉ Consultar precio por WhatsApp' : 'Consultar por WhatsApp'}</a>
    </div></article>
  </main>{cartOpen && <ProductCartDrawer cart={cart} products={catalog.products} settings={catalog.settings} onClose={() => setCartOpen(false)} onChange={changeCartQuantity} onRemove={itemId => setCart(current => current.filter(item => String(item.id) !== String(itemId)))} onCheckout={checkout} checkingOut={checkingOut} checkoutError={checkoutError} />}</SeoPageShell>;
}

function CategoryPage({ id }) {
  const catalog = useCatalog();
  const category = catalog?.categories?.find(item => item.id === id && item.active);
  const products = catalog?.products?.filter(item => item.categoryId === id && item.active && item.available && item.visibleInStore) || [];
  const canonical = category ? `${ORIGIN}${categoryPath(category)}` : `${ORIGIN}${window.location.pathname}`;
  useEffect(() => { if (category) setPageMetadata({ title: `${category.name} | Importaciones EBC`, description: category.description || `Explora productos de ${category.name} en Importaciones EBC. Consulta disponibilidad y coordina tu pedido por WhatsApp.`, canonical, image: imageUrl(category.imageUrl) }); }, [category, canonical]);
  if (catalog?.error || (catalog && !category)) return <NotFoundPage />;
  if (!category) return <SeoPageShell><main className="seo-product-page"><p role="status">Cargando categoría…</p></main></SeoPageShell>;
  return <SeoPageShell><main className="seo-category-page"><nav aria-label="Ruta de navegación"><a href="/">Inicio</a> / {category.name}</nav><h1>{category.name}</h1>{category.description && <p>{category.description}</p>}<div className="seo-category-grid">{products.map(product => <a href={productPath(product)} key={product.id}><img src={imageUrl(product.imageUrl)} alt={product.name} loading="lazy" decoding="async" /><strong>{product.name}</strong><span>{Number(product.price) <= 0 ? 'Consultar precio' : new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 }).format(Number(product.price))}</span></a>)}</div></main></SeoPageShell>;
}

export default function SeoRoute({ pathname }) {
  const productMatch = pathname.match(/^\/productos\/[^/]*--([0-9a-f-]{36})\/?$/i);
  const categoryMatch = pathname.match(/^\/categorias\/[^/]*--([0-9a-f-]{36})\/?$/i);
  if (productMatch) return <ProductPage id={productMatch[1]} />;
  if (categoryMatch) return <CategoryPage id={categoryMatch[1]} />;
  return <NotFoundPage />;
}
