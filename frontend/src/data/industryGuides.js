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

  'pharmacy-leads': {
    heading: 'How to build a pharmacy leads list that gets replies',
    paras: [
      `A pharmacy leads list is only useful if it points to businesses you can actually serve. Start by deciding whether you want independent pharmacies, small local chains or both. Independent owners usually make purchasing decisions themselves, while chain locations often route buying through a head office, so your first message should match who you are really writing to.`,
      `Most pharmacy websites list a store phone number, opening hours and a contact form, and some show a public email. Treat the phone number as your main channel and use any email as a second touch. When you export your pharmacy email list to Excel, sort by rows that have an email and call the rest, so no lead is wasted.`,
      `Keep outreach focused on business topics such as stock ordering, home delivery, online ordering, loyalty or local visibility, and avoid anything that reads like medical advice. A short message that names the pharmacy's town and one useful idea is far more effective than a long product brochure.`,
    ],
    uses: [
      { t: 'Software and POS vendors', d: 'Find independent pharmacies in your service area and offer inventory, point-of-sale or prescription-workflow software with a local demo.' },
      { t: 'Delivery and ordering platforms', d: 'Reach pharmacies without online ordering and introduce delivery, click-and-collect or reminder tools that suit small shops.' },
      { t: 'Marketing and packaging suppliers', d: 'Offer local SEO, branded bags, labels and shelf displays to pharmacies that want to stand out from larger chains.' },
    ],
    tips: [
      `Mention the pharmacy's town or neighbourhood in the first line.`,
      `Check the website for existing services, such as delivery, before you offer them.`,
      `Call stores that list a phone but no email, since many pharmacies prefer calls.`,
      `Keep one clear next step, for example a 10-minute call or a sample request.`,
    ],
    faqs: [
      { q: `How do I get a pharmacy mailing list for my city?`, a: `Choose the country, add the town or up to 50 ZIP codes, and start the search with the pharmacy keyword. When the job finishes, export the list to Excel.` },
      { q: `Can I find pharmacies near a specific ZIP code?`, a: `Yes. Add the ZIP codes in the batch field and the tool runs one search per ZIP, then merges the results into one deduplicated pharmacy database.` },
      { q: `Can I narrow the list to independent pharmacies?`, a: `The search returns pharmacies that rank in your area. After exporting, check the websites and remove large chains in Excel to keep only independent shops.` },
      { q: `Is it legal to email pharmacies from a scraped list?`, a: `Rules differ by country. Many places allow B2B outreach if you identify yourself and honour opt-outs, but laws such as CAN-SPAM, GDPR and PECR vary, so check the rules for your target market.` },
    ],
  },

  'optometrist-leads': {
    heading: 'A practical guide to finding optometrist and optician leads',
    paras: [
      `Eye care practices fall into two broad groups: independent optometrists who own their practice, and retail optical stores that are part of a chain or franchise. Independent practices usually decide on suppliers, software and marketing themselves, so they are the best targets for most optometrist leads campaigns.`,
      `Practice websites normally show services, brands carried, opening hours and a booking link. Use this information to personalise outreach: mention a frame brand they stock, a service such as contact-lens fittings, or a location they serve. Your export gives you the website, phone and any public email so you can check each practice before contacting it.`,
      `Timing matters in eye care. Many practices review suppliers and equipment at the start of the year and before major shows, and recall reminders, online booking and review requests are year-round topics. Offer one specific improvement rather than a general service list.`,
    ],
    uses: [
      { t: 'Eyewear and lens suppliers', d: 'Introduce new frame collections, lens lines or lab services to opticians in the cities you cover and invite them to request samples.' },
      { t: 'Equipment and software vendors', d: 'Contact practices that may need updated diagnostic equipment, booking systems or patient-recall software.' },
      { t: 'Local marketing agencies', d: 'Offer Google Business Profile optimisation, review generation and local SEO to practices that want more new-patient exams.' },
    ],
    tips: [
      `Reference a brand or service from the practice website in your first sentence.`,
      `Address the owner or practice manager rather than a general inbox when you can.`,
      `Avoid clinical claims and focus on business benefits like bookings and recall.`,
      `Follow up by phone when no email is listed.`,
    ],
    faqs: [
      { q: `How do I find opticians near me for sales outreach?`, a: `Select the country, choose your town or enter ZIP codes, and run the optometrist search. Change the keyword to optician or eyewear store to widen the list.` },
      { q: `Can I filter the list by city?`, a: `Run separate searches per town or batch ZIP codes. After exporting to Excel, you can sort and filter the leads by location.` },
      { q: `Do optometrist leads include owner names?`, a: `The export focuses on business name, website, phone and email. Owner and staff names are usually on the practice website, which is included in each row.` },
      { q: `How many optician leads can one search return?`, a: `It depends on the area and how many practices have an online presence. Larger cities and more ZIP codes return bigger lists, with duplicates merged automatically.` },
    ],
  },

  'dermatologist-leads': {
    heading: 'How to build a dermatologist and cosmetic clinic lead list',
    paras: [
      `Dermatology practices and cosmetic clinics are related but buy very differently. Medical dermatology clinics focus on diagnosis and treatment, while aesthetic clinics and medical spas invest in devices, injectables, skincare lines and marketing. Decide which segment you serve before you start, then adjust the keyword accordingly.`,
      `Clinic websites usually list treatments, doctors and a booking form, with a main phone number and sometimes an email. The more specific your message is to those treatments, the better your response rate will be. Use the exported website column to review each clinic's menu in a few seconds before you write to it.`,
      `Keep your outreach compliant and professional. Focus on business topics such as patient acquisition, booking flow, reviews and product supply, and avoid any statement that could be read as medical or clinical advice. Clinics respond to clear, concise messages that respect their time.`,
    ],
    uses: [
      { t: 'Device and product suppliers', d: 'Offer professional skincare lines, consumables or device demos to aesthetic clinics in the cities you serve.' },
      { t: 'Marketing agencies', d: 'Pitch local SEO, social media and paid ads to clinics that want more consultation requests.' },
      { t: 'Software vendors', d: 'Introduce online booking, digital consent forms and patient-communication tools to practices that still rely on manual processes.' },
    ],
    tips: [
      `Mention one treatment from the clinic's website in the first line.`,
      `Offer a specific, measurable benefit, such as more consultation bookings.`,
      `Keep messages short and avoid medical language.`,
      `Offer a sample or demo as a low-pressure next step.`,
    ],
    faqs: [
      { q: `Can I get cosmetic clinic leads for one city?`, a: `Yes. Select the country, add the town or ZIP codes, and run the search. Use keywords like aesthetic clinic or medical spa to focus on cosmetic providers.` },
      { q: `Are dermatologist email addresses always available?`, a: `No. Emails are included only when they are public. Many clinics list a phone number and a booking form, which the export also captures where possible.` },
      { q: `Can I target skin clinics in several countries?`, a: `Yes. Run a search for each country, or use ZIP code batches within a country, and combine the Excel exports.` },
      { q: `What is the best way to follow up with clinics?`, a: `Send a short email, then follow up by phone a few days later using the number in your export. Mention a specific treatment from their site to show you did your research.` },
    ],
  },

  'nail-salon-leads': {
    heading: 'Finding nail salon and barber shop leads that convert',
    paras: [
      `Nail salons and barber shops are some of the most numerous local businesses in any city, which makes a clean list very valuable. Because the owner is often on the shop floor, the best moments to reach them are before opening, after closing or through a quick phone call or direct message.`,
      `Their websites are often simple one-page sites or booking links, and many also have Instagram or Facebook pages. The nail salon leads export gives you the website, phone and any public email, so you can combine email, calls and social outreach in one campaign.`,
      `Focus your offer on something that fits a busy shop: reliable product delivery, fewer no-shows, a simpler booking tool, or help getting more local clients. Photos and short examples work better than long explanations.`,
    ],
    uses: [
      { t: 'Product and supply distributors', d: 'Introduce polishes, gels, tools and furniture to salons in your delivery area and offer starter kits or trade pricing.' },
      { t: 'Booking and POS vendors', d: 'Reach salons that still use paper diaries or messaging apps and offer online booking, reminders and card payments.' },
      { t: 'Social media and ad agencies', d: 'Offer Instagram, TikTok and local ad management to salons that rely on visuals to win new clients.' },
    ],
    tips: [
      `Mention the salon's town and something visible from its social profile.`,
      `Use short, mobile-friendly messages; owners usually read on their phone.`,
      `Call or message outside peak hours, such as mid-morning.`,
      `Offer a sample, trial or discount to make the first step easy.`,
    ],
    faqs: [
      { q: `How can I find nail salons in a specific area?`, a: `Pick the country, add the town or ZIP codes and run the search. The tool collects salons that rank locally for the nail salon keyword and merges duplicates.` },
      { q: `Can I use the list for barber shop outreach?`, a: `Yes. Change the keyword to barber shop or barbershop and run a new search, then export the barber leads separately.` },
      { q: `Do I get social media links?`, a: `The export focuses on website, phone and email. Social profiles are normally linked from the salon's website, so you can check them before you reach out.` },
      { q: `Is cold email effective for small salons?`, a: `It can work, but many owners respond better to a call, text or direct message. That is why the export includes phone numbers as well as any public email.` },
    ],
  },

  'landscaping-leads': {
    heading: 'How to find landscaping company leads for your territory',
    paras: [
      `Landscaping, lawn care and garden design companies serve defined areas, so the best lead lists are built around the neighbourhoods and ZIP codes you can actually serve. Start with a small territory, test your message and expand once you know which segment replies.`,
      `Most landscapers publish a phone number, a service list and a quote form, with email less common. Use the exported website to check whether a company does residential, commercial or both, and write to them accordingly. A mix of email and phone works best because crews are often in the field during the day.`,
      `Seasonality shapes the whole industry. Equipment suppliers, plant nurseries and software vendors usually reach out in late winter, while lead-generation and marketing services are most relevant just before the season starts. Offer something that saves time or brings in more jobs.`,
    ],
    uses: [
      { t: 'Equipment and tool dealers', d: 'Offer mowers, trimmers, blowers or trucks to crews preparing for the spring season and follow up by phone.' },
      { t: 'Material and plant suppliers', d: 'Reach landscapers who buy mulch, stone, soil and plants regularly and offer delivery or trade accounts.' },
      { t: 'Software and marketing providers', d: 'Introduce quoting, scheduling and invoicing tools or local SEO services to growing landscaping businesses.' },
    ],
    tips: [
      `Reach out in late winter or early spring, before the busy season.`,
      `Match your offer to residential or commercial focus shown on their site.`,
      `Keep messages brief and use a phone call for follow-up.`,
      `Mention a nearby town or recent project to show relevance.`,
    ],
    faqs: [
      { q: `How do I get landscaping leads in my city?`, a: `Choose the country and town, or add ZIP codes, and run the landscaping search. Export the list to Excel when the job finishes.` },
      { q: `Can I target lawn care companies separately?`, a: `Yes. Edit the keyword to lawn care or lawn mowing service and run a new search to build a separate list.` },
      { q: `Do landscapers list email addresses?`, a: `Some do. Emails are included when they appear publicly on the company website. The export also contains the website and phone number.` },
      { q: `Can I use the list for equipment sales?`, a: `Yes. Equipment and supply dealers commonly use location-based lists to find new trade customers within their delivery range.` },
    ],
  },

  'pest-control-leads': {
    heading: 'Building a pest control leads list that works',
    paras: [
      `Pest control companies are good B2B targets because they run on recurring contracts and need reliable suppliers, software and marketing. Before you build your list, decide whether you want residential specialists, commercial pest management firms, or both, as their needs and buying processes differ.`,
      `Company websites usually highlight service areas, certifications and emergency call numbers. These details help you personalise outreach and also show how professional the company is. A pest control leads export with website, phone and any public email lets you combine calls and emails for better reach.`,
      `Make your message practical. Talk about route efficiency, missed calls, product availability or bookings, not general marketing language. Many owners are in the field most of the day, so short, clear messages with one next step get better replies.`,
    ],
    uses: [
      { t: 'Product and equipment distributors', d: 'Offer treatment products, sprayers and protective gear to pest control firms in your delivery area.' },
      { t: 'Field-service software vendors', d: 'Introduce routing, scheduling and recurring-billing tools that help companies manage service plans.' },
      { t: 'Lead-generation agencies', d: 'Pitch local SEO, Google Ads and call tracking to companies that depend on urgent searches.' },
    ],
    tips: [
      `Mention service areas listed on their site to show you read it.`,
      `Offer something that reduces missed calls or saves route time.`,
      `Call early morning or late afternoon, when technicians are between jobs.`,
      `Follow up after a few days with a short second message.`,
    ],
    faqs: [
      { q: `Can I search for exterminators near a specific ZIP code?`, a: `Yes. Enter ZIP codes in the batch field and the tool runs one search per ZIP, then merges the results into one pest control list.` },
      { q: `Does the list include commercial pest management firms?`, a: `It includes pest control companies that rank in your area. Check each website to see whether they serve residential, commercial or both.` },
      { q: `How often should I refresh my pest control list?`, a: `Run a new search every few months to pick up new companies and updated contact details, since businesses open, close and change websites regularly.` },
      { q: `Can I filter out companies with no phone number?`, a: `Yes. After exporting to Excel, filter the phone column to remove blanks or to prioritise leads with both phone and email.` },
    ],
  },

  'painter-leads': {
    heading: 'How to find painting contractor and decorator leads',
    paras: [
      `Painting and decorating contractors work locally, so a ZIP-code based painter leads list is much more useful than a national database. Decide whether you want residential painters, commercial contractors or specialist decorators, and use the keyword box to match.`,
      `Most painting companies publish a phone number, service list, gallery and a quote form, with email less common. Use the website to check the type of work they do, and mention something specific, such as a recent project or service area, in your first message.`,
      `Offers that save time or win jobs work best: faster supplier delivery, trade pricing, quoting software, or help getting more local enquiries. Keep it simple and offer one clear next step, such as a trade account or a short call.`,
    ],
    uses: [
      { t: 'Paint and coatings suppliers', d: 'Offer trade accounts, colour samples and delivery to contractors in your coverage area.' },
      { t: 'Estimating and quoting software', d: 'Introduce tools that create quotes faster and manage job schedules for small crews.' },
      { t: 'Marketing and review services', d: 'Offer local SEO, photo galleries and review collection to painters who want more customers.' },
    ],
    tips: [
      `Mention a project type or service area from their website.`,
      `Offer trade pricing or a sample to start the conversation.`,
      `Send messages early morning before crews leave for jobs.`,
      `Use a phone call for follow-up when email is not available.`,
    ],
    faqs: [
      { q: `How do I find painters and decorators in my area?`, a: `Choose the country, add the town or ZIP codes and run the search with the painting contractor keyword. Export the results to Excel when done.` },
      { q: `Can I find commercial painters only?`, a: `Yes. Change the keyword to commercial painter or industrial painting contractor and run a new search.` },
      { q: `Do painter leads include email addresses?`, a: `Emails are included when publicly listed on the website. Many painters list only a phone number or quote form, so the export also includes the phone and website.` },
      { q: `Is a painting contractor list useful for suppliers?`, a: `Yes. Paint, tool and equipment suppliers use local lists to find new trade customers and offer accounts, samples and delivery.` },
    ],
  },

  'locksmith-leads': {
    heading: 'A guide to finding locksmith leads for B2B outreach',
    paras: [
      `Locksmith businesses vary from solo mobile operators to larger firms with shops, vans and commercial contracts. To build a useful locksmith leads list, decide whether you sell to emergency and automotive locksmiths, commercial security specialists, or all of them.`,
      `Locksmith websites normally list services, coverage areas and a phone number prominently, since most customers call. Email is less common. The export includes the website, phone and any public email, so you can call first and send a follow-up message where an email is available.`,
      `Offer something that matters to a busy locksmith: reliable stock, trade pricing, programming tools, job-dispatch software or help capturing more calls. Short, practical messages work better than long introductions.`,
    ],
    uses: [
      { t: 'Lock and hardware distributors', d: 'Introduce cylinders, safes and access-control hardware to locksmiths in your region and offer trade accounts.' },
      { t: 'Tool and key-programming suppliers', d: 'Reach automotive locksmiths who need transponder and programming equipment.' },
      { t: 'Marketing and software providers', d: 'Offer call tracking, dispatch tools and local SEO to locksmiths that rely on urgent search traffic.' },
    ],
    tips: [
      `Start with a phone call; most locksmiths prefer calls to email.`,
      `Mention the service area listed on their site.`,
      `Offer a catalog or trade price list as a low-pressure first step.`,
      `Check the website to match your offer to their services.`,
    ],
    faqs: [
      { q: `Can I find locksmiths in a specific city or ZIP code?`, a: `Yes. Choose the country and town or add ZIP codes, and the tool returns locksmith businesses ranking locally for that area.` },
      { q: `Can I search for car key specialists only?`, a: `Yes. Change the keyword to automotive locksmith or car key replacement and run a new search.` },
      { q: `How reliable are phone numbers in the list?`, a: `Phone numbers are taken from public listings and websites. Businesses can change numbers, so verify important leads before a large campaign.` },
      { q: `Can I use this list for a directory or marketing project?`, a: `Yes, as long as you follow the rules in your country for business contact and data use. Check local laws before you start outreach.` },
    ],
  },

  'moving-company-leads': {
    heading: 'How to build a moving company lead list',
    paras: [
      `Moving and relocation firms include local movers, long-distance carriers, office relocation specialists and small van-and-driver operations. Start by deciding which segment fits your product, then use the keyword box to match it.`,
      `Moving company websites normally show services, service areas, quote forms and phone numbers, and some publish email addresses. A moving company leads export combines the website, phone and any public email, so you can check what each firm does before you write.`,
      `The best offers help movers book more jobs or run trucks more efficiently: supplies at trade prices, fleet financing, dispatch software or lead generation. Contact companies before the summer rush, when they are planning stock and marketing.`,
    ],
    uses: [
      { t: 'Packing and equipment suppliers', d: 'Offer boxes, pads, straps and dollies to movers in your delivery area, with volume pricing.' },
      { t: 'Fleet and insurance providers', d: 'Reach moving companies about truck leasing, fuel cards and commercial insurance.' },
      { t: 'Lead and marketing providers', d: 'Offer local SEO, paid ads or lead programs to firms that want more quote requests.' },
    ],
    tips: [
      `Reach out in late winter or spring, before the summer peak.`,
      `Mention the service area or type of move listed on their site.`,
      `Offer volume pricing or a free sample pack.`,
      `Follow up by phone, since dispatchers often prefer calls.`,
    ],
    faqs: [
      { q: `How do I find moving companies in my area?`, a: `Pick the country, add the town or ZIP codes and run the moving company search. Export the results to Excel when the job finishes.` },
      { q: `Can I target long-distance movers only?`, a: `Yes. Edit the keyword to long distance movers or interstate moving company and run a new search.` },
      { q: `Do I get owner names?`, a: `The export includes business name, website, phone and email. Owner names are usually on the company website listed in each row.` },
      { q: `How many ZIP codes can I add?`, a: `You can add up to 50 ZIP codes in one job. The tool runs one search per ZIP and merges the results into one list without duplicates.` },
    ],
  },

  'interior-designer-leads': {
    heading: 'Finding interior designer leads for suppliers and service providers',
    paras: [
      `Interior designers and design studios are influencers in the buying process: they choose furniture, lighting, fabrics, tiles and finishes for clients. For suppliers, a good interior designer leads list is a direct route to specifiers who buy repeatedly.`,
      `Studio websites are portfolios with project photos, a services page and a contact form. Open a few before you write, so you can mention a style, project or location. The export gives you the website, phone and any public email, which makes personalised outreach quick.`,
      `Designers value reliability, trade pricing, samples and fast lead times. Offer an easy way to see your products, such as a digital catalog, sample kit or showroom visit. Avoid generic mass emails; one personalised line makes a big difference.`,
    ],
    uses: [
      { t: 'Furniture and lighting brands', d: 'Offer trade accounts, samples and showroom invitations to studios in your region.' },
      { t: 'Materials and finishes suppliers', d: 'Reach designers who specify tile, stone, wallpaper or fabrics and want reliable supply.' },
      { t: 'Software and visualization vendors', d: 'Introduce rendering, mood-board and project-management tools to growing studios.' },
    ],
    tips: [
      `Mention a specific project or style from their portfolio.`,
      `Send a digital catalog link rather than large attachments.`,
      `Offer samples or a trade discount for first orders.`,
      `Invite them to a local showroom or event.`,
    ],
    faqs: [
      { q: `How do I find interior designers in a specific city?`, a: `Choose the country and town, or add ZIP codes, and run the search. Export the studios to Excel with website, phone and email where available.` },
      { q: `Can I include home stagers and decorators?`, a: `Yes. Change the keyword to home stager or interior decorator and run an additional search, then combine the exports.` },
      { q: `Why do designers rarely list direct emails?`, a: `Many prefer enquiries through a form. The export still gives you the website and phone, and includes the email when it is publicly shown.` },
      { q: `Can suppliers outside my city be excluded?`, a: `Yes. Limit your search to the towns or ZIP codes you serve, and filter the Excel file by location if needed.` },
    ],
  },

  'car-dealership-leads': {
    heading: 'How to build a car dealership leads list',
    paras: [
      `Car dealerships are among the biggest local advertisers, which makes them attractive B2B prospects for software, marketing and service vendors. Start by deciding whether you want franchised new-car dealers, independent used-car lots, or both.`,
      `Dealer websites list inventory, departments and phone numbers, and many have contact forms for sales and service. The export includes the website, phone and any public email, so you can look at inventory and department structure before reaching out.`,
      `Think about who buys what. Marketing and CRM tools usually go to the general manager or digital lead, parts and equipment go to the service manager, and financing or warranty offers go to the finance manager. Matching the message to the right role improves your reply rate.`,
    ],
    uses: [
      { t: 'CRM and inventory software', d: 'Offer lead-management, inventory syndication and follow-up tools to dealers who still rely on spreadsheets.' },
      { t: 'Automotive marketing agencies', d: 'Pitch video, social and local search campaigns to dealers in the cities you cover.' },
      { t: 'Accessory and service providers', d: 'Sell detailing, accessories, reconditioning and warranty products to dealers and used-car lots.' },
    ],
    tips: [
      `Address the right department head, not a general inbox.`,
      `Mention inventory size or a promotion from the dealer website.`,
      `Use calls for service and parts offers.`,
      `Offer a short demo or a small pilot to reduce risk.`,
    ],
    faqs: [
      { q: `How do I find car dealers near a ZIP code?`, a: `Enter ZIP codes in the batch field and the tool runs one search per ZIP, then merges the dealership results into a single list.` },
      { q: `Can I target used car lots only?`, a: `Yes. Change the keyword to used car dealer or pre-owned vehicles and run a new search.` },
      { q: `Do I get dealership group information?`, a: `The export lists each dealership separately with its website. Group ownership is usually shown on the site, so you can spot sister dealerships.` },
      { q: `Can I use the list for auto finance or insurance leads?`, a: `Yes, many finance and insurance providers contact dealerships to build partnerships. Follow local rules for business outreach.` },
    ],
  },

  'car-wash-leads': {
    heading: 'Finding car wash and detailing business leads',
    paras: [
      `The car care sector includes tunnel car washes, self-service bays, mobile detailers and premium detailing studios. Each segment buys different products, so decide whether you are selling chemicals, equipment, software or marketing before you build your car wash leads list.`,
      `Websites for car washes show services, prices and locations, while detailing studios often highlight before-and-after photos and packages. The export includes the website, phone and any public email, so you can view each business before you contact it and tailor your offer.`,
      `Operators care about throughput, chemical costs, uptime and repeat revenue from memberships. Offer something that improves one of these points, such as lower chemical cost, faster service, subscription tools or more local customers.`,
    ],
    uses: [
      { t: 'Chemical and equipment suppliers', d: 'Offer cleaning products, polishers, pumps and tunnel equipment to operators in your delivery area.' },
      { t: 'Membership and POS software', d: 'Introduce subscription, license-plate and payment tools to car washes that want recurring revenue.' },
      { t: 'Local marketing providers', d: 'Offer Google Business Profile management, review requests and local ads.' },
    ],
    tips: [
      `Specify whether you serve detailers, tunnels or self-service sites.`,
      `Offer a sample, demo or trial order.`,
      `Mention a specific service or package shown on their site.`,
      `Follow up by phone, since managers are often on site.`,
    ],
    faqs: [
      { q: `How do I find car washes near me for B2B sales?`, a: `Select the country, add the town or ZIP codes and run the car wash search. Export the leads to Excel for outreach.` },
      { q: `Can I find mobile detailers?`, a: `Yes. Change the keyword to mobile car detailing or auto detailing and run a new search.` },
      { q: `Does the list show opening hours?`, a: `The export focuses on name, website, phone and email. Opening hours and services are on each business website.` },
      { q: `How can I segment my car wash list?`, a: `Export to Excel and sort by city or by whether a phone or email was found. Use separate searches for tunnels, self-service and detailing.` },
    ],
  },

  'marketing-agency-leads': {
    heading: 'How to find marketing agency leads for your B2B offer',
    paras: [
      `Marketing, SEO, design and advertising agencies are repeat buyers of tools, freelancers and white-label services. If you sell to agencies, a targeted marketing agency leads list saves hours of manual research and helps you reach decision makers by location.`,
      `Agency websites list services, case studies and team members, which makes personalisation straightforward. The export gives you the website, phone and any public email so you can check what each agency sells before you propose a partnership.`,
      `Agency owners get many cold emails, so be specific and short. Mention a service line or client type, explain how you help them deliver more or save time, and suggest a simple next step such as a short call or a sample deliverable.`,
    ],
    uses: [
      { t: 'White-label service providers', d: 'Offer SEO, web design, content or development capacity to agencies that want to grow without hiring.' },
      { t: 'SaaS tools for agencies', d: 'Introduce reporting, project-management, CRM or automation tools to agency teams.' },
      { t: 'Recruitment and freelance platforms', d: 'Connect agencies with freelancers and specialists for peak workloads.' },
    ],
    tips: [
      `Reference a case study or service from the agency website.`,
      `Lead with the benefit, such as saved hours or higher margin.`,
      `Offer a sample deliverable or a free trial.`,
      `Follow up once after a few days; do not send long sequences.`,
    ],
    faqs: [
      { q: `How do I get a list of digital marketing agencies?`, a: `Choose the country and optionally a town or ZIP codes, then run the digital marketing agency search and export to Excel.` },
      { q: `Can I target SEO or web design agencies separately?`, a: `Yes. Edit the keyword to SEO agency, web design agency, PPC agency or social media agency and run separate searches.` },
      { q: `Do agencies show email addresses publicly?`, a: `Many do, often as a general contact address. The export includes public emails along with the website and phone number.` },
      { q: `Can I use the list for partnership outreach?`, a: `Yes. Agencies are common targets for white-label, reseller and referral partnerships. Check local rules for B2B outreach.` },
    ],
  },

  'it-services-leads': {
    heading: 'A guide to finding IT services and web developer leads',
    paras: [
      `IT service providers include managed service providers, break-fix support firms, web developers and software houses. A good IT services leads list starts with a clear choice of segment, since each one buys different tools and has a different sales cycle.`,
      `Company websites usually list services, supported technologies and certifications, so you can quickly see whether a provider fits your product. The export includes the website, phone and any public email, which lets you personalise outreach and prioritise the best-fit companies.`,
      `IT businesses are used to evaluating vendors, so be direct and technical where it helps. Share pricing, partner terms or a demo link early, and focus on margin, support and ease of deployment.`,
    ],
    uses: [
      { t: 'Security and backup vendors', d: 'Recruit MSPs and IT consultants as resellers or channel partners for security, backup and monitoring tools.' },
      { t: 'Hardware and cloud resellers', d: 'Offer partner programs, pricing and support to IT companies that supply clients with devices and cloud services.' },
      { t: 'Recruitment and outsourcing firms', d: 'Connect IT companies with developers, engineers and support staff when projects grow.' },
    ],
    tips: [
      `Mention the technologies or services listed on their site.`,
      `Share partner terms and margins clearly.`,
      `Offer a short demo or trial account.`,
      `Target decision makers such as owners or service managers.`,
    ],
    faqs: [
      { q: `How can I find managed service providers (MSPs) in my area?`, a: `Pick the country, add a town or ZIP codes, and run the search with the keyword managed service provider. Export the list to Excel.` },
      { q: `Can I find web developers and app development companies?`, a: `Yes. Change the keyword to web developer, app development company or software development company and run another search.` },
      { q: `Is the IT services list useful for partner recruitment?`, a: `Yes. Software and hardware vendors use location-based lists to recruit resellers, referral partners and channel partners.` },
      { q: `How do I avoid duplicates across searches?`, a: `Each job merges duplicate businesses. When combining multiple exports, remove duplicate websites in Excel before you import into your CRM.` },
    ],
  },

  'mortgage-broker-leads': {
    heading: 'Building a mortgage broker and financial advisor lead list',
    paras: [
      `Mortgage brokers, financial planners and advisory firms are professional service businesses that rely on referrals, local reputation and trust. A targeted mortgage broker leads list helps software vendors, marketers and referral partners reach them without buying a stale database.`,
      `Their websites typically show services, credentials, a contact form and a phone number, with email less common. The export includes the website, phone and any public email, so you can review each firm and personalise your message.`,
      `Because these firms operate in regulated markets, keep outreach professional and factual. Focus on topics such as client communication, document handling, referral partnerships and website performance, and avoid anything that sounds like financial advice.`,
    ],
    uses: [
      { t: 'CRM and workflow vendors', d: 'Offer client-management, e-signature and document tools to brokers who handle many applications.' },
      { t: 'Referral partners', d: 'Real estate agents, accountants and lawyers can find brokers to partner with for mutual referrals.' },
      { t: 'Compliant marketing agencies', d: 'Pitch local SEO, content and lead generation designed for regulated financial services.' },
    ],
    tips: [
      `Be concise, professional and specific about your offer.`,
      `Mention a service, credential or area they highlight on their website.`,
      `Check local rules for contacting financial professionals.`,
      `Offer a short call or a case study as the next step.`,
    ],
    faqs: [
      { q: `How do I find mortgage brokers in a specific city?`, a: `Choose the country and town or add ZIP codes, run the mortgage broker search and export the leads to Excel.` },
      { q: `Can I find independent financial advisors instead?`, a: `Yes. Change the keyword to financial advisor, financial planner or wealth management and run another search.` },
      { q: `Are there extra rules for financial services outreach?`, a: `Financial services can have stricter marketing and consent rules in some countries. Review local regulations before you contact firms.` },
      { q: `What data do I get for each firm?`, a: `Business name and website, plus phone number and email address when they are publicly listed. Everything is downloadable as an Excel file.` },
    ],
  },

  'tutoring-center-leads': {
    heading: 'How to find tutoring center, coaching and school leads',
    paras: [
      `Education businesses include small tutoring centers, exam-prep coaching institutes, language schools, private schools and after-school programs. Because their needs differ, decide whether you sell to small owner-run centers or to larger institutions with formal purchasing.`,
      `Tutoring and coaching websites list courses, locations, results and contact details, and many also publish enquiry forms and phone numbers. The export gives you the website, phone and any public email, so you can see each center's subjects and tailor your message.`,
      `The education calendar drives buying: admissions seasons, new terms and exam periods are the best moments to reach out. Offer something that saves time or helps enrol more students, such as learning platforms, fee-collection tools, content or local advertising.`,
    ],
    uses: [
      { t: 'EdTech and software vendors', d: 'Offer learning platforms, scheduling and fee-management software to centers that still rely on manual processes.' },
      { t: 'Content and supply providers', d: 'Sell books, worksheets, furniture and classroom supplies to tutoring centers and private schools.' },
      { t: 'Admissions marketing agencies', d: 'Pitch local ads, SEO and parent-communication tools to institutions that want more enrolments.' },
    ],
    tips: [
      `Mention a course or subject from their website.`,
      `Reach out before admissions or exam seasons.`,
      `Offer a demo or free trial for a term.`,
      `Address the director or owner, not a general inbox.`,
    ],
    faqs: [
      { q: `How can I find tutoring centers near me?`, a: `Select the country, add the town or ZIP codes and run the tutoring center search. Export the list to Excel when it finishes.` },
      { q: `Can I target language schools or exam coaching only?`, a: `Yes. Change the keyword to language school, IELTS coaching, SAT prep or exam coaching and run a new search.` },
      { q: `Does the list include private schools?`, a: `Private schools can appear when you use keywords like private school or international school. Run a separate search for each type.` },
      { q: `Do I get principal or owner names?`, a: `The export focuses on business name, website, phone and email. Names are normally on the website, which is included in each row.` },
    ],
  },

  'daycare-leads': {
    heading: 'Finding daycare, preschool and childcare center leads',
    paras: [
      `Childcare centers include daycares, nurseries, preschools, Montessori schools and after-school clubs. They are community businesses that depend on local reputation, so a daycare leads list built by town or ZIP code lets you focus on the neighbourhoods where you operate.`,
      `Daycare websites usually describe programs, ages, opening hours and enrolment contact details, with a phone number and often a form. The export gives you the website, phone and any public email so you can check the program and write a relevant message.`,
      `Directors have limited time, so keep outreach short and practical. Offer help with enrolment, paperwork, parent communication, supplies or insurance, and avoid statements about child care quality or safety claims.`,
    ],
    uses: [
      { t: 'Curriculum and supply providers', d: 'Sell learning materials, toys and classroom furniture to centers in your delivery area.' },
      { t: 'Childcare software vendors', d: 'Offer billing, attendance and parent-app tools to daycares that still use paper and spreadsheets.' },
      { t: 'Insurance and services providers', d: 'Reach centers about insurance, catering, cleaning and compliance support.' },
    ],
    tips: [
      `Mention the age group or program listed on their website.`,
      `Keep messages brief and respectful of the director's time.`,
      `Offer a sample pack or free trial.`,
      `Avoid claims about child care quality or safety.`,
    ],
    faqs: [
      { q: `How do I find daycares in a specific area?`, a: `Choose the country, add the town or ZIP codes and run the daycare search. Export the leads to Excel.` },
      { q: `Can I find Montessori or preschool programs instead?`, a: `Yes. Change the keyword to Montessori school, preschool or nursery and run a new search.` },
      { q: `Do daycare websites list email addresses?`, a: `Often they use an enquiry form, but some list an email. The export includes any public email along with the website and phone.` },
      { q: `Is it OK to contact childcare centers from a list?`, a: `They are businesses and their contact details are public, but you should still follow local B2B outreach rules and honour opt-out requests.` },
    ],
  },

  'hotel-leads': {
    heading: 'How to build a hotel and guesthouse lead list',
    paras: [
      `Hotels, guesthouses, hostels and bed-and-breakfasts range from large branded properties to family-run stays. For most B2B campaigns, independent properties are the best targets because the owner or manager makes the buying decisions directly.`,
      `Hotel websites show rooms, photos, booking links and contact pages, usually with a phone number and sometimes a reservations or general email. The export includes the website, phone and any public email, so you can check the property type and choose the right message.`,
      `Seasonality matters. Contact properties a few months before peak season with offers on supplies, software and marketing, and again after the season when owners review costs. Short, practical outreach about direct bookings, guest experience or supplies works best.`,
    ],
    uses: [
      { t: 'Hospitality software vendors', d: 'Introduce property-management, channel-manager and booking-engine tools to independent hotels.' },
      { t: 'Linen, amenity and furniture suppliers', d: 'Reach hotels and guesthouses that buy bedding, toiletries and room furniture regularly.' },
      { t: 'Marketing and revenue agencies', d: 'Offer direct-booking websites, local SEO and reputation management to properties that want to reduce OTA commissions.' },
    ],
    tips: [
      `Mention the property's town or a feature from its website.`,
      `Reach out before peak season.`,
      `Offer samples for supplies or a demo for software.`,
      `Target owners or general managers for independent properties.`,
    ],
    faqs: [
      { q: `How do I find hotels in a specific city or country?`, a: `Select the country, add the town or ZIP codes and run the hotel search. Export the list to Excel when it completes.` },
      { q: `Can I find guesthouses, hostels or B&Bs?`, a: `Yes. Change the keyword to guest house, hostel or bed and breakfast and run a new search.` },
      { q: `Do I get reservation emails?`, a: `The export includes any public email on the website. Reservation or manager emails are often on the contact page of the hotel site.` },
      { q: `Can I filter out large chains?`, a: `After exporting to Excel, remove well-known brand websites to keep only independent hotels and guesthouses.` },
    ],
  },

  'travel-agency-leads': {
    heading: 'Finding travel agency and tour operator leads',
    paras: [
      `Travel agencies and tour operators range from small local agents to specialist firms for honeymoons, pilgrimages, corporate travel or adventure tours. A focused travel agency leads list helps suppliers, software vendors and marketers reach the right segment.`,
      `Agency websites list destinations, packages and contact details, and many also show a phone number and enquiry form. The export gives you the website, phone and any public email, so you can see what each agency sells before you write to it.`,
      `Suppliers can offer partner rates and commissions; software vendors can offer quoting, itinerary and payment tools; marketers can offer local SEO and social campaigns. Reach out ahead of peak travel seasons, when agencies plan promotions and supplier agreements.`,
    ],
    uses: [
      { t: 'Hotels and tour suppliers', d: 'Contact agencies with partner rates, commission details and familiarisation trips.' },
      { t: 'Booking and CRM software', d: 'Offer quoting, itinerary and payment tools to agencies that still rely on email and spreadsheets.' },
      { t: 'Marketing and payment providers', d: 'Offer travel SEO, social media campaigns and payment processing for deposits and instalments.' },
    ],
    tips: [
      `Mention a destination or package type from their site.`,
      `Reach out before peak travel seasons.`,
      `Offer clear commission or partner terms.`,
      `Follow up by phone, since many agents prefer calls.`,
    ],
    faqs: [
      { q: `How can I find travel agencies in a specific country or city?`, a: `Choose the country, add a town or ZIP codes and run the travel agency search. Export the leads to Excel.` },
      { q: `Can I find tour operators or visa consultants?`, a: `Yes. Change the keyword to tour operator, holiday packages or visa consultant and run a new search.` },
      { q: `Is the list useful for tourism boards and hotels?`, a: `Yes. Tourism boards, hotels and tour suppliers use agency lists to build distribution partnerships.` },
      { q: `Can I combine several cities in one export?`, a: `Yes. Use ZIP code batches or run separate searches and merge the Excel files, removing duplicate websites.` },
    ],
  },

  'florist-leads': {
    heading: 'A guide to finding florist and bakery leads',
    paras: [
      `Florists, flower shops, bakeries and cake studios are small, owner-run businesses with strong seasonal peaks. If you supply flowers, packaging, equipment or services, a florist leads list built by city gives you a direct line to the people who place the orders.`,
      `Their websites usually show products, delivery areas and order forms, with a phone number and sometimes an email. The export includes the website, phone and any public email, so you can check each shop's style and size before you contact it.`,
      `Time your outreach before the big dates: Valentine's Day, Mother's Day, wedding season and year-end holidays. Offer reliable supply, quick delivery, easy online ordering or help with local promotion, and keep your message short and friendly.`,
    ],
    uses: [
      { t: 'Wholesalers and packaging suppliers', d: 'Offer fresh stock, vases, ribbons and boxes to flower shops and gift businesses in your delivery area.' },
      { t: 'Bakery equipment and ingredient suppliers', d: 'Reach bakeries and cake studios that buy ovens, mixers, display cases and ingredients.' },
      { t: 'Ordering and delivery platforms', d: 'Offer online ordering, delivery coordination and payment tools to small shops.' },
    ],
    tips: [
      `Reach out several weeks before peak dates.`,
      `Mention a product or style from the shop website.`,
      `Offer a sample order or trial delivery.`,
      `Use phone calls, as many shop owners prefer them to email.`,
    ],
    faqs: [
      { q: `How do I find florists in my city?`, a: `Select the country, add the town or ZIP codes and run the florist search. Export the list to Excel when it finishes.` },
      { q: `Can I find bakeries and cake shops?`, a: `Yes. Change the keyword to bakery, cake shop or patisserie and run another search for that segment.` },
      { q: `Do flower shops share their email addresses?`, a: `Some do. The export includes public emails along with the website and phone number, so you can call when no email is listed.` },
      { q: `What is the best time to contact florists?`, a: `Several weeks before Valentine's Day, Mother's Day and the main wedding months, when owners place wholesale orders and plan their displays.` },
    ],
  },
};

export function getIndustryGuide(industry) {
  return INDUSTRY_GUIDES[industry.slug] || null;
}