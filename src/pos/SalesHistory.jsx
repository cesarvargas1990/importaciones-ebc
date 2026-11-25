import { useCallback, useEffect, useRef, useState } from 'react';
import './salesHistory.css';
import Receipt from './Receipt.jsx';

const money = value => `$${Number(value || 0).toLocaleString('es-CO')} COP`;
const bogotaDate = date => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Bogota', year: 'numeric', month: '2-digit', day: '2-digit' }).format(date);
const paymentNames = { cash: 'Efectivo', card: 'Tarjeta', transfer: 'Transferencia', nequi: 'Nequi', daviplata: 'Daviplata' };
function dateShift(value, days) { const date = new Date(`${value}T12:00:00-05:00`); date.setDate(date.getDate() + days); return bogotaDate(date); }
function monthStart(value) { return `${value.slice(0, 7)}-01`; }
function csvCell(value) { let text = String(value ?? ''); if (/^[\s\u0000-\u001f]*[=+@\-]/.test(text)) text = `'${text}`; return `"${text.replaceAll('"', '""')}"`; }

export default function SalesHistory({ request, storeId, user, store }) {
  const today = bogotaDate(new Date());
  const [preset, setPreset] = useState('today');
  const [range, setRange] = useState({ from: today, to: today });
  const [paymentMethod, setPaymentMethod] = useState('');
  const [sellerId, setSellerId] = useState('');
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('all');
  const [page, setPage] = useState(1);
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [expanded, setExpanded] = useState({});
  const [exporting, setExporting] = useState(false);
  const [reload, setReload] = useState(0);
  const [receiptSale, setReceiptSale] = useState(null);
  const [voidDialog, setVoidDialog] = useState(null);
  const [voidReason, setVoidReason] = useState('');
  const [voidError, setVoidError] = useState('');
  const [voiding, setVoiding] = useState(false);
  const sequence = useRef(0);
  const canSeeSellers = ['master', 'store_admin'].includes(user?.role);
  const setQuickRange = key => {
    setPreset(key);
    if (key === 'today') setRange({ from: today, to: today });
    if (key === 'yesterday') { const d = dateShift(today, -1); setRange({ from: d, to: d }); }
    if (key === 'month') setRange({ from: monthStart(today), to: today });
    if (key === 'lastMonth') { const first = new Date(`${monthStart(today)}T12:00:00-05:00`); first.setMonth(first.getMonth() - 1); const from = bogotaDate(new Date(first.getFullYear(), first.getMonth(), 1, 12)); const to = dateShift(monthStart(today), -1); setRange({ from, to }); }
    setPage(1);
  };
  const params = useCallback((pageNumber = page) => {
    const search = new URLSearchParams({ storeId, from: range.from, to: range.to, page: String(pageNumber), pageSize: '25' });
    search.set('status', status);
    if (paymentMethod) search.set('paymentMethod', paymentMethod);
    if (sellerId && canSeeSellers) search.set('sellerId', sellerId);
    if (query.trim()) search.set('q', query.trim());
    return search;
  }, [storeId, range, paymentMethod, sellerId, canSeeSellers, query, page, status]);
  useEffect(() => {
    const id = ++sequence.current; let active = true;
    setLoading(true); setError('');
    request(`/sales?${params()}`).then(data => { if (active && sequence.current === id) setResult(data); }).catch(err => { if (active && sequence.current === id) setError(err.message || 'No se pudieron cargar las ventas.'); }).finally(() => { if (active && sequence.current === id) setLoading(false); });
    return () => { active = false; };
  }, [request, params, reload]);
  const exportCsv = async () => {
    setExporting(true); setError('');
    try {
      const first = await request(`/sales?${params(1)}`);
      let all = first.sales || [];
      const pages = Math.ceil(Number(first.total || 0) / Math.max(1, Number(first.pageSize || 100)));
      for (let p = 2; p <= pages; p += 1) { const next = await request(`/sales?${params(p)}`); all = all.concat(next.sales || []); }
      const rows = [['Número', 'Fecha', 'Estado', 'Motivo de anulación', 'Vendedor', 'Cliente', 'Documento', 'Medio de pago', 'Total', 'Recibido', 'Cambio', 'Referencia', 'Notas', 'Productos']];
      all.forEach(sale => rows.push([sale.number, new Date(sale.createdAt).toLocaleString('es-CO', { timeZone: 'America/Bogota' }), sale.status === 'voided' ? 'Anulada' : 'Completada', sale.voidReason, sale.seller?.name, sale.customer?.name, sale.customer?.document, paymentNames[sale.paymentMethod] || sale.paymentMethod, sale.total, sale.amountReceived, sale.change, sale.paymentReference, sale.notes, (sale.items || []).map(item => `${item.name} x${item.quantity} @ ${item.unitPrice}`).join('; ')]));
      const blob = new Blob(['\ufeff' + rows.map(row => row.map(csvCell).join(',')).join('\r\n')], { type: 'text/csv;charset=utf-8' });
      const url = URL.createObjectURL(blob); const anchor = document.createElement('a'); anchor.href = url; anchor.download = `ventas-${range.from}-${range.to}.csv`; anchor.click(); URL.revokeObjectURL(url);
    } catch (err) { setError(err.message || 'No se pudo exportar el CSV.'); }
    finally { setExporting(false); }
  };
  const voidSale = async () => {
    const reason = voidReason.trim();
    if (reason.length < 3 || reason.length > 300) { setVoidError('Escribe un motivo de 3 a 300 caracteres.'); return; }
    setVoiding(true); setVoidError('');
    try {
      await request(`/sales/${encodeURIComponent(voidDialog.id)}/void?storeId=${encodeURIComponent(storeId)}`, { method: 'POST', body: JSON.stringify({ reason }) });
      setVoidDialog(null); setVoidReason(''); setReload(value => value + 1);
    } catch (err) { setVoidError(err.message || 'No se pudo anular la venta.'); }
    finally { setVoiding(false); }
  };
  const summary = result?.summary || {};
  const pageCount = Math.max(1, Math.ceil((result?.total || 0) / Math.max(1, result?.pageSize || 25)));
  return <section className="sales-history" aria-label="Control de ventas">
    <div className="sh-titlebar" role="heading" aria-level="2"><span>▣</span><strong>Historial de ventas</strong><a href="/sales">Abrir punto de venta ↗</a></div>
    <div className="sh-toolbar"><div className="sh-presets">{[['today','Hoy'],['yesterday','Ayer'],['month','Este mes'],['lastMonth','Mes pasado']].map(([key,label]) => <button type="button" className={preset === key ? 'selected' : ''} key={key} onClick={() => setQuickRange(key)}>▣ {label}</button>)}</div><button type="button" className="sh-export" onClick={exportCsv} disabled={exporting || loading}>⇩ {exporting ? 'Preparando…' : 'Exportar CSV'}</button></div>
    <div className="sh-filters"><label>Desde<input type="date" value={range.from} onChange={e => { setPreset('custom'); setRange(v => ({ ...v, from: e.target.value })); setPage(1); }} /></label><label>Hasta<input type="date" value={range.to} onChange={e => { setPreset('custom'); setRange(v => ({ ...v, to: e.target.value })); setPage(1); }} /></label><label>Medio de pago<select value={paymentMethod} onChange={e => { setPaymentMethod(e.target.value); setPage(1); }}><option value="">Todos</option>{Object.entries(paymentNames).map(([key,name]) => <option key={key} value={key}>{name}</option>)}</select></label><label>Estado<select value={status} onChange={e => { setStatus(e.target.value); setPage(1); }}><option value="all">Todos</option><option value="completed">Completadas</option><option value="voided">Anuladas</option></select></label>{canSeeSellers && <label>Vendedor<select value={sellerId} onChange={e => { setSellerId(e.target.value); setPage(1); }}><option value="">Todos</option>{(result?.sellers || []).map(s => <option key={s.id} value={s.id}>{s.name}</option>)}</select></label>}<label className="sh-search">Buscar<input type="search" value={query} onChange={e => { setQuery(e.target.value); setPage(1); }} placeholder="Número, cliente o documento" /></label></div>
    <div className="sh-summary"><article><small>Ventas completadas</small><strong>{summary.count ?? '—'}</strong></article><article><small>Total vendido</small><strong>{money(summary.totalAmount)}</strong></article><article><small>Unidades</small><strong>{summary.units ?? '—'}</strong></article><article className="sh-payment-card"><small>Por medio de pago</small>{(summary.byPaymentMethod || []).length ? summary.byPaymentMethod.map(row => <span key={row.method}>{paymentNames[row.method] || row.method}: <b>{money(row.total)}</b> <i>({row.count})</i></span>) : <span>Sin movimientos</span>}</article><article className="sh-void-summary"><small>Ventas anuladas</small><strong>{summary.voidedCount ?? 0}</strong><span>Total anulado: <b>{money(summary.voidedAmount)}</b></span></article></div>
    {(range.from.slice(0,7) === range.to.slice(0,7) && (preset === 'month' || preset === 'lastMonth' || preset === 'custom')) && <div className="sh-breakdowns"><section><h3>Resumen por día</h3>{(summary.byDay || []).length ? (summary.byDay || []).map(row => <span key={row.date}>{row.date}: <b>{row.count}</b> · {money(row.total)}</span>) : <p>Sin ventas en el periodo.</p>}</section><section><h3>Resumen por vendedor</h3>{(summary.bySeller || []).length ? (summary.bySeller || []).map(row => <span key={row.sellerId}>{row.name}: <b>{row.count}</b> · {money(row.total)}</span>) : <p>Sin ventas en el periodo.</p>}</section></div>}
    {error && <div className="sh-error" role="alert">{error} <button onClick={() => setReload(value => value + 1)}>Reintentar</button></div>}
    <div className="sh-table-wrap"><table><thead><tr><th></th><th>Número</th><th>Fecha</th><th>Cliente</th><th>Vendedor</th><th>Pago</th><th>Unidades</th><th>Total</th><th>Acciones</th></tr></thead><tbody>{loading && <tr><td colSpan="9" className="sh-state">Cargando ventas…</td></tr>}{!loading && !error && !(result?.sales || []).length && <tr><td colSpan="9" className="sh-state">No hay ventas para los filtros seleccionados.</td></tr>}{!loading && (result?.sales || []).map(sale => <ReactRow key={sale.id} sale={sale} expanded={!!expanded[sale.id]} toggle={() => setExpanded(v => ({ ...v, [sale.id]: !v[sale.id] }))} onPrint={() => setReceiptSale(sale)} onVoid={() => { setVoidDialog(sale); setVoidReason(''); setVoidError(''); }} canVoid={canSeeSellers} />)}</tbody></table></div>
    <div className="sh-paging"><span>{result?.total || 0} ventas · Página {page} de {pageCount}</span><button disabled={page <= 1 || loading} onClick={() => setPage(p => p - 1)}>← Anterior</button><button disabled={page >= pageCount || loading} onClick={() => setPage(p => p + 1)}>Siguiente →</button></div>
    {receiptSale && <Receipt sale={receiptSale} store={store} onClose={() => setReceiptSale(null)} />}
    {voidDialog && <div className="sh-dialog-backdrop" role="presentation"><section className="sh-void-dialog" role="dialog" aria-modal="true" aria-labelledby="sh-void-title"><h2 id="sh-void-title">Anular venta {voidDialog.number}</h2><p>La anulación quedará registrada y no se podrá deshacer.</p><label>Motivo<textarea minLength="3" maxLength="300" rows="4" value={voidReason} onChange={event => setVoidReason(event.target.value)} placeholder="Indica el motivo de la anulación" /></label>{voidError && <div className="sh-error" role="alert">{voidError}</div>}<div className="sh-dialog-actions"><button type="button" onClick={() => setVoidDialog(null)} disabled={voiding}>Cancelar</button><button type="button" className="sh-confirm-void" onClick={voidSale} disabled={voiding || voidReason.trim().length < 3}>{voiding ? 'Anulando…' : 'Confirmar anulación'}</button></div></section></div>}
  </section>;
}

function ReactRow({ sale, expanded, toggle, onPrint, onVoid, canVoid }) {
  const units = (sale.items || []).reduce((sum, item) => sum + Number(item.quantity || 0), 0);
  return <>
    <tr className={`sh-sale-row ${sale.status === 'voided' ? 'is-voided' : ''}`}><td><button className="sh-expand" onClick={toggle} aria-label={expanded ? 'Ocultar detalle' : 'Ver detalle'}>{expanded ? '−' : '+'}</button></td><td><b>{sale.number}</b><small className="sh-status">{sale.status === 'voided' ? 'ANULADA' : 'COMPLETADA'}</small></td><td>{new Date(sale.createdAt).toLocaleString('es-CO', { timeZone: 'America/Bogota' })}{sale.status === 'voided' && sale.voidedAt && <small>Anulada: {new Date(sale.voidedAt).toLocaleString('es-CO', { timeZone: 'America/Bogota' })}</small>}</td><td>{sale.customer?.name}{sale.customer?.document && <small>{sale.customer.document}</small>}</td><td>{sale.seller?.name || '—'}</td><td>{paymentNames[sale.paymentMethod] || sale.paymentMethod}</td><td>{units}</td><td className="sh-total">{money(sale.total)}</td><td className="sh-actions"><button type="button" onClick={onPrint}>Reimprimir tirilla</button>{canVoid && sale.status !== 'voided' && <button type="button" className="sh-void-button" onClick={onVoid}>Anular</button>}</td></tr>
    {expanded && <tr className={`sh-detail ${sale.status === 'voided' ? 'is-voided' : ''}`}><td colSpan="9"><div className="sh-detail-content">{sale.status === 'voided' && <p className="sh-void-reason"><b>Anulada por:</b> {sale.voidedBy?.name || '—'} · <b>Motivo:</b> {sale.voidReason || '—'}</p>}<table><thead><tr><th>Producto</th><th>SKU</th><th>Cant.</th><th>Precio</th><th>Lista</th><th>Subtotal</th></tr></thead><tbody>{(sale.items || []).map((item,index) => <tr key={`${item.productId}-${index}`}><td><span className="sh-product">{item.imageUrl && <img src={item.imageUrl} alt="" />}<b>{item.name}</b></span></td><td>{item.sku || '—'}</td><td>{item.quantity}</td><td>{money(item.unitPrice)}</td><td>{Number(item.listPrice) !== Number(item.unitPrice) ? money(item.listPrice) : '—'}</td><td>{money(item.subtotal)}</td></tr>)}</tbody></table><div className="sh-receipt"><span>Recibido: <b>{money(sale.amountReceived)}</b></span><span>Cambio: <b>{money(sale.change)}</b></span><span>Referencia: <b>{sale.paymentReference || '—'}</b></span>{sale.notes && <span>Notas: <b>{sale.notes}</b></span>}</div></div></td></tr>}
  </>;
}
