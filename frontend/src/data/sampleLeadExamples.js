// ---------------------------------------------------------------------------
// sampleLeadExamples.js — famous, real businesses shown in the "Get 20 free
// sample leads" section (components/SampleLeadsOffer.jsx) of each industry page.
//
// The KEY is the industry's `name` exactly as written in data/industries.js
// (e.g. 'Dentists'). Each item is [business name, short type label].
//
// EDIT FREELY: change a name, add a 3rd one, or delete a whole niche. A niche
// with fewer than 2 entries here simply falls back to the generic
// made-up examples, so nothing can break.
//
// These are only well-known examples of the kind of business in that niche.
// They are NOT the user's leads and NOT customers of this tool; the section's
// footnote says so.
// ---------------------------------------------------------------------------

export const SAMPLE_LEAD_EXAMPLES = {
  'Dentists': [['Aspen Dental', 'Dental chain'], ['Heartland Dental', 'Dental support group'], ['Pacific Dental Services', 'Dental group']],
  'Medical Clinics': [['Mayo Clinic', 'Medical center'], ['Cleveland Clinic', 'Medical center'], ['MinuteClinic', 'Walk-in clinic']],
  'Hair Salons': [['Supercuts', 'Hair salon chain'], ['Great Clips', 'Hair salon chain'], ['Sport Clips', 'Haircut chain']],
  'Spas & Massage': [['Massage Envy', 'Massage franchise'], ['Hand & Stone', 'Massage & facial spa'], ['Elements Massage', 'Massage franchise']],
  'Chiropractors': [['The Joint Chiropractic', 'Chiropractic chain'], ['Chiropractic First', 'Chiropractic franchise'], ['Chiro One Wellness Centers', 'Chiropractic clinics']],
  'Physiotherapists': [['Select Physical Therapy', 'Physio clinics'], ['ATI Physical Therapy', 'Physio clinics'], ['Athletico Physical Therapy', 'Physio clinics']],
  'Veterinarians': [['Banfield Pet Hospital', 'Pet hospital chain'], ['VCA Animal Hospitals', 'Animal hospitals'], ['BluePearl Pet Hospital', 'Specialty & ER vet']],
  'Plumbers': [['Roto-Rooter', 'Plumbing service'], ['Mr. Rooter Plumbing', 'Plumbing franchise'], ['Benjamin Franklin Plumbing', 'Plumbing franchise']],
  'Electricians': [['Mr. Electric', 'Electrical franchise'], ['Mister Sparky', 'Electrical franchise']],
  'HVAC Contractors': [['Aire Serv', 'Heating & cooling'], ['One Hour Heating & Air Conditioning', 'HVAC service'], ['Service Experts', 'HVAC service']],
  'Roofing & Construction': [['Baker Roofing Company', 'Roofing contractor'], ['Tecta America', 'Commercial roofing'], ['CentiMark', 'Commercial roofing']],
  'Cleaning Services': [['Merry Maids', 'Home cleaning'], ['Molly Maid', 'Home cleaning'], ['The Maids', 'Home cleaning']],
  'Real Estate Agents': [['RE/MAX', 'Real estate brokerage'], ['Keller Williams Realty', 'Real estate brokerage'], ['Coldwell Banker', 'Real estate brokerage']],
  'Law Firms': [['Morgan & Morgan', 'Personal injury firm'], ['Kirkland & Ellis', 'Corporate law firm'], ['Baker McKenzie', 'International law firm']],
  'Accountants': [['H&R Block', 'Tax & accounting'], ['Jackson Hewitt', 'Tax preparation'], ['BDO USA', 'Accounting firm']],
  'Insurance Agents': [['State Farm', 'Insurance agency'], ['Allstate', 'Insurance agency'], ['Farmers Insurance', 'Insurance agency']],
  'Restaurants & Cafes': [['Starbucks', 'Coffee shop'], ['Panera Bread', 'Bakery cafe'], ['Chipotle', 'Restaurant chain']],
  'Auto Repair Shops': [['Jiffy Lube', 'Oil change & service'], ['Midas', 'Auto repair'], ['Meineke Car Care Center', 'Auto repair']],
  'Gyms & Fitness Studios': [['Planet Fitness', 'Gym chain'], ['Anytime Fitness', 'Gym chain'], ['Orangetheory Fitness', 'Fitness studio']],
  'Photographers & Wedding Planners': [['Jose Villa Photography', 'Wedding photographer'], ['Mindy Weiss Party Consultants', 'Wedding planner'], ['Elizabeth Anne Designs', 'Wedding planner']],
  'Pharmacies': [['CVS Pharmacy', 'Pharmacy chain'], ['Walgreens', 'Pharmacy chain'], ['Rite Aid', 'Pharmacy chain']],
  'Optometrists': [['Warby Parker', 'Eyewear & eye exams'], ['LensCrafters', 'Optical retailer'], ['Pearle Vision', 'Optical retailer']],
  'Dermatologists': [['Forefront Dermatology', 'Dermatology group'], ['US Dermatology Partners', 'Dermatology group'], ['Schweiger Dermatology Group', 'Dermatology group']],
  'Nail Salons': [['Regal Nails', 'Nail salon chain'], ['Dashing Diva', 'Nail salon chain']],
  'Landscapers': [['BrightView', 'Commercial landscaping'], ['TruGreen', 'Lawn care'], ['Davey Tree', 'Tree & lawn care']],
  'Pest Control': [['Orkin', 'Pest control'], ['Terminix', 'Pest control'], ['Rentokil', 'Pest control']],
  'Painters': [['CertaPro Painters', 'Painting franchise'], ['Five Star Painting', 'Painting franchise'], ['Fresh Coat Painters', 'Painting franchise']],
  'Movers': [['U-Haul', 'Moving & storage'], ['Two Men and a Truck', 'Moving company'], ['Allied Van Lines', 'Moving company']],
  'Interior Designers': [['Havenly', 'Online interior design'], ['Decorilla', 'Online interior design'], ['Laurel & Wolf', 'Online interior design']],
  'Car Dealerships': [['AutoNation', 'Dealership group'], ['CarMax', 'Used car retailer'], ['Lithia Motors', 'Dealership group']],
  'Car Washes': [['Mister Car Wash', 'Car wash chain'], ["Tommy's Express", 'Car wash chain'], ['Zips Car Wash', 'Car wash chain']],
  'Marketing Agencies': [['WebFX', 'Digital agency'], ['Wpromote', 'Digital agency'], ['Disruptive Advertising', 'Digital agency']],
  'IT Services': [['Accenture', 'IT consulting'], ['CDW', 'IT solutions'], ['Rackspace Technology', 'Managed IT']],
  'Mortgage Brokers': [['Rocket Mortgage', 'Mortgage lender'], ['Guaranteed Rate', 'Mortgage lender'], ['loanDepot', 'Mortgage lender']],
  'Tutoring Centers': [['Kumon', 'Learning center'], ['Sylvan Learning', 'Tutoring center'], ['Mathnasium', 'Math tutoring']],
  'Daycares & Preschools': [['KinderCare', 'Childcare centers'], ['Bright Horizons', 'Childcare centers'], ['The Goddard School', 'Preschool franchise']],
  'Hotels': [['Marriott', 'Hotel brand'], ['Hilton', 'Hotel brand'], ['Hyatt', 'Hotel brand']],
  'Travel Agencies': [['Travel Leaders', 'Travel agency'], ['Flight Centre', 'Travel agency'], ['Liberty Travel', 'Travel agency']],
  'Florists': [['1-800-Flowers', 'Flower delivery'], ['FTD', 'Flower delivery'], ['Teleflora', 'Flower network']],
};

export default SAMPLE_LEAD_EXAMPLES;