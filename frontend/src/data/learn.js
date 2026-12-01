// Farmer education guides. General information only: the product label and local advisories always come first.
// A section is { h, p?, list?, steps?, note?: { kind: 'tip' | 'warn', text } }.

export const TOPICS = [
  ['all', 'All guides'],
  ['crop', 'Crop guides'],
  ['pest', 'Pests & diseases'],
  ['apply', 'Spraying & safety'],
  ['soil', 'Soil & nutrition'],
  ['season', 'Seasonal'],
]

export const GUIDES = [
  {
    slug: 'paddy-kharif-guide', topic: 'crop', kind: 'Crop guide', icon: 'paddy', cover: '/img/crops/paddy.jpg', mins: 6,
    title: 'Paddy: Kharif season calendar',
    summary: 'Nursery to harvest: the key stages and when inputs usually matter.',
    shop: [['Paddy inputs', '/products?crop=paddy'], ['Fertilizers', '/products?category=fertilizers']],
    sections: [
      { h: 'The season at a glance', p: 'Kharif paddy follows the monsoon. Stage timings change with variety, region and sowing date, so treat the weeks below as a rough guide and check with your local agriculture office.' },
      { h: 'Stage by stage', steps: [
        ['Nursery (0–3 weeks)', 'Raise healthy seedlings on a well-levelled, well-drained bed. Treat seed before sowing and keep a thin layer of water once seedlings establish.'],
        ['Transplanting (3–4 weeks)', 'Transplant young seedlings into a puddled field, 2–3 per hill. Shallow planting gives faster recovery and more tillers.'],
        ['Tillering (3–7 weeks after transplanting)', 'The crop builds its yield potential here. A first split of nitrogen helps tillers form. Keep weeds under control early.'],
        ['Panicle initiation (7–9 weeks)', 'A second split of nitrogen supports panicle development. Scout for stem borer and leaf folder.'],
        ['Flowering and grain filling (9–13 weeks)', 'Do not let the field dry out. Watch for blast, sheath blight and brown plant hopper.'],
        ['Harvest (about 110–140 days)', 'Harvest when most grains in the panicle are straw-coloured. Drain the field about 10 days before.'],
      ] },
      { h: 'Where inputs fit', list: ['Apply nitrogen in splits instead of all at once, to cut losses.', 'Use zinc where soil tests show a shortage; zinc deficiency causes stunted, rusty-looking patches.', 'Spray only when scouting shows pest numbers above the action threshold.'], note: { kind: 'tip', text: 'A soil test before transplanting tells you what the field actually needs and often saves money on fertilizer.' } },
    ],
  },
  {
    slug: 'safe-spraying', topic: 'apply', kind: 'Application guide', icon: 'glove', cover: '/img/cats/sprayers.jpg', photoKey: 'sprayers', mins: 5,
    title: 'Safe spraying: 8 rules every farmer should follow',
    summary: 'PPE, timing, wind, nozzle choice and what to do with empty containers.',
    shop: [['Sprayers', '/products?category=sprayers'], ['Gloves & accessories', '/products?category=accessories']],
    sections: [
      { h: 'Before you spray', steps: [
        ['1. Read the label every time', 'Dose, crop, pest, waiting period and safety instructions are printed there. Never mix your own stronger dose.'],
        ['2. Wear protective gear', 'Long sleeves and trousers, rubber gloves, a mask or respirator, eye protection and closed footwear.'],
        ['3. Check the sprayer', 'Look for leaks and blocked nozzles. Calibrate so you know how much liquid covers a given area.'],
      ] },
      { h: 'While spraying', steps: [
        ['4. Pick the right time', 'Spray early morning or late evening. Avoid midday heat and never spray when rain is expected within a few hours.'],
        ['5. Watch the wind', 'Spray with the wind behind you and stop in strong wind, so the drift does not reach you, neighbours or water.'],
        ['6. Use the right nozzle', 'Flat-fan nozzles suit herbicides, hollow-cone nozzles suit insecticides and fungicides that need good leaf coverage.'],
      ] },
      { h: 'After you spray', steps: [
        ['7. Wash and change', 'Wash hands, face and equipment away from wells and ponds, and wash spray clothes separately.'],
        ['8. Dispose of containers safely', 'Triple-rinse empty containers, puncture them and return them to a collection point. Never reuse them for food or water.'],
      ], note: { kind: 'warn', text: 'If anyone feels dizzy, nauseous or has irritated skin or eyes after spraying, move them to fresh air, wash the area and get medical help. Carry the product label to the doctor.' } },
    ],
  },
  {
    slug: 'whitefly-cotton', topic: 'pest', kind: 'Pest guide', icon: 'bug', cover: '/img/crops/cotton.jpg', mins: 5,
    title: 'Identifying whitefly in cotton and vegetables',
    summary: 'Symptoms, scouting thresholds and integrated management.',
    shop: [['Cotton inputs', '/products?crop=cotton'], ['Bio-pesticides', '/products?category=bio-pesticides']],
    sections: [
      { h: 'What to look for', list: ['Tiny white winged insects that fly up in a cloud when you shake a leaf.', 'Pale nymphs stuck to the underside of leaves.', 'Sticky honeydew on leaves, often followed by black sooty mould.', 'Yellowing, curling and weak plants. In some crops whitefly also spreads virus diseases.'] },
      { h: 'Scout before you spray', p: 'Check the undersides of young, middle and old leaves on 20 or more plants spread across the field once or twice a week. Compare your count with the local action threshold from your agriculture department instead of spraying on sight.' },
      { h: 'Integrated management', steps: [
        ['Start clean', 'Remove weeds and old crop residue that host whitefly. Avoid planting next to infested crops.'],
        ['Use traps', 'Yellow sticky traps help detect early build-up and catch adults.'],
        ['Protect natural enemies', 'Spiders, lacewings and parasitic wasps keep numbers down. Broad-spectrum sprays kill them too.'],
        ['Spray only when needed', 'Rotate between different modes of action. Using the same chemical repeatedly speeds up resistance. Neem-based products suit early infestations.'],
      ], note: { kind: 'tip', text: 'Spray the underside of the leaves, where whitefly live, and keep a gap between rounds as the label directs.' } },
    ],
  },
  {
    slug: 'soil-health', topic: 'soil', kind: 'Article', icon: 'flask', cover: '/img/cats/micronutrients.jpg', photoKey: 'micronutrients', mins: 4,
    title: 'Soil health basics: get your soil tested',
    summary: 'Why testing beats guesswork on fertilizer dosage.',
    shop: [['Micronutrients', '/products?category=micronutrients'], ['Fertilizers', '/products?category=fertilizers']],
    sections: [
      { h: 'Why test', p: 'Two neighbouring fields can need very different fertilizer. A soil test shows pH, organic carbon, nitrogen, phosphorus, potassium and micronutrients, so you add what is missing and skip what is not.' },
      { h: 'How to take a sample', steps: [
        ['Pick spots', 'Walk the field in a zig-zag and choose 8–10 spots. Avoid bunds, trees and places where manure or fertilizer was dumped.'],
        ['Dig and collect', 'Clear surface litter and cut a V-shaped hole about 15 cm deep. Take a thin slice from the side of each hole.'],
        ['Mix and reduce', 'Mix everything in a clean bucket, spread it on paper and quarter it until you have about half a kilo.'],
        ['Label and send', 'Dry in shade, bag it with your name, field and crop plan, and submit it to a soil testing lab.'],
      ] },
      { h: 'What the results tell you', list: ['pH: very acidic or alkaline soil locks up nutrients even when they are present.', 'Organic carbon: low values mean the soil needs compost, green manure or crop residue.', 'NPK: the main numbers behind your fertilizer dose.', 'Zinc, iron, boron: small amounts that make a big difference where they are short.'], note: { kind: 'tip', text: 'Test every 2–3 years, and always before a new crop cycle on land you are unsure about.' } },
    ],
  },
  {
    slug: 'chilli-leaf-curl', topic: 'pest', kind: 'Pest guide', icon: 'chilli', cover: '/img/crops/chilli.jpg', mins: 5,
    title: 'Chilli leaf curl: causes and what helps',
    summary: 'Tell thrips, mites and virus apart, and manage them early.',
    shop: [['Chilli inputs', '/products?crop=chilli'], ['Insecticides', '/products?category=insecticides']],
    sections: [
      { h: 'Why leaves curl', p: 'Leaf curl in chilli is a symptom, not one disease. Thrips and mites cause upward curling and a rough, bronzed look. A virus spread by whitefly causes crumpled, stunted plants with yellow patches. The fix depends on the cause, so identify it first.' },
      { h: 'How to tell them apart', list: ['Thrips: tiny slender insects in flowers and on shoots, silvery scraping marks on leaves.', 'Mites: leaves curl downward, turn glossy or leathery, and the insects are too small to see without a lens.', 'Virus: whole plants stunted with small, thick, crinkled leaves; whitefly present nearby.'] },
      { h: 'What to do', steps: [
        ['Remove badly affected plants', 'Pull and bury the worst virus-infected plants early so they do not act as a source.'],
        ['Control the carrier', 'Use yellow sticky traps and keep whitefly numbers low.'],
        ['Match the spray to the pest', 'Thrips and mites need different products. Ask your agriculture officer or dealer, and follow the label.'],
        ['Grow healthy plants', 'Balanced nutrition, proper spacing and clean borders make plants more tolerant.'],
      ], note: { kind: 'warn', text: 'Do not spray at random. A product that works on thrips may do nothing for a virus and can harm useful insects.' } },
    ],
  },
  {
    slug: 'tomato-blight', topic: 'pest', kind: 'Disease guide', icon: 'tomato', cover: '/img/crops/tomato.jpg', mins: 5,
    title: 'Early and late blight in tomato',
    summary: 'Spot the two blights, stop their spread and time your fungicides.',
    shop: [['Fungicides', '/products?category=fungicides'], ['Tomato inputs', '/products?crop=tomato']],
    sections: [
      { h: 'Two diseases, two looks', list: ['Early blight: brown spots with ring-like patterns on older leaves first. Fruit gets dark sunken spots near the stalk.', 'Late blight: large water-soaked, greasy-looking patches that turn brown, often with white fuzz underneath in humid weather. It spreads very fast in cool, wet conditions.'] },
      { h: 'Prevent first', steps: [
        ['Rotate crops', 'Avoid tomato or potato in the same field in consecutive seasons.'],
        ['Stake and space', 'Good airflow dries leaves faster. Stake plants and remove lower leaves touching the soil.'],
        ['Water at the base', 'Drip or furrow irrigation keeps leaves dry. Avoid watering late in the day.'],
        ['Clean up', 'Remove and destroy infected leaves and plant debris after harvest.'],
      ] },
      { h: 'When to spray', p: 'Fungicides protect healthy tissue better than they cure damaged tissue, so timing matters. Start preventive sprays when weather favours disease, rotate fungicide groups, and keep to the interval and maximum number of sprays on the label.', note: { kind: 'tip', text: 'Check forecasts. Several days of cool, cloudy, humid weather is the signal to scout daily.' } },
    ],
  },
  {
    slug: 'read-pesticide-label', topic: 'apply', kind: 'Application guide', icon: 'shield', cover: '/img/cats/crop-protection.jpg', photoKey: 'crop-protection', mins: 4,
    title: 'How to read a pesticide label',
    summary: 'The colour triangle, dose, waiting period and symbols, explained.',
    shop: [['Crop protection', '/products?category=crop-protection'], ['Protective gear', '/products?category=accessories']],
    sections: [
      { h: 'The colour triangle', p: 'Every registered pesticide in India carries a coloured triangle that shows how hazardous it is.', list: ['Red: extremely toxic', 'Yellow: highly toxic', 'Blue: moderately toxic', 'Green: slightly toxic'] },
      { h: 'What else to check', steps: [
        ['Active ingredient and formulation', 'Know what is in the pack. EC, SC, WP and WDG each mix and behave differently.'],
        ['Crop and pest', 'Use the product only on crops and pests listed on the label.'],
        ['Dose and water volume', 'Use the stated dose per litre or per acre. More is not better, and it can harm the crop.'],
        ['Pre-harvest interval', 'The minimum days between the last spray and harvest. Respecting it keeps residues within safe limits.'],
        ['Manufacturing and expiry date', 'Do not buy or use expired product.'],
      ] },
      { h: 'Buying right', list: ['Buy from licensed dealers and ask for a bill.', 'Check the seal and batch number.', 'Keep the label for the doctor in case of an accident.'], note: { kind: 'warn', text: 'Never use a product for a crop or pest not shown on its label, and never mix products unless the label says it is allowed.' } },
    ],
  },
  {
    slug: 'maize-kharif-guide', topic: 'crop', kind: 'Crop guide', icon: 'maize', cover: '/img/crops/maize.jpg', mins: 5,
    title: 'Maize: from sowing to cob',
    summary: 'Spacing, nutrition and the fall armyworm checks that protect your yield.',
    shop: [['Maize inputs', '/products?crop=maize'], ['Seeds', '/products?category=seeds']],
    sections: [
      { h: 'Sowing', p: 'Sow at the onset of the monsoon in well-drained soil. Use seed suited to your area, treat it before sowing, and keep rows evenly spaced so each plant gets light and air.' },
      { h: 'Feeding the crop', list: ['Maize responds strongly to nitrogen. Split the dose between sowing, the knee-high stage and just before tasselling.', 'Phosphorus and potassium go in at sowing.', 'Zinc helps where deficiency shows as pale stripes on young leaves.'] },
      { h: 'Fall armyworm', steps: [
        ['Scout early', 'Look for ragged windowing on young leaves and sawdust-like droppings in the whorl, from the first two weeks.'],
        ['Act while larvae are small', 'Young larvae are easier to control. Whorl-directed application works better than blanket spraying.'],
        ['Rotate modes of action', 'Do not repeat the same chemical group, and keep to the label interval.'],
      ], note: { kind: 'tip', text: 'Keep the field weed-free for the first 30–40 days. Maize is very sensitive to early weed competition.' } },
    ],
  },
  {
    slug: 'npk-basics', topic: 'soil', kind: 'Article', icon: 'atom', cover: '/img/crops/sugarcane.jpg', photoKey: 'growth-promoters', mins: 4,
    title: 'NPK basics: what nitrogen, phosphorus and potassium do',
    summary: 'A plain-language guide to the three main nutrients and the numbers on a bag.',
    shop: [['Fertilizers', '/products?category=fertilizers'], ['Growth promoters', '/products?category=growth-promoters']],
    sections: [
      { h: 'The three numbers', p: 'A bag marked 19:19:19 has 19% nitrogen (N), 19% phosphorus (P2O5) and 19% potassium (K2O) by weight. The numbers always appear in N-P-K order.' },
      { h: 'What each one does', steps: [
        ['Nitrogen (N)', 'Leafy green growth. Shortage shows as pale yellow older leaves. Too much gives soft growth that pests and lodging love.'],
        ['Phosphorus (P)', 'Strong roots, early growth and flowering. Shortage gives stunted plants with purplish leaves.'],
        ['Potassium (K)', 'Water balance, disease tolerance and grain or fruit quality. Shortage gives scorched leaf edges.'],
      ] },
      { h: 'Using them well', list: ['Base the dose on a soil test and crop stage, not habit.', 'Split nitrogen across the season to reduce loss.', 'Place phosphorus near the roots, since it moves very little in soil.', 'Add organic matter. It helps the soil hold on to nutrients.'], note: { kind: 'tip', text: 'Balanced use beats heavy use. Applying only urea year after year often leaves phosphorus and potassium short.' } },
    ],
  },
  {
    slug: 'monsoon-checklist', topic: 'season', kind: 'Seasonal', icon: 'drop', cover: '/img/crops/soybean.jpg', mins: 4,
    title: 'Before the monsoon: a farm checklist',
    summary: 'Fields, seed, inputs and equipment: get ready before the first rains.',
    shop: [['Seeds', '/products?category=seeds'], ['Sprayers', '/products?category=sprayers']],
    sections: [
      { h: 'Fields', list: ['Deep-plough or level the land and repair bunds so rainwater is held and drains evenly.', 'Clear drainage channels to prevent waterlogging.', 'Send soil samples for testing while the field is empty.'] },
      { h: 'Seed and inputs', list: ['Pick varieties suited to your area and to the forecast rainfall pattern.', 'Buy certified seed with a tag and bill, and test germination if you saved your own.', 'Plan fertilizer and crop-protection needs in advance so you are not buying in a rush.'] },
      { h: 'Equipment and storage', list: ['Service sprayers: replace worn nozzles, seals and hoses.', 'Store pesticides and fertilizers locked, dry and away from food, feed and children.', 'Keep protective gear ready and in good condition.'], note: { kind: 'tip', text: 'Follow your local weather advisories. Sowing too early or too late can cost more than any input.' } },
    ],
  },
]

export const bySlug = (slug) => GUIDES.find((g) => g.slug === slug)
