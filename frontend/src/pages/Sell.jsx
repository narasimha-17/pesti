// A customer applies to become a supplier.
import { useEffect } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { call } from '../lib/api'
import { useApp } from '../lib/store'
import { Empty } from '../components/ui'
import StoreForm from '../components/StoreForm'
import './supplier.css'

export default function Sell() {
  const { user, login, toast } = useApp()
  const nav = useNavigate()
  const qc = useQueryClient()
  useEffect(() => { document.title = 'Sell on KrishMitra' }, [])
  if (user.role === 'supplier') return <div className="container"><Empty icon="home" title="You already have a supplier account"><Link className="btn" style={{ marginTop: 16 }} to="/supplier">Open my store panel</Link></Empty></div>
  if (user.role !== 'customer') return <div className="container"><Empty icon="lock" title="Supplier applications are for customer accounts" /></div>
  const done = async () => {
    qc.invalidateQueries()
    login(await call('/auth/me')) // the account is now a supplier
    toast('Application sent. Upload your documents so we can verify you.')
    nav('/supplier/documents')
  }
  return (
    <div className="container pad sup-narrow">
      <h1>Sell on KrishMitra</h1>
      <p className="muted">Create your own storefront. You can add products straight away; the store goes public once our team approves it.</p>
      <StoreForm endpoint="/supplier/apply" method="POST" submitLabel="Send application" onSaved={done} />
    </div>
  )
}
