// ---------------------------------------------------------------------------
// industries.js — single source of truth for every /<slug> landing page.
//
// ADD A NEW INDUSTRY = add ONE object to INDUSTRIES below. Nothing else.
//   - App.jsx builds the route from `slug`
//   - Header / Footer / Homepage lists read this array
//   - IndustryPage.jsx renders every section from these fields
//   - sitemap: add the new URL to public/sitemap.xml (one line)
//
// Fields
//   slug        URL path without slash, e.g. 'dentist-leads' -> /dentist-leads
//   name        Plural label used in menus/cards, e.g. 'Dentists'
//   singular    Singular, used inside sentences, e.g. 'dentist'
//   keyword     Value pre-filled in the Search query box (custom-query flow)
//   icon        Key of ICONS in components/IndustryIcon.jsx
//   metaTitle   <title> (aim <= 60 chars)
//   metaDesc    meta description (aim <= 155 chars)
//   tagline     Short line under the H1
//   intro       2 short paragraphs shown above the tool (SEO text)
//   buyers      Who typically buys these leads (3 items)
//   offers      What those buyers can sell to this industry (4 items)
//   about       1 paragraph "about this market" (SEO text, unique per page)
//   faqs        3 unique Q&As (2 generic ones are appended by the template;
//               4 more come from data/industryGuides.js)
//   related     Slugs of 3 related pages (internal linking)
// ---------------------------------------------------------------------------

import { INDUSTRY_GUIDES } from './industryGuides.js';

export const INDUSTRIES = [
  {
    slug: 'dentist-leads',
    name: 'Dentists',
    singular: 'dentist',
    keyword: 'dentist',
    icon: 'tooth',
    metaTitle: 'Dentist Leads: Find Dental Clinics With Phone & Email',
    metaDesc:
      'Generate dentist leads by country, city or ZIP code. Get dental practice names, websites, phone numbers and emails, then export to Excel in minutes.',
    tagline: 'Build a targeted list of dental practices in any city, ZIP code or country.',
    intro: [
      'Dental practices are one of the most consistent B2B buyers: every clinic needs new patients, better software, supplies and marketing. This page lets you generate fresh dentist leads on demand instead of buying a stale, recycled list.',
      'Type a country, add a town or a batch of ZIP codes, and the scraper collects dental clinic names, websites, phone numbers and email addresses into one exportable list.',
    ],
    buyers: ['Dental marketing agencies', 'Dental supply and equipment sellers', 'Practice-management software vendors'],
    offers: ['Patient acquisition and SEO', 'Website redesign and online booking', 'Teeth-whitening and aligner supplies', 'Reputation and review management'],
    about:
      'Dentistry is a local business: patients search "dentist near me" and choose from the first few results. That makes local visibility, reviews and a fast website the main growth levers, and it is why dental clinics respond well to outreach that mentions their own city and their Google presence. Searching by ZIP code lets you build a tight territory list instead of one giant, unfocused file.',
    faqs: [
      { q: 'Can I get dentist leads for one city only?', a: 'Yes. Pick the country, choose or type the town, and run the search. For tighter targeting, add up to 50 ZIP codes and the tool runs one search per ZIP and merges the results without duplicates.' },
      { q: 'Do dentist leads include email addresses?', a: 'Each lead includes the practice name and website. Phone and email are collected when they are publicly listed on the practice site, so some rows can have a phone but no email.' },
      { q: 'What can I sell to dental clinics?', a: 'Common offers are local SEO, patient-booking websites, review automation, dental supplies, equipment financing and practice software.' },
    ],
    related: ['clinic-leads', 'physiotherapist-leads', 'chiropractor-leads'],
  },
  {
    slug: 'clinic-leads',
    name: 'Medical Clinics',
    singular: 'medical clinic',
    keyword: 'medical clinic',
    icon: 'cross',
    metaTitle: 'Medical Clinic Leads: Contact Lists by City & ZIP Code',
    metaDesc:
      'Find medical clinic leads with website, phone and email. Search any country, town or ZIP code and export a clean Excel list for outreach.',
    tagline: 'Reach private clinics, urgent-care centers and family practices with a fresh contact list.',
    intro: [
      'Private clinics and family practices buy software, staffing, marketing and compliance services all year round. Our medical clinic lead generator finds them by location so you can focus on outreach, not research.',
      'Run a search for any country or city, or batch many ZIP codes, and download the clinic names, websites, phone numbers and emails as a spreadsheet.',
    ],
    buyers: ['Healthcare marketing agencies', 'Medical billing and EHR companies', 'Staffing and equipment suppliers'],
    offers: ['Patient-acquisition campaigns', 'Online scheduling and telehealth tools', 'Medical billing services', 'Equipment and consumable supplies'],
    about:
      'Clinics range from solo family doctors to multi-site urgent-care groups, and decision makers are usually practice managers or owner-physicians who are short on time. Short, specific outreach that names a clear problem, such as missed calls or low online reviews, tends to work better than generic pitches. Segment your list by town or ZIP so each message can reference the local market.',
    faqs: [
      { q: 'Does the list include only private clinics?', a: 'The search is based on Google results for the term "medical clinic" in your chosen location, so it surfaces the clinics that rank locally, mostly private practices and clinic groups.' },
      { q: 'Can I find clinics in multiple cities at once?', a: 'Yes. Use the ZIP code batch field to run up to 50 location searches in one job, then export everything as a single deduplicated file.' },
      { q: 'Is it legal to contact clinics from this list?', a: 'The contact details are publicly listed business information. Rules for cold email and calling differ by country, so check local regulations such as CAN-SPAM, GDPR or TCPA before you start outreach.' },
    ],
    related: ['dentist-leads', 'physiotherapist-leads', 'veterinarian-leads'],
  },
  {
    slug: 'salon-leads',
    name: 'Hair Salons',
    singular: 'hair salon',
    keyword: 'hair salon',
    icon: 'scissors',
    metaTitle: 'Hair Salon Leads: Salon Owner Contact Lists by Location',
    metaDesc:
      'Generate hair salon leads with name, website, phone and email. Search by country, town or ZIP code and export to Excel for salon outreach.',
    tagline: 'Find hair salons and barbershops in any area and export their contact details.',
    intro: [
      'Salons constantly look for booking tools, products, marketing help and chairs filled. A targeted hair salon lead list gives you a direct line to owners without hours of manual searching.',
      'Search by country and town, or run a ZIP batch, and the tool returns salon names, websites, phone numbers and emails ready for your CRM or cold outreach.',
    ],
    buyers: ['Beauty product distributors', 'Booking and POS software vendors', 'Social media and local marketing agencies'],
    offers: ['Professional hair-care product lines', 'Online booking and deposits', 'Instagram and Google Maps marketing', 'Salon furniture and equipment'],
    about:
      'Salon owners are often stylists first and business owners second, which makes simple, visual, results-focused offers land best. Many rely on Instagram and walk-ins, so websites and online booking are common gaps you can point to. Building lists per neighborhood helps you tailor messages to local competition and pricing.',
    faqs: [
      { q: 'Do the results include barbershops?', a: 'The default keyword is "hair salon", which also returns many barbershops and unisex salons. You can edit the Search query box to "barber shop" for a barber-only list.' },
      { q: 'How many salon leads can I get per search?', a: 'It depends on the location and how many pages Google returns. Using a ZIP code batch is the best way to reach more salons in a dense city.' },
      { q: 'What is a good first message to salon owners?', a: 'Lead with one concrete observation, for example no online booking link or a few recent reviews, then offer a small, specific fix instead of a long pitch.' },
    ],
    related: ['spa-leads', 'gym-leads', 'photographer-leads'],
  },
  {
    slug: 'spa-leads',
    name: 'Spas & Massage',
    singular: 'spa or massage studio',
    keyword: 'spa massage',
    icon: 'leaf',
    metaTitle: 'Spa & Massage Leads: Day Spas, Massage & Wellness Lists',
    metaDesc:
      'Find spa and massage business leads with website, phone and email. Search by city or ZIP code and download an Excel contact list.',
    tagline: 'Contact day spas, massage therapists and wellness studios in your target market.',
    intro: [
      'Spas and massage studios depend on repeat bookings, gift cards and local reputation, so they are open to tools and services that fill their calendar.',
      'Use this page to search any country or city, add ZIP codes for a batch run, and export spa and massage leads with names, websites, phones and emails.',
    ],
    buyers: ['Wellness product suppliers', 'Online booking and membership platforms', 'Local advertising and SEO freelancers'],
    offers: ['Treatment-room supplies and oils', 'Membership and gift-card systems', 'Local SEO and review growth', 'Email and SMS rebooking campaigns'],
    about:
      'The wellness sector mixes luxury day spas with small independent massage therapists, so your offer should match the size of the business. Independent therapists often want simple booking and visibility, while larger spas look at memberships, packages and staff scheduling. Seasonal peaks around holidays make gift-card and promotion offers especially timely.',
    faqs: [
      { q: 'Will I get both spas and independent massage therapists?', a: 'The keyword "spa massage" returns a mix of day spas, wellness centers and massage studios. Refine the query to "massage therapist" or "day spa" if you want one group.' },
      { q: 'Can I export the spa leads to Excel?', a: 'Yes. When the search finishes, use the export button to download all leads as an Excel file.' },
      { q: 'How fresh is the data?', a: 'Each search runs live against current Google results, so you get what is listed today rather than a database compiled months ago.' },
    ],
    related: ['salon-leads', 'gym-leads', 'chiropractor-leads'],
  },
  {
    slug: 'chiropractor-leads',
    name: 'Chiropractors',
    singular: 'chiropractor',
    keyword: 'chiropractor',
    icon: 'spine',
    metaTitle: 'Chiropractor Leads: Clinic Contact Lists by City & ZIP',
    metaDesc:
      'Generate chiropractor leads with practice name, website, phone and email. Search any location and export an Excel list for outreach.',
    tagline: 'Find chiropractic practices near any city or ZIP code and export a ready contact list.',
    intro: [
      'Chiropractors compete locally for new patients and rely heavily on referrals and online visibility. A fresh chiropractor lead list helps you reach owners who are actively growing their practice.',
      'Pick a country and town, or upload a batch of ZIP codes, and collect practice names, websites, phone numbers and emails in one download.',
    ],
    buyers: ['Chiropractic marketing agencies', 'Practice software and billing vendors', 'Therapy equipment and supplement sellers'],
    offers: ['New-patient SEO and ads', 'Online intake forms and scheduling', 'Treatment tables and rehab equipment', 'Reactivation campaigns for lapsed patients'],
    about:
      'Most chiropractic practices are owner-operated, so the person who reads your email is usually the person who decides. Practices often value case-study style proof, such as how many new patients a local campaign produced. Segmenting by ZIP code lets you avoid contacting two direct competitors in the same neighborhood.',
    faqs: [
      { q: 'Can I avoid duplicate chiropractors across ZIP codes?', a: 'Yes. In batch mode the results from every ZIP search are combined and deduplicated automatically.' },
      { q: 'Which countries can I search?', a: 'The custom search flow supports a long list of countries. Choose yours in the Country field, then optionally add a town or ZIP codes.' },
      { q: 'Does every lead have an email?', a: 'No. The tool returns the contact details that are publicly available on each website, so email coverage varies by practice.' },
    ],
    related: ['physiotherapist-leads', 'clinic-leads', 'spa-leads'],
  },
  {
    slug: 'physiotherapist-leads',
    name: 'Physiotherapists',
    singular: 'physiotherapist',
    keyword: 'physiotherapist',
    icon: 'heartbeat',
    metaTitle: 'Physiotherapist Leads: Physio Clinic Lists With Contacts',
    metaDesc:
      'Find physiotherapist leads with clinic name, website, phone and email. Search by country, city or ZIP code and export to Excel.',
    tagline: 'Get contact details for physiotherapy and rehab clinics in any location.',
    intro: [
      'Physiotherapy clinics need steady referrals, equipment, software and marketing. Generating physiotherapist leads by location lets you reach the clinics in your service area quickly.',
      'Search a country or city, or batch ZIP codes, and export names, websites, phones and emails for every physio clinic the scraper finds.',
    ],
    buyers: ['Rehab equipment suppliers', 'Clinic management software providers', 'Healthcare digital marketers'],
    offers: ['Rehab and exercise-therapy equipment', 'Patient reminder and exercise-app tools', 'Local SEO and referral campaigns', 'Insurance billing support'],
    about:
      'Physiotherapy is partly referral-driven and partly self-booked, so clinics care about both doctor relationships and search visibility. Sports-injury, post-surgery and women\'s-health niches are often marketed separately, which gives you angles for tailored outreach. Using the Search query box you can narrow to "sports physiotherapy" or "pelvic floor physiotherapy" if you target a niche.',
    faqs: [
      { q: 'Can I search for a physio niche such as sports injury?', a: 'Yes. Edit the Search query box to a more specific phrase, for example "sports physiotherapy", and the scraper will search for that instead.' },
      { q: 'Are results limited to my own country?', a: 'Results are scoped to the country and town you select, so pick the market you want to sell into.' },
      { q: 'How do I export the list?', a: 'After the job finishes, click the export button to download all collected leads as an Excel file.' },
    ],
    related: ['chiropractor-leads', 'clinic-leads', 'gym-leads'],
  },
  {
    slug: 'veterinarian-leads',
    name: 'Veterinarians',
    singular: 'veterinarian',
    keyword: 'veterinarian',
    icon: 'paw',
    metaTitle: 'Veterinarian Leads: Vet Clinic Contact Lists by Location',
    metaDesc:
      'Generate veterinarian leads: vet clinic names, websites, phones and emails. Search by country, town or ZIP code and export to Excel.',
    tagline: 'Find vet clinics and animal hospitals in your target area and export their contacts.',
    intro: [
      'Veterinary clinics spend on pet-care products, software, equipment and local marketing. A location-based veterinarian lead list helps you reach them directly.',
      'Search any country or city, optionally add ZIP codes for a batch, and download vet clinic names, websites, phone numbers and emails.',
    ],
    buyers: ['Pet-care product distributors', 'Veterinary software vendors', 'Local marketing agencies'],
    offers: ['Pet food, supplements and retail lines', 'Appointment reminder and client-app tools', 'Diagnostic and clinic equipment', 'Reviews and local SEO'],
    about:
      'Vet clinics combine a medical practice with a retail counter, so they buy both clinical supplies and pet products. Many are part of corporate groups while others are independent, and independents are typically easier to reach with direct outreach. Emergency and specialty animal hospitals are a separate segment, which you can target by editing the Search query.',
    faqs: [
      { q: 'Does the search include emergency animal hospitals?', a: 'It can. The keyword "veterinarian" returns general vets and often emergency clinics. Try "emergency vet" in the Search query box for a focused list.' },
      { q: 'Can I search more than one city?', a: 'Yes. Add multiple ZIP codes to run one search per ZIP and combine the results.' },
      { q: 'Is a login required?', a: 'You need a free account to run searches and export leads.' },
    ],
    related: ['clinic-leads', 'dentist-leads', 'photographer-leads'],
  },
  {
    slug: 'plumber-leads',
    name: 'Plumbers',
    singular: 'plumber',
    keyword: 'plumber',
    icon: 'wrench',
    metaTitle: 'Plumber Leads: Plumbing Company Contact Lists by City',
    metaDesc:
      'Find plumber leads with company name, website, phone and email. Search by country, city or ZIP code and export a ready-to-use Excel list.',
    tagline: 'Get plumbing companies in any city or ZIP code with phone, website and email.',
    intro: [
      'Plumbing companies live and die by local search and phone calls. If you sell marketing, software, tools or leads to the trades, a fresh plumber lead list gets you in front of owners fast.',
      'Pick a country and city, or paste a batch of ZIP codes, and the scraper builds a list of plumbing businesses with their website, phone and email.',
    ],
    buyers: ['Home-service marketing agencies', 'Field-service software vendors', 'Tool, parts and vehicle-wrap suppliers'],
    offers: ['Google Local Services and SEO', 'Job scheduling and invoicing software', 'Answering service and call tracking', 'Tools, parts and uniforms'],
    about:
      'Trades businesses are typically small, owner-run and busy, so short messages that mention missed calls or after-hours emergencies get attention. Many plumbers have outdated websites but strong word of mouth, which is a clear opening for web and local SEO offers. Territory-based lists by ZIP code help you pitch exclusive coverage to one company per area.',
    faqs: [
      { q: 'Can I sell exclusive territory deals using this list?', a: 'Yes. Build lists per ZIP code, then offer one plumber per area so competitors in the same zone are not contacted with the same offer.' },
      { q: 'Does the list include emergency and 24/7 plumbers?', a: 'It includes plumbing companies that rank for your search, which usually covers emergency and 24/7 services as well.' },
      { q: 'Can I use the leads for cold calling?', a: 'Phone numbers are included when listed publicly. Always follow your local do-not-call and telemarketing rules.' },
    ],
    related: ['electrician-leads', 'hvac-leads', 'roofing-leads'],
  },
  {
    slug: 'electrician-leads',
    name: 'Electricians',
    singular: 'electrician',
    keyword: 'electrician',
    icon: 'bolt',
    metaTitle: 'Electrician Leads: Electrical Contractor Lists by City',
    metaDesc:
      'Generate electrician leads with company name, website, phone and email. Search by country, city or ZIP code and export to Excel.',
    tagline: 'Find electrical contractors near you and export names, phones and emails.',
    intro: [
      'Electrical contractors need more booked jobs, better systems and reliable suppliers. A location-based electrician lead list helps you reach them without manual Google searching.',
      'Enter a country and town, or add ZIP codes for a batch search, then export electrician businesses with website, phone and email.',
    ],
    buyers: ['Electrical wholesalers and suppliers', 'Trades marketing agencies', 'Quoting and estimating software vendors'],
    offers: ['Wholesale materials and tools', 'Lead-generation and local SEO', 'Quoting, scheduling and invoicing apps', 'Insurance and vehicle fleet services'],
    about:
      'Electricians split between residential service, commercial contracting and specialist work such as EV chargers or solar. Each segment buys different things, so you can use the Search query box to target "commercial electrician" or "EV charger installer" for sharper lists. Emergency call-outs and licensed-contractor trust signals are strong themes for outreach.',
    faqs: [
      { q: 'How do I target commercial electricians only?', a: 'Change the Search query to "commercial electrician" before starting the search. The rest of the flow works the same.' },
      { q: 'Are results sorted by location?', a: 'Results follow your country, town or ZIP inputs, and ZIP batches are merged into one list.' },
      { q: 'Can I export phone numbers only?', a: 'The export includes all fields. You can filter or delete columns in Excel after downloading.' },
    ],
    related: ['plumber-leads', 'hvac-leads', 'roofing-leads'],
  },
  {
    slug: 'hvac-leads',
    name: 'HVAC Contractors',
    singular: 'HVAC contractor',
    keyword: 'HVAC contractor',
    icon: 'fan',
    metaTitle: 'HVAC Leads: Heating & Cooling Contractor Contact Lists',
    metaDesc:
      'Find HVAC contractor leads with website, phone and email. Search by country, city or ZIP code and export an Excel list for outreach.',
    tagline: 'Build lists of heating, cooling and air-conditioning contractors by location.',
    intro: [
      'HVAC contractors have strong seasonal demand and spend heavily on marketing, parts and software. A fresh HVAC lead list lets you reach them before peak season.',
      'Run a search for your country or city, or batch many ZIP codes, and download HVAC companies with websites, phone numbers and emails.',
    ],
    buyers: ['HVAC equipment distributors', 'Home-service marketing agencies', 'Dispatch and maintenance-plan software vendors'],
    offers: ['Equipment, parts and refrigerants', 'Seasonal ad campaigns and SEO', 'Maintenance-membership software', 'Financing for customers'],
    about:
      'HVAC is seasonal: air-conditioning demand spikes in summer and heating demand in winter, so the best time to pitch marketing or software is right before the peak. Service agreements and maintenance plans are a key revenue stream that many contractors under-use. Lists by ZIP help you plan campaigns around weather and local housing stock.',
    faqs: [
      { q: 'When is the best time to contact HVAC companies?', a: 'Reach out a few weeks before the cooling or heating season, when contractors are planning staffing, stock and advertising.' },
      { q: 'Does the list include residential and commercial contractors?', a: 'Both appear in results. To focus on one, edit the Search query, for example "commercial HVAC contractor".' },
      { q: 'How many ZIP codes can I use?', a: 'You can add up to 50 ZIP codes per search job.' },
    ],
    related: ['plumber-leads', 'electrician-leads', 'roofing-leads'],
  },
  {
    slug: 'roofing-leads',
    name: 'Roofing & Construction',
    singular: 'roofing contractor',
    keyword: 'roofing contractor',
    icon: 'roof',
    metaTitle: 'Roofing Leads: Roofing & Construction Contractor Lists',
    metaDesc:
      'Generate roofing contractor leads with website, phone and email. Search by country, city or ZIP code and export to Excel in minutes.',
    tagline: 'Find roofers and construction contractors in any city or ZIP code.',
    intro: [
      'Roofing and construction companies buy materials, software, insurance and lead generation. A location-based contractor list helps you reach decision makers directly.',
      'Search any country or town, or add a batch of ZIP codes, and export roofing contractors with their website, phone and email.',
    ],
    buyers: ['Building-material suppliers', 'Roofing lead-generation agencies', 'Estimating and CRM software vendors'],
    offers: ['Shingles, tools and safety gear', 'Storm-season lead campaigns', 'Estimating and proposal software', 'Insurance-claim support services'],
    about:
      'Roofing work spikes after storms and in good-weather months, and contractors often compete for the same homeowner leads. That makes marketing, fast quoting and reputation tools valuable. General construction firms and remodelers form a wider segment; change the Search query to "general contractor" or "home remodeler" to reach them.',
    faqs: [
      { q: 'Can I find general contractors with this page?', a: 'Yes. Replace the keyword in the Search query box with "general contractor" or "construction company" and run the search.' },
      { q: 'Is storm-area targeting possible?', a: 'Use ZIP codes from the affected area in batch mode to build a list focused on that region.' },
      { q: 'Are the leads exclusive to me?', a: 'No. The data is generated from public search results, so other users can search the same area. Speed and a good message are your advantage.' },
    ],
    related: ['hvac-leads', 'plumber-leads', 'electrician-leads'],
  },
  {
    slug: 'cleaning-leads',
    name: 'Cleaning Services',
    singular: 'cleaning company',
    keyword: 'cleaning service',
    icon: 'sparkle',
    metaTitle: 'Cleaning Service Leads: Janitorial & Maid Company Lists',
    metaDesc:
      'Find cleaning service leads with website, phone and email. Search by country, city or ZIP code and export a clean Excel contact list.',
    tagline: 'Get contact lists of residential and commercial cleaning companies.',
    intro: [
      'Cleaning companies constantly need new clients, staff and supplies. A targeted cleaning service lead list puts you in touch with owners who are actively growing.',
      'Choose a country and city, or batch ZIP codes, and export cleaning businesses with websites, phone numbers and emails.',
    ],
    buyers: ['Cleaning supply wholesalers', 'Scheduling and payroll software vendors', 'Marketing agencies for local services'],
    offers: ['Chemicals, equipment and uniforms', 'Booking and recurring-billing software', 'Local ads and review growth', 'Staff recruiting services'],
    about:
      'The cleaning industry covers maid services, commercial janitorial contractors and specialist cleaners such as carpet or window cleaners. Recurring contracts drive revenue, so retention and scheduling tools matter. Editing the Search query to "janitorial service" or "carpet cleaning" lets you aim at the exact segment you serve.',
    faqs: [
      { q: 'Can I target commercial cleaners only?', a: 'Yes, change the Search query to "commercial cleaning service" or "janitorial service" before you start.' },
      { q: 'Do small one-person cleaners appear?', a: 'Yes. Both small independent cleaners and larger companies appear if they rank for your search location.' },
      { q: 'What is the best way to pitch cleaning companies?', a: 'Offer something that wins or keeps recurring clients, such as online booking, review requests or a supply discount.' },
    ],
    related: ['plumber-leads', 'real-estate-leads', 'restaurant-leads'],
  },
  {
    slug: 'real-estate-leads',
    name: 'Real Estate Agents',
    singular: 'real estate agent',
    keyword: 'real estate agent',
    icon: 'home',
    metaTitle: 'Real Estate Agent Leads: Realtor Contact Lists by City',
    metaDesc:
      'Generate real estate agent leads with agency website, phone and email. Search by country, city or ZIP code and export to Excel.',
    tagline: 'Find realtors and real estate agencies in any market and export their contacts.',
    intro: [
      'Real estate agents are heavy buyers of leads, photography, CRM tools, staging and advertising. A location-based agent list lets you reach them where they work.',
      'Search by country and town, or add ZIP codes for a batch, then download agent and agency names, websites, phones and emails.',
    ],
    buyers: ['Real estate photographers and stagers', 'CRM and listing-software vendors', 'Mortgage and home-service partners'],
    offers: ['Listing photography and virtual tours', 'CRM and follow-up automation', 'Seller and buyer lead services', 'Print and digital marketing'],
    about:
      'Agents work on commission, so they respond to anything that clearly helps close more listings. Local market knowledge matters, which is why ZIP-based lists work well: you can reference recent sales or neighborhoods in your message. Brokerage websites often list many agents, so expect a mix of individual agents and agency contacts.',
    faqs: [
      { q: 'Will I get individual agents or brokerages?', a: 'You get a mix. Many results are agency or team websites, and some are individual agent sites.' },
      { q: 'Can I target one neighborhood?', a: 'Use ZIP codes covering that neighborhood in batch mode, or type a specific town.' },
      { q: 'How do I avoid spam complaints?', a: 'Send personalized, relevant messages, include an unsubscribe option, and follow local email marketing laws.' },
    ],
    related: ['law-firm-leads', 'insurance-leads', 'photographer-leads'],
  },
  {
    slug: 'law-firm-leads',
    name: 'Law Firms',
    singular: 'law firm',
    keyword: 'law firm',
    icon: 'scale',
    metaTitle: 'Law Firm Leads: Attorney Contact Lists by City & Practice',
    metaDesc:
      'Find law firm leads with website, phone and email. Search any country, city or ZIP code and export an Excel list for legal-industry outreach.',
    tagline: 'Build contact lists of law firms and solo attorneys in your target location.',
    intro: [
      'Law firms invest in marketing, legal software, document services and staffing. A fresh law firm lead list helps you reach partners and office managers directly.',
      'Run a search for any country or city, add ZIP codes for batch mode, and export firm names, websites, phone numbers and emails.',
    ],
    buyers: ['Legal marketing agencies', 'Practice-management and e-signature vendors', 'Court-reporting and process-serving services'],
    offers: ['Local SEO and intake funnels', 'Case-management software', 'Virtual receptionist and call handling', 'Document and transcription services'],
    about:
      'Law is not one market: personal-injury, family, immigration, criminal-defense and corporate firms all buy different things. Using the Search query box you can switch from "law firm" to "personal injury lawyer" or "immigration attorney" to match your offer. Legal advertising has rules in many regions, so keep outreach factual and compliant.',
    faqs: [
      { q: 'Can I search by practice area?', a: 'Yes. Replace the keyword with the practice area you want, for example "divorce lawyer" or "immigration attorney".' },
      { q: 'Do I get lawyer names or firm names?', a: 'Results are mainly firm-level business listings with website, phone and email when available.' },
      { q: 'Is cold outreach to lawyers allowed?', a: 'Contacting businesses is generally allowed, but rules vary. Follow local email and telemarketing laws.' },
    ],
    related: ['accountant-leads', 'insurance-leads', 'real-estate-leads'],
  },
  {
    slug: 'accountant-leads',
    name: 'Accountants',
    singular: 'accountant',
    keyword: 'accountant',
    icon: 'calculator',
    metaTitle: 'Accountant Leads: CPA & Accounting Firm Contact Lists',
    metaDesc:
      'Generate accountant leads with firm name, website, phone and email. Search by country, city or ZIP code and export to Excel.',
    tagline: 'Find accounting firms, CPAs and bookkeepers in any location.',
    intro: [
      'Accounting firms buy software, marketing, outsourcing and training. A location-based accountant lead list lets you reach firm owners without hunting through directories.',
      'Choose a country and city, or run a ZIP batch, and download accountant names, websites, phone numbers and emails.',
    ],
    buyers: ['Accounting software vendors', 'Bookkeeping outsourcing providers', 'B2B marketing agencies'],
    offers: ['Practice-management and tax software', 'Outsourced bookkeeping and data entry', 'Client-acquisition marketing', 'Training and certification courses'],
    about:
      'Accounting demand peaks around tax deadlines, so timing matters: reach out well before the busy season. Small firms and sole practitioners often need extra capacity, which makes outsourcing and automation offers relevant. Editing the query to "CPA", "tax preparer" or "bookkeeper" focuses the list on the exact service you target.',
    faqs: [
      { q: 'Can I search for bookkeepers or tax preparers?', a: 'Yes. Edit the Search query box to "bookkeeper" or "tax preparer" before you start.' },
      { q: 'When should I contact accountants?', a: 'Avoid peak tax weeks. Reach out several weeks before or after the deadline when they have time to talk.' },
      { q: 'Are results limited to large firms?', a: 'No. Small practices and sole practitioners appear as well, depending on local search results.' },
    ],
    related: ['law-firm-leads', 'insurance-leads', 'real-estate-leads'],
  },
  {
    slug: 'insurance-leads',
    name: 'Insurance Agents',
    singular: 'insurance agent',
    keyword: 'insurance agent',
    icon: 'shield',
    metaTitle: 'Insurance Agent Leads: Agency Contact Lists by City & ZIP',
    metaDesc:
      'Find insurance agent leads with agency website, phone and email. Search by country, city or ZIP code and export a clean Excel list.',
    tagline: 'Reach independent insurance agencies and brokers with a fresh local list.',
    intro: [
      'Insurance agencies need leads, CRM tools, carrier partnerships and marketing. A targeted insurance agent list helps you get in front of agency owners quickly.',
      'Search by country and town, or add ZIP codes to run a batch, and export agent and agency names, websites, phones and emails.',
    ],
    buyers: ['Insurance lead-generation providers', 'Agency-management software vendors', 'Marketing and recruiting agencies'],
    offers: ['Exclusive lead programs', 'Agency CRM and quoting tools', 'Local SEO and content marketing', 'Producer recruiting services'],
    about:
      'Independent agencies sell home, auto, life, health and commercial lines, and each line has its own buyers and leads. Many agencies still depend on referrals and renewals, so digital lead sources and automation tools are appealing. Query variations such as "life insurance agent" or "commercial insurance broker" help you narrow the segment.',
    faqs: [
      { q: 'Can I target a specific line like life or auto insurance?', a: 'Yes. Change the Search query to "life insurance agent" or "auto insurance agency" and run the search.' },
      { q: 'Does the list show captive agents or independents?', a: 'Both can appear. Independent agency websites usually give richer contact details.' },
      { q: 'How can I export?', a: 'Use the export button after the job completes to download all leads as Excel.' },
    ],
    related: ['real-estate-leads', 'law-firm-leads', 'accountant-leads'],
  },
  {
    slug: 'restaurant-leads',
    name: 'Restaurants & Cafes',
    singular: 'restaurant or cafe',
    keyword: 'restaurant',
    icon: 'fork',
    metaTitle: 'Restaurant Leads: Cafe & Restaurant Contact Lists by City',
    metaDesc:
      'Generate restaurant and cafe leads with website, phone and email. Search by country, city or ZIP code and export to Excel in minutes.',
    tagline: 'Find restaurants, cafes and food businesses in any area and export their contacts.',
    intro: [
      'Restaurants and cafes buy food supplies, POS systems, delivery tools, marketing and equipment. A fresh restaurant lead list helps you reach owners and managers directly.',
      'Search any country or city, or paste ZIP codes for a batch, and download business names, websites, phone numbers and emails.',
    ],
    buyers: ['Food and beverage suppliers', 'POS and online-ordering vendors', 'Hospitality marketing agencies'],
    offers: ['Ingredients, packaging and equipment', 'POS, ordering and reservation systems', 'Social media and review marketing', 'Cleaning and staffing services'],
    about:
      'Restaurants operate on thin margins, so offers that cut costs or add orders get the most attention. Cafes, fast-casual and fine-dining venues each have different needs, so tailor your message. Managers are busy during service hours, so outreach in the mid-afternoon often gets better responses.',
    faqs: [
      { q: 'Can I narrow to cafes or pizzerias?', a: 'Yes. Replace "restaurant" with "cafe", "pizzeria" or another cuisine in the Search query box.' },
      { q: 'When is the best time to contact restaurants?', a: 'Mid-afternoon between lunch and dinner service usually works best for calls and emails.' },
      { q: 'Does the list include chains?', a: 'Chain locations can appear. Independent venues are usually easier to reach with direct outreach.' },
    ],
    related: ['cleaning-leads', 'salon-leads', 'photographer-leads'],
  },
  {
    slug: 'auto-repair-leads',
    name: 'Auto Repair Shops',
    singular: 'auto repair shop',
    keyword: 'auto repair shop',
    icon: 'car',
    metaTitle: 'Auto Repair Shop Leads: Garage & Mechanic Contact Lists',
    metaDesc:
      'Find auto repair shop leads with website, phone and email. Search by country, city or ZIP code and export a ready-to-use Excel list.',
    tagline: 'Reach garages, mechanics and auto service centers with a location-based list.',
    intro: [
      'Auto repair shops buy parts, tools, software and marketing. A targeted garage lead list lets you contact owners and service managers quickly.',
      'Choose a country and town, or batch ZIP codes, and export shop names, websites, phone numbers and emails.',
    ],
    buyers: ['Auto-parts distributors', 'Shop-management software vendors', 'Automotive marketing agencies'],
    offers: ['Parts, oils and diagnostic tools', 'Shop-management and estimating software', 'Local SEO and review requests', 'Tire and equipment financing'],
    about:
      'Garages depend on trust and repeat customers, so reviews, quick estimates and appointment reminders are strong selling points. Independent shops often use basic websites, leaving room for web and local-search upgrades. Specialty segments such as tire shops, body shops or EV service centers can be targeted by editing the Search query.',
    faqs: [
      { q: 'Can I search body shops or tire shops?', a: 'Yes. Change the Search query to "auto body shop" or "tire shop" before running the search.' },
      { q: 'Do I get mobile mechanics?', a: 'Mobile mechanics with a website and local listing can appear. Try "mobile mechanic" in the Search query for a focused list.' },
      { q: 'Is the email always available?', a: 'Not always. Phone and website are more common than email for small garages.' },
    ],
    related: ['plumber-leads', 'electrician-leads', 'cleaning-leads'],
  },
  {
    slug: 'gym-leads',
    name: 'Gyms & Fitness Studios',
    singular: 'gym or fitness studio',
    keyword: 'gym fitness studio',
    icon: 'dumbbell',
    metaTitle: 'Gym Leads: Fitness Studio & Gym Owner Contact Lists',
    metaDesc:
      'Generate gym and fitness studio leads with website, phone and email. Search by country, city or ZIP code and export to Excel.',
    tagline: 'Find gyms, yoga studios and fitness centers in any area and export contacts.',
    intro: [
      'Gyms and fitness studios invest in equipment, software, supplements and member-acquisition marketing. A fresh fitness lead list puts you in touch with owners and managers.',
      'Search by country and city, or add ZIP codes for a batch run, and download studio names, websites, phone numbers and emails.',
    ],
    buyers: ['Fitness equipment suppliers', 'Gym-management and booking software vendors', 'Supplement and apparel brands'],
    offers: ['Equipment and flooring', 'Membership and class-booking software', 'Local ads and free-trial campaigns', 'Supplements and retail products'],
    about:
      'The fitness market includes big-box gyms, boutique studios for yoga, pilates or CrossFit, and personal-training spaces. Boutique studios are often owner-run and responsive to direct outreach. January and the post-summer period are peak membership windows, so plan campaigns accordingly.',
    faqs: [
      { q: 'Can I target yoga or pilates studios?', a: 'Yes. Replace the keyword with "yoga studio" or "pilates studio" in the Search query box.' },
      { q: 'Does the list include personal trainers?', a: 'Personal trainers with a website may appear. For a focused list try "personal trainer".' },
      { q: 'What is a good offer for gyms?', a: 'Member-acquisition campaigns, scheduling tools and equipment financing are common and well-received offers.' },
    ],
    related: ['spa-leads', 'physiotherapist-leads', 'salon-leads'],
  },
  {
    slug: 'photographer-leads',
    name: 'Photographers & Wedding Planners',
    singular: 'photographer or wedding planner',
    keyword: 'wedding photographer',
    icon: 'camera',
    metaTitle: 'Photographer Leads: Wedding Photographer & Planner Lists',
    metaDesc:
      'Find photographer and wedding planner leads with website, phone and email. Search by country, city or ZIP code and export to Excel.',
    tagline: 'Reach wedding photographers, planners and event creatives in any market.',
    intro: [
      'Photographers and wedding planners need bookings, software, albums and marketing. A targeted creative-industry lead list helps you reach independent business owners directly.',
      'Search any country or city, or add ZIP codes for a batch, and export names, websites, phone numbers and emails.',
    ],
    buyers: ['Photo-album and print labs', 'Studio-management and gallery software vendors', 'Wedding-industry marketing agencies'],
    offers: ['Albums, prints and gear', 'Booking, contracts and gallery tools', 'Portfolio websites and SEO', 'Editing and retouching services'],
    about:
      'Wedding and event businesses are highly seasonal, with inquiries peaking in the months before the wedding season. Most are solo creatives or small teams, so personal, portfolio-aware outreach works better than corporate-style pitches. Editing the query to "wedding planner", "event photographer" or "videographer" lets you reach adjacent segments.',
    faqs: [
      { q: 'Can I find wedding planners instead of photographers?', a: 'Yes. Change the Search query to "wedding planner" and run the search for a planner-focused list.' },
      { q: 'Are portfolio websites included?', a: 'Yes, the website URL is part of each lead when available.' },
      { q: 'What is the best season to reach out?', a: 'Late autumn through early spring, when couples book vendors for the next wedding season.' },
    ],
    related: ['salon-leads', 'real-estate-leads', 'restaurant-leads'],
  },
  {
    slug: 'pharmacy-leads',
    name: 'Pharmacies',
    singular: 'pharmacy',
    keyword: 'pharmacy',
    icon: 'pill',
    metaTitle: 'Pharmacy Leads: Pharmacy Email List by City & ZIP',
    metaDesc:
      'Generate pharmacy leads with website, phone and email. Search any country, city or ZIP code and export a fresh pharmacy contact list to Excel.',
    tagline: 'Build a pharmacy email and phone list for any city, ZIP code or country.',
    intro: [
      `Independent pharmacies and small pharmacy chains buy software, packaging, marketing and delivery services all year. This pharmacy lead generator finds them by location, so you can start outreach instead of spending days on manual research.`,
      `Choose a country, add a town or a batch of ZIP codes, and the tool collects pharmacy names, websites, phone numbers and email addresses into one list you can download as an Excel file.`,
    ],
    buyers: ['Pharmacy software and POS vendors', 'Healthcare packaging and label suppliers', 'Local marketing and delivery-app companies'],
    offers: ['Pharmacy management and inventory software', 'Online ordering and home-delivery tools', 'Local SEO and Google Business Profile management', 'Retail displays, packaging and shelf supplies'],
    about:
      `Pharmacies sit between healthcare and retail: they serve walk-in customers, repeat prescriptions and over-the-counter shoppers, so footfall, reviews and convenience matter a great deal. Independent pharmacies often compete with large chains on service rather than price, which makes them open to tools that improve ordering, delivery or customer communication. Searching by ZIP code lets you build a tight list of pharmacies around your delivery area or sales territory.`,
    faqs: [
      { q: `Can I get a pharmacy email list for one city?`, a: `Yes. Pick the country, choose or type the town, and run the search. For tighter targeting, add up to 50 ZIP codes and the tool runs one search per ZIP, then merges the results without duplicates.` },
      { q: `Does a pharmacy mailing list include phone numbers?`, a: `Each lead includes the pharmacy name and website. Phone numbers and emails are included when they are publicly listed, so some rows may have a phone but no email.` },
      { q: `Can I target independent pharmacies only?`, a: `The search returns pharmacies that rank locally for the keyword. Larger chains can appear too, so check each website and filter the Excel file if you only want independent shops.` },
    ],
    related: ['clinic-leads', 'optometrist-leads', 'dentist-leads'],
  },
  {
    slug: 'optometrist-leads',
    name: 'Optometrists',
    singular: 'optometrist or optician',
    keyword: 'optometrist',
    icon: 'eye',
    metaTitle: 'Optometrist Leads: Optician & Eye Clinic Contact Lists',
    metaDesc:
      'Find optometrist and optician leads with website, phone and email. Search by country, city or ZIP code and export an eye care contact list to Excel.',
    tagline: 'Reach optometrists, opticians and eye clinics with a fresh, location-based list.',
    intro: [
      `Eye care practices need frames, lenses, equipment, booking software and a steady flow of new patients. This optometrist lead generator builds a targeted list of optometrists, opticians and eye clinics in the area you choose.`,
      `Enter a country and town, or paste a batch of ZIP codes, and download practice names, websites, phone numbers and emails as a spreadsheet.`,
    ],
    buyers: ['Eyewear and lens suppliers', 'Optical equipment and diagnostics vendors', 'Eye care marketing agencies'],
    offers: ['Frames, lenses and contact-lens supplies', 'Practice management and online booking software', 'Local SEO and review generation', 'Diagnostic and retinal imaging equipment'],
    about:
      `Optometry is a mix of healthcare and retail. Practices earn from eye exams and from selling glasses and contact lenses, so frame selection, supplier terms and patient recall all affect profit. Many independent opticians are owner-run and respond to specific, practical offers such as better margins, faster lab turnaround or automatic appointment reminders. Building your list by city lets you reference the local market in every message.`,
    faqs: [
      { q: `Can I find opticians and eye clinics as well as optometrists?`, a: `Yes. The default keyword is optometrist. Change it to optician, eye clinic or eyewear store in the Search query box to build a different eye care list.` },
      { q: `Are optometrist email addresses always included?`, a: `Not always. Emails are collected only when they are publicly listed on the practice website. The phone number and website are usually available for follow-up.` },
      { q: `Can I search for optometrists in several cities at once?`, a: `Yes. Use the ZIP code batch field to run up to 50 location searches in one job and export one merged, deduplicated file.` },
    ],
    related: ['clinic-leads', 'pharmacy-leads', 'dermatologist-leads'],
  },
  {
    slug: 'dermatologist-leads',
    name: 'Dermatologists',
    singular: 'dermatologist or cosmetic clinic',
    keyword: 'dermatologist',
    icon: 'face',
    metaTitle: 'Dermatologist Leads: Skin & Cosmetic Clinic Lists',
    metaDesc:
      'Generate dermatologist and cosmetic clinic leads with website, phone and email. Search by country, city or ZIP code and export to Excel.',
    tagline: 'Find dermatology practices, aesthetic clinics and skin centers in any market.',
    intro: [
      `Dermatology and aesthetic clinics invest heavily in equipment, skincare products, software and patient marketing. This lead generator helps you reach them by city or ZIP code without buying a recycled database.`,
      `Run a search for any country or town, add ZIP codes for batch mode, and export clinic names, websites, phone numbers and emails to Excel.`,
    ],
    buyers: ['Aesthetic device and laser suppliers', 'Skincare and professional-product brands', 'Medical spa marketing agencies'],
    offers: ['Lasers, devices and treatment consumables', 'Professional skincare product lines', 'Patient-acquisition campaigns and SEO', 'Booking, consent and patient-communication software'],
    about:
      `Cosmetic and skin clinics compete on trust, results and visibility. Prospective patients compare photos, reviews and treatment menus online before they ever call, so websites and Google reviews drive growth. Clinics respond to outreach that is specific, for example mentioning a treatment they promote or a gap in their online presence. Segmenting your list by city helps you tailor each pitch to the local competition.`,
    faqs: [
      { q: `Can I find cosmetic and aesthetic clinics, not only dermatologists?`, a: `Yes. Replace the keyword with aesthetic clinic, cosmetic clinic or medical spa in the Search query box and run the search again.` },
      { q: `Do the leads include a clinic website?`, a: `Yes. The website URL is part of each lead when available, which lets you check the treatments they offer before you write to them.` },
      { q: `What is a good first message for a skin clinic?`, a: `Keep it short and business-focused: name one treatment from their site, point out one concrete improvement, and offer a brief call. Avoid any clinical or medical claims.` },
    ],
    related: ['spa-leads', 'optometrist-leads', 'clinic-leads'],
  },
  {
    slug: 'nail-salon-leads',
    name: 'Nail Salons',
    singular: 'nail salon or barber',
    keyword: 'nail salon',
    icon: 'hand',
    metaTitle: 'Nail Salon Leads: Nail Salon & Barber Shop Email Lists',
    metaDesc:
      'Find nail salon and barber shop leads with website, phone and email. Search by country, city or ZIP code and export a clean Excel contact list.',
    tagline: 'Build a list of nail salons and barber shops in any city or ZIP code.',
    intro: [
      `Nail salons and barber shops are high-volume local businesses that constantly buy products, tools, booking software and advertising. Use this page to generate nail salon leads on demand for the area you want to sell in.`,
      `Pick a country and town, or add a batch of ZIP codes, and export salon names, websites, phone numbers and emails in a single spreadsheet.`,
    ],
    buyers: ['Nail polish, gel and salon-supply distributors', 'Booking and POS software vendors', 'Local social-media and advertising agencies'],
    offers: ['Polishes, gels, tools and furniture', 'Appointment booking and point-of-sale systems', 'Instagram, TikTok and local ad management', 'Card processing and loyalty programs'],
    about:
      `Nail salons and barber shops depend on repeat visits, walk-ins and social media. Many are small owner-run shops with a handful of technicians, so the owner usually makes every buying decision. Visual proof matters: salons want more bookings, fewer no-shows and better photos online. Outreach that mentions their Instagram, their booking link or their location tends to get a faster reply than a generic template.`,
    faqs: [
      { q: `Can I search for barber shops instead of nail salons?`, a: `Yes. Change the keyword to barber shop, barbershop or men's grooming in the Search query box to build a barber-focused list.` },
      { q: `Do nail salons list emails publicly?`, a: `Many list a phone number and a social profile rather than an email. The export includes the website, phone and any public email, so you can call or message when no email is shown.` },
      { q: `How many nail salon leads can I collect?`, a: `It depends on the area. Large cities and multiple ZIP codes return bigger lists, and duplicate businesses are merged so each salon appears once.` },
    ],
    related: ['salon-leads', 'spa-leads', 'gym-leads'],
  },
  {
    slug: 'landscaping-leads',
    name: 'Landscapers',
    singular: 'landscaping company',
    keyword: 'landscaping company',
    icon: 'tree',
    metaTitle: 'Landscaping Leads: Landscaper & Lawn Care Contact Lists',
    metaDesc:
      'Generate landscaping company leads with website, phone and email. Search by country, city or ZIP code and export a ready-to-use Excel list.',
    tagline: 'Find landscapers, lawn care and garden design companies near any city or ZIP code.',
    intro: [
      `Landscaping and lawn care companies buy equipment, plants, materials, software and marketing, especially at the start of each season. This page builds a landscaping leads list for the exact territory you serve.`,
      `Search by country and town, or add up to 50 ZIP codes, and download company names, websites, phone numbers and emails in one Excel file.`,
    ],
    buyers: ['Lawn equipment and tool dealers', 'Soil, mulch, stone and plant suppliers', 'Field-service software vendors'],
    offers: ['Mowers, trimmers and commercial equipment', 'Materials, plants and hardscape supplies', 'Quoting, scheduling and invoicing software', 'Local SEO and lead-generation services'],
    about:
      `Landscaping is highly seasonal: contractors plan equipment purchases and marketing in late winter, work flat out in spring and summer, and look for repeat contracts in autumn. Most companies are small crews run by the owner, who responds best to practical offers such as faster supplier delivery, better quoting tools or more local enquiries. A ZIP-based list lets you target the neighbourhoods where your product or service is actually available.`,
    faqs: [
      { q: `Can I find lawn care and tree service companies too?`, a: `Yes. Edit the keyword to lawn care, tree service or garden design in the Search query box to build a list for that segment.` },
      { q: `When is the best time to contact landscapers?`, a: `Late winter and early spring, when companies prepare equipment, buy materials and look for new customers before the busy season starts.` },
      { q: `Do landscaping leads include emails?`, a: `Emails are collected when they are publicly listed on the company website. Many landscapers also list a phone number, which the export includes.` },
    ],
    related: ['roofing-leads', 'cleaning-leads', 'painter-leads'],
  },
  {
    slug: 'pest-control-leads',
    name: 'Pest Control',
    singular: 'pest control company',
    keyword: 'pest control',
    icon: 'bug',
    metaTitle: 'Pest Control Leads: Exterminator Company Contact Lists',
    metaDesc:
      'Find pest control company leads with website, phone and email. Search by country, city or ZIP code and export an exterminator list to Excel.',
    tagline: 'Reach exterminators and pest control companies in any city, ZIP code or country.',
    intro: [
      `Pest control businesses run on recurring contracts and fast response times, so they buy vehicles, chemicals, software and lead generation continuously. This pest control lead generator finds them by location.`,
      `Choose a country and town, or batch ZIP codes, and export company names, websites, phone numbers and emails as an Excel list.`,
    ],
    buyers: ['Pest control product and equipment distributors', 'Route-scheduling and field-service software vendors', 'Home-service marketing agencies'],
    offers: ['Treatment products, sprayers and protective gear', 'Routing, dispatch and invoicing software', 'Google Ads and local SEO for emergency searches', 'Vehicle wraps, uniforms and branded materials'],
    about:
      `Pest control is a service business with urgent demand. Homeowners search the moment they spot a problem, so being visible in local results and answering the phone quickly decide who wins the job. Many companies also sell monthly or quarterly plans, which makes route efficiency and customer retention important. Outreach that talks about booked jobs, repeat contracts or missed calls usually lands better than a general product pitch.`,
    faqs: [
      { q: `Can I target termite or rodent control specifically?`, a: `Yes. Change the keyword to termite control, rodent control or bed bug treatment in the Search query box to narrow the list.` },
      { q: `Is a pest control list useful for B2B software sales?`, a: `Yes. Route planning, scheduling and invoicing tools are common purchases, and the export gives you the website and phone number to start a conversation.` },
      { q: `How fresh are the leads?`, a: `Each search runs live against current search results for your chosen location, so you get up-to-date businesses rather than an old, recycled database.` },
    ],
    related: ['cleaning-leads', 'plumber-leads', 'landscaping-leads'],
  },
  {
    slug: 'painter-leads',
    name: 'Painters',
    singular: 'painting contractor',
    keyword: 'painting contractor',
    icon: 'paintbrush',
    metaTitle: 'Painter Leads: Painting Contractor Email & Phone Lists',
    metaDesc:
      'Generate painter and decorator leads with website, phone and email. Search by country, city or ZIP code and export a contractor list to Excel.',
    tagline: 'Find painting contractors and decorators in any area and export their contacts.',
    intro: [
      `Painting contractors buy paint, tools, estimating software and marketing, and they are always looking for the next job. This painter leads page helps you reach them in the cities and ZIP codes you serve.`,
      `Select a country, add a town or batch ZIP codes, and download contractor names, websites, phone numbers and emails as a spreadsheet.`,
    ],
    buyers: ['Paint, coatings and tool suppliers', 'Estimating and quoting software vendors', 'Contractor marketing and lead-gen agencies'],
    offers: ['Paint, primers, sprayers and brushes', 'Quoting, scheduling and invoicing software', 'Local SEO and review-collection services', 'Insurance, uniforms and vehicle branding'],
    about:
      `Painting and decorating companies range from one-person crews to larger firms handling commercial and residential work. Jobs depend on quotes, referrals and online reviews, so visibility and fast estimates directly affect revenue. Suppliers can win business by offering trade discounts and reliable delivery, while service providers can sell lead generation and website improvements. Segmenting by city helps you reference local projects and competitors in your outreach.`,
    faqs: [
      { q: `Can I find commercial painters or decorators only?`, a: `Yes. Edit the keyword to commercial painter, house painter or interior decorator in the Search query box and run a new search.` },
      { q: `What data does the export contain?`, a: `Business name, website, and phone number and email when publicly listed. You can download everything as an Excel file and filter it by city or by missing contact fields.` },
      { q: `Do painters respond to cold email?`, a: `Some do, but many prefer a quick call or text. That is why the export includes phone numbers alongside any public email address.` },
    ],
    related: ['roofing-leads', 'interior-designer-leads', 'landscaping-leads'],
  },
  {
    slug: 'locksmith-leads',
    name: 'Locksmiths',
    singular: 'locksmith',
    keyword: 'locksmith',
    icon: 'key',
    metaTitle: 'Locksmith Leads: Locksmith Company Phone & Email Lists',
    metaDesc:
      'Find locksmith leads with website, phone and email. Search by country, city or ZIP code and export a locksmith business list to Excel.',
    tagline: 'Build a list of locksmith businesses for any city, ZIP code or country.',
    intro: [
      `Locksmiths buy keys, locks, programming tools, vans, software and advertising, and many depend on paid and local search to get calls. This locksmith lead generator lets you reach them by area.`,
      `Search a country or town, or add ZIP codes for a batch run, and export business names, websites, phone numbers and emails to Excel.`,
    ],
    buyers: ['Lock, key and hardware distributors', 'Key-programming and automotive tool suppliers', 'Local advertising and lead-generation agencies'],
    offers: ['Locks, cylinders, safes and access hardware', 'Transponder and key-programming equipment', 'Dispatch and job-management software', 'Google Ads and local SEO for emergency searches'],
    about:
      `Locksmith work splits into emergency call-outs, automotive keys and scheduled commercial jobs such as master-key systems and access control. Emergency demand makes local search and quick response critical, which is why many locksmiths spend heavily on ads and listings. Suppliers and software vendors can win attention by offering faster delivery, better margins or tools that reduce missed calls. Always check a company's website before reaching out so your message fits the services it actually promotes.`,
    faqs: [
      { q: `Can I find automotive locksmiths only?`, a: `Yes. Change the keyword to car locksmith, automotive locksmith or key programming in the Search query box to narrow the results.` },
      { q: `Why do some locksmith listings have no email?`, a: `Many locksmiths rely on phone calls, so they publish a number but no email. The export always includes the website and phone when available, so you can call instead.` },
      { q: `Can I use the list for B2B supply sales?`, a: `Yes. Lock and hardware distributors, tool suppliers and software vendors use location-based locksmith lists to find new trade customers.` },
    ],
    related: ['auto-repair-leads', 'electrician-leads', 'car-dealership-leads'],
  },
  {
    slug: 'moving-company-leads',
    name: 'Movers',
    singular: 'moving company',
    keyword: 'moving company',
    icon: 'truck',
    metaTitle: 'Moving Company Leads: Mover & Relocation Contact Lists',
    metaDesc:
      'Generate moving company leads with website, phone and email. Search by country, city or ZIP code and export a mover contact list to Excel.',
    tagline: 'Find movers and relocation companies in any city or ZIP code and export their contacts.',
    intro: [
      `Moving companies buy trucks, packing supplies, insurance, software and customer leads. This moving company lead generator builds a list of movers in the exact region you want to sell to.`,
      `Enter a country and town, or batch up to 50 ZIP codes, and download company names, websites, phone numbers and emails as an Excel spreadsheet.`,
    ],
    buyers: ['Packing-supply and moving-equipment sellers', 'Fleet, fuel-card and truck-leasing providers', 'Moving-lead and marketing companies'],
    offers: ['Boxes, pads, straps and moving equipment', 'Quoting, dispatch and CRM software', 'Commercial vehicle leasing and insurance', 'Local SEO and paid lead generation'],
    about:
      `Moving is a seasonal, high-ticket service with peaks in summer and around the end of each month. Customers compare several quotes, read reviews and choose quickly, so response time and online reputation matter more than price alone. Companies range from local two-truck operators to regional firms with large crews. Outreach that mentions estimate volume, review count or peak-season capacity tends to connect better than generic offers.`,
    faqs: [
      { q: `Can I find long-distance or commercial movers specifically?`, a: `Yes. Change the keyword to long distance movers, office movers or commercial moving in the Search query box and run the search again.` },
      { q: `What is the best time to contact moving companies?`, a: `Late winter and early spring, before the summer rush, when companies buy supplies, renew insurance and look for ways to win more bookings.` },
      { q: `Does the tool find moving company owner emails?`, a: `It collects emails that are publicly listed on the company website. If only a contact form is available, you still get the website and phone number.` },
    ],
    related: ['cleaning-leads', 'real-estate-leads', 'car-dealership-leads'],
  },
  {
    slug: 'interior-designer-leads',
    name: 'Interior Designers',
    singular: 'interior designer',
    keyword: 'interior designer',
    icon: 'sofa',
    metaTitle: 'Interior Designer Leads: Design Studio Contact Lists',
    metaDesc:
      'Find interior designer leads with studio website, phone and email. Search by country, city or ZIP code and export a design studio list to Excel.',
    tagline: 'Reach interior designers, decorators and design studios in any market.',
    intro: [
      `Interior designers buy furniture, fabrics, lighting, tiles, software and project marketing for every client project. This interior designer lead generator helps suppliers and service providers find studios by city.`,
      `Pick a country and town, or add ZIP codes, and export studio names, websites, phone numbers and emails into one spreadsheet.`,
    ],
    buyers: ['Furniture, lighting and decor brands', 'Tile, stone and fabric suppliers', 'Design software and visualization vendors'],
    offers: ['Trade-priced furniture, lighting and materials', 'Rendering, 3D visualization and project-management tools', 'Photography and portfolio websites', 'Referral partnerships and showroom programs'],
    about:
      `Interior design studios are portfolio businesses: they win clients with photos, style and word of mouth. Most are small teams that source from many suppliers and value reliable lead times, trade pricing and samples. Because every studio has a distinct style, personal outreach that references a specific project works far better than a bulk template. A city-based list makes it easy to build local showroom invitations and supplier meetings.`,
    faqs: [
      { q: `Can I find home stagers or decorators as well?`, a: `Yes. Change the keyword to home stager, interior decorator or kitchen designer in the Search query box to build a different list.` },
      { q: `Why are portfolio websites useful in the export?`, a: `A studio's site shows its style, project types and location, so you can write a relevant first message and check that your products fit before you reach out.` },
      { q: `How do suppliers usually approach interior designers?`, a: `With a short message, a link to a catalog or sample request, and clear trade terms. A showroom invitation or free sample often starts the conversation.` },
    ],
    related: ['painter-leads', 'real-estate-leads', 'photographer-leads'],
  },
  {
    slug: 'car-dealership-leads',
    name: 'Car Dealerships',
    singular: 'car dealership',
    keyword: 'car dealership',
    icon: 'car',
    metaTitle: 'Car Dealership Leads: Auto Dealer Email & Phone Lists',
    metaDesc:
      'Generate car dealership leads with website, phone and email. Search by country, city or ZIP code and export an auto dealer list to Excel.',
    tagline: 'Find new and used car dealers in any city, ZIP code or country.',
    intro: [
      `Car dealerships spend heavily on advertising, inventory tools, financing, accessories and customer follow-up. This car dealership lead generator builds a targeted dealer list for the market you cover.`,
      `Choose a country and town, or add a batch of ZIP codes, and download dealership names, websites, phone numbers and emails as an Excel file.`,
    ],
    buyers: ['Dealer-management and CRM software vendors', 'Automotive marketing and video agencies', 'Accessory, detailing and warranty providers'],
    offers: ['Inventory listing, CRM and lead-follow-up software', 'Facebook, Google and video advertising', 'Reconditioning, detailing and accessories', 'Financing, warranty and insurance products'],
    about:
      `Dealerships are large local businesses with several departments: new sales, used sales, service and finance. Each department buys different tools, so the right contact depends on what you sell. Marketing and software vendors usually target the general manager or digital marketing lead, while parts and service suppliers speak to the service manager. Segmenting your list by city or ZIP lets you reference nearby competitors and local inventory in outreach.`,
    faqs: [
      { q: `Can I find used car dealers or independent lots only?`, a: `Yes. Change the keyword to used car dealer, pre-owned cars or car lot in the Search query box and run the search for a narrower list.` },
      { q: `Do dealership leads include a general manager email?`, a: `The export includes the dealership website, phone and any public email. Staff names and direct emails are usually found on the site's team or contact page.` },
      { q: `Can I target dealers of one brand?`, a: `Yes. Add the brand to the keyword, for example Toyota dealership or Ford dealer, and the search returns dealers for that make in your chosen location.` },
    ],
    related: ['auto-repair-leads', 'car-wash-leads', 'insurance-leads'],
  },
  {
    slug: 'car-wash-leads',
    name: 'Car Washes',
    singular: 'car wash or detailing business',
    keyword: 'car wash',
    icon: 'drop',
    metaTitle: 'Car Wash Leads: Car Detailing Business Contact Lists',
    metaDesc:
      'Find car wash and auto detailing leads with website, phone and email. Search by country, city or ZIP code and export to Excel for outreach.',
    tagline: 'Reach car washes and auto detailing shops in any city or ZIP code.',
    intro: [
      `Car washes and detailing studios buy chemicals, equipment, water-treatment systems, software and marketing. This car wash lead generator lets you build a list of prospects in your service area.`,
      `Search by country and town, or batch ZIP codes, and export business names, websites, phone numbers and emails as a spreadsheet.`,
    ],
    buyers: ['Car care chemical and equipment suppliers', 'Membership and POS software vendors', 'Local advertising agencies'],
    offers: ['Detailing products, pads, polishers and chemicals', 'Wash-tunnel equipment and maintenance contracts', 'Subscription and loyalty software', 'Local SEO and review management'],
    about:
      `The car care market includes automatic tunnels, self-service bays, hand washes and mobile detailers. Operators care about throughput, chemical costs and recurring revenue from memberships, while detailers sell premium services such as ceramic coatings and paint correction. Because detailing studios rely on before-and-after photos, social media and reviews, they respond to offers that improve visibility and bookings. Local lists make it easy to run area-specific campaigns.`,
    faqs: [
      { q: `Can I target mobile detailers and ceramic coating studios?`, a: `Yes. Change the keyword to auto detailing, mobile car detailing or ceramic coating in the Search query box to create a more specific list.` },
      { q: `Is this list useful for chemical and equipment suppliers?`, a: `Yes. Suppliers use location-based car wash lists to find new trade customers, then follow up with catalogs, samples or demos.` },
      { q: `How do I get the list into my CRM?`, a: `Export the leads to Excel and import the file into your CRM or email tool. Each row includes the business name, website, and phone or email when public.` },
    ],
    related: ['car-dealership-leads', 'auto-repair-leads', 'cleaning-leads'],
  },
  {
    slug: 'marketing-agency-leads',
    name: 'Marketing Agencies',
    singular: 'marketing agency',
    keyword: 'digital marketing agency',
    icon: 'megaphone',
    metaTitle: 'Marketing Agency Leads: Digital Agency Contact Lists',
    metaDesc:
      'Generate marketing agency leads with website, phone and email. Search by country, city or ZIP code and export a digital agency list to Excel.',
    tagline: 'Find digital marketing, SEO and advertising agencies in any city or country.',
    intro: [
      `Marketing and digital agencies buy software, white-label services, freelancers, tools and leads. If you sell to agencies, this marketing agency lead generator helps you reach them by location.`,
      `Select a country and town, or paste ZIP codes, and export agency names, websites, phone numbers and emails to one Excel file.`,
    ],
    buyers: ['White-label SEO, design and development providers', 'SaaS tools for reporting, CRM and project management', 'Freelance platforms and recruitment firms'],
    offers: ['White-label fulfilment for SEO, ads and web design', 'Reporting, analytics and automation software', 'Stock assets, templates and creative tools', 'Partner and affiliate programs'],
    about:
      `Agencies range from one-person freelancers to large multi-service firms, and they constantly look for ways to add capacity without hiring. That makes white-label services, reporting tools and subcontracting partnerships popular offers. Agency owners receive a lot of cold email, so personalisation is essential: reference a client, a case study or a service line from their site. A location-based list also supports in-person events and local partner meetings.`,
    faqs: [
      { q: `Can I find SEO agencies or web design studios only?`, a: `Yes. Edit the keyword to SEO agency, web design agency, social media agency or PPC agency in the Search query box.` },
      { q: `Is an agency list useful for white-label sales?`, a: `Yes. Agencies are a common buyer of white-label SEO, design and development, and the website link in each lead shows which services they already sell.` },
      { q: `Can I find agencies in a specific country?`, a: `Yes. Select the country, and optionally a town or ZIP codes, and the search returns agencies ranking locally for the keyword.` },
    ],
    related: ['it-services-leads', 'accountant-leads', 'photographer-leads'],
  },
  {
    slug: 'it-services-leads',
    name: 'IT Services',
    singular: 'IT services company',
    keyword: 'IT services company',
    icon: 'laptop',
    metaTitle: 'IT Services Leads: IT Company & Web Developer Lists',
    metaDesc:
      'Find IT services and web developer leads with website, phone and email. Search by country, city or ZIP code and export to Excel in minutes.',
    tagline: 'Build lists of managed service providers, IT consultants and web developers.',
    intro: [
      `IT service providers, managed service providers and web development shops buy software, hardware, cybersecurity tools and talent. This IT services leads page helps you reach them by country, city or ZIP code.`,
      `Run a search, then export company names, websites, phone numbers and emails as an Excel list ready for your CRM or outreach tool.`,
    ],
    buyers: ['Cybersecurity, backup and RMM vendors', 'Hardware distributors and resellers', 'Software companies with partner programs'],
    offers: ['Security, backup and remote-monitoring tools', 'Hardware and licensing resale partnerships', 'Hosting, cloud and domain services', 'Recruitment and outsourced development'],
    about:
      `IT companies sell to other businesses, so they care about margins, vendor support and tools that make service delivery more efficient. Managed service providers in particular evaluate vendors on partner programs, pricing and reliability. Because their websites state exactly which services and technologies they support, you can personalise outreach easily. A local list supports regional events, reseller meetings and channel recruitment.`,
    faqs: [
      { q: `Can I target managed service providers (MSPs)?`, a: `Yes. Change the keyword to managed service provider, MSP or IT support company in the Search query box to build an MSP-focused list.` },
      { q: `Does the list include freelance web developers?`, a: `Freelancers with a public website can appear. For a focused list, try the keyword web developer, WordPress developer or app development company.` },
      { q: `How can software vendors use an IT services list?`, a: `They use it to recruit resellers and channel partners, offer demos and invite providers to partner programs.` },
    ],
    related: ['marketing-agency-leads', 'accountant-leads', 'law-firm-leads'],
  },
  {
    slug: 'mortgage-broker-leads',
    name: 'Mortgage Brokers',
    singular: 'mortgage broker or financial advisor',
    keyword: 'mortgage broker',
    icon: 'bank',
    metaTitle: 'Mortgage Broker Leads: Financial Advisor Contact Lists',
    metaDesc:
      'Generate mortgage broker and financial advisor leads with website, phone and email. Search by country, city or ZIP code and export to Excel.',
    tagline: 'Find mortgage brokers, financial planners and advisory firms in any market.',
    intro: [
      `Mortgage brokers and financial advisors buy CRM software, compliance tools, marketing, leads and referral partnerships. This lead generator builds a targeted list of them in your chosen location.`,
      `Search a country and town, or add ZIP codes, and download firm names, websites, phone numbers and emails as an Excel spreadsheet.`,
    ],
    buyers: ['CRM and loan-origination software vendors', 'Financial marketing and compliance agencies', 'Real estate, insurance and legal referral partners'],
    offers: ['CRM, e-signature and document tools', 'Compliant websites and local SEO', 'Lead generation and referral partnerships', 'Training, licensing and compliance services'],
    about:
      `Brokers and advisors depend on trust, referrals and a steady flow of enquiries from homebuyers and investors. They work in regulated markets, so their buying decisions often consider compliance, data security and client communication. Cross-industry partners such as real estate agents, accountants and insurance agents are also natural referral sources. Outreach should be clear, professional and focused on one concrete benefit, such as saving time or generating qualified enquiries.`,
    faqs: [
      { q: `Can I find independent financial advisors and wealth managers?`, a: `Yes. Change the keyword to financial advisor, wealth manager or financial planner in the Search query box to build that list.` },
      { q: `Are there rules for contacting financial professionals?`, a: `Cold outreach rules vary by country, and financial services can have extra requirements. Check local laws such as CAN-SPAM, GDPR or PECR before you start.` },
      { q: `What do mortgage brokers usually buy?`, a: `CRM and loan-origination tools, e-signature and document software, lead sources, local SEO and professional marketing services.` },
    ],
    related: ['real-estate-leads', 'insurance-leads', 'accountant-leads'],
  },
  {
    slug: 'tutoring-center-leads',
    name: 'Tutoring Centers',
    singular: 'school or tutoring center',
    keyword: 'tutoring center',
    icon: 'book',
    metaTitle: 'Tutoring Center Leads: School & Coaching Contact Lists',
    metaDesc:
      'Find tutoring center, coaching and private school leads with website, phone and email. Search by country, city or ZIP code and export to Excel.',
    tagline: 'Reach tutoring centers, coaching institutes and private schools in any area.',
    intro: [
      `Tutoring centers, coaching institutes and private schools buy learning software, books, furniture, marketing and technology. This lead generator helps you reach them by country, city or ZIP code.`,
      `Choose a location, run the search, and export institution names, websites, phone numbers and emails as an Excel file.`,
    ],
    buyers: ['EdTech and learning-management software vendors', 'Publishers, stationery and furniture suppliers', 'Education marketing and admissions agencies'],
    offers: ['Learning platforms, apps and course content', 'Books, supplies and classroom furniture', 'Admissions marketing and parent-communication tools', 'Fee-collection and school-management software'],
    about:
      `Education businesses run on enrolments, so most decisions revolve around attracting students, keeping parents informed and delivering results. Tutoring and coaching centers are often owner-run and move quickly on tools that save administrative time or increase sign-ups. Larger private schools have more formal buying processes with several decision makers. A location-based list helps you plan campaigns around the school year, exam seasons and admissions periods.`,
    faqs: [
      { q: `Can I target specific subjects or exam prep?`, a: `Yes. Change the keyword to math tutor, IELTS coaching, SAT prep or language school in the Search query box for a more specific list.` },
      { q: `Does the list include private schools?`, a: `Private schools with a public website can appear when you use a keyword such as private school or international school. Use separate searches for each type.` },
      { q: `When is the best time to contact education businesses?`, a: `A few months before admissions or the new academic term, when institutions plan marketing, buy materials and choose software.` },
    ],
    related: ['daycare-leads', 'marketing-agency-leads', 'photographer-leads'],
  },
  {
    slug: 'daycare-leads',
    name: 'Daycares & Preschools',
    singular: 'daycare or preschool',
    keyword: 'daycare center',
    icon: 'baby',
    metaTitle: 'Daycare Leads: Preschool & Childcare Center Lists',
    metaDesc:
      'Generate daycare and preschool leads with website, phone and email. Search by country, city or ZIP code and export a childcare list to Excel.',
    tagline: 'Find daycares, preschools and childcare centers in any city or ZIP code.',
    intro: [
      `Daycares and preschools buy curriculum, furniture, toys, software, insurance and enrolment marketing. This daycare lead generator builds a childcare center contact list for the region you serve.`,
      `Enter a country and town, or add a batch of ZIP codes, and export names, websites, phone numbers and emails as a spreadsheet.`,
    ],
    buyers: ['Early-learning curriculum and toy suppliers', 'Childcare management and billing software vendors', 'Insurance, food and cleaning service providers'],
    offers: ['Curriculum, books, toys and classroom furniture', 'Enrolment, billing and parent-app software', 'Childcare insurance and compliance services', 'Local SEO and enrolment marketing'],
    about:
      `Childcare centers are community businesses that grow through local reputation, reviews and referrals from parents. Directors manage staffing, safety, compliance and enrolment at the same time, so they value tools that save time and reduce paperwork. Outreach should be short, respectful and specific, and it should avoid anything that sounds like a claim about child care quality. Local lists let you tailor messages to the neighbourhoods where families search.`,
    faqs: [
      { q: `Can I find preschools and Montessori schools instead?`, a: `Yes. Change the keyword to preschool, Montessori school or kindergarten in the Search query box and run the search again.` },
      { q: `What do daycare centers usually buy?`, a: `Curriculum and learning materials, furniture and toys, enrolment and billing software, insurance, food services and cleaning supplies.` },
      { q: `Is the list suitable for enrolment marketing agencies?`, a: `Yes. Agencies use these lists to offer local SEO, Google Business Profile management and parent-facing advertising to childcare centers.` },
    ],
    related: ['tutoring-center-leads', 'cleaning-leads', 'insurance-leads'],
  },
  {
    slug: 'hotel-leads',
    name: 'Hotels',
    singular: 'hotel or guesthouse',
    keyword: 'hotel',
    icon: 'bed',
    metaTitle: 'Hotel Leads: Hotel & Guesthouse Email and Phone Lists',
    metaDesc:
      'Find hotel and guesthouse leads with website, phone and email. Search by country, city or ZIP code and export a hospitality contact list to Excel.',
    tagline: 'Build a list of hotels, guesthouses and boutique stays in any city or country.',
    intro: [
      `Hotels and guesthouses buy booking software, linens, amenities, furniture, marketing and channel-management tools. This hotel lead generator helps you find properties by location.`,
      `Search by country and town, or batch ZIP codes, and export property names, websites, phone numbers and emails to Excel.`,
    ],
    buyers: ['Hospitality software and channel-manager vendors', 'Linen, amenity and furniture suppliers', 'Hotel marketing and revenue-management agencies'],
    offers: ['Property-management and booking engine software', 'Linens, toiletries, furniture and equipment', 'Direct-booking websites and local SEO', 'Revenue management and reputation tools'],
    about:
      `Independent hotels and guesthouses compete with large chains and online travel agencies, so many want more direct bookings and lower commission costs. Small properties often have a single owner or manager who handles purchasing, which makes concise, practical outreach effective. Seasonality matters: reach out before peak season with offers on supplies, software and marketing. A city or region list lets you tailor messages to tourism patterns and local events.`,
    faqs: [
      { q: `Can I find boutique hotels, B&Bs or hostels?`, a: `Yes. Change the keyword to boutique hotel, bed and breakfast, hostel or guest house in the Search query box to build a focused list.` },
      { q: `Do hotel leads include booking contact emails?`, a: `The export includes the hotel website, phone and any public email. Reservation and general-manager emails are often listed on the site's contact page.` },
      { q: `What do independent hotels typically buy?`, a: `Property-management and booking software, linens and amenities, furniture, direct-booking websites, local SEO and reputation tools.` },
    ],
    related: ['travel-agency-leads', 'restaurant-leads', 'cleaning-leads'],
  },
  {
    slug: 'travel-agency-leads',
    name: 'Travel Agencies',
    singular: 'travel agency',
    keyword: 'travel agency',
    icon: 'plane',
    metaTitle: 'Travel Agency Leads: Tour Operator Contact Lists',
    metaDesc:
      'Generate travel agency leads with website, phone and email. Search by country, city or ZIP code and export a tour operator list to Excel.',
    tagline: 'Find travel agencies and tour operators in any city, ZIP code or country.',
    intro: [
      `Travel agencies and tour operators buy booking tools, supplier connections, marketing and payment services. This travel agency lead generator builds a list of agencies in the market you want to reach.`,
      `Choose a country and town, or add ZIP codes, and export agency names, websites, phone numbers and emails in one Excel file.`,
    ],
    buyers: ['Hotel, tour and activity suppliers', 'Booking-engine and CRM software vendors', 'Travel marketing agencies and payment providers'],
    offers: ['Tour packages, hotel rates and activity inventory', 'Booking, quoting and itinerary software', 'Travel-focused SEO and social media', 'Payment processing and travel insurance products'],
    about:
      `Travel agencies make money from commissions, packages and service fees, so supplier partnerships and personal service are key. Many are small independent agencies serving a local community or a niche such as honeymoons, pilgrimages or corporate travel. Tourism boards, hotels and tour operators often contact agencies to build distribution, while software vendors offer tools to speed up quoting and bookings. Demand rises before holidays and peak travel seasons, which is the best time for outreach.`,
    faqs: [
      { q: `Can I find tour operators or visa consultants too?`, a: `Yes. Change the keyword to tour operator, holiday packages or visa consultant in the Search query box to build a more specific list.` },
      { q: `How do hotels and tour suppliers use a travel agency list?`, a: `They contact agencies directly with partner rates, commission details and familiarisation trips, using the website and phone number from the export.` },
      { q: `Can I search several cities in one job?`, a: `Yes. The ZIP code batch field runs up to 50 location searches in one job and merges the results into a single deduplicated list.` },
    ],
    related: ['hotel-leads', 'restaurant-leads', 'insurance-leads'],
  },
  {
    slug: 'florist-leads',
    name: 'Florists',
    singular: 'florist or bakery',
    keyword: 'florist',
    icon: 'flower',
    metaTitle: 'Florist Leads: Flower Shop & Bakery Contact Lists',
    metaDesc:
      'Find florist and bakery leads with website, phone and email. Search by country, city or ZIP code and export a flower shop list to Excel.',
    tagline: 'Reach flower shops, bakeries and gift businesses in any city or ZIP code.',
    intro: [
      `Florists and bakeries buy stock, packaging, ovens, displays, delivery services and online-ordering tools. This florist leads page helps wholesalers, suppliers and agencies find them by location.`,
      `Select a country and town, or add ZIP codes, and download shop names, websites, phone numbers and emails as an Excel spreadsheet.`,
    ],
    buyers: ['Flower wholesalers and packaging suppliers', 'Bakery equipment and ingredient distributors', 'Online-ordering and delivery platforms'],
    offers: ['Wholesale flowers, vases, ribbons and packaging', 'Ovens, mixers, display cases and ingredients', 'Online ordering and local delivery integrations', 'Social media and local SEO for event and holiday seasons'],
    about:
      `Florists and bakeries are small, owner-run businesses with strong seasonal peaks around Valentine's Day, Mother's Day, weddings and holidays. Freshness, presentation and fast delivery decide repeat orders, so suppliers who offer reliable delivery and consistent quality stand out. Many also sell for events and corporate gifts, which makes online ordering and a clear contact page valuable. Reach out a few weeks before major holidays, when owners plan stock and promotions.`,
    faqs: [
      { q: `Can I search for bakeries or cake shops instead of florists?`, a: `Yes. Change the keyword to bakery, cake shop or patisserie in the Search query box and run a new search for that segment.` },
      { q: `When should I contact florists?`, a: `Several weeks before peak dates such as Valentine's Day and Mother's Day, when owners place wholesale orders and plan their displays and promotions.` },
      { q: `Do flower shops publish their email addresses?`, a: `Some do. The export includes any public email along with the website and phone number, so you can call or message when no email is listed.` },
    ],
    related: ['photographer-leads', 'restaurant-leads', 'hotel-leads'],
  },
];

export const INDUSTRY_BY_SLUG = Object.fromEntries(INDUSTRIES.map((i) => [i.slug, i]));

// Shared FAQs appended to every industry page (keeps the per-industry data
// above short while every page still ends up with 5 Q&As).
export function getIndustryFaqs(industry) {
  return [
    ...industry.faqs,
    // Extra long-form Q&As from industryGuides.js (also go into FAQ JSON-LD).
    ...(INDUSTRY_GUIDES[industry.slug]?.faqs || []),
    {
      q: `How do I generate ${industry.singular} leads with this tool?`,
      a: `Create a free account, enter your country, optionally a town or up to 50 ZIP codes, and click Start Scraping. The search keyword "${industry.keyword}" is already filled in for you. When the job finishes you can preview the leads and export them to Excel.`,
    },
    {
      q: `What data do I get for each ${industry.singular}?`,
      a: 'Each lead includes the business name and website, plus phone number and email address when they are publicly listed. You can download everything as an Excel file.',
    },
  ];
}

// Base URL used for canonical links / structured data. Set VITE_SITE_URL in
// frontend/.env (e.g. https://yourdomain.com). Falls back to the current origin.
export function getSiteUrl() {
  const fromEnv = import.meta.env.VITE_SITE_URL;
  if (fromEnv) return String(fromEnv).replace(/\/$/, '');
  return 'https://www.blogmads.com';
}