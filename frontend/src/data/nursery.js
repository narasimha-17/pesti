// Nursery Marketplace sample catalogue. Plants are sold from verified nurseries in bulk lots (min. order per plant).
// Ids start at 9001 so they never clash with the crop-input catalogue; each plant is shaped like a normal cart product
// (see toCartProduct) so the existing cart and checkout work unchanged.

export const PLANT_TYPES = ['Saplings', 'Seedlings', 'Grafted', 'Tissue Culture']

export const NURSERY_CATS = [
  { slug: 'fruit', name: 'Fruit Plants', sub: '(Mango, Guava…)', image: 'banganapalli-mango' },
  { slug: 'vegetable', name: 'Vegetable Seedlings', sub: '(Tomato, Chilli…)', image: 'tomato-hybrid-seedling' },
  { slug: 'flower', name: 'Flower Plants', sub: '(Rose, Jasmine…)', image: 'desi-rose' },
  { slug: 'plantation', name: 'Plantation Crops', sub: '(Coconut, Areca…)', image: 'tall-coconut' },
  { slug: 'tissue', name: 'Tissue Culture', sub: '(Banana)', image: 'grand-naine-banana' },
  { slug: 'forestry', name: 'Forestry Plants', sub: '(Neem, Teak…)', image: 'neem-sapling' },
  { slug: 'medicinal', name: 'Medicinal Plants', sub: '(Tulsi, Aloe Vera)', image: 'aloe-vera' },
]

export const NURSERY_DISTRICTS = ['East Godavari', 'West Godavari', 'Krishna', 'Guntur', 'Chittoor', 'Kurnool', 'Warangal', 'Nizamabad']

// [slug, name, tagline, category, type, price, mrp, rating, reviews, badge, minQty, stock, nursery, district]
const ROWS = [
  ['banganapalli-mango', 'Banganapalli Mango (Sapling)', 'Healthy grafted saplings', 'fruit', 'Grafted', 35, 45, 4.8, 1200, 'Best Seller', 100, 20000, 'Sri Venkateswara Nursery', 'East Godavari'],
  ['allahabad-guava', 'Allahabad Guava (Sapling)', 'Disease resistant', 'fruit', 'Grafted', 40, 52, 4.7, 621, '', 200, 12000, 'Godavari Agri Nursery', 'West Godavari'],
  ['red-lady-papaya', 'Red Lady Papaya (Seedling)', 'High yield, sweet red pulp', 'fruit', 'Seedlings', 18, 24, 4.5, 388, 'New', 200, 30000, 'Krishna Green Nursery', 'Krishna'],
  ['bhagwa-pomegranate', 'Bhagwa Pomegranate (Sapling)', 'Deep red, long shelf life', 'fruit', 'Grafted', 32, 42, 4.6, 274, '', 100, 9000, 'Rayalaseema Fruit Nursery', 'Kurnool'],
  ['kagzi-lemon', 'Kagzi Lemon (Sapling)', 'Thin skin, high juice', 'fruit', 'Grafted', 28, 36, 4.4, 197, '', 100, 8000, 'Sri Venkateswara Nursery', 'East Godavari'],
  ['tall-coconut', 'Tall Coconut Plants', 'Premium quality', 'plantation', 'Seedlings', 120, 150, 4.9, 742, 'Top Rated', 100, 6000, 'Konaseema Coconut Nursery', 'East Godavari'],
  ['mangala-areca-nut', 'Mangala Areca Nut (Seedling)', 'Early bearing variety', 'plantation', 'Seedlings', 40, 52, 4.5, 156, '', 200, 15000, 'Godavari Agri Nursery', 'West Godavari'],
  ['grand-naine-banana', 'Grand Naine Banana (Tissue Culture)', 'High yield variety', 'tissue', 'Tissue Culture', 18, 24, 4.7, 856, 'Bulk Rate', 500, 100000, 'Agri Biotech Labs', 'Guntur'],
  ['robusta-banana', 'Robusta Banana (Tissue Culture)', 'Virus-indexed plants', 'tissue', 'Tissue Culture', 16, 22, 4.5, 342, '', 500, 80000, 'Agri Biotech Labs', 'Guntur'],
  ['tomato-hybrid-seedling', 'Hybrid Tomato Seedlings', 'Tray-raised, 25-day', 'vegetable', 'Seedlings', 4, 6, 4.6, 910, 'Best Seller', 1000, 200000, 'Krishna Green Nursery', 'Krishna'],
  ['chilli-hybrid-seedling', 'Hybrid Chilli Seedlings', 'High pungency, dark red', 'vegetable', 'Seedlings', 3, 5, 4.5, 702, '', 1000, 250000, 'Sri Lakshmi Seedlings', 'Guntur'],
  ['brinjal-seedling', 'Brinjal (Purple) Seedlings', 'Long fruit, wilt tolerant', 'vegetable', 'Seedlings', 3, 4, 4.3, 264, '', 1000, 150000, 'Sri Lakshmi Seedlings', 'Guntur'],
  ['desi-rose', 'Desi Rose (Plant)', 'Fragrant, for garlands', 'flower', 'Saplings', 25, 35, 4.4, 183, '', 50, 5000, 'Chittoor Flora Nursery', 'Chittoor'],
  ['mogra-jasmine', 'Mogra Jasmine (Plant)', 'Heavy flowering', 'flower', 'Saplings', 30, 40, 4.6, 221, '', 50, 4000, 'Chittoor Flora Nursery', 'Chittoor'],
  ['marigold-seedling', 'Marigold Seedlings', 'Orange, large blooms', 'flower', 'Seedlings', 4, 6, 4.3, 312, '', 500, 60000, 'Chittoor Flora Nursery', 'Chittoor'],
  ['neem-sapling', 'Neem Sapling', 'Hardy shade and bio-pesticide tree', 'forestry', 'Saplings', 15, 20, 4.5, 143, '', 100, 25000, 'Warangal Forest Nursery', 'Warangal'],
  ['teak-stump', 'Teak (Stump Plants)', 'Timber grade, quick growth', 'forestry', 'Saplings', 12, 16, 4.4, 119, '', 200, 40000, 'Warangal Forest Nursery', 'Warangal'],
  ['moringa-pkm-1', 'Moringa PKM-1 (Sapling)', 'Drumstick, early bearing', 'forestry', 'Saplings', 12, 16, 4.6, 405, 'Top Rated', 100, 30000, 'Nizamabad Agro Nursery', 'Nizamabad'],
  ['tulsi-rama', 'Tulsi (Rama)', 'Sacred basil, medicinal', 'medicinal', 'Saplings', 10, 14, 4.5, 98, '', 100, 20000, 'Nizamabad Agro Nursery', 'Nizamabad'],
  ['aloe-vera', 'Aloe Vera Plants', 'High gel content', 'medicinal', 'Saplings', 15, 20, 4.4, 131, '', 100, 18000, 'Nizamabad Agro Nursery', 'Nizamabad'],
  ['ashwagandha', 'Ashwagandha (Seedling)', 'Root crop, dry-land friendly', 'medicinal', 'Seedlings', 12, 16, 4.2, 76, 'New', 200, 12000, 'Rayalaseema Fruit Nursery', 'Kurnool'],
]

export const PLANTS = ROWS.map(([slug, name, tagline, category, type, price, mrp, rating, reviews, badge, minQty, stock, nursery, district], i) => ({
  id: 9001 + i, slug, name, tagline, category, type, price, mrp, rating, reviews, badge, minQty, stock, nursery, district,
  image: `/img/plants/${slug}.svg`,
  step: minQty >= 1000 ? 500 : minQty >= 200 ? 100 : minQty >= 100 ? 50 : 10,
}))

export const plantImage = (slug) => `/img/plants/${slug}.svg`

// Cart-shaped product: one variant ("1 plant") whose id equals the plant id.
export const toCartProduct = (p) => ({
  id: p.id, slug: p.slug, name: p.name, brand: p.nursery, category: 'plants', formulation: p.type, regulated: false, image: p.image,
  variants: [{ id: p.id, sku: `NUR-${p.id}`, pack: `1 plant · ${p.type.toLowerCase()}`, price: p.price, mrp: p.mrp, stock: p.stock }],
})

// Cart and checkout link to a product page; plants have no detail page, so they link back to the nursery.
export const productHref = (p) => (p.category === 'plants' ? '/nursery' : `/product/${p.slug}`)
