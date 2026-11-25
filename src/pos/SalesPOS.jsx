import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import './pos.css';
import Receipt from './Receipt.jsx';
import SalesHistory from './SalesHistory.jsx';
import { CustomerDialog, CustomerPicker, CustomersPage, customerSnapshot } from './Customers.jsx';

const API = import.meta.env.VITE_STORE_ADMIN_API || '/storeadmin/api';
const STORE = import.meta.env.VITE_STORE_ID || 'importaciones-ebc';
const money = value => new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 }).format(Number(value) || 0);
const paymentMethods = [['cash', 'Efectivo'], ['card', 'Tarjeta'], ['transfer', 'Transferencia'], ['nequi', 'Nequi'], ['daviplata', 'Daviplata']];
const denominations = [2000, 5000, 10000, 20000, 50000, 100000];
const coins = [50, 100, 200, 500, 1000];
const billDetails = { 2000: ['AZUL', 'Débora Arango', '#2188bf'], 5000: ['COBRE', 'José Asunción Silva', '#a75f52'], 10000: ['ROJO', 'Virginia Gutiérrez', '#c94f50'], 20000: ['NARANJA', 'Alfonso López Michelsen', '#d88737'], 50000: ['VIOLETA', 'Gabriel García Márquez', '#8b69aa'], 100000: ['VERDE', 'Carlos Lleras Restrepo', '#398761'] };
const amountLabel = value => `${value / 1000} MIL PESOS`;
const normalize = value => String(value || '').trim().toLocaleLowerCase('es-CO');
function uuid() { if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID(); return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, char => { const random = Math.random() * 16 | 0; return (char === 'x' ? random : (random & 3 | 8)).toString(16); }); }
function imageUrl(value) { if (!value) return ''; try { return new URL(value, new URL(API, window.location.origin)).toString(); } catch { return value; } }
function BillGraphic({ value }) {
  const [assetState, setAssetState] = useState('loading');
  return <span className="pos-bill-art" aria-hidden="true"><span className="pos-bill-bank">BANCO DE LA REPÚBLICA</span><b>{amountLabel(value)}</b><small>COLOMBIA · {billDetails[value][1]}</small><svg viewBox="0 0 56 58"><path d="M28 3c10 0 17 8 17 19 0 7-4 12-9 16 11 3 17 9 17 17H3c0-8 6-14 17-17-5-4-9-9-9-16C11 11 18 3 28 3Z" fill="currentColor"/><path d="M20 18c2-5 14-7 18 0M23 27c3 2 8 2 11 0M19 41l9 5 9-5" fill="none" stroke="white" strokeWidth="1.5" opacity=".85"/><circle cx="28" cy="22" r="13" fill="none" stroke="currentColor" strokeWidth="1" opacity=".6"/></svg><span className="pos-bill-serial">EBC · {String(value).slice(-4)}</span>{assetState !== 'failed' && <img className={`pos-bill-custom ${assetState === 'loaded' ? 'is-ready' : ''}`} src={`/pos/dinero/${value}.webp`} onLoad={() => setAssetState('loaded')} onError={() => setAssetState('failed')} alt="" />}</span>;
}
function CoinGraphic({ value }) {
  const [assetState, setAssetState] = useState('loading');
  return <><b>${value.toLocaleString('es-CO')}</b>{assetState !== 'failed' && <img className={`pos-coin-custom ${assetState === 'loaded' ? 'is-ready' : ''}`} src={`/pos/dinero/${value}.webp`} onLoad={() => setAssetState('loaded')} onError={() => setAssetState('failed')} alt="" />}</>;
}
function requestError(message, status, data) { const error = new Error(message); error.status = status; error.data = data; return error; }

export default function SalesPOS() {
  const [user, setUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loginError, setLoginError] = useState('');
  const [products, setProducts] = useState([]);
  const [store, setStore] = useState({});
  const [showReceipt, setShowReceipt] = useState(false);
  const [loadingProducts, setLoadingProducts] = useState(false);
  const [productsError, setProductsError] = useState('');
  const [cart, setCart] = useState([]);
  const [customer, setCustomer] = useState({ id: null, name: '', documentType: '', document: '', phone: '', email: '', address: '', notes: '' });
  const [customerDialog, setCustomerDialog] = useState(null);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('all');
  const [maxPrice, setMaxPrice] = useState('');
  const [stockFilter, setStockFilter] = useState('all');
  const [tab, setTab] = useState('sale');
  const [modal, setModal] = useState('');
  const [confirm, setConfirm] = useState(null);
  const [paymentMethod, setPaymentMethod] = useState('cash');
  const [amountInput, setAmountInput] = useState('');
  const [paymentReference, setPaymentReference] = useState('');
  const [saleError, setSaleError] = useState('');
  const [saving, setSaving] = useState(false);
  const [sale, setSale] = useState(null);
  const [now, setNow] = useState(new Date());
  const searchRef = useRef(null);
  const clientRequestId = useRef('');
  const requestFingerprint = useRef('');
  const restoredCartKey = useRef('');
  const skipCartPersist = useRef(false);
  const total = cart.reduce((sum, item) => sum + item.quantity * item.unitPrice, 0);
  const received = Number(amountInput) || 0;
  const changeDue = Math.max(0, received - total);
  const sellerKey = user ? `ebc-pos-cart:${user.id || user.email}` : '';

  const request = useCallback(async (path, options = {}) => {
    let response;
    try {
      response = await fetch(`${API}${path}`, { credentials: 'include', headers: { 'content-type': 'application/json', ...(options.headers || {}) }, ...options });
    } catch {
      throw requestError('No fue posible conectar con el servidor. Revisa la conexión e inténtalo de nuevo.', 0, null);
    }
    let data = {};
    try { data = await response.json(); } catch { /* el body puede estar vacío */ }
    if (response.status === 401 && path !== '/session') window.dispatchEvent(new Event('pos-session-expired'));
    if (!response.ok) throw requestError(data.error || `El servidor respondió ${response.status}.`, response.status, data);
    return data;
  }, []);

  useEffect(() => {
    let active = true;
    request('/session').then(data => { if (active) setUser(data.user); }).catch(() => {}).finally(() => { if (active) setAuthLoading(false); });
    const expired = () => { setUser(null); setPassword(''); setLoginError('Tu sesión venció. Inicia sesión nuevamente; conservamos tu carrito en este dispositivo.'); };
    window.addEventListener('pos-session-expired', expired);
    const timer = window.setInterval(() => setNow(new Date()), 30000);
    return () => { active = false; window.removeEventListener('pos-session-expired', expired); window.clearInterval(timer); };
  }, [request]);

  useEffect(() => {
    if (!user) return;
    if (sellerKey && restoredCartKey.current !== sellerKey) {
      try { const saved = sessionStorage.getItem(sellerKey); if (saved) { const parsed = JSON.parse(saved); if (Array.isArray(parsed)) setCart(parsed); else { if (Array.isArray(parsed.cart)) setCart(parsed.cart); if (parsed.customer) setCustomer(parsed.customer); } } } catch { /* almacenamiento no disponible */ }
      restoredCartKey.current = sellerKey; skipCartPersist.current = true;
    }
    let active = true;
    setLoadingProducts(true); setProductsError('');
    request(`/sales/products?storeId=${encodeURIComponent(STORE)}`).then(rows => {
      if (active) setProducts((rows || []).map(product => ({ ...product, imageUrl: imageUrl(product.imageUrl), gallery: (product.gallery || []).map(imageUrl) })));
    }).catch(error => { if (active) setProductsError(error.message); }).finally(() => { if (active) setLoadingProducts(false); });
    request('/public/catalog').then(catalog => { if (active) { const settings = catalog.settings || {}; setStore({ name: settings.storeName || catalog.store?.name || 'Importaciones EBC', address: settings.locationAddress || '', phone: settings.phone || settings.whatsappNumber || '', logoUrl: imageUrl(settings.logoUrl || '') }); } }).catch(() => {});
    return () => { active = false; };
  }, [user, sellerKey, request]);

  useEffect(() => {
    if (!sellerKey || restoredCartKey.current !== sellerKey) return;
    if (skipCartPersist.current) { skipCartPersist.current = false; return; }
    try { sessionStorage.setItem(sellerKey, JSON.stringify({ cart, customer })); } catch { /* almacenamiento no disponible */ }
  }, [cart, customer, sellerKey]);

  const login = async event => {
    event.preventDefault(); setLoginError('');
    try {
      const result = await request('/session', { method: 'POST', body: JSON.stringify({ email, password }) });
      if (!['seller', 'store_admin', 'master'].includes(result.user?.role)) throw new Error('Esta cuenta no tiene acceso al punto de venta.');
      const nextKey = `ebc-pos-cart:${result.user.id || result.user.email}`;
      if (restoredCartKey.current && restoredCartKey.current !== nextKey) { setCart([]); setCustomer(customerSnapshot(null)); }
      setUser(result.user); setPassword('');
    } catch (error) { setLoginError(error.message); }
  };
  const logout = async () => {
    try { await request('/session', { method: 'DELETE' }); } catch { /* finalizar sesión local aunque la red falle */ }
    try { sessionStorage.removeItem(sellerKey); } catch { /* almacenamiento no disponible */ }
    setCart([]); setCustomer(customerSnapshot(null)); setUser(null); setPassword(''); setTab('sale');
  };
  const categories = useMemo(() => [...new Map(products.map(item => [item.categoryId, item.categoryName]).filter(([id, name]) => id && name))], [products]);
  const visibleProducts = useMemo(() => products.filter(product => {
    const term = normalize(search);
    const matchesSearch = !term || normalize(`${product.name} ${product.sku} ${product.barcode || product.code || ''} ${product.brand}`).includes(term);
    const matchesCategory = category === 'all' || product.categoryId === category;
    const matchesPrice = !maxPrice || Number(product.price) <= Number(maxPrice);
    const inStock = !product.trackInventory || Number(product.stock) > 0;
    return matchesSearch && matchesCategory && matchesPrice && (stockFilter === 'all' || (stockFilter === 'available' ? inStock : !inStock));
  }), [products, search, category, maxPrice, stockFilter]);
  const addProduct = product => {
    if (product.trackInventory && Number(product.stock) <= 0) return;
    setCart(current => {
      const found = current.find(item => item.productId === product.id);
      if (found) return current.map(item => item.productId === product.id ? { ...item, quantity: Math.min(item.quantity + 1, product.trackInventory ? Number(product.stock) : 999) } : item);
      return [...current, { productId: product.id, name: product.name, sku: product.sku || '', imageUrl: product.imageUrl, listPrice: Number(product.price) || 0, unitPrice: Number(product.price) || 0, quantity: 1, stock: product.stock, trackInventory: Boolean(product.trackInventory) }];
    });
  };
  const matchAndAdd = () => {
    const term = normalize(search);
    if (!term) return;
    const exact = products.filter(item => [item.sku, item.barcode, item.code, item.name].some(value => normalize(value) === term));
    const candidates = exact.length ? exact : visibleProducts;
    if (candidates.length === 1) { addProduct(candidates[0]); setSearch(''); setSaleError(''); }
    else setSaleError(candidates.length ? 'Hay varias coincidencias; selecciona el producto del catálogo.' : 'No encontramos ese producto.');
  };
  const filteredCategories = categories;
  const clearSale = () => { setCart([]); setCustomer(customerSnapshot(null)); setSearch(''); setSaleError(''); setPaymentReference(''); setAmountInput(''); setSale(null); clientRequestId.current = ''; requestFingerprint.current = ''; try { sessionStorage.removeItem(sellerKey); } catch { /* almacenamiento no disponible */ } };
  const clearWithConfirm = () => setConfirm({ title: 'Limpiar venta', message: '¿Quieres quitar el cliente y todos los productos del ticket?', action: () => { clearSale(); setConfirm(null); } });
  const openPayment = () => { if (!cart.length) return setSaleError('Agrega al menos un producto para cobrar.'); if (!customer.name.trim()) return setSaleError('Escribe el nombre del cliente o usa Consumidor final.'); setSaleError(''); setAmountInput(''); setModal('payment'); };
  const appendAmount = value => setAmountInput(current => `${current}${value}`.replace(/^0+(?=\d)/, ''));
  const addTender = value => setAmountInput(current => String((Number(current) || 0) + value));
  const breakdown = useMemo(() => { let rest = changeDue; return [100000, 50000, 20000, 10000, 5000, 2000, 1000, 500, 200, 100, 50].map(value => { const count = Math.floor(rest / value); rest -= count * value; return { value, count }; }).filter(item => item.count); }, [changeDue]);
  const finishSale = async () => {
    if (saving) return;
    if (paymentMethod === 'cash' && received < total) { setSaleError('El valor recibido no alcanza para cubrir el total.'); return; }
    setSaving(true); setSaleError('');
    try {
      const body = { clientRequestId: clientRequestId.current, customer: { ...(customer.id ? { customerId: customer.id } : {}), name: customer.name.trim(), ...(customer.document.trim() ? { document: customer.document.trim() } : {}), ...(customer.phone.trim() ? { phone: customer.phone.trim() } : {}) }, items: cart.map(item => ({ productId: item.productId, quantity: item.quantity, unitPrice: item.unitPrice })), paymentMethod, ...(paymentMethod === 'cash' ? { amountReceived: received } : { amountReceived: total }), ...(paymentMethod !== 'cash' && paymentReference.trim() ? { paymentReference: paymentReference.trim() } : {}) }; const fingerprint = JSON.stringify({ ...body, clientRequestId: undefined }); if (!clientRequestId.current || requestFingerprint.current !== fingerprint) { clientRequestId.current = uuid(); requestFingerprint.current = fingerprint; body.clientRequestId = clientRequestId.current; }
      const data = await request(`/sales?storeId=${encodeURIComponent(STORE)}`, { method: 'POST', body: JSON.stringify(body) });
      request(`/sales/products?storeId=${encodeURIComponent(STORE)}`).then(rows => setProducts((rows || []).map(product => ({ ...product, imageUrl: imageUrl(product.imageUrl), gallery: (product.gallery || []).map(imageUrl) })))).catch(() => {});
      setSale(data.sale); setModal(''); clientRequestId.current = ''; requestFingerprint.current = ''; 
      try { sessionStorage.removeItem(sellerKey); } catch { /* almacenamiento no disponible */ }
    } catch (error) {
      if (error.status === 409) {
        const issues = error.data?.items || [];
        setProducts(current => current.map(product => { const issue = issues.find(item => item.productId === product.id); return issue ? { ...product, stock: issue.available } : product; }));
        setCart(current => current.map(item => { const issue = issues.find(entry => entry.productId === item.productId); return issue ? { ...item, quantity: Math.max(0, Math.min(item.quantity, Number(issue.available) || 0)), stock: issue.available } : item; }).filter(item => item.quantity > 0));
        setModal(''); setSaleError(`Stock insuficiente. Ajustamos el ticket a la disponibilidad actual${issues.map(entry => { const product = products.find(row => row.id === entry.productId); return product ? `: ${product.name} (${entry.available})` : ''; }).join('')}. Revisa y vuelve a cobrar.`);
      } else if (error.status === 404) {
        const issues = error.data?.items || [];
        setCart(current => current.filter(item => !issues.some(entry => entry.productId === item.productId)));
        setModal(''); setSaleError(`Uno o más productos ya no existen o están inactivos${issues.length ? '; los retiramos del ticket' : ''}. Revisa la venta antes de reintentar.`);
      } else setSaleError(error.message || 'No se pudo registrar la venta. Puedes reintentar.');
    } finally { setSaving(false); }
  };

  useEffect(() => {
    const onKey = event => {
      if (event.key === 'F2') { event.preventDefault(); searchRef.current?.focus(); }
      if (event.key === 'F3') { event.preventDefault(); document.getElementById('pos-customer-search')?.focus(); }
      if (event.key === 'F4') { event.preventDefault(); if (!modal && !customerDialog) clearWithConfirm(); }
      if (event.key === 'F9') { event.preventDefault(); if (!modal && !customerDialog && !sale) openPayment(); }
      if (event.key === 'Escape') { if (customerDialog) { event.preventDefault(); event.stopPropagation(); setCustomerDialog(null); return; } if (modal) { event.preventDefault(); setModal(''); return; } if (confirm) { event.preventDefault(); setConfirm(null); return; } if (showReceipt) { event.preventDefault(); setShowReceipt(false); } }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  if (authLoading) return <div className="pos-login-screen"><div className="pos-login-card">Cargando sesión…</div></div>;
  if (!user) return <div className="pos-login-screen"><form className="pos-login-card" onSubmit={login}><div className="pos-brand-mark">EBC</div><p className="pos-eyebrow">Punto de venta</p><h1>Iniciar sesión</h1><p className="pos-muted">Usa tu usuario o correo y contraseña.</p><label>Usuario o correo<input autoComplete="username" value={email} onChange={event => setEmail(event.target.value)} required autoFocus /></label><label>Contraseña<input type="password" autoComplete="current-password" value={password} onChange={event => setPassword(event.target.value)} required /></label>{loginError && <div className="pos-alert" role="alert">{loginError}</div>}<button className="pos-primary" type="submit">Entrar al punto de venta</button><small>Acceso para vendedores y administradores de tienda.</small></form></div>;

  return <div className="pos-app">
    <div className="pos-titlebar" role="banner"><div className="pos-title-logo">EBC</div><div><strong>Importaciones EBC · Punto de venta</strong><small>{user.name || user.email} · {user.role === 'seller' ? 'Vendedor' : user.role === 'store_admin' ? 'Administrador de tienda' : 'Administrador'}</small></div><time>{now.toLocaleDateString('es-CO', { weekday: 'short', year: 'numeric', month: 'short', day: 'numeric' })} · {now.toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit' })}</time></div>
    <div className="pos-toolbar" role="toolbar" aria-label="Herramientas del punto de venta"><button className={tab === 'sale' ? 'selected' : ''} onClick={() => setTab('sale')}><b><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 4h16v16H4zM8 8h8v8H8z" /></svg></b> Venta</button><button className={tab === 'history' ? 'selected' : ''} onClick={() => setTab('history')}><b><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5h16v14H4zM8 9h8M8 12h8M8 15h5" /></svg></b> Ventas</button><button className={tab === 'customers' ? 'selected' : ''} onClick={() => setTab('customers')}><b><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="9" cy="8" r="3"/><path d="M3 19c0-3 2-5 6-5s6 2 6 5M16 5a3 3 0 0 1 0 6m2 3c2 .7 3 2 3 5"/></svg></b> Clientes</button><button onClick={clearWithConfirm}><b><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M9 7V4h6v3m3 0-1 13H7L6 7m3 3v7m6-7v7" /></svg></b> Limpiar <kbd>F4</kbd></button><button onClick={logout}><b><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10 4H5v16h5m4-4 4-4-4-4m4 4H9" /></svg></b> Salir</button><span className="pos-tool-spacer" /><span className="pos-shortcuts">F2 Buscar · F3 Cliente · F9 Cobrar · Esc Cerrar</span></div>
    {tab === 'history' ? <SalesHistory request={request} storeId={STORE} user={user} store={store} /> : tab === 'customers' ? <CustomersPage request={request} storeId={STORE} onSell={selected => { setCustomer(selected); setTab('sale'); }} /> : <>
      <div className="pos-main" role="main">
        <section className="pos-workspace">
          <div className="pos-panel pos-client-panel"><div className="pos-panel-title"><strong>Cliente</strong><button className="pos-secondary" onClick={() => setCustomer({ id: null, name: 'Consumidor final', documentType: '', document: '', phone: '', email: '', address: '', notes: '' })}>Consumidor final</button></div><div className="pos-client-fields"><CustomerPicker request={request} storeId={STORE} value={customer} onChange={setCustomer} onCreate={initial => setCustomerDialog(initial)} /></div></div>
          <div className="pos-panel pos-search-panel"><div className="pos-panel-title"><strong>Buscar producto</strong><span>Escanea o escribe nombre, SKU o código</span></div><div className="pos-search-line"><input ref={searchRef} value={search} onChange={event => setSearch(event.target.value)} onKeyDown={event => event.key === 'Enter' && (event.preventDefault(), matchAndAdd())} placeholder="Buscar o escanear código…" aria-label="Buscar producto" /><button className="pos-primary" onClick={matchAndAdd}>Agregar <kbd>Enter</kbd></button></div><div className="pos-filters"><label>Categoría<select value={category} onChange={event => setCategory(event.target.value)}><option value="all">Todas</option>{filteredCategories.map(([id, name]) => <option key={id} value={id}>{name}</option>)}</select></label><label>Precio hasta<input type="number" min="0" value={maxPrice} onChange={event => setMaxPrice(event.target.value)} placeholder="Sin límite" /></label><label>Inventario<select value={stockFilter} onChange={event => setStockFilter(event.target.value)}><option value="all">Todos</option><option value="available">Disponibles</option><option value="empty">Agotados</option></select></label><span>{visibleProducts.length} productos</span></div></div>
          <div className="pos-panel pos-catalog-panel"><div className="pos-panel-title"><strong>Catálogo</strong>{loadingProducts && <span>Cargando…</span>}</div>{productsError && <div className="pos-alert">{productsError} <button onClick={() => setUser(current => current ? { ...current } : current)}>Reintentar</button></div>}<div className="pos-product-grid">{visibleProducts.map(product => { const out = product.trackInventory && Number(product.stock) <= 0; return <button key={product.id} className={`pos-product-card ${out ? 'is-out' : ''}`} disabled={out} onClick={() => addProduct(product)}><span className="pos-product-image">{product.imageUrl ? <img src={product.imageUrl} alt="" /> : <span>▧</span>}{product.trackInventory && <small>{out ? 'Agotado' : `${product.stock} disp.`}</small>}</span><span className="pos-product-name">{product.name}</span><span className="pos-product-meta">{product.sku || product.brand || 'Producto'}</span><strong>{money(product.price)}</strong></button>; })}{!loadingProducts && !productsError && !visibleProducts.length && <div className="pos-empty">No hay coincidencias.</div>}</div></div>
        </section>
        <aside className="pos-panel pos-ticket-panel"><div className="pos-panel-title"><strong>Ticket de venta</strong><span>{cart.reduce((sum, item) => sum + item.quantity, 0)} unidades</span></div><div className="pos-ticket-table-wrap"><table className="pos-ticket-table"><thead><tr><th>Producto</th><th>Cant.</th><th>Precio unit.</th><th>Subtotal</th><th></th></tr></thead><tbody>{cart.map(item => <tr key={item.productId}><td className="pos-ticket-product">{item.imageUrl ? <img src={item.imageUrl} onError={event => { event.currentTarget.style.visibility = 'hidden'; }} alt="" /> : <span className="pos-ticket-no-image">▧</span>}<span>{item.name}<small>{item.sku}</small></span></td><td><input aria-label={`Cantidad de ${item.name}`} type="number" min="1" max={item.trackInventory ? item.stock : 999} step="1" value={item.quantity} onChange={event => { const value = Math.max(1, Math.floor(Number(event.target.value) || 1)); setCart(current => current.map(row => row.productId === item.productId ? { ...row, quantity: Math.min(value, row.trackInventory ? Number(row.stock) : 999) } : row)); }} /></td><td><label className="pos-unit-price"><input aria-label={`Precio unitario de ${item.name}`} type="number" min="0" max="1000000000" step="1" value={item.unitPrice} onChange={event => { const value = Math.floor(Math.max(0, Math.min(1000000000, Number(event.target.value) || 0))); setCart(current => current.map(row => row.productId === item.productId ? { ...row, unitPrice: value } : row)); }} />{item.unitPrice !== item.listPrice && <small>Lista {money(item.listPrice)}</small>}</label></td><td>{money(item.quantity * item.unitPrice)}</td><td><button className="pos-remove" aria-label={`Quitar ${item.name}`} onClick={() => setCart(current => current.filter(row => row.productId !== item.productId))}>×</button></td></tr>)}</tbody></table>{!cart.length && <div className="pos-ticket-empty">Agrega productos desde el catálogo o con el lector.</div>}</div><div className="pos-ticket-bottom">{saleError && <div className="pos-alert" role="alert">{saleError}</div>}<div className="pos-total"><span>Total</span><strong>{money(total)}</strong></div><button className="pos-charge-button" onClick={openPayment}>Cobrar <kbd>F9</kbd></button></div></aside>
      </div>
    </>}
    {customerDialog && <CustomerDialog request={request} storeId={STORE} initial={customerDialog} onClose={() => setCustomerDialog(null)} onSaved={saved => { setCustomer(saved); setCustomerDialog(null); }} onUseExisting={existing => { setCustomer(existing); setCustomerDialog(null); }} />}
    {modal === 'payment' && <div className="pos-modal-scrim" onClick={event => event.target === event.currentTarget && setModal('')}><section className="pos-payment-modal" role="dialog" aria-modal="true" aria-labelledby="pos-pay-title"><div className="pos-payment-heading"><h2 id="pos-pay-title">Cobrar venta</h2><button onClick={() => setModal('')} aria-label="Cerrar">×</button></div><div className="pos-payment-total">Total a pagar <strong>{money(total)}</strong></div><div className="pos-payment-grid"><div className="pos-payment-left"><label className="pos-payment-method">Medio de pago<select value={paymentMethod} onChange={event => setPaymentMethod(event.target.value)}>{paymentMethods.map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select></label>{paymentMethod === 'cash' ? <><label className="pos-cash-input">Recibido<input value={amountInput} onChange={event => setAmountInput(event.target.value.replace(/\D/g, ''))} inputMode="numeric" placeholder="0" /></label><div className="pos-denomination-group"><span>Billetes</span><div className="pos-denominations">{denominations.map(value => <button key={value} className={`pos-denomination bill bill-${value}`} onClick={() => addTender(value)} aria-label={`Agregar billete de ${money(value)}`}><BillGraphic value={value} /></button>)}</div></div><div className="pos-denomination-group"><span>Monedas</span><div className="pos-coins">{coins.map(value => <button key={value} className={`pos-denomination coin coin-${value}`} onClick={() => addTender(value)} aria-label={`Agregar moneda de ${money(value)}`}><CoinGraphic value={value} /></button>)}</div></div><div className="pos-cash-actions"><button className="pos-secondary" onClick={() => setAmountInput(String(total))}>Pago exacto</button><button className="pos-secondary" onClick={() => setAmountInput('')}>Borrar</button></div></> : <label className="pos-payment-method">Referencia (opcional)<input value={paymentReference} onChange={event => setPaymentReference(event.target.value)} placeholder="Número de autorización o referencia" /></label>}</div><div className="pos-payment-right"><div className="pos-keypad" aria-label="Teclado numérico">{['1','2','3','4','5','6','7','8','9','C','0','⌫'].map(key => <button key={key} onClick={() => key === 'C' ? setAmountInput('') : key === '⌫' ? setAmountInput(value => value.slice(0,-1)) : appendAmount(key)}>{key}</button>)}</div>{paymentMethod === 'cash' && <div className="pos-change-card"><div><span>Cambio</span><strong className={received < total ? 'is-pending' : ''}>{money(changeDue)}</strong></div>{received >= total && <small>Desglose sugerido: {breakdown.length ? breakdown.map(item => `${item.count} × ${money(item.value)}`).join(' · ') : 'Sin cambio'}</small>}</div>}<button className="pos-charge-button" disabled={saving || (paymentMethod === 'cash' && received < total)} onClick={finishSale}>{saving ? 'Registrando…' : 'Confirmar venta'}</button>{saleError && <div className="pos-alert" role="alert">{saleError}</div>}</div></div></section></div>}
    {confirm && <div className="pos-modal-scrim"><section className="pos-confirm-modal" role="dialog" aria-modal="true"><h2>{confirm.title}</h2><p>{confirm.message}</p><div><button className="pos-secondary" onClick={() => setConfirm(null)}>Cancelar</button><button className="pos-danger" onClick={confirm.action}>Limpiar ticket</button></div></section></div>}
    {sale && !showReceipt && <div className="pos-modal-scrim"><section className="pos-confirm-sale" role="dialog" aria-modal="true"><div className="pos-success-mark">✓</div><p>Venta registrada</p><h2>{sale.number}</h2><strong>{money(sale.total)}</strong>{sale.change > 0 && <span>Cambio: {money(sale.change)}</span>}<button className="pos-secondary" onClick={() => setShowReceipt(true)}>Imprimir tirilla</button><button className="pos-primary" onClick={() => { setShowReceipt(false); clearSale(); setTab('sale'); }}>Nueva venta</button></section></div>}
    {sale && showReceipt && <Receipt sale={sale} store={store} onClose={() => setShowReceipt(false)} />}
  </div>;
}
