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