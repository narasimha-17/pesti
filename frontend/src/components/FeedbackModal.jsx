import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { call } from '../lib/api'
import { useApp } from '../lib/store'
import { Modal } from './ui'
import Icon from './Icon'

const TAGS = ['Product quality', 'Delivery speed', 'Packaging', 'Value for money', 'Customer support']
const LABELS = ['', 'Poor', 'Fair', 'Good', 'Very good', 'Excellent']

// Feedback the current user has already left, keyed by order number.
export function useFeedback() {
  const { user } = useApp()
  const { data = [] } = useQuery({ queryKey: ['feedback'], queryFn: () => call('/orders/feedback'), enabled: !!user })
  return Object.fromEntries(data.map((f) => [f.order_number, f]))
}

// Rate a delivered order (create or edit). Only delivered orders are accepted by the API.
export default function FeedbackModal({ order, existing, onClose }) {
  const { toast } = useApp()
  const qc = useQueryClient()
  const [rating, setRating] = useState(existing?.rating || 0)
  const [hover, setHover] = useState(0)
  const [tags, setTags] = useState(existing?.tags || [])
  const [comment, setComment] = useState(existing?.comment || '')
  const [err, setErr] = useState('')
  const shown = hover || rating
  const mut = useMutation({
    mutationFn: () => call(`/orders/${order.number}/feedback`, { rating, tags, comment }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['feedback'] }); toast('Thanks for your feedback!'); onClose() },
    onError: (e) => setErr(e.message),
  })
  const submit = (e) => {
    e.preventDefault()
    if (!rating) return setErr('Tap a star to rate your order')
    setErr(''); mut.mutate()
  }
  const names = (order.items || []).map((i) => i.name)

  return (
    <Modal onClose={onClose} label="Order feedback">
      <div className="fb">
        <span className="fb-eyebrow">Order {order.number}</span>
        <h3>{existing ? 'Update your feedback' : 'How was your order?'}</h3>
        {names.length > 0 && <p className="muted fb-items">{names.slice(0, 3).join(', ')}{names.length > 3 ? ` +${names.length - 3} more` : ''}</p>}
        <form onSubmit={submit} noValidate>
          <div className="fb-stars" role="radiogroup" aria-label="Rating" onMouseLeave={() => setHover(0)}>
            {[1, 2, 3, 4, 5].map((n) => (
              <button type="button" key={n} role="radio" aria-checked={rating === n} aria-label={`${n} star${n > 1 ? 's' : ''}`} className={n <= shown ? 'on' : ''} onMouseEnter={() => setHover(n)} onFocus={() => setHover(n)} onBlur={() => setHover(0)} onClick={() => { setRating(n); setErr('') }}>
                <Icon name="star" size={38} fill />
              </button>
            ))}
          </div>
          <div className="fb-label" aria-live="polite">{shown ? LABELS[shown] : 'Tap to rate'}</div>

          <b className="fb-sub">What stood out? <span className="muted">(optional)</span></b>
          <div className="chips">
            {TAGS.map((t) => <button type="button" key={t} className={`chip ${tags.includes(t) ? 'on' : ''}`} aria-pressed={tags.includes(t)} onClick={() => setTags(tags.includes(t) ? tags.filter((x) => x !== t) : [...tags, t])}>{t}</button>)}
          </div>

          <label className="fb-sub" htmlFor="fb-comment" style={{ display: 'block', marginTop: 18 }}>Tell us more <span className="muted">(optional)</span></label>
          <textarea id="fb-comment" className="fb-text" rows={4} maxLength={1000} value={comment} onChange={(e) => setComment(e.target.value)} placeholder="How did the products work for your crop? Was delivery on time?" />
          <div className="muted" style={{ textAlign: 'right', fontSize: '.75rem' }}>{comment.length}/1000</div>

          {err && <div className="err" role="alert">{err}</div>}
          <button className="btn block" style={{ marginTop: 14 }} disabled={mut.isPending}>{mut.isPending ? 'Sending…' : existing ? 'Update feedback' : 'Submit feedback'}</button>
        </form>
      </div>
    </Modal>
  )
}
