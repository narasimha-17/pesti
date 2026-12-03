// A supplier's store profile: used to apply, to set up and to edit.
import { useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import { call } from '../lib/api'
import { Field } from './ui'
import { ImageField } from '../pages/Admin'

const TYPES = [['shop', 'Agricultural shop (seeds, fertilizers, pesticides, tools)'], ['nursery', 'Nursery (plants and seedlings)'], ['equipment', 'Equipment provider (rentals and sales)']]
const KEYS = ['name', 'about', 'district', 'state', 'phone', 'licence', 'tagline', 'logo', 'banner', 'support_hours', 'return_policy', 'delivery_info']

export default function StoreForm({ store, onSaved, endpoint = '/supplier/store', method = 'PUT', submitLabel }) {
  const [f, setF] = useState(() => ({ ...Object.fromEntries(KEYS.map((k) => [k, store?.[k] || ''])), store_type: store?.type || 'shop', delivery_days: store?.delivery_days || '' }))
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })
  const mut = useMutation({
    mutationFn: () => call(endpoint, { ...f, delivery_days: f.delivery_days ? Number(f.delivery_days) : null }, method),
    onSuccess: onSaved,
  })
  return (
    <form className="card pad sup-form" onSubmit={(e) => { e.preventDefault(); mut.mutate() }}>
      <div className="grid g-2">
        <Field label="Store name"><input required minLength={3} maxLength={80} value={f.name} onChange={set('name')} placeholder="e.g. Green Valley Agro" /></Field>
        <Field label="Type of business"><select value={f.store_type} onChange={set('store_type')}>{TYPES.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></Field>
      </div>
      <Field label="Tagline (optional)"><input maxLength={120} value={f.tagline} onChange={set('tagline')} placeholder="One line shown on your banner" /></Field>
      <Field label="About your store"><textarea rows={3} maxLength={600} value={f.about} onChange={set('about')} placeholder="What you sell and who you serve" /></Field>
      <div className="grid g-2">
        <Field label="District"><input required minLength={2} value={f.district} onChange={set('district')} /></Field>
        <Field label="State"><input required minLength={2} value={f.state} onChange={set('state')} /></Field>
      </div>
      <div className="grid g-2">
        <Field label="Contact mobile (shown to customers)"><input required inputMode="numeric" maxLength={10} pattern="[6-9][0-9]{9}" title="10-digit mobile number" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value.replace(/\D/g, '') })} /></Field>
        <Field label="Dealer licence number"><input maxLength={60} value={f.licence} onChange={set('licence')} placeholder="Needed to sell crop-protection products" /></Field>
      </div>
      <div className="grid g-2">
        <Field label="Support hours"><input maxLength={120} value={f.support_hours} onChange={set('support_hours')} placeholder="e.g. Mon–Sat, 9 am to 6 pm" /></Field>
        <Field label="Usual delivery time (days)"><input type="number" min="1" max="60" value={f.delivery_days} onChange={set('delivery_days')} /></Field>
      </div>
      <div className="grid g-2">
        <Field label="Delivery information"><textarea rows={3} maxLength={600} value={f.delivery_info} onChange={set('delivery_info')} placeholder="Areas you deliver to and any charges" /></Field>
        <Field label="Returns and replacement policy"><textarea rows={3} maxLength={600} value={f.return_policy} onChange={set('return_policy')} /></Field>
      </div>
      <ImageField label="Store logo (square works best)" hint="Your initials are shown if you skip this." value={f.logo} onChange={(v) => setF((x) => ({ ...x, logo: v }))} />
      <ImageField label="Banner image (wide)" hint="A plain green banner is used if you skip this." value={f.banner} onChange={(v) => setF((x) => ({ ...x, banner: v }))} />
      {mut.isError && <div className="err" role="alert">{mut.error.message}</div>}
      <button className="btn" disabled={mut.isPending}>{mut.isPending ? 'Saving…' : submitLabel || (store ? 'Save changes' : 'Create my store')}</button>
    </form>
  )
}
