// ---------------------------------------------------------------------------
// industryGuides.js: long-form SEO content for every /<slug> industry page.
//
// Keyed by the same `slug` used in industries.js. Each entry has:
//   heading  H2 of the long-form guide section
//   paras    3 paragraphs of unique guide text
//   uses     3 { t, d } cards: concrete ways to use the leads
//   tips     4 outreach tips
//   faqs     4 extra Q&As (added after the faqs in industries.js; they also
//            go into the FAQPage JSON-LD automatically)
//
// A new industry works without an entry here (the extra sections just don't
// show). Add one when you want the page to carry the full content.
// ---------------------------------------------------------------------------

export const INDUSTRY_GUIDES = {
  'dentist-leads': {
    heading: 'A practical guide to finding dentist leads',
    paras: [
      "Dental practices are easy to find on a map but hard to reach in bulk. Most clinics list a website and a front-desk phone number, while the owner's email is often hidden behind a contact form. A list that combines the website, the phone number and any public email gives you several ways to start a conversation instead of depending on one channel.",
      "Start with a territory you can actually serve. If you sell local SEO or online booking, one city or a handful of ZIP codes usually works better than a whole country, because you can reference nearby competitors and the practice's own Google results in your message. Run the search, export to Excel and sort by whether a phone or email was found.",
      "Group practices and independent dentists behave differently. Group websites often share one generic inbox, while independent practices are more likely to answer a direct, personal message. Open a few websites before you send anything so your first line mentions something real, such as a service they promote or a location they serve.",
    ],
    uses: [
      { t: 'Dental marketing agencies', d: 'Build a prospect list for the cities you serve and pitch local SEO, Google Business Profile management or paid ads with a clear local angle.' },
      { t: 'Supply and equipment sellers', d: 'Reach practices directly with offers on consumables, imaging equipment or sterilization products, then follow up by phone using the numbers in your export.' },
      { t: 'Software and booking vendors', d: 'Contact clinics with no visible online booking and offer scheduling, reminder or patient-communication tools.' },
    ],
    tips: [
      "Mention the clinic's city and one specific service from its website in the first sentence.",
      'Write to a practice-manager or office address when you can find one; generic info@ inboxes get less attention.',
      'Call practices that list a phone number but no email, since many dental offices prefer phone contact.',
      'Keep each email short and offer one clear next step, such as a 15-minute call.',
    ],
    faqs: [
      { q: 'How big a dentist list can I build with one search?', a: 'It depends on the area and how many practices have an online presence. Larger towns and more ZIP codes return bigger lists, and duplicates are merged so each practice appears once.' },
      { q: 'Should I target dentists by city or by ZIP code?', a: 'Use a city for a quick first look and ZIP codes when you want a tight service area, for example practices within driving distance of your sales rep.' },
      { q: 'Can I find cosmetic or orthodontic practices only?', a: "The default keyword is 'dentist'. You can edit the search box and try terms such as 'orthodontist' or 'cosmetic dentist' to narrow the results." },
      { q: 'Is it legal to email dental practices from a scraped list?', a: 'Rules differ by country. Many places allow B2B outreach if you identify yourself, state your purpose clearly and honour opt-out requests, but laws such as CAN-SPAM, GDPR and PECR vary, so check the rules for your target market.' },
    ],
  },

  'clinic-leads': {
    heading: 'How to build a medical clinic lead list that converts',
    paras: [
      "Medical clinics range from single-doctor family practices to multi-specialty centers and walk-in urgent care. Each type buys differently, so decide who you are targeting before you search. A software vendor may want larger multi-provider clinics, while a local marketing agency may prefer small independent practices where the owner makes the decisions.",
      "Clinic websites usually list a main phone number and a contact form, with email addresses shown less often. Treat the phone number as your most reliable channel and use any public email as a second touch. A single exported sheet with both lets your team split work between callers and email senders.",
      "Be careful with claims in medical outreach. Focus on administrative and business topics such as patient booking, online reviews, website speed, billing tools or staffing, and avoid anything that sounds like clinical advice. A short, plain message that respects the front desk's time gets a better response than a long pitch.",
    ],
    uses: [
      { t: 'Healthcare marketing', d: 'Offer local SEO, reputation management and website upgrades to clinics that want more appointment requests from nearby patients.' },
      { t: 'Practice software and billing', d: 'Find independent clinics that may still rely on manual scheduling or billing and introduce a simpler system.' },
      { t: 'Staffing and supplies', d: 'Reach clinic managers with offers on locum staff, front-desk support, medical supplies or cleaning services.' },
    ],
    tips: [
      'Address the message to the practice manager or administrator rather than a clinician.',
      'Lead with one business problem, such as missed calls or slow booking, not a list of features.',
      'Use the phone number for a short, polite intro call before sending long material.',
      'Segment your export by city so each follow-up can mention a real local detail.',
    ],
    faqs: [
      { q: 'Does this list include doctors by specialty?', a: "The default keyword is 'medical clinic'. For a specialty, edit the search box, for example 'pediatric clinic' or 'urgent care', and run the search again." },
      { q: 'Can I find urgent care and walk-in clinics?', a: "Yes. Try keywords such as 'urgent care' or 'walk-in clinic' together with your country, town or ZIP codes." },
      { q: 'Why do some clinics have no email address?', a: 'Many clinics only publish a contact form. When no email is publicly listed on the website, the row will have a phone number and website only.' },
      { q: 'What is the best way to approach a clinic manager?', a: 'Keep the first message short, name one specific business benefit and propose a brief call. Avoid clinical claims and respect that front-desk staff are busy.' },
    ],
  },

  'salon-leads': {
    heading: 'Finding hair salon leads for beauty-industry sales',
    paras: [
      "Hair salons are small, local and very online. Most have a booking link, an Instagram page and a short website, which makes them easy to find but tricky to reach at the right moment. A lead list with websites and phone numbers helps you see which salons already take online bookings and which still rely on calls and messages.",
      "Salon owners are usually busy behind the chair, so timing matters. Phone calls during mid-week mornings often land better than weekends, and short, visual-friendly emails work better than long documents. Mention something specific, like a service on their menu or a recent promotion, so the message does not feel mass-produced.",
      "Search by neighbourhood or ZIP code to build a tight route, especially if you sell products you deliver or demonstrate in person. A product rep can plan a day around one cluster of salons, while an online agency can run the same campaign across several towns.",
    ],
    uses: [
      { t: 'Salon booking software', d: 'Contact salons that rely on phone or message bookings and show how online scheduling and reminders reduce no-shows.' },
      { t: 'Beauty product distributors', d: 'Reach owners with professional hair-care lines, tools and chairs, and plan visits around clusters of salons.' },
      { t: 'Local marketing services', d: 'Offer photo content, review collection and local search help to salons that want a steadier flow of new clients.' },
    ],
    tips: [
      'Reference a service from their website or booking page in your first line.',
      'Call mid-week, away from the busiest weekend slots.',
      'Offer a free sample, demo or short audit instead of asking for a long meeting.',
      'Group salons by ZIP code so visits and follow-ups stay efficient.',
    ],
    faqs: [
      { q: 'Which salon owners are easiest to reach?', a: 'Independent owner-operated salons usually answer directly, while salons in larger groups may route messages through a manager. Check the website for ownership hints before you write.' },
      { q: 'Can I find salons that sell on Instagram only?', a: 'The tool collects businesses that have a website. Salons with only a social page may not appear, so combine the list with your own social research.' },
      { q: 'What do salon owners usually buy?', a: 'Common purchases include booking software, professional hair products, salon furniture, marketing help and payment tools.' },
      { q: 'When is the best time to call a hair salon?', a: 'Mid-week mornings are usually calmer than weekends or evenings. Avoid late afternoons, when many salons are fully booked.' },
    ],
  },

  'spa-leads': {
    heading: 'Building a spa and massage lead list',
    paras: [
      "Spas and massage studios mix wellness, hospitality and appointment-based sales. Day spas, hotel spas, mobile massage therapists and small studios all show up in searches, and they have different budgets. Decide whether you want high-volume independent studios or larger spa locations, then adjust the keyword and the area to match.",
      "Many spas list a phone number and a booking form, with email sometimes shown only on a contact page. Combine channels: a quick call to confirm the right contact, then a short email with details. Wellness buyers respond well to messages that are calm, specific and focused on guest experience rather than hard selling.",
      "Seasonality matters. Spas often plan promotions around holidays and slower months, so reach out a few weeks before those periods with offers on gift cards, memberships, retail products or booking tools. Your export gives you a ready list to schedule those campaigns by city.",
    ],
    uses: [
      { t: 'Wellness product suppliers', d: 'Offer oils, linens, treatment-room equipment and retail products to spas and massage studios in your delivery area.' },
      { t: 'Booking and membership tools', d: 'Show studios how online booking, packages and recurring memberships can smooth out empty slots.' },
      { t: 'Marketing and photography', d: 'Pitch content, review management and local ads to spas that want more new-guest bookings.' },
    ],
    tips: [
      'Keep the tone calm and guest-focused, in line with the spa brand.',
      'Reach out a few weeks before holidays when gift-card and package planning starts.',
      'Ask who handles purchasing or marketing; in small studios it is often the owner.',
      'Offer a sample or trial product rather than a long sales call.',
    ],
    faqs: [
      { q: 'Do spas respond better to calls or emails?', a: 'Both work. A short call to find the right contact followed by a calm, specific email tends to perform better than email alone.' },
      { q: 'Can I find hotel and resort spas?', a: "Some hotel spas appear when they have their own website. For hotels specifically, try keywords such as 'hotel spa' or 'resort spa'." },
      { q: 'Which countries can I search?', a: 'Custom industry searches currently support the United States, Canada and the United Kingdom.' },
      { q: 'How should I follow up if there is no reply?', a: 'Wait a few days, send one short follow-up with a different angle or a small offer, and then try a phone call before moving on.' },
    ],
  },

  'chiropractor-leads': {
    heading: 'How to find chiropractor leads and reach practice owners',
    paras: [
      "Chiropractic clinics are usually small, owner-led practices that depend heavily on local search and word of mouth. That makes them a good fit for services that help them get found and booked, and for suppliers of tables, software and wellness products. A city or ZIP-based list lets you focus on a territory instead of broad, unfocused outreach.",
      "In most practices the doctor is also the decision maker, so a direct message can reach the right person. Websites often show a phone number and a booking button, and email may appear on a contact page. Use the phone for a quick introduction and send a short, relevant email afterwards.",
      "Chiropractors tend to respond to practical, results-oriented messages: more new-patient inquiries, fewer missed appointments, simpler billing. Show that you understand a small clinic's day, and avoid heavy jargon. If you can mention a nearby competitor's strength or a gap in their local search presence, even better.",
    ],
    uses: [
      { t: 'New-patient marketing', d: 'Offer local SEO, Google Business Profile optimization and review requests to clinics that want more booked first visits.' },
      { t: 'Practice management software', d: 'Introduce scheduling, intake forms, reminders and billing tools to clinics that still use paper or spreadsheets.' },
      { t: 'Equipment and wellness supply', d: 'Reach owners with adjustment tables, rehab equipment, supplements and clinic supplies.' },
    ],
    tips: [
      'Write directly to the doctor-owner; they are usually the buyer.',
      'Lead with one measurable outcome such as more new-patient calls or fewer no-shows.',
      'Reference the clinic city and a service listed on its website.',
      'Call to confirm the best email, then send a two-paragraph message.',
    ],
    faqs: [
      { q: 'What makes a good chiropractic prospect?', a: 'Look for clinics with a working website, a visible phone number and few online booking options. These are often the practices most open to marketing and software help.' },
      { q: 'Do I get the doctor name?', a: 'The export focuses on business name, website, phone and email. Doctor names are usually found on the clinic website, which is included in each row.' },
      { q: 'What should I sell to chiropractic clinics?', a: 'Popular offers include local SEO, booking and intake software, review tools, billing services and clinic equipment.' },
      { q: 'How often should I refresh the list?', a: 'Run a new search every month or two for active territories. New clinics open and details change, so fresh data keeps your outreach accurate.' },
    ],
  },

  'physiotherapist-leads': {
    heading: 'Generating physiotherapist leads for B2B outreach',
    paras: [
      "Physiotherapy clinics sit between healthcare and local services. Some are independent practices, others belong to small groups or sports-medicine centers. Before you search, decide whether you want private clinics, sports-focused practices or rehabilitation centers, and use that to choose your keyword and location.",
      "Physio websites normally list services, therapists and a booking route, which makes it easy to personalise a message. Phone numbers are almost always visible, while emails appear less often. A mixed approach of a short call and a follow-up email gives you the best chance of reaching the owner or practice manager.",
      "Offers that help fill appointment books or reduce admin tend to land well: online booking, reminders, exercise-programme software, local marketing and referral-building tools. Keep your message specific to physiotherapy so it does not look like a generic healthcare blast.",
    ],
    uses: [
      { t: 'Exercise and clinic software', d: 'Present patient-programme apps, scheduling and billing platforms to practices that want smoother workflows.' },
      { t: 'Local marketing', d: 'Offer website, SEO and review services to clinics competing for nearby patients and referrals.' },
      { t: 'Equipment suppliers', d: 'Reach clinics with treatment tables, rehab tools, taping supplies and gym equipment for therapy rooms.' },
    ],
    tips: [
      'Mention a specialty from the clinic website, such as sports injuries or post-surgery rehab.',
      'Offer help with referrals from local doctors or sports clubs.',
      'Use short emails and propose a quick call at a time that suits clinic hours.',
      'Segment by city so each batch can reference a local detail.',
    ],
    faqs: [
      { q: 'Does this cover physiotherapists in the UK as well?', a: 'Yes. The tool supports the United Kingdom, the United States and Canada. Choose your country, then add a town or ZIP codes where relevant.' },
      { q: 'What types of clinics can I add to a physio list?', a: "Besides physiotherapists you can search sports therapy, rehabilitation, orthopaedic and women's-health clinics by changing the keyword." },
      { q: 'What is the difference between physiotherapist and physical therapist searches?', a: "They describe the same profession in different regions. Use 'physiotherapist' for the UK and Canada and 'physical therapist' for the United States to match local wording." },
      { q: 'Do physiotherapy clinics prefer phone or email?', a: 'Phone numbers are almost always public and front desks are used to calls, so combine a short call with an email that confirms what you discussed.' },
    ],
  },

  'veterinarian-leads': {
    heading: 'Finding veterinarian leads for pet-industry sales',
    paras: [
      "Veterinary practices combine healthcare, retail and emergency care, so they buy from many categories at once: medicines, diagnostic equipment, software, food, marketing and staffing. A well-targeted list helps you reach small, independent animal clinics as well as larger hospitals, depending on the keyword you choose.",
      "Vet clinic websites normally show opening hours, services and a phone number, and the front desk handles many first contacts. Because practices can be busy and unpredictable, choose your call times carefully and send a short email that can be read in a minute. Mention a service such as dental care, exotics or emergency hours if it appears on their site.",
      "Independent clinics often make decisions faster than corporate groups, which can be an advantage for smaller vendors. Look for clues on the website, such as 'part of a group', to decide who to contact and how formal your message should be.",
    ],
    uses: [
      { t: 'Veterinary supply', d: 'Offer consumables, pet food, grooming products and diagnostic tools to clinics in your delivery area.' },
      { t: 'Clinic software and reminders', d: 'Introduce practice management, client reminders and telemedicine tools to independent clinics.' },
      { t: 'Marketing and recruitment', d: 'Provide website, review and local-search services, or help clinics find vet technicians and receptionists.' },
    ],
    tips: [
      'Contact the practice manager or owner; clinical staff rarely handle purchasing.',
      'Avoid peak hours such as early mornings and late afternoons for calls.',
      'Reference one service, like emergency care or dental cleanings, from their site.',
      'Check whether the clinic belongs to a group before pitching.',
    ],
    faqs: [
      { q: 'What should I offer veterinary clinics first?', a: 'A low-friction offer works best: a sample, a short demo or a price list. Vets buy many consumables, so supply offers are easy to compare and test.' },
      { q: 'Can I search exotic pet or equine vets?', a: "Yes. Try 'exotic animal vet' or 'equine veterinarian' to build a more specialised list." },
      { q: 'Why do some vet clinics list only a phone number?', a: 'Many clinics prefer calls and appointment forms, so public emails are not always shown. Those rows still give you a website and phone for outreach.' },
      { q: 'How can I prioritise clinics in my list?', a: 'Sort the Excel file by whether an email was found, then by town. Start with clinics that have both phone and email for the fastest first wave.' },
    ],
  },

  'plumber-leads': {
    heading: 'How to find plumber leads and win contractor customers',
    paras: [
      "Plumbing companies are classic local service businesses: urgent jobs, vans on the road, and owners who answer the phone themselves. They buy tools, vehicles, software, advertising and leads, and they often respond to practical offers that save time or bring more calls. A list scoped by city or ZIP code lets you match your offer to a real service area.",
      "Many plumbers have simple websites with a phone number and a contact form, and email is sometimes missing. Calls work well, especially early in the day before crews head out, and a short follow-up message can reinforce the offer. Avoid long emails; contractors read on their phones between jobs.",
      "Most plumbers care about three things: more booked jobs, fewer missed calls and faster payment. Frame your offer around one of them. A software vendor might show how missed-call text-back increases booked work, while a marketing agency can focus on local search and reviews.",
    ],
    uses: [
      { t: 'Field-service software', d: 'Offer scheduling, dispatching, quoting and invoicing tools to small plumbing companies still using paper or spreadsheets.' },
      { t: 'Lead-generation services', d: 'Pitch local SEO, Google Ads and review automation to plumbers who want more inbound calls.' },
      { t: 'Parts and tool suppliers', d: 'Reach owners with pricing on pipes, fixtures, tools and van equipment.' },
    ],
    tips: [
      'Keep messages short and readable on a phone.',
      "Call early in the morning or at the end of the day, not mid-job.",
      'Lead with a clear benefit such as fewer missed calls or more booked jobs.',
      'Mention the city or service area listed on their website.',
    ],
    faqs: [
      { q: 'Can I target plumbers who also do heating or gas work?', a: "Yes. Search keywords such as 'heating engineer' or 'gas plumber' alongside your location to build a separate list." },
      { q: 'Can I find plumbers for one service area?', a: 'Yes. Use a single town or add ZIP codes that match the territory you want, and the tool returns businesses around those areas.' },
      { q: 'Do tradespeople respond to email?', a: 'Some do, but many prefer calls or text. That is why the export includes phone numbers alongside any public email addresses.' },
      { q: 'What should I avoid when contacting plumbing companies?', a: 'Avoid long, generic emails and technical jargon. Be specific about the benefit, show you understand the trade and offer an easy next step.' },
    ],
  },

  'electrician-leads': {
    heading: 'Generating electrician leads for suppliers and service providers',
    paras: [
      "Electrical contractors range from solo sparkies to commercial firms with several crews. They need wholesale parts, safety gear, software and consistent work, which makes them valuable targets for suppliers, marketing agencies and software vendors alike. Decide whether you are selling to small residential firms or larger commercial contractors before you search.",
      "Electrician websites typically list services, licences and a phone number, with email less common. The licence and service information can help you personalise your outreach, for example mentioning solar installs, EV chargers or commercial work. A short call to confirm the right contact can make the follow-up email much more effective.",
      "Contractors value reliability and clarity. Messages that quote real benefits, such as faster ordering, better margins or more booked jobs, perform better than general claims. Provide a simple next step, like a price sheet or a short demo, and let them choose how to respond.",
    ],
    uses: [
      { t: 'Electrical wholesalers', d: 'Introduce pricing, delivery speed and account terms to local contractors who buy materials weekly.' },
      { t: 'Contractor software', d: 'Offer quoting, scheduling and invoicing tools that cut paperwork for small electrical businesses.' },
      { t: 'Marketing for trades', d: 'Pitch local SEO, Google Ads and review management to electricians who want steady inbound enquiries.' },
    ],
    tips: [
      'Match your message to the work they promote, such as residential, commercial or EV charging.',
      'Offer a price sheet or sample quote instead of a generic brochure.',
      'Call to find the owner or office manager before emailing.',
      'Keep emails brief and send them early in the week.',
    ],
    faqs: [
      { q: 'What do electricians value in a supplier?', a: 'Reliable stock, fast delivery and clear pricing. Lead with those points instead of a long company introduction.' },
      { q: 'Does the list show electrician licence information?', a: 'The export includes the business website. Licence details are normally published there, so you can check them before reaching out.' },
      { q: 'Can I find EV charger or solar installers?', a: "Try the keywords 'EV charger installer' or 'solar installer' to create focused lists for those specialities." },
      { q: 'How many electricians should I contact at once?', a: 'Start with a batch you can follow up properly, for example one town or a few ZIP codes, then scale after you see which message performs best.' },
    ],
  },

  'hvac-leads': {
    heading: 'Finding HVAC contractor leads by service area',
    paras: [
      "HVAC companies are heavily seasonal. Air-conditioning firms get busy in summer, heating specialists in winter, and many handle both. That cycle shapes when they buy marketing, software, parts and vehicles, so timing your outreach a few weeks before peak season usually gives better results than contacting them mid-rush.",
      "Contractor websites often feature service areas, brands they install and emergency numbers. Use those details to tailor your message, and keep the first contact short. Because many HVAC owners are in the field all day, a quick text-friendly email or a call at the start or end of the day works better than a long pitch.",
      "A list limited to ZIP codes near your warehouse or your sales region is more practical than a nationwide file. Pull separate exports for residential, commercial and refrigeration firms if you sell to specific segments, and track which segment responds best.",
    ],
    uses: [
      { t: 'HVAC parts distributors', d: 'Introduce stock availability, delivery times and trade pricing to local installers and repair companies.' },
      { t: 'Service business software', d: 'Offer maintenance-plan tracking, dispatching and invoicing to contractors managing seasonal workloads.' },
      { t: 'Lead generation and ads', d: 'Pitch local search and paid ads before peak heating and cooling seasons.' },
    ],
    tips: [
      'Time outreach for the weeks before peak season rather than during it.',
      'Reference brands or services the company lists on its website.',
      'Keep your first message under a few sentences and mobile friendly.',
      'Segment by residential and commercial work for more relevant offers.',
    ],
    faqs: [
      { q: 'Can I target heating-only or cooling-only companies?', a: "Use keywords such as 'furnace repair' or 'air conditioning repair' to split the list by season and service." },
      { q: 'Can I find HVAC companies that offer maintenance plans?', a: "Search 'HVAC maintenance contract' or check the exported websites for service plans. Firms with recurring contracts are often good prospects for scheduling and invoicing software." },
      { q: 'Can I find refrigeration contractors?', a: "Yes. Search for 'commercial refrigeration' to create a separate list for that segment." },
      { q: 'What is the best way to qualify HVAC leads?', a: 'Check the website for service areas, company size and whether they handle residential or commercial work, then prioritise firms that match your ideal customer.' },
    ],
  },

  'roofing-leads': {
    heading: 'Building a roofing and construction contractor lead list',
    paras: [
      "Roofing and construction companies work on projects with long sales cycles and large tickets. They need materials, equipment, insurance, software and a steady flow of estimates. A contractor list by city or ZIP code lets you reach owners in storm-prone or fast-growing areas before competitors do.",
      "Websites often show service types, project galleries and a quote form. Look at those pages to see whether the company focuses on residential re-roofs, commercial flat roofs or general construction, then adapt your message. Phone numbers are usually easy to find, while owner emails may need a second look at the contact page.",
      "Timing is everything. After storms or in busy building seasons, contractors are short on time, so keep messages brief and practical. Off-peak periods are better for longer conversations about software, financing or marketing that can prepare them for the next rush.",
    ],
    uses: [
      { t: 'Building material suppliers', d: 'Introduce shingles, underlayment, tools and delivery terms to local roofing contractors.' },
      { t: 'Estimating and CRM software', d: 'Offer quoting, lead tracking and job-management tools that reduce admin during busy seasons.' },
      { t: 'Marketing and financing', d: 'Pitch local SEO, review generation and customer financing options to contractors that sell large projects.' },
    ],
    tips: [
      'Mention whether you saw residential, commercial or storm-repair work on their site.',
      'Keep first contact short during peak weather seasons.',
      'Offer samples, price lists or quick demos instead of long presentations.',
      'Segment by city to reference local building activity.',
    ],
    faqs: [
      { q: 'What can I sell to roofing contractors besides leads?', a: 'Materials, safety gear, estimating software, vehicle wraps, financing options and insurance products are all common offers.' },
      { q: 'Can I focus on residential roofers only?', a: "Try 'residential roofing' as the keyword, or review the exported websites to filter out commercial-only companies." },
      { q: 'How should I follow up with roofing contractors?', a: 'Send one short follow-up after a few days, then call. Roofers are busy outdoors, so early morning and evening calls tend to connect more often.' },
      { q: 'How do I find the owner of a roofing company?', a: 'Check the About or Contact page of the website included in your export. Small contractors usually list the owner or main estimator.' },
    ],
  },

  'cleaning-leads': {
    heading: 'How to find cleaning service leads',
    paras: [
      "Cleaning companies include residential maid services, office cleaners, janitorial contractors and specialised services such as carpet or post-construction cleaning. Each group buys differently, so choose a keyword that matches the segment you serve. A broad list is helpful for research, but a focused one is better for outreach.",
      "Most cleaning businesses have a simple website with a quote form and a phone number. Owners are often hands-on, managing teams and clients themselves, which means a short message about saving time or winning more recurring contracts can catch their attention. Calls before the workday begins often get through more easily.",
      "Recurring revenue is the heart of this industry, so highlight tools and services that help retain customers and fill schedules: booking software, route planning, supply discounts and local marketing. Show that you understand the pressure of staffing and consistency rather than only selling features.",
    ],
    uses: [
      { t: 'Cleaning supply sellers', d: 'Offer chemicals, equipment, uniforms and bulk pricing to local cleaning businesses.' },
      { t: 'Scheduling and invoicing tools', d: 'Introduce apps that manage staff routes, recurring bookings and client payments.' },
      { t: 'Marketing for service firms', d: 'Provide local SEO, review requests and ad campaigns that bring in new recurring clients.' },
    ],
    tips: [
      'Address commercial and residential cleaners differently; their buyers and budgets vary.',
      'Mention recurring contracts and staff scheduling, which are key pain points.',
      'Call before the workday starts, when owners are most reachable.',
      'Offer a free sample, discount or short audit to make the first step easy.',
    ],
    faqs: [
      { q: 'How do I stand out to cleaning companies?', a: 'Talk about recurring revenue and staff scheduling, the two biggest daily challenges in cleaning, instead of generic claims.' },
      { q: 'Can I find maid services and house cleaners?', a: "Yes. Try 'maid service' or 'house cleaning' as the search keyword." },
      { q: 'Do small cleaning companies have websites?', a: 'Many do, and those with a website appear in your results. Very small operators who rely only on social pages may not be included.' },
      { q: 'Can I find cleaners that serve offices only?', a: "Use 'office cleaning' as the keyword and review the websites to confirm they serve commercial clients." },
    ],
  },

  'real-estate-leads': {
    heading: 'Generating real estate agent leads and brokerage contacts',
    paras: [
      "Real estate agents and brokerages are active buyers of marketing, photography, CRM tools, lead services and transaction support. They also work in a competitive, relationship-driven industry, which makes them open to anything that gives them an edge. A city- or ZIP-based list lets you focus on a single market and speak to local conditions.",
      "Agent websites typically display the name, brokerage, phone number and sometimes an email address. Individual agents often handle their own purchasing, while larger teams and brokerages may have a marketing manager or operations lead. Look at the website to decide who to contact and how formal your message should be.",
      "Because agents deal with leads all day, they respond best to concise, outcome-focused messages. Offer value upfront, for example a sample listing video, a neighbourhood report or a short lead-generation audit, and make it easy to say yes or no. Avoid generic pitches that could apply to any profession.",
    ],
    uses: [
      { t: 'Real estate marketing', d: 'Offer listing photography, video tours, social content and landing pages to agents who want to stand out.' },
      { t: 'CRM and lead tools', d: 'Introduce follow-up, drip-email and pipeline tools to agents managing many buyers and sellers.' },
      { t: 'Mortgage and service partners', d: 'Connect with agents as referral partners for lending, inspections, staging and moving services.' },
    ],
    tips: [
      'Mention their market area or a recent listing from the website.',
      'Lead with a free sample or short audit rather than a long pitch.',
      'Know whether you are writing to a solo agent, a team or a brokerage.',
      'Keep the call to action simple: reply yes, or book a 10-minute call.',
    ],
    faqs: [
      { q: 'What is the best first email to a real estate agent?', a: 'One sentence about their market, one specific offer such as a sample video, and a simple yes-or-no question works better than a long introduction.' },
      { q: 'Does the list include agent names?', a: 'The export includes business name, website, phone and email. Agent names are normally on the website listed in each row.' },
      { q: 'Do top agents appear in the list?', a: 'Many agents with strong websites do. Use their site, team page and listings to decide who to prioritise.' },
      { q: 'What do real estate agents buy most?', a: 'Common purchases include photography, video, CRM software, lead services, signage and advertising across social platforms and local search.' },
    ],
  },

  'law-firm-leads': {
    heading: 'Building a law firm lead list for professional-services sales',
    paras: [
      "Law firms are professional-service businesses that buy software, marketing, staffing, research tools and office services. They range from solo practitioners to large multi-office firms, and practice areas such as family law, personal injury or immigration have very different needs. Choose your keyword and location to match the type of firm you want to reach.",
      "Firm websites usually list practice areas, attorneys and a contact number, with a generic email or contact form. Smaller firms often make purchasing decisions at partner level, while bigger firms may route requests through an office manager or marketing lead. Reading the About page quickly tells you who to contact.",
      "Lawyers are cautious and time-poor, so concise and professional messages work best. Avoid exaggerated claims and focus on specifics: client intake, case management, local search visibility or document automation. Offering a short, relevant resource can open the door more effectively than a hard sell.",
    ],
    uses: [
      { t: 'Legal marketing', d: 'Offer local SEO, intake forms and paid search to firms that want more qualified consultation requests.' },
      { t: 'Practice management software', d: 'Introduce case management, e-signature and billing tools that reduce administrative work.' },
      { t: 'Support services', d: 'Reach firms with court-reporting, translation, process-serving, staffing or virtual-receptionist services.' },
    ],
    tips: [
      'Address the message to a named partner or office manager when possible.',
      'Use a professional, concise tone and avoid hype.',
      'Reference the practice area shown on the firm website.',
      'Offer a useful resource or short consultation instead of a sales pitch.',
    ],
    faqs: [
      { q: 'Can I find solo lawyers as well as large firms?', a: "Yes. Both appear if they have a website. Check the firm's team page to judge size, and tailor your message accordingly." },
      { q: 'Are law firm emails always public?', a: 'Not always. Many firms only list a contact form or a general inbox, so some rows may include a phone number and website without a personal email.' },
      { q: 'What do law firms buy from vendors?', a: 'Common categories include case management software, client intake and marketing tools, court-reporting and translation services, and office support.' },
      { q: 'Can I target law firms by city?', a: 'Yes. Choose the country and a town, or add ZIP codes for a tighter area such as a downtown legal district.' },
    ],
  },

  'accountant-leads': {
    heading: 'Finding accountant and CPA leads for outreach',
    paras: [
      "Accounting firms are busy, deadline-driven businesses. Sole practitioners, bookkeepers, tax preparers and mid-size CPA firms all appear in searches, and each has different tools, budgets and priorities. Think about who you want to reach before you run the search so your list and your message stay focused.",
      "Firm websites often list services such as tax preparation, bookkeeping, payroll and advisory, plus a phone number and contact form. Use that information to personalise outreach, for example mentioning small-business clients or specific industries they serve. Email may be public on smaller sites, while bigger firms often use general inboxes.",
      "Timing matters in accounting. Tax season and quarter-end deadlines leave little room for sales conversations, so reach out in quieter months with offers that help them prepare: practice-management tools, client portals, marketing and automation. A relevant message at the right time is far more effective than a mass blast during busy weeks.",
    ],
    uses: [
      { t: 'Accounting software vendors', d: 'Introduce client portals, document collection, e-signature and workflow tools to small firms.' },
      { t: 'Marketing for professional firms', d: 'Offer website, local SEO and content services that attract small-business and individual clients.' },
      { t: 'Payroll, banking and insurance partners', d: 'Build referral partnerships with accountants who advise small businesses on these services.' },
    ],
    tips: [
      'Avoid tax-season peaks and reach out in quieter months.',
      'Mention the services and client types shown on their website.',
      'Keep emails short and professional with one clear question.',
      'Offer a resource, such as a checklist or demo, that saves them time.',
    ],
    faqs: [
      { q: 'Can I find accountants who serve specific industries?', a: "Add an industry to the keyword, for example 'accountant for restaurants' or 'construction accountant', and run the search again." },
      { q: 'Why do some accounting firms show no email?', a: 'Larger firms often use a contact form or a shared inbox. When a public email is not listed you still get the website and phone number.' },
      { q: 'Can I find accountants by city?', a: 'Yes. Pick a country and town, or add up to 50 ZIP codes to create a list for a specific market.' },
      { q: 'What do accountants need from vendors?', a: 'Efficiency and reliability: tools that reduce manual work, help clients provide documents and keep deadlines under control.' },
    ],
  },

  'insurance-leads': {
    heading: 'How to find insurance agent leads and agency contacts',
    paras: [
      "Insurance agencies range from independent brokers to captive agents tied to a single carrier. They buy marketing, lead sources, CRM tools, quoting software and compliance services. Your list should reflect the type of agency you serve; independent agencies usually have more freedom to choose vendors than captive agents.",
      "Agency websites commonly list lines of business, such as auto, home, life, health or commercial, along with a phone number and contact form. Those details help you personalise your outreach. Agencies often handle their own marketing, so owners and principal agents are the right people to reach.",
      "Insurance is a relationship and referral business. Messages that show how you can help agents stay in touch with clients, collect reviews or generate warm local enquiries tend to perform well. Be clear and compliant in how you describe your offer, and keep claims realistic.",
    ],
    uses: [
      { t: 'Lead generation and marketing', d: 'Offer local SEO, review campaigns and landing pages for agencies that want more quote requests.' },
      { t: 'Agency software', d: 'Introduce CRM, quoting, renewal reminders and e-signature tools for independent agents.' },
      { t: 'Partner services', d: 'Connect with agencies as referral partners for financial planning, home services or business support.' },
    ],
    tips: [
      'Address independent agency owners directly; they usually make the buying decisions.',
      'Mention the lines of insurance listed on the agency website.',
      'Focus on retention and referrals, which matter in this business.',
      'Keep your message clear and compliant, with realistic expectations.',
    ],
    faqs: [
      { q: 'Can I find insurance agencies that serve small businesses?', a: "Yes. Use keywords such as 'commercial insurance broker' or 'small business insurance' with your location to build that list." },
      { q: 'Do I get agent names and emails?', a: 'The export includes the agency name, website, phone and any public email. Agent names are typically on the agency website in each row.' },
      { q: 'What is the best approach for insurance agencies?', a: 'Focus on retention, referrals and local visibility. Keep your message honest and compliant, and offer a small, specific next step.' },
      { q: 'How do I keep my outreach compliant?', a: 'Identify yourself, describe your offer honestly and include a way to opt out. Follow the commercial email rules that apply in your target country.' },
    ],
  },

  'restaurant-leads': {
    heading: 'Building a restaurant and cafe lead list',
    paras: [
      "Restaurants and cafes are among the most numerous local businesses, and they buy constantly: food supplies, packaging, point-of-sale systems, delivery tools, marketing and staffing. A well-segmented list lets you separate independent restaurants from chains, and cafes from full-service dining, so your message fits the buyer.",
      "Restaurant websites usually include a menu, opening hours and a phone number, with email sometimes listed for catering or bookings. Owners and managers are most reachable outside service peaks, typically mid-afternoon. Keep the first contact brief and make the offer specific, such as better pricing, faster delivery or more online orders.",
      "Independent venues are usually easier to reach than large groups, where purchasing can be centralised. If you sell to groups, use your list to find the head office or operations contact through the website. For hyper-local offers, such as delivery or foot-traffic promotions, a ZIP-code search keeps your campaign realistic.",
    ],
    uses: [
      { t: 'Food and packaging suppliers', d: 'Offer ingredients, takeaway packaging and cleaning supplies to venues in your delivery area.' },
      { t: 'POS and online ordering', d: 'Introduce point-of-sale, table booking and delivery tools to independents without a modern system.' },
      { t: 'Local marketing', d: 'Provide menu photography, social content and review management to restaurants wanting more bookings.' },
    ],
    tips: [
      'Call or visit mid-afternoon, away from lunch and dinner service.',
      'Mention a menu item or style of food to show you looked at their site.',
      'Offer a sample, trial or discount to make the first order easy.',
      'Separate independents from chains before choosing your message.',
    ],
    faqs: [
      { q: 'Can I target restaurants by cuisine?', a: "Yes. Add a cuisine to the keyword, such as 'Italian restaurant' or 'sushi restaurant', to build a list for one style of food." },
      { q: 'Who buys for a restaurant?', a: 'In independent venues it is usually the owner or head chef. In groups, purchasing may be handled by an operations or procurement manager.' },
      { q: 'What do restaurant owners buy most often?', a: 'Common categories include food and drink supplies, packaging, POS systems, delivery platforms, marketing and kitchen equipment.' },
      { q: 'Can I search by ZIP code for delivery?', a: 'Yes. Add the ZIP codes in your delivery area to build a list of restaurants close to your operation.' },
    ],
  },

  'auto-repair-leads': {
    heading: 'Finding auto repair shop leads for parts and software sales',
    paras: [
      "Auto repair shops include independent garages, tyre and brake specialists, body shops and dealership service centers. They buy parts, tools, diagnostic equipment, shop-management software, marketing and training. Choose the segment that matches your offer, then build a list for the towns or ZIP codes you serve.",
      "Garage websites often have a phone number, service list and sometimes an online booking form. Owners and service managers are busy and prefer short, practical messages. Calling in the early morning before the shop gets busy often works, followed by a brief email with pricing or a product sheet.",
      "Reliability and margin matter to this audience. Parts suppliers can lead with delivery speed and stock availability, while software and marketing providers can highlight more booked jobs and fewer idle bays. Specific, numbers-driven messages that reflect how a garage actually earns money resonate best.",
    ],
    uses: [
      { t: 'Parts distributors', d: 'Offer account pricing, same-day delivery and stock availability to independent repair shops.' },
      { t: 'Shop management software', d: 'Introduce estimating, inspection, scheduling and customer-reminder tools.' },
      { t: 'Marketing for garages', d: 'Provide local SEO, review campaigns and online booking to shops that want more repair jobs.' },
    ],
    tips: [
      'Contact owners or service managers in the early morning.',
      'Lead with delivery speed, price or booked-job benefits.',
      'Reference the services or brands mentioned on their website.',
      'Send a one-page price list or sample instead of a long presentation.',
    ],
    faqs: [
      { q: 'Do mobile mechanics and tyre fitters appear in the results?', a: "Those with a business website do. Combine the keywords 'mobile mechanic' or 'tyre fitter' with your town to build a dedicated list." },
      { q: 'Can I find only independent garages?', a: 'The list includes all matching businesses with websites. Review the exported sites and filter out dealership or franchise locations if needed.' },
      { q: 'How do I reach the owner of a repair shop?', a: 'Use the phone number to ask for the owner or service manager, then send a short email to the address they give you or one listed on the website.' },
      { q: 'What is the best offer for garages?', a: 'Offers that save time or bring in more work, such as faster parts delivery, better pricing or software that reduces paperwork, usually perform best.' },
    ],
  },

  'gym-leads': {
    heading: 'Generating gym and fitness studio leads',
    paras: [
      "Gyms and fitness studios include large clubs, boutique studios for yoga, pilates and CrossFit, and personal-training spaces. They buy equipment, software, marketing, supplements and insurance, and they care deeply about memberships and retention. Your list should reflect the size and style of studio you want to reach.",
      "Fitness websites usually highlight classes, trainers and membership options, with a phone number and sometimes an email. Boutique studio owners often handle marketing and purchasing themselves, so a clear, friendly message can reach the decision maker directly. Larger gyms may route enquiries through a manager or regional office.",
      "Seasonality matters in fitness. January, spring and pre-summer are peak enrolment windows, so reach out a month or two before to offer help with campaigns, equipment or booking tools. Focus on member acquisition and retention, which are the two metrics studios track most closely.",
    ],
    uses: [
      { t: 'Gym equipment suppliers', d: 'Offer machines, free weights, flooring and servicing contracts to studios and clubs.' },
      { t: 'Membership and booking software', d: 'Introduce class booking, payments and member-retention tools to boutique studios.' },
      { t: 'Marketing for fitness businesses', d: 'Provide local ads, social content and referral programmes that bring in new members.' },
    ],
    tips: [
      'Reach out one to two months before peak enrolment periods.',
      'Mention a class type or trainer from the studio website.',
      'Focus on member acquisition and retention in your pitch.',
      'Offer a free trial, demo or audit to start the conversation.',
    ],
    faqs: [
      { q: 'How do I find boutique fitness studios?', a: "Search 'boutique fitness' or specific classes such as 'spin studio' or 'barre studio' to build a list of smaller studios." },
      { q: 'When should I contact gyms about new offers?', a: 'One to two months before January, spring and summer enrolment peaks gives gyms time to plan campaigns and purchases.' },
      { q: 'Who should I contact at a gym?', a: 'At boutique studios the owner is usually the buyer. At larger gyms, contact the general manager or marketing lead listed on the website.' },
      { q: 'What do gyms spend money on?', a: 'Equipment and maintenance, booking and payment software, marketing, cleaning, insurance and staff training are the main categories.' },
    ],
  },

  'photographer-leads': {
    heading: 'Finding photographer and wedding planner leads',
    paras: [
      "Photographers and wedding planners are creative small businesses that sell to couples, families and brands. They buy gear, editing tools, album and print services, websites, marketing and booking software. A focused list helps you reach working professionals in a specific city rather than hobbyists and stock accounts.",
      "Their websites are portfolios, so they show style, locations and often a contact form with a visible email. That makes personalisation easy: mention a recent gallery, venue or style such as documentary weddings. Phone numbers are less prominent, but email and contact forms are common, which suits written outreach.",
      "Wedding professionals are busiest in spring to autumn, with planning and editing taking much of the winter. Reach out during slower months with tools and services that help them book next season earlier. Respect their creative identity: messages that show you actually looked at their work stand out immediately.",
    ],
    uses: [
      { t: 'Printing and album companies', d: 'Offer albums, prints and packaging to photographers who want premium products for clients.' },
      { t: 'Studio management and booking tools', d: 'Introduce contracts, invoicing, galleries and scheduling software built for creative businesses.' },
      { t: 'Marketing and venues', d: 'Provide SEO, directory placements or referral partnerships to planners and photographers looking for new bookings.' },
    ],
    tips: [
      'Mention a specific gallery, venue or shooting style from their site.',
      'Reach out in winter when many wedding professionals plan ahead.',
      'Use a friendly, personal tone instead of a corporate template.',
      'Send a small sample or discount code to start the conversation.',
    ],
    faqs: [
      { q: 'Can I find videographers and other wedding vendors?', a: "Yes. Change the keyword to 'wedding videographer', 'wedding florist' or 'event planner' to build lists of other wedding vendors." },
      { q: 'Can I find photographers in a specific city?', a: 'Yes. Choose the country and town, or add ZIP codes, and the tool will gather photography businesses in those areas.' },
      { q: 'Why do photographers often list only a contact form?', a: 'Many prefer enquiries through a form to filter requests. When an email is public on the site it is included; otherwise you still get the website to use the form.' },
      { q: 'What do photographers typically buy?', a: 'Cameras and lenses, editing software, albums and prints, studio management tools, websites and marketing support.' },
    ],
  },
};

export function getIndustryGuide(industry) {
  return INDUSTRY_GUIDES[industry.slug] || null;
}