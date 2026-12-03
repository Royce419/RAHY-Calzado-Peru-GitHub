"use client";
import {useState} from 'react';
import type {PublishedProduct} from '../../../lib/dynamic-catalog';
import type {CatalogSetting} from '../../../lib/catalog-management';
import {notifyCatalogChanged} from '../../../lib/catalog-sync';
import {DYNAMIC_CATALOG_START} from '../../../lib/dynamic-catalog';
import AddColors from './AddColors';
type Product = PublishedProduct & {featured?: boolean; hidden?: boolean; deleted?: boolean};
export default function ProductManagement({products, onChange, onDuplicate, disabled = false}: {disabled?: boolean; onDuplicate: (product: Product) => void; products: Product[]; onChange: (products: Product[]) => void}) {
  const [search, setSearch] = useState(''), [editing, setEditing] = useState<number | null>(null), [describing, setDescribing] = useState<number | null>(null), [coloring, setColoring] = useState<number | null>(null);
  const [price, setPrice] = useState(''), [original, setOriginal] = useState(''), [description, setDescription] = useState('');
  const [busy, setBusy] = useState(false), [error, setError] = useState(''), [notice, setNotice] = useState('');
  async function save(setting: CatalogSetting) {
    setBusy(true); setError(''); setNotice('');
    try {
      const response = await fetch('/api/owner/catalog/manage', {method: 'PATCH', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(setting)});
      const result = await response.json(); if (!response.ok) throw new Error(result.error || 'No se guardaron los cambios.');
      onChange(result.products); notifyCatalogChanged(); setEditing(null); setDescribing(null); setNotice('Cambios guardados. La tienda abierta consulta las actualizaciones automáticamente cada 30 segundos.');
    } catch (cause) {setError((cause as Error).message);} finally {setBusy(false);}
  }
  const filtered = products.filter(product => `${product.model} ${product.code} ${product.gender}`.toLocaleLowerCase('es').includes(search.toLocaleLowerCase('es')));
  return <section id="gestionar" className="catalogPublished"><h2>Administrar calzados <span>({products.filter(p => !p.deleted && !p.hidden).length})</span></h2>
    <p>Edita precios y descripciones, prioriza modelos u ocúltalos temporalmente. Ocultar los retira de la tienda sin eliminarlos; eliminar conserva los pedidos anteriores y permite restaurarlos después.</p>
    <label>Buscar modelo o código<input type="search" value={search} onChange={e => setSearch(e.target.value)} placeholder="Nombre, código o género"/></label>
    {error && <p className="catalogError" role="alert">{error}</p>}{notice && <p className="catalogSuccess" role="status">{notice}</p>}
    <div className="catalogManagedList">{filtered.map(product => <article key={product.id} className={product.deleted ? 'catalogDeleted' : product.hidden ? 'catalogHidden' : ''}>
      <img src={product.image} alt={product.model}/><div><b>{product.code} · {product.model}</b><p>{product.gender} · {product.category}{product.deleted ? ' · Retirado' : product.hidden ? ' · Oculto en la tienda' : ''}</p>
      {editing === product.id ? <form onSubmit={event => {event.preventDefault(); void save({id: product.id, price: Number(price), originalPrice: Number(original)});}}>
        <label>Precio real (S/)<input type="number" min="0.01" max="99999.99" step="0.01" required value={original} onChange={e => setOriginal(e.target.value)}/></label>
        <label>Precio de venta (S/)<input type="number" min="0.01" max={original || '99999.99'} step="0.01" required value={price} onChange={e => setPrice(e.target.value)}/></label>
        <div className="catalogManageActions"><button disabled={busy} type="submit">Guardar precios</button><button disabled={busy} type="button" onClick={() => setEditing(null)}>Cancelar</button></div>
      </form> : describing === product.id ? <form onSubmit={event => {event.preventDefault(); void save({id: product.id, description});}}>
        <label className="catalogWide">Descripción en la tienda y en la página del modelo<textarea maxLength={1000} rows={4} value={description} onChange={e => setDescription(e.target.value)}/></label>
        <small>Déjala vacía para volver a la descripción original.</small>
        <div className="catalogManageActions"><button disabled={busy} type="submit">Guardar descripción</button><button disabled={busy} type="button" onClick={() => setDescribing(null)}>Cancelar</button></div>
      </form> : coloring === product.id ? <AddColors product={product} onSaved={products => {onChange(products); setNotice(`Colores agregados a ${product.model}. Ya aparecen en la tienda.`);}} onClose={() => setColoring(null)}/> : <><strong>S/ {product.price.toFixed(2)}</strong>{product.originalPrice > product.price && <del>S/ {product.originalPrice.toFixed(2)}</del>}
        <div className="catalogManageActions"><button disabled={busy || disabled} type="button" onClick={() => onDuplicate(product)}>Duplicar modelo</button><button disabled={busy} type="button" onClick={() => {setColoring(null); setDescribing(null); setEditing(product.id); setPrice(String(product.price)); setOriginal(String(product.originalPrice));}}>Editar precios</button><button disabled={busy} type="button" onClick={() => {setColoring(null); setEditing(null); setDescribing(product.id); setDescription(product.description || '');}}>Editar descripción</button>{product.id >= DYNAMIC_CATALOG_START && !product.deleted && <button disabled={busy || disabled} type="button" onClick={() => {setEditing(null); setDescribing(null); setError(''); setNotice(''); setColoring(product.id);}}>Agregar colores</button>}
        {!product.deleted && <button disabled={busy} type="button" className={product.hidden ? '' : 'catalogHide'} onClick={() => void save({id: product.id, hidden: !product.hidden})}>{product.hidden ? 'Mostrar en tienda' : 'Ocultar en tienda'}</button>}
        {product.deleted ? <button disabled={busy} type="button" onClick={() => void save({id: product.id, deleted: false})}>Restaurar modelo</button> : <button disabled={busy} type="button" className="catalogRemove" onClick={() => {if (window.confirm(`¿Eliminar ${product.model} (${product.code}) de la tienda? Los pedidos anteriores se conservarán.`)) void save({id: product.id, deleted: true, hidden: false});}}>Eliminar modelo</button>}</div>
        {!product.deleted && <label className="catalogFeaturedToggle"><input type="checkbox" disabled={busy} checked={product.featured ?? [183, 2, 182, 180, 178].includes(product.id)} onChange={e => void save({id: product.id, featured: e.target.checked})}/>Priorizar en la rotación de Destacados RAHY</label>}
      </>}
    </div></article>)}</div>{!filtered.length && <p>No hay modelos que coincidan.</p>}
  </section>;
}
