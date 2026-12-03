// Delivery location in the header. The pincode is shared with the product page and checkout.
import { useEffect, useRef, useState } from 'react'
import { api } from '../lib/api'
import { useApp } from '../lib/store'
import Icon from './Icon'

export default function PinPicker() {
  const { pincode, setPincode } = useApp()
  const [open, setOpen] = useState(false)
  const [pin, setPin] = useState(pincode)
  const [error, setError] = useState('')
  const ref = useRef(null)
  useEffect(() => {
    if (!open) return undefined
    setPin(pincode); setError('')
    const close = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false) }
    const esc = (e) => { if (e.key === 'Escape') setOpen(false) }
    document.addEventListener('mousedown', close); document.addEventListener('keydown', esc)
    return () => { document.removeEventListener('mousedown', close); document.removeEventListener('keydown', esc) }
  }, [open, pincode])
  const save = async (e) => {
    e.preventDefault()
    const r = await api.pincode(pin)
    if (!r.ok) { setError(r.msg); return }
    setPincode(pin); setOpen(false)
  }
  return (
    <div className="dd pin-pick" ref={ref}>
      <button className="hdr-ic" aria-haspopup="dialog" aria-expanded={open} aria-label={pincode ? `Delivery pincode ${pincode}. Change` : 'Set delivery location'} onClick={() => setOpen(!open)}><Icon name="pin" size={19} /><span className="lc">{pincode || 'Location'}</span></button>
      {open && (
        <form className="dd-panel pin-panel" onSubmit={save}>
          <span className="dd-title">Delivery pincode</span>
          <input autoFocus inputMode="numeric" maxLength={6} placeholder="6-digit pincode" aria-label="Delivery pincode" value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))} />
          {error && <div className="err" role="alert">{error}</div>}
          <button className="btn sm">Save</button>
        </form>
      )}
    </div>
  )
}
