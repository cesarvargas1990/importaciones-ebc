import http from 'node:http';
import { randomUUID } from 'node:crypto';

const port = Number(process.env.POS_MOCK_PORT || 3030);
const sessions = new Map();
const sales = [];
const customers = [
  { id: randomUUID(), name: 'María Fernanda Torres', documentType: 'CC', document: '52123456', phone: '3001234567', email: 'maria@example.test', address: 'Bogotá', notes: '', createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() },
  { id: randomUUID(), name: 'Juan David Pérez', documentType: 'CC', document: '80111222', phone: '3105550199', email: '', address: '', notes: '', createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() },
];
const idem = new Map();
let nextNumber = 1;
const products = [
  { id: 'demo-1', name: 'Crema hidratante de coco', sku: 'EBC-001', brand: 'Demo', categoryId: 'beauty', categoryName: 'Belleza', price: 28000, imageUrl: '', gallery: [], trackInventory: true, stock: 8, visibleInStore: true },
  { id: 'demo-2', name: 'Vaso térmico acero', sku: 'EBC-002', brand: 'Demo', categoryId: 'home', categoryName: 'Hogar', price: 42000, imageUrl: '', gallery: [], trackInventory: true, stock: 0, visibleInStore: false },
  { id: 'demo-3', name: 'Organizador multiuso', sku: 'EBC-003', brand: '', categoryId: 'home', categoryName: 'Hogar', price: 19000, imageUrl: '', gallery: [], trackInventory: false, stock: null, visibleInStore: true },
];
const store = { name: 'Importaciones EBC · DEMO', address: 'Tienda de prueba', phone: '300 000 0000', logoUrl: '' };
const json = (res, status, data, extra = {}) => { res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', ...extra }); res.end(JSON.stringify(data)); };
const readBody = req => new Promise((resolve, reject) => { const chunks = []; req.on('data', chunk => chunks.push(chunk)); req.on('end', () => { try { resolve(JSON.parse(Buffer.concat(chunks).toString() || '{}')); } catch (error) { reject(error); } }); req.on('error', reject); });
const fail = (res, status, error, items) => json(res, status, { error, ...(items ? { items } : {}) });
const server = http.createServer(async (req, res) => {
  const origin = req.headers.origin || `http://localhost:5173`;
  res.setHeader('access-control-allow-origin', origin);
  res.setHeader('access-control-allow-credentials', 'true');
  res.setHeader('access-control-allow-headers', 'content-type');
  res.setHeader('access-control-allow-methods', 'GET,POST,PATCH,DELETE,OPTIONS');
  if (req.method === 'OPTIONS') return json(res, 204, {});
  const url = new URL(req.url, `http://localhost:${port}`);
  const cookie = req.headers.cookie || '';
  const sid = cookie.match(/posmock=([^;]+)/)?.[1];
  const user = sessions.get(sid);
  try {
    if (url.pathname.endsWith('/session') && req.method === 'GET') return user ? json(res, 200, { user }) : fail(res, 401, 'Inicia sesión.');
    if (url.pathname.endsWith('/session') && req.method === 'POST') {
      const body = await readBody(req);
      const username = String(body.email || '').toLowerCase();
      if (!['vendedor', 'admin'].includes(username) || body.password !== 'DemoPass1!') return fail(res, 401, 'Usuario o contraseña incorrectos.');
      const nextUser = { id: username === 'vendedor' ? 'demo-seller' : 'demo-admin', email: `${username}@demo.local`, name: username === 'vendedor' ? 'Vendedor Demo' : 'Admin Demo', role: username === 'vendedor' ? 'seller' : 'store_admin', storeIds: ['importaciones-ebc'] };
      const token = randomUUID(); sessions.set(token, nextUser);
      return json(res, 200, { user: nextUser }, { 'set-cookie': `posmock=${token}; Path=/; HttpOnly; SameSite=Lax` });
    }
    if (url.pathname.endsWith('/session') && req.method === 'DELETE') { sessions.delete(sid); return json(res, 200, { ok: true }, { 'set-cookie': 'posmock=; Path=/; Max-Age=0; SameSite=Lax' }); }
    if (!user) return fail(res, 401, 'Inicia sesión.');
    if (url.pathname.endsWith('/customers') && req.method === 'GET') {
      const query = (url.searchParams.get('q') || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('es-CO');
      const norm = value => String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('es-CO');
      const compact = value => norm(value).replace(/[.\s-]/g, '');
      const filtered = customers.filter(customer => !query || norm(`${customer.name} ${customer.document} ${customer.phone}`).includes(query) || compact(customer.document).includes(compact(query)) || compact(customer.phone).includes(compact(query))).sort((a, b) => a.name.localeCompare(b.name, 'es'));
      const page = Number(url.searchParams.get('page') || 1); const pageSize = Math.min(50, Number(url.searchParams.get('pageSize') || 20));
      return json(res, 200, { customers: filtered.slice((page - 1) * pageSize, page * pageSize), total: filtered.length, page, pageSize });
    }
    if (url.pathname.endsWith('/customers') && req.method === 'POST') {
      const body = await readBody(req); if (!String(body.name || '').trim()) return fail(res, 400, 'El nombre es obligatorio.');
      const normalizeDocument = value => String(value || '').replace(/[.\s-]/g, '').toLocaleLowerCase('es-CO');
      const duplicate = body.document && customers.find(customer => normalizeDocument(customer.document) === normalizeDocument(body.document));
      if (duplicate) return json(res, 409, { error: 'Ya existe un cliente con ese documento.', customer: duplicate });
      const now = new Date().toISOString(); const customer = { ...body, id: randomUUID(), createdAt: now, updatedAt: now }; customers.push(customer); return json(res, 201, { customer });
    }
    const customerMatch = url.pathname.match(/\/customers\/([^/]+)$/);
    if (customerMatch && req.method === 'PATCH') {
      const customer = customers.find(row => row.id === customerMatch[1]); if (!customer) return fail(res, 404, 'Cliente no encontrado.');
      const body = await readBody(req); const normalizeDocument = value => String(value || '').replace(/[.\s-]/g, '').toLocaleLowerCase('es-CO');
      const nextDocument = body.document ?? customer.document; const duplicate = nextDocument && customers.find(row => row.id !== customer.id && normalizeDocument(row.document) === normalizeDocument(nextDocument));
      if (duplicate) return json(res, 409, { error: 'Ya existe un cliente con ese documento.', customer: duplicate });
      Object.assign(customer, body, { updatedAt: new Date().toISOString() }); return json(res, 200, { customer });
    }
    if (url.pathname.endsWith('/sales/products') && req.method === 'GET') return json(res, 200, products);
    if (url.pathname.endsWith('/public/catalog') && req.method === 'GET') return json(res, 200, { store: { name: store.name }, settings: { storeName: store.name, locationAddress: store.address, whatsappNumber: store.phone, logoUrl: store.logoUrl } });
    if (url.pathname.endsWith('/sales') && req.method === 'GET') {
      const page = Number(url.searchParams.get('page') || 1); const pageSize = Math.min(100, Number(url.searchParams.get('pageSize') || 25));
      const filtered = sales.filter(sale => (user.role !== 'seller' || sale.seller.id === user.id) && (!url.searchParams.get('status') || url.searchParams.get('status') === 'all' || sale.status === url.searchParams.get('status')));
      return json(res, 200, { sales: filtered.slice((page - 1) * pageSize, page * pageSize), total: filtered.length, page, pageSize, sellers: [{ id: 'demo-seller', name: 'Vendedor Demo' }], summary: { count: filtered.filter(sale => sale.status !== 'voided').length, totalAmount: filtered.filter(sale => sale.status !== 'voided').reduce((sum, sale) => sum + sale.total, 0), units: filtered.filter(sale => sale.status !== 'voided').reduce((sum, sale) => sum + sale.items.reduce((total, item) => total + item.quantity, 0), 0), byPaymentMethod: [], byDay: [], bySeller: [], voidedCount: filtered.filter(sale => sale.status === 'voided').length, voidedAmount: filtered.filter(sale => sale.status === 'voided').reduce((sum, sale) => sum + sale.total, 0) } });
    }
    if (url.pathname.endsWith('/sales') && req.method === 'POST') {
      const body = await readBody(req);
      if (!body.clientRequestId || !body.customer?.name || !Array.isArray(body.items) || !body.items.length) return fail(res, 400, 'Completa el cliente y agrega productos.');
      if (idem.has(body.clientRequestId)) return json(res, 200, { sale: idem.get(body.clientRequestId) });
      const unavailable = body.items.map(item => { const product = products.find(row => row.id === item.productId); return !product ? { productId: item.productId, available: 0, missing: true } : product.trackInventory && item.quantity > product.stock ? { productId: item.productId, available: product.stock } : null; }).filter(Boolean);
      if (unavailable.some(item => item.missing)) return fail(res, 404, 'Producto no disponible.', unavailable);
      if (unavailable.length) return fail(res, 409, 'Stock insuficiente.', unavailable);
      const savedCustomer = body.customer.customerId ? customers.find(row => row.id === body.customer.customerId) : null;
      if (body.customer.customerId && !savedCustomer) return fail(res, 404, 'Cliente no encontrado.');
      const customerSnapshot = savedCustomer ? { id: savedCustomer.id, name: savedCustomer.name, document: savedCustomer.document || '', phone: savedCustomer.phone || '' } : { id: null, ...body.customer };
      const items = body.items.map(item => { const product = products.find(row => row.id === item.productId); if (product.trackInventory) product.stock -= item.quantity; return { productId: product.id, name: product.name, sku: product.sku, imageUrl: product.imageUrl, quantity: item.quantity, unitPrice: item.unitPrice, listPrice: product.price, subtotal: item.unitPrice * item.quantity }; });
      const total = items.reduce((sum, item) => sum + item.subtotal, 0); const received = body.paymentMethod === 'cash' ? Number(body.amountReceived) : total;
      const sale = { id: randomUUID(), number: `V-${String(nextNumber++).padStart(6, '0')}`, createdAt: new Date().toISOString(), seller: { id: user.id, name: user.name }, customer: customerSnapshot, items, total, paymentMethod: body.paymentMethod, amountReceived: received, change: Math.max(0, received - total), paymentReference: body.paymentReference || '', notes: body.notes || '', status: 'completed', voidedAt: null, voidedBy: null, voidReason: '' };
      sales.unshift(sale); idem.set(body.clientRequestId, sale); return json(res, 201, { sale });
    }
    const voidMatch = url.pathname.match(/\/sales\/([^/]+)\/void$/);
    if (voidMatch && req.method === 'POST') {
      if (user.role === 'seller') return fail(res, 403, 'Solo un administrador puede anular ventas.');
      const sale = sales.find(item => item.id === voidMatch[1]); if (!sale) return fail(res, 404, 'Venta no encontrada.'); if (sale.status === 'voided') return fail(res, 409, 'La venta ya está anulada.');
      const body = await readBody(req); if (String(body.reason || '').trim().length < 3) return fail(res, 400, 'Escribe el motivo de anulación.');
      sale.status = 'voided'; sale.voidedAt = new Date().toISOString(); sale.voidedBy = { id: user.id, name: user.name }; sale.voidReason = body.reason.trim();
      sale.items.forEach(item => { const product = products.find(row => row.id === item.productId); if (product?.trackInventory) product.stock += item.quantity; }); return json(res, 200, { sale });
    }
    return fail(res, 404, `Ruta mock no encontrada: ${req.method} ${url.pathname}`);
  } catch (error) { console.error(error); return fail(res, 400, 'JSON inválido.'); }
});
server.listen(port, '127.0.0.1', () => console.log(`Mock POS listo en http://127.0.0.1:${port}/storeadmin/api`));
