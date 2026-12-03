// Admin: keep the government programme list current. Each entry needs its official source and the date it was checked.
import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { call } from '../lib/api'
import { useApp } from '../lib/store'
import { STATES, SCHEME_CATEGORIES } from '../lib/states'
import { Field, Modal } from '../components/ui'
import Icon from '../components/Icon'

const today = () => new Date().toISOString().slice(0, 10)
const BLANK = { title: '', department: '', state: '', category: 'planting', benefit: '', eligibility: '', how_to_apply: '', source_label: '', source_url: '', published: true }

function useSave(done) {
  const { toast } = useApp()
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ path, body, method }) => call(path, body, method),
    onSuccess: () => { qc.invalidateQueries(); toast('Saved'); done?.() },
    onError: (e) => toast(e.message),
  })
}

function SchemeForm({ scheme, onClose }) {
  const [f, setF] = useState(() => ({ ...BLANK, ...scheme, checked_on: today() }))
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })
  const save = useSave(onClose)
  const submit = (e) => {
    e.preventDefault()
    const { id, ...body } = f
    save.mutate({ path: id ? `/admin/schemes/${id}` : '/admin/schemes', body, method: id ? 'PUT' : 'POST' })
  }
  return (
    <Modal onClose={onClose} label={scheme ? 'Edit programme' : 'Add programme'}>
      <h3>{scheme ? 'Edit programme' : 'Add programme'}</h3>
      <form className="sup-form" onSubmit={submit}>
        <Field label="Programme name"><input required minLength={5} maxLength={160} value={f.title} onChange={set('title')} /></Field>
        <Field label="Department"><input required minLength={3} maxLength={160} value={f.department} onChange={set('department')} /></Field>
        <div className="grid g-2">
          <Field label="Where it applies"><select value={f.state} onChange={set('state')}><option value="">All India</option>{STATES.map((s) => <option key={s} value={s}>{s}</option>)}</select></Field>
          <Field label="Kind of support"><select value={f.category} onChange={set('category')}>{Object.entries(SCHEME_CATEGORIES).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></Field>
        </div>
        <Field label="Support offered"><textarea required rows={4} minLength={10} maxLength={1200} value={f.benefit} onChange={set('benefit')} /></Field>
        <Field label="Who can apply"><textarea rows={2} maxLength={1200} value={f.eligibility} onChange={set('eligibility')} /></Field>
        <Field label="How to apply"><textarea rows={2} maxLength={1200} value={f.how_to_apply} onChange={set('how_to_apply')} /></Field>
        <Field label="Source name"><input required minLength={3} maxLength={200} value={f.source_label} onChange={set('source_label')} /></Field>
        <Field label="Official source link"><input required type="url" maxLength={400} value={f.source_url} onChange={set('source_url')} /></Field>
        <label className="sup-check"><input type="checkbox" checked={f.published} onChange={(e) => setF({ ...f, published: e.target.checked })} /> Show to farmers</label>
        <p className="muted">Saving records today as the date you checked these details against the source.</p>
        <button className="btn" disabled={save.isPending}>{save.isPending ? 'Saving…' : 'Save'}</button>
      </form>
    </Modal>
  )
}

export default function AdminSchemes() {
  const { data = [], isLoading, error } = useQuery({ queryKey: ['admin-schemes'], queryFn: () => call('/admin/schemes') })
  const [editing, setEditing] = useState(null)
  const save = useSave()
  return (<>
    <p><button className="btn sm" onClick={() => setEditing('new')}><Icon name="plus" size={16} /> Add programme</button></p>
    {error && <div className="err">{error.message}</div>}
    <div className="card pad table-wrap">
      <table><thead><tr><th>Programme</th><th>Applies to</th><th>Source</th><th>Checked</th><th>Status</th><th /></tr></thead><tbody>
        {data.map((s) => (
          <tr key={s.id}>
            <td><b>{s.title}</b><div className="muted">{SCHEME_CATEGORIES[s.category]}</div></td>
            <td>{s.state || 'All India'}</td>
            <td><a href={s.source_url} target="_blank" rel="noopener noreferrer">{s.source_label}</a></td>
            <td className="muted">{s.checked_on}</td>
            <td><span className={`badge ${s.published ? '' : 'warn'}`}>{s.published ? 'Shown' : 'Hidden'}</span></td>
            <td className="sup-actions">
              <button className="btn ghost sm" onClick={() => setEditing(s)} aria-label={`Edit ${s.title}`}><Icon name="edit" size={14} /></button>
              <button className="btn ghost sm" onClick={() => { if (confirm(`Delete “${s.title}”?`)) save.mutate({ path: `/admin/schemes/${s.id}`, method: 'DELETE' }) }} aria-label={`Delete ${s.title}`}><Icon name="trash" size={14} /></button>
            </td>
          </tr>
        ))}
        {!data.length && <tr><td colSpan={6} className="muted">{isLoading ? 'Loading…' : 'No programmes listed.'}</td></tr>}
      </tbody></table>
    </div>
    {editing && <SchemeForm scheme={editing === 'new' ? null : editing} onClose={() => setEditing(null)} />}
  </>)
}
