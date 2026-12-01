// Shared constants for the Farm-to-Market marketplace.
export const BUYER_TYPES = {
  wholesale: { label: 'Wholesale buyers', short: 'Wholesale', icon: 'box', blurb: 'Mandi traders and aggregators who buy in bulk.' },
  retailer: { label: 'Retailers', short: 'Retailer', icon: 'cart', blurb: 'Shops, supermarkets and fresh-produce chains.' },
  horeca: { label: 'Hotels & restaurants', short: 'Hotel / restaurant', icon: 'home', blurb: 'Kitchens that need fresh produce every week.' },
  processor: { label: 'Food processing companies', short: 'Processor', icon: 'flask', blurb: 'Mills, pastes, sauces, oils and packaged foods.' },
  exporter: { label: 'Exporters', short: 'Exporter', icon: 'truck', blurb: 'Graded, clean lots for overseas markets.' },
}
export const BUYER_KEYS = Object.keys(BUYER_TYPES)
export const UNITS = ['kg', 'quintal', 'tonne']
export const GRADES = [['A', 'A: premium'], ['B', 'B: standard'], ['C', 'C: mixed sizes']]
export const CROP_SUGGESTIONS = ['Paddy', 'Maize', 'Chilli', 'Tomato', 'Onion', 'Groundnut', 'Turmeric', 'Cotton', 'Banana', 'Sugarcane', 'Soybean', 'Mango']
export const OFFER_STATUS = { pending: 'Waiting for reply', accepted: 'Accepted', rejected: 'Declined', withdrawn: 'Withdrawn' }
export const OFFER_BADGE = { pending: 'badge warn', accepted: 'badge', rejected: 'badge red', withdrawn: 'badge warn' }
export const LISTING_STATUS = { active: 'Live', paused: 'Paused', sold: 'Sold out', removed: 'Removed' }
