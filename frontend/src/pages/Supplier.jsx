import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { call, inr, minVariant } from '../lib/api'
import { useApp } from '../lib/store'
import { Empty, Field, Modal } from '../components/ui'
import StoreForm from '../components/StoreForm'
import Icon, { ProductArt } from '../components/Icon'
import { useMyStore } from '../components/SupplierLayout'
import { ImageField, SearchBar, StockCell } from './Admin'
import { Documents, Enquiries, Orders, Rentals, Reviews } from './SupplierMore'
import './supplier.css'

const LOW = 25
const blankPack = { pack: '', price: '', mrp: '', stock: '', sku: '' }
// Mirrors what the API allows each kind of store to list.
const TYPE_CATEGORIES = { nursery: ['nursery-plants', 'seeds', 'fertilizers', 'bio-pesticides', 'accessories'], equipment: ['farm-equipment', 'sprayers', 'accessories'] }
const allowed = (type, slug) => (TYPE_CATEGORIES[type] ? TYPE_CATEGORIES[type].includes(slug) : slug !== 'nursery-plants')
const PLANT_TYPES = [['fruit', 'Fruit plant'], ['vegetable', 'Vegetable seedling'], ['flowering', 'Flowering plant'], ['indoor', 'Indoor plant']]
const SECTIONS = { orders: Orders, enquiries: Enquiries, rentals: Rentals, reviews: Reviews, documents: Documents }
const listing = (p) => (p.approval === 'pending' ? ['warn', 'Awaiting approval'] : p.approval === 'rejected' ? ['red', 'Rejected'] : p.hidden ? ['warn', 'Not public yet'] : ['', 'Live'])
const TEXTS = [['dosage', 'Dosage'], ['application', 'How to apply'], ['precautions', 'Precautions'], ['storage', 'Storage']]
const stockOf = (p) => p.variants.reduce((s, v) => s + v.stock, 0)
const updateStock = (slug, sku, stock) => call(`/supplier/products/${slug}/variants/${encodeURIComponent(sku)}/stock`, { stock }, 'PATCH')

function Chips({ label, options, value, onChange }) {
  const flip = (k) => onChange(value.includes(k) ? value.filter((x) => x !== k) : [...value, k])
  return (
    <fieldset className="sup-chips">
      <legend>{label}</legend>
      {options.map(([k, name]) => <button type="button" key={k} aria-pressed={value.includes(k)} className={value.includes(k) ? 'on' : ''} onClick={() => flip(k)}>{name}</button>)}
    </fieldset>
  )
}

function ProductForm({ product, store, onClose, onSaved }) {
  const { data: categories = [] } = useQuery({ queryKey: ['cats'], queryFn: () => call('/catalog/categories') })
  const { data: crops = [] } = useQuery({ queryKey: ['crops'], queryFn: () => call('/catalog/crops') })
  const { data: pests = [] } = useQuery({ queryKey: ['pests'], queryFn: () => call('/catalog/pests') })
  const [f, setF] = useState(() => ({
    name: product?.name || '', brand: product?.brand || store.name, category: product?.category || '', productType: product?.productType || '', formulation: product?.formulation || '',
    activeIngredient: product?.activeIngredient || '', crops: product?.crops || [], pests: product?.pests || [], description: product?.description || '',
    dosage: product?.dosage || '', application: product?.application || '', precautions: product?.precautions || '', storage: product?.storage || '', image: product?.image || '',
    organic: !!product?.organic, plantType: product?.plantType || '', plantAge: product?.plantAge || '',
  }))
  const [packs, setPacks] = useState(() => product?.variants.map((v) => ({ ...v })) || [{ ...blankPack }])
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })
  const setPack = (i, k) => (e) => setPacks(packs.map((v, j) => (j === i ? { ...v, [k]: e.target.value } : v)))
  const mut = useMutation({
    mutationFn: () => {
      const body = { ...f, variants: packs.map((v) => ({ id: v.id, sku: v.sku, pack: v.pack, price: Number(v.price), mrp: Number(v.mrp || v.price), stock: Number(v.stock) })) }
      return product ? call(`/supplier/products/${product.slug}`, body, 'PUT') : call('/supplier/products', body)
    },
    onSuccess: onSaved,
  })
  const title = product ? 'Edit product' : 'Add product'
  return (
    <Modal onClose={onClose} label={title}>
      <h3>{title}</h3>
      <form className="sup-form" onSubmit={(e) => { e.preventDefault(); mut.mutate() }}>
        <div className="grid g-2">
          <Field label="Product name"><input required minLength={2} maxLength={160} value={f.name} onChange={set('name')} /></Field>
          <Field label="Brand"><input required maxLength={80} value={f.brand} onChange={set('brand')} /></Field>
        </div>
        <div className="grid g-2">
          <Field label="Category">
            <select required value={f.category} onChange={set('category')}>
              <option value="" disabled>Choose…</option>
              {categories.filter((c) => allowed(store.type, c.slug)).map((c) => <option key={c.slug} value={c.slug}>{c.name}</option>)}
            </select>
          </Field>
          <Field label="Active ingredient"><input maxLength={200} value={f.activeIngredient} onChange={set('activeIngredient')} /></Field>
        </div>
        <div className="grid g-2">
          <Field label="Type"><input maxLength={60} placeholder="e.g. Systemic, Organic" value={f.productType} onChange={set('productType')} /></Field>
          <Field label="Formulation"><input maxLength={60} placeholder="e.g. SC, WP, Granules" value={f.formulation} onChange={set('formulation')} /></Field>
        </div>

        {f.category === 'nursery-plants' && (
          <div className="grid g-2">
            <Field label="Type of plant"><select required value={f.plantType} onChange={set('plantType')}><option value="" disabled>Choose…</option>{PLANT_TYPES.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></Field>
            <Field label="Age of plant (optional)"><input maxLength={40} placeholder="e.g. 6 months" value={f.plantAge} onChange={set('plantAge')} /></Field>
          </div>
        )}
        <label className="sup-check"><input type="checkbox" checked={f.organic} onChange={(e) => setF({ ...f, organic: e.target.checked })} /> Organic product</label>

        <fieldset className="sup-packs">
          <legend>Pack sizes, price and stock</legend>
          {packs.map((v, i) => (
            <div className="sup-pack" key={v.id ?? `new-${i}`}>
              <label>Pack<input required maxLength={30} placeholder="1 L" value={v.pack} onChange={setPack(i, 'pack')} /></label>
              <label>Price ₹<input required type="number" min="1" value={v.price} onChange={setPack(i, 'price')} /></label>
              <label>MRP ₹<input type="number" min={v.price || 1} value={v.mrp} onChange={setPack(i, 'mrp')} /></label>
              <label>Stock<input required type="number" min="0" value={v.stock} onChange={setPack(i, 'stock')} /></label>
              <label>SKU<input maxLength={40} placeholder="Auto" value={v.sku} onChange={setPack(i, 'sku')} /></label>
              <button type="button" className="btn ghost sm" disabled={packs.length === 1} onClick={() => setPacks(packs.filter((_, j) => j !== i))} aria-label={`Remove pack ${i + 1}`}><Icon name="trash" size={14} /></button>
            </div>
          ))}
          {packs.length < 10 && <button type="button" className="btn ghost sm" onClick={() => setPacks([...packs, { ...blankPack }])}><Icon name="plus" size={14} /> Add pack size</button>}
        </fieldset>

        <Chips label="Suitable crops" options={crops.map((c) => [c.slug, c.name])} value={f.crops} onChange={(v) => setF({ ...f, crops: v })} />
        <Chips label="Pests and problems it targets" options={pests.map((x) => [x.id, x.name])} value={f.pests} onChange={(v) => setF({ ...f, pests: v })} />
        <Field label="Description"><textarea rows={3} maxLength={2000} value={f.description} onChange={set('description')} /></Field>
        <div className="grid g-2">
          {TEXTS.map(([k, label]) => <Field key={k} label={label}><textarea rows={2} maxLength={1000} placeholder="Leave blank for standard label advice" value={f[k]} onChange={set(k)} /></Field>)}
        </div>
        <ImageField value={f.image} onChange={(v) => setF((x) => ({ ...x, image: v }))} />
        {mut.isError && <div className="err" role="alert">{mut.error.message}</div>}
        <button className="btn" disabled={mut.isPending}>{mut.isPending ? 'Saving…' : product ? 'Save changes' : 'Add product'}</button>
      </form>
    </Modal>
  )
}

export default function Supplier() {
  const { user, toast } = useApp()
  const { section = 'overview' } = useParams()
  const qc = useQueryClient()
  const [q, setQ] = useState('')
  const [editing, setEditing] = useState(null) // null | 'new' | product
  useEffect(() => { setQ(''); setEditing(null) }, [section])
  const { data, isLoading, error } = useMyStore()
  const store = data?.store
  const { data: products = [] } = useQuery({ queryKey: ['my-products', user.id], queryFn: () => call('/supplier/products'), enabled: !!store })
  const { data: summary } = useQuery({ queryKey: ['sup-summary', user.id], queryFn: () => call('/supplier/summary'), enabled: !!store, refetchInterval: 30000 })
  // A change here also changes the shop, the storefront and the admin lists, so refresh whatever is on screen.
  const saved = (msg) => { if (msg) toast(msg); qc.invalidateQueries() }
  const del = useMutation({ mutationFn: (slug) => call(`/supplier/products/${slug}`, undefined, 'DELETE'), onSuccess: () => saved('Product deleted'), onError: (e) => toast(e.message) })

  if (isLoading) return <div className="skeleton" style={{ minHeight: 320 }} />
  if (error) return <Empty icon="warn" title="Could not load your store">{error.message}. If your role was just changed, log out and log in again.</Empty>
  if (!store) return (
    <div className="adm-page sup-narrow">
      <div className="admin-head"><div><h2>Set up your store</h2><p className="muted">Tell farmers who you are. You can add products as soon as this is saved.</p></div></div>
      <StoreForm onSaved={() => saved('Your store is ready')} />
    </div>
  )

  const locked = !store.active
  const Section = SECTIONS[section]
  const match = (...parts) => !q.trim() || parts.filter(Boolean).join(' ').toLowerCase().includes(q.trim().toLowerCase())
  const packs = products.flatMap((p) => p.variants.map((v) => ({ p, v })))
  const fProducts = products.filter((p) => match(p.name, p.brand, p.category))
  const fPacks = packs.filter(({ p, v }) => match(p.name, v.sku, v.pack))
  const restock = packs.filter(({ v }) => v.stock < LOW).sort((a, b) => a.v.stock - b.v.stock)
  const addButton = <button className="btn sm" disabled={locked} onClick={() => setEditing('new')}><Icon name="plus" size={16} /> Add product</button>

  return (
    <div className="adm-page">
      {locked && <div className="notice sup-locked" role="alert"><Icon name="warn" size={20} /><div><b>Your store is suspended.</b> Your products are hidden from customers and cannot be changed. Please contact the admin.</div></div>}
      {!locked && store.status === 'pending' && <div className="notice sup-locked" role="status"><Icon name="clock" size={20} /><div><b>Waiting for approval.</b> You can set up products now. Customers will see your store once an admin approves it. <Link to="/supplier/documents">Upload your documents</Link></div></div>}
      {!locked && store.status === 'rejected' && <div className="notice sup-locked" role="alert"><Icon name="warn" size={20} /><div><b>Your application was not approved.</b> {store.review_note} <Link to="/supplier/profile">Fix and save your profile</Link> to send it again.</div></div>}
      {Section && <Section store={store} />}

      {section === 'overview' && <>
        <div className="admin-head"><div><h2>Overview</h2><p className="muted">How your store looks today.</p></div>{addButton}</div>
        {summary && <div className="kpis">
          <div className="kpi hero"><div className="kpi-top">Delivered sales<Link className="kpi-go" to="/supplier/orders" aria-label="See orders"><Icon name="arrow" size={16} /></Link></div><b>{inr(summary.revenue)}</b></div>
          <div className="kpi"><div className="kpi-top">Earnings after commission</div><b>{inr(summary.earnings)}</b></div>
          <div className="kpi"><div className="kpi-top">New orders<Link className="kpi-go" to="/supplier/orders" aria-label="Answer new orders"><Icon name="arrow" size={16} /></Link></div><b>{summary.orders_new}</b></div>
          <div className="kpi"><div className="kpi-top">Open enquiries<Link className="kpi-go" to="/supplier/enquiries" aria-label="Answer enquiries"><Icon name="arrow" size={16} /></Link></div><b>{summary.enquiries_open}</b></div>
          {store.type === 'equipment' && <div className="kpi"><div className="kpi-top">Rental requests<Link className="kpi-go" to="/supplier/rentals" aria-label="Answer rental requests"><Icon name="arrow" size={16} /></Link></div><b>{summary.rentals_requested}</b></div>}
          <div className="kpi"><div className="kpi-top">Rating<Link className="kpi-go" to="/supplier/reviews" aria-label="See reviews"><Icon name="arrow" size={16} /></Link></div><b>{summary.rating || '—'}</b></div>
          <div className="kpi"><div className="kpi-top">Followers</div><b>{summary.followers}</b></div>
        </div>}
        <div className="kpis sup-gap">
          <div className="kpi"><div className="kpi-top">Products<Link className="kpi-go" to="/supplier/products" aria-label="Manage products"><Icon name="arrow" size={16} /></Link></div><b>{products.length}</b></div>
          <div className="kpi"><div className="kpi-top">Units in stock</div><b>{products.reduce((s, p) => s + stockOf(p), 0)}</b></div>
          <div className="kpi"><div className="kpi-top">Low stock packs</div><b>{restock.filter(({ v }) => v.stock > 0).length}</b></div>
          <div className="kpi"><div className="kpi-top">Out of stock</div><b>{restock.filter(({ v }) => v.stock === 0).length}</b></div>
        </div>
        <div className="card pad table-wrap sup-gap">
          <h3>Restock soon</h3>
          <table><thead><tr><th>Product</th><th>Pack</th><th>Stock</th></tr></thead><tbody>
            {restock.map(({ p, v }) => <tr key={v.id}><td><b>{p.name}</b></td><td>{v.pack}</td><td><StockCell p={p} v={v} update={updateStock} onSaved={() => saved('Stock updated')} /></td></tr>)}
            {!restock.length && <tr><td colSpan={3} className="muted">{products.length ? `Every pack has ${LOW} or more units.` : 'Add your first product to start selling.'}</td></tr>}
          </tbody></table>
        </div>
      </>}

      {section === 'products' && <>
        <div className="admin-head"><div><h2>Products ({products.length})</h2><p className="muted">Add, edit and remove what you sell.</p></div>{addButton}</div>
        <SearchBar value={q} onChange={setQ} placeholder="Search your products…" />
        <div className="card pad table-wrap">
          <table><thead><tr><th /><th>Name</th><th>Category</th><th>Brand</th><th>Packs</th><th>From</th><th>Stock</th><th>Listing</th><th /></tr></thead><tbody>
            {fProducts.map((p) => (
              <tr key={p.id}>
                <td><span className="sup-thumb"><ProductArt p={p} fit="slice" /></span></td>
                <td>{p.hidden ? <b>{p.name}</b> : <Link to={`/product/${p.slug}`}><b>{p.name}</b></Link>}</td>
                <td>{p.category.replace(/-/g, ' ')}</td><td>{p.brand}</td><td>{p.variants.length}</td>
                <td>{inr(minVariant(p).price)}</td><td>{stockOf(p)}</td>
                <td><span className={`badge ${listing(p)[0]}`}>{listing(p)[1]}</span>{p.approvalNote && <div className="muted">{p.approvalNote}</div>}</td>
                <td className="sup-actions">
                  <button className="btn ghost sm" disabled={locked} onClick={() => setEditing(p)} aria-label={`Edit ${p.name}`}><Icon name="edit" size={14} /></button>
                  <button className="btn ghost sm" disabled={locked} onClick={() => { if (confirm(`Delete ${p.name}?`)) del.mutate(p.slug) }} aria-label={`Delete ${p.name}`}><Icon name="trash" size={14} /></button>
                </td>
              </tr>
            ))}
            {!fProducts.length && <tr><td colSpan={9} className="muted">{products.length ? 'No products match your search.' : 'No products yet. Use “Add product” to list your first one.'}</td></tr>}
          </tbody></table>
        </div>
      </>}

      {section === 'inventory' && <>
        <div className="admin-head"><div><h2>Inventory</h2><p className="muted">Click a stock value to update it.</p></div></div>
        <SearchBar value={q} onChange={setQ} placeholder="Search by product or SKU…" />
        <div className="card pad table-wrap">
          <table><thead><tr><th>SKU</th><th>Product</th><th>Pack</th><th>Price</th><th>Stock</th></tr></thead><tbody>
            {fPacks.map(({ p, v }) => <tr key={v.id}><td>{v.sku}</td><td>{p.name}</td><td>{v.pack}</td><td>{inr(v.price)}</td><td><StockCell p={p} v={v} update={updateStock} onSaved={() => saved('Stock updated')} /></td></tr>)}
            {!fPacks.length && <tr><td colSpan={5} className="muted">{packs.length ? 'No stock items match your search.' : 'No products yet.'}</td></tr>}
          </tbody></table>
        </div>
      </>}

      {section === 'profile' && <div className="sup-narrow">
        <div className="admin-head"><div><h2>Store profile</h2><p className="muted">Shown on your storefront{!locked && store.status === 'approved' && <> · <Link to={`/store/${store.slug}`}>view it</Link></>}</p></div></div>
        <StoreForm key={`${store.slug}-${store.status}`} store={store} onSaved={() => saved('Store profile saved')} />
      </div>}

      {editing && <ProductForm product={editing === 'new' ? null : editing} store={store} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); saved(editing === 'new' ? 'Product added' : 'Product saved') }} />}
    </div>
  )
}
