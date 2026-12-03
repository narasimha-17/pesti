// "Prefer to talk?" row for booking and help screens. Without a supplier's number it dials marketplace support.
import Icon from './Icon'
import { SUPPORT_PHONE } from './WhatsAppButton'

export default function CallOption({ phone, who, title = 'Prefer to book by phone?' }) {
  const number = phone || SUPPORT_PHONE
  return (
    <div className="call-row">
      <span className="call-ic"><Icon name="phone" size={18} /></span>
      <div><b>{title}</b><small>{phone ? who : 'KrishMitra support · demo number'}</small></div>
      <a className="call-btn" href={`tel:+91${number}`}>Call +91 {number}</a>
    </div>
  )
}
