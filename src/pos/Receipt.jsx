import './receipt.css';
import { createPortal } from 'react-dom';

const money = value => new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 }).format(Number(value) || 0);
const methodNames = { cash: 'Efectivo', card: 'Tarjeta', transfer: 'Transferencia', nequi: 'Nequi', daviplata: 'Daviplata' };

export default function Receipt({ sale, store = {}, onClose }) {
  const date = sale.createdAt ? new Date(sale.createdAt) : new Date();
  const content = <div className="pos-receipt-overlay"><section className="pos-receipt-dialog" role="dialog" aria-modal="true" aria-label="Tirilla de venta"><div className="pos-receipt-screen-actions"><strong>Vista previa de tirilla</strong><button type="button" onClick={onClose} aria-label="Cerrar">×</button></div><article className={`pos-receipt-print ${sale.status === 'voided' ? 'is-voided' : ''}`}>
    {sale.status === 'voided' && <div className="pos-receipt-void">ANULADA</div>}
    {store.logoUrl && <img className="pos-receipt-logo" src={store.logoUrl} alt={store.name || 'Logo de la tienda'} />}
    <h1>{store.name || 'Importaciones EBC'}</h1>
    {store.address && <p>{store.address}</p>}{store.phone && <p>Tel. {store.phone}</p>}
    <hr /><h2>Comprobante de venta</h2><p><b>Venta:</b> {sale.number}</p><p><b>Fecha:</b> {date.toLocaleString('es-CO', { timeZone: 'America/Bogota' })}</p><p><b>Atendió:</b> {sale.seller?.name || 'Vendedor'}</p>
    <hr /><p><b>Cliente:</b> {sale.customer?.name || 'Consumidor final'}</p>{sale.customer?.document && <p><b>Cédula:</b> {sale.customer.document}</p>}{sale.customer?.phone && <p><b>Teléfono:</b> {sale.customer.phone}</p>}
    <hr /><table><thead><tr><th>Producto</th><th>Cant.</th><th>Unit.</th><th>Total</th></tr></thead><tbody>{(sale.items || []).map((item, index) => <tr key={`${item.productId}-${index}`}><td>{item.name}{item.sku && <small>{item.sku}</small>}</td><td>{item.quantity}</td><td>{money(item.unitPrice)}</td><td>{money(item.subtotal ?? item.quantity * item.unitPrice)}</td></tr>)}</tbody></table>
    <hr /><div className="pos-receipt-total"><span>TOTAL</span><strong>{money(sale.total)}</strong></div><p><b>Medio de pago:</b> {methodNames[sale.paymentMethod] || sale.paymentMethod}</p>{sale.paymentReference && <p><b>Referencia:</b> {sale.paymentReference}</p>}{sale.amountReceived != null && <p><b>Recibido:</b> {money(sale.amountReceived)}</p>}{sale.change > 0 && <p><b>Cambio:</b> {money(sale.change)}</p>}{sale.status === 'voided' && <><p><b>Anulada:</b> {sale.voidedAt ? new Date(sale.voidedAt).toLocaleString('es-CO', { timeZone: 'America/Bogota' }) : ''}</p>{sale.voidReason && <p><b>Motivo:</b> {sale.voidReason}</p>}</>}
    <hr /><p className="pos-receipt-footer">Comprobante de venta. No es factura electrónica.</p>
  </article><div className="pos-receipt-screen-actions bottom"><button type="button" className="pos-secondary" onClick={onClose}>Cerrar</button><button type="button" className="pos-primary" onClick={() => window.print()}>Imprimir</button></div></section></div>;
  return createPortal(content, document.body);
}
