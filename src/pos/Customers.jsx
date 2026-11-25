import { useEffect, useId, useRef, useState } from 'react';

const DOCUMENT_TYPES = ['CC', 'NIT', 'CE', 'PA', 'TI'];
const emptyCustomer = { name: '', documentType: '', document: '', phone: '', email: '', address: '', notes: '' };

export function customerSnapshot(customer) {
  if (!customer) return { id: null, name: '', documentType: '', document: '', phone: '', email: '', address: '', notes: '' };
  return { ...customer, id: customer.id || null, name: customer.name || '', documentType: customer.documentType || '', document: customer.document || '', phone: customer.phone || '', email: customer.email || '', address: customer.address || '', notes: customer.notes || '' };
}

export function CustomerPicker({ request, storeId, value, onChange, onCreate }) {
  const [query, setQuery] = useState('');
  const [rows, setRows] = useState([]);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const seq = useRef(0);
  const listId = useId();

  useEffect(() => {
    const term = query.trim();
    if (!term) { setRows([]); setError(''); setLoading(false); return undefined; }
    const requestNumber = ++seq.current;
    const timer = window.setTimeout(() => {
      setLoading(true); setError('');
      request(`/customers?storeId=${encodeURIComponent(storeId)}&q=${encodeURIComponent(term)}&page=1&pageSize=20`)
        .then(data => { if (seq.current === requestNumber) { setRows(data.customers || []); setActive(0); } })
        .catch(err => { if (seq.current === requestNumber) { setRows([]); setError(err.message); } })
        .finally(() => { if (seq.current === requestNumber) setLoading(false); });
    }, 250);
    return () => window.clearTimeout(timer);
  }, [query, request, storeId]);

  const choose = customer => { onChange(customerSnapshot(customer)); setQuery(''); setRows([]); setOpen(false); };
  const create = () => { const numeric = /^[\d\s.()-]+$/.test(query.trim()); onCreate(numeric ? { ...emptyCustomer, document: query.trim() } : { ...emptyCustomer, name: query.trim() }); setOpen(false); };
  const canCreate = query.trim() && !loading && !rows.some(row => row.name?.toLocaleLowerCase() === query.trim().toLocaleLowerCase());
  const onKeyDown = event => {
    if (event.key === 'ArrowDown' && open) { event.preventDefault(); setActive(index => Math.min(index + 1, rows.length + (canCreate ? 0 : -1))); }
    else if (event.key === 'ArrowUp' && open) { event.preventDefault(); setActive(index => Math.max(0, index - 1)); }
    else if (event.key === 'Enter' && open) { event.preventDefault(); if (active < rows.length) rows[active] && choose(rows[active]); else if (canCreate) create(); }
    else if (event.key === 'Escape' && open) { event.stopPropagation(); setOpen(false); }
  };

  if (value?.id) return <div className="pos-customer-selected"><div className="pos-customer-badge" aria-hidden="true">{(value.name || 'C').slice(0, 1).toLocaleUpperCase()}</div><div className="pos-customer-summary"><strong>{value.name}</strong><small>{[value.documentType && value.document ? `${value.documentType} ${value.document}` : value.document, value.phone].filter(Boolean).join(' · ') || 'Cliente guardado'}</small></div><button className="pos-secondary" onClick={() => onCreate(value)}>Editar</button><button className="pos-secondary" onClick={() => onChange(customerSnapshot(null))}>Quitar</button></div>;

  return <div className="pos-customer-picker">
    <label className="pos-customer-search-label" htmlFor="pos-customer-search">Buscar cliente <span>Nombre, documento o teléfono</span></label>
    <div className="pos-customer-search-row"><div className="pos-customer-autocomplete">
      <input id="pos-customer-search" role="combobox" aria-autocomplete="list" aria-expanded={open} aria-controls={listId} aria-activedescendant={open ? `${listId}-option-${active}` : undefined} autoComplete="off" value={query} onChange={event => { setQuery(event.target.value); setOpen(true); }} onFocus={() => query.trim() && setOpen(true)} onKeyDown={onKeyDown} placeholder="Buscar por nombre, cédula o teléfono…" />
      {open && query.trim() && <div className="pos-customer-suggestions" role="listbox" id={listId}>
        {loading && <div className="pos-customer-suggestion-note">Buscando…</div>}
        {!loading && error && <div className="pos-customer-suggestion-note is-error">{error}</div>}
        {!loading && !error && rows.map((row, index) => <button type="button" role="option" aria-selected={active === index} id={`${listId}-option-${index}`} key={row.id} className={active === index ? 'is-active' : ''} onMouseDown={event => event.preventDefault()} onClick={() => choose(row)}><strong>{row.name}</strong><small>{[row.documentType && row.document ? `${row.documentType} ${row.document}` : row.document, row.phone].filter(Boolean).join(' · ')}</small></button>)}
        {!loading && !error && !rows.length && <div className="pos-customer-suggestion-note">No hay clientes con ese dato.</div>}
        {!loading && !error && canCreate && <button type="button" id={`${listId}-option-${rows.length}`} role="option" aria-selected={active === rows.length} className={`pos-customer-create-option ${active === rows.length ? 'is-active' : ''}`} onMouseDown={event => event.preventDefault()} onClick={create}>＋ Crear “{query.trim()}”</button>}
      </div>}
    </div><button className="pos-primary" onClick={() => onCreate(emptyCustomer)}>＋ Nuevo cliente</button></div>
  </div>;
}

export function CustomerDialog({ request, storeId, initial, onClose, onSaved, onUseExisting }) {
  const [form, setForm] = useState(() => ({ ...emptyCustomer, ...(initial || {}) }));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [existing, setExisting] = useState(null);
  const first = useRef(null);
  useEffect(() => { first.current?.focus(); }, []);
  const change = event => setForm(current => ({ ...current, [event.target.name]: event.target.value }));
  const save = async event => {
    event.preventDefault(); if (saving) return;
    setSaving(true); setError(''); setExisting(null);
    const body = Object.fromEntries(Object.entries(form).map(([key, value]) => [key, typeof value === 'string' ? value.trim() : value]));
    try {
      const path = initial?.id ? `/customers/${encodeURIComponent(initial.id)}?storeId=${encodeURIComponent(storeId)}` : `/customers?storeId=${encodeURIComponent(storeId)}`;
      const data = await request(path, { method: initial?.id ? 'PATCH' : 'POST', body: JSON.stringify(body) });
      onSaved(data.customer);
    } catch (err) {
      if (err.status === 409 && err.data?.customer) { setExisting(err.data.customer); setError('Ya existe un cliente con ese documento.'); }
      else setError(err.message || 'No se pudo guardar el cliente.');
    } finally { setSaving(false); }
  };
  return <div className="pos-modal-scrim pos-customer-scrim" onMouseDown={event => event.target === event.currentTarget && onClose()}><section className="pos-customer-dialog" role="dialog" aria-modal="true" aria-labelledby="pos-customer-dialog-title"><div className="pos-customer-dialog-title"><div><span>Directorio de clientes</span><h2 id="pos-customer-dialog-title">{initial?.id ? 'Editar cliente' : 'Nuevo cliente'}</h2></div><button type="button" onClick={onClose} aria-label="Cerrar">×</button></div>
    <form onSubmit={save}><div className="pos-customer-form-grid"><label className="wide">Nombre *<input ref={first} name="name" value={form.name} onChange={change} required maxLength="120" /></label><label>Tipo de documento<select name="documentType" value={form.documentType || ''} onChange={change}><option value="">Sin especificar</option>{DOCUMENT_TYPES.map(type => <option key={type}>{type}</option>)}</select></label><label>Número de documento<input name="document" value={form.document} onChange={change} maxLength="40" /></label><label>Teléfono<input name="phone" inputMode="tel" value={form.phone} onChange={change} maxLength="40" /></label><label>Correo electrónico<input name="email" type="email" value={form.email} onChange={change} maxLength="160" /></label><label className="wide">Dirección<input name="address" value={form.address} onChange={change} maxLength="200" /></label><label className="wide">Notas<textarea name="notes" rows="3" value={form.notes} onChange={change} maxLength="500" /></label></div>
    {error && <div className="pos-alert" role="alert">{error}</div>}{existing && <div className="pos-customer-existing"><span><strong>{existing.name}</strong><small>{[existing.documentType, existing.document, existing.phone].filter(Boolean).join(' · ')}</small></span><button type="button" className="pos-secondary" onClick={() => onUseExisting(existing)}>Usar este cliente</button></div>}
    <div className="pos-customer-dialog-actions"><button type="button" className="pos-secondary" onClick={onClose}>Cancelar</button><button className="pos-primary" disabled={saving}>{saving ? 'Guardando…' : 'Guardar cliente'}</button></div></form></section></div>;
}

export function CustomersPage({ request, storeId, onSell }) {
  const [query, setQuery] = useState('');
  const [search, setSearch] = useState('');
  const [rows, setRows] = useState([]);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [editor, setEditor] = useState(undefined);
  const seq = useRef(0);
  const load = async (term = search, pageNo = page) => {
    const current = ++seq.current; setLoading(true); setError('');
    try { const data = await request(`/customers?storeId=${encodeURIComponent(storeId)}&q=${encodeURIComponent(term)}&page=${pageNo}&pageSize=20`); if (current === seq.current) { setRows(data.customers || []); setTotal(Number(data.total) || 0); } }
    catch (err) { if (current === seq.current) setError(err.message || 'No se pudo cargar clientes.'); }
    finally { if (current === seq.current) setLoading(false); }
  };
  useEffect(() => { load(search, page); }, [search, page]);
  const submitSearch = event => { event.preventDefault(); setPage(1); setSearch(query.trim()); };
  const saved = () => { setEditor(undefined); load(search, page); };
  return <div className="pos-customers-page"><div className="pos-customers-heading"><div><span>Directorio del punto de venta</span><h1>Clientes</h1></div><button className="pos-primary" onClick={() => setEditor({ ...emptyCustomer })}>＋ Nuevo cliente</button></div>
    <form className="pos-customers-search" onSubmit={submitSearch}><label htmlFor="pos-customers-q">Buscar por nombre, documento o teléfono</label><div><input id="pos-customers-q" value={query} onChange={event => setQuery(event.target.value)} placeholder="Escribe para buscar…" /><button className="pos-secondary">Buscar</button></div></form>
    {error && <div className="pos-alert" role="alert">{error}<button className="pos-secondary" onClick={() => load()}>Reintentar</button></div>}
    <div className="pos-customers-table-wrap"><table className="pos-customers-table"><thead><tr><th>Nombre</th><th>Documento</th><th>Teléfono</th><th>Correo</th><th>Acciones</th></tr></thead><tbody>{rows.map(row => <tr key={row.id}><td><strong>{row.name}</strong></td><td>{[row.documentType, row.document].filter(Boolean).join(' ') || '—'}</td><td>{row.phone || '—'}</td><td>{row.email || '—'}</td><td className="pos-customer-actions"><button className="pos-secondary" onClick={() => onSell(customerSnapshot(row))}>Vender a este cliente</button><button className="pos-secondary" onClick={() => setEditor(row)}>Editar</button></td></tr>)}{!loading && !rows.length && <tr><td colSpan="5" className="pos-empty">No hay clientes para mostrar.</td></tr>}</tbody></table></div>
    <div className="pos-customers-pagination"><span>{loading ? 'Cargando…' : `${total} clientes`}</span><button className="pos-secondary" disabled={page <= 1} onClick={() => setPage(value => value - 1)}>Anterior</button><span>Página {page} de {Math.max(1, Math.ceil(total / 20))}</span><button className="pos-secondary" disabled={page * 20 >= total} onClick={() => setPage(value => value + 1)}>Siguiente</button></div>
    {editor && <CustomerDialog request={request} storeId={storeId} initial={editor.id ? editor : undefined} onClose={() => setEditor(undefined)} onSaved={saved} onUseExisting={customer => { setEditor(undefined); onSell(customerSnapshot(customer)); }} />}
  </div>;
}
