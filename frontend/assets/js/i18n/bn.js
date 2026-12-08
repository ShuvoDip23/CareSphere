/* Bangla strings for the shared chrome and the home page.
 *
 * Bangla only. English is deliberately NOT duplicated here: it stays in the
 * markup as the element's own text, and in the code as the fallback passed to
 * `t`. One copy means the English cannot drift out of sync with the pages it
 * describes, and an untranslated key degrades to English instead of vanishing.
 *
 * Numerals are Bengali (৳১,৫০০, ১২) because Latin digits inside Bangla text
 * read as half-translated.
 */

export const bn = {
  // ---- chrome ----
  "nav.consult": "পরামর্শ",
  "nav.myHealth": "আমার স্বাস্থ্য",
  "nav.emergency": "জরুরি",
  "nav.assistant": "সহায়ক",
  "nav.doctors": "ডাক্তার",
  "nav.appointments": "অ্যাপয়েন্টমেন্ট",
  "nav.prescription": "প্রেসক্রিপশন",
  "nav.medications": "ওষুধ",
  "nav.notifications": "বিজ্ঞপ্তি",
  "nav.bloodDonors": "রক্তদাতা",
  "nav.accommodation": "আবাসন",
  "nav.clinicBeds": "ক্লিনিকের বেড",
  "nav.myBookings": "আমার বুকিং",

  // ---- clinic beds ----
  "home.bedsNew": "নতুন",
  "home.bedsH2": "ক্লিনিকের বেড ও আবাসন",
  "home.bedsBody":
    "রাজশাহীর কোন ক্লিনিকে আপনার তারিখে বেড খালি আছে দেখুন, রাতপ্রতি মোট খরচ তুলনা করুন, বেড বুক করুন এবং বিকাশ, নগদ, রকেট বা ব্যাংকে পেমেন্ট করুন।",
  "home.bedsCta": "বেড খুঁজুন",
  "acc.eyebrow": "রোগীর আবাসন · রাজশাহী",
  "acc.h1": "ক্লিনিকে বেড খুঁজুন",
  "acc.lede":
    "আপনার তারিখে কোন ক্লিনিকে বেড খালি আছে দেখুন, রাতপ্রতি মোট খরচ তুলনা করুন, বেড বুক করুন — তারপর বিকাশ, নগদ, রকেট বা ব্যাংকে পেমেন্ট করুন (ডেমো)।",
  "acc.checkIn": "চেক-ইন",
  "acc.nights": "রাত",
  "acc.beds": "বেড",
  "acc.roomType": "রুমের ধরন",
  "acc.area": "এলাকা",
  "acc.maxPrice": "সর্বোচ্চ ভাড়া / রাত (৳)",
  "acc.search": "খুঁজুন",
  "acc.sort": "সাজান",
  "acc.onlyFree": "শুধু খালি বেড আছে এমন রুম",
  "acc.open24": "২৪ ঘণ্টা খোলা",
  "acc.myH1": "আমার বেড বুকিং",
  "acc.myLede": "ধরে রাখা বেডের মূল্য পরিশোধ করুন, রসিদ প্রিন্ট করুন বা বুকিং বাতিল করুন।",
  "nav.practice": "চেম্বার",
  "nav.admin": "প্রশাসন",
  "nav.signIn": "সাইন ইন",
  "nav.createAccount": "অ্যাকাউন্ট খুলুন",
  "nav.signOut": "সাইন আউট",

  "theme.toLight": "লাইট থিমে বদলান",
  "theme.toDark": "ডার্ক থিমে বদলান",
  "lang.switch": "ভাষা বদলান",

  "footer.tagline":
    "এআই-সহায়ক স্মার্ট স্বাস্থ্যসেবা। সঠিক বিশেষজ্ঞ খুঁজে নিন, নিশ্চিন্তে অ্যাপয়েন্টমেন্ট নিন, আর আপনার স্বাস্থ্যের সব তথ্য এক জায়গায় রাখুন।",
  "footer.disclaimer":
    "কেয়ারস্ফিয়ার কোনো রোগনির্ণয় করে না। জরুরি অবস্থায় স্থানীয় জরুরি সেবায় যোগাযোগ করুন বা নিকটস্থ হাসপাতালের জরুরি বিভাগে যান। এখানে দেখানো ডাক্তারের তথ্য শুধুমাত্র শিক্ষামূলক প্রদর্শনের জন্য।",

  // ---- doctor directory ----
  "doctors.eyebrow":
    "\u09a1\u09be\u0995\u09cd\u09a4\u09be\u09b0 \u09a4\u09be\u09b2\u09bf\u0995\u09be",
  "doctors.h1":
    "\u09b8\u09a0\u09bf\u0995 \u09ac\u09bf\u09b6\u09c7\u09b7\u099c\u09cd\u099e \u0996\u09c1\u0981\u099c\u09c7 \u09a8\u09bf\u09a8",
  "doctors.lede":
    "\u09a8\u09be\u09ae, \u09b9\u09be\u09b8\u09aa\u09be\u09a4\u09be\u09b2 \u09ac\u09be \u098f\u09b2\u09be\u0995\u09be \u09a6\u09bf\u09af\u09bc\u09c7 \u0996\u09c1\u0981\u099c\u09c1\u09a8, \u09a4\u09be\u09b0\u09aa\u09b0 \u09ac\u09bf\u09b6\u09c7\u09b7\u09a4\u09cd\u09ac \u09a6\u09bf\u09af\u09bc\u09c7 \u09a4\u09be\u09b2\u09bf\u0995\u09be \u099b\u09c7\u0981\u0995\u09c7 \u09a8\u09bf\u09a8\u0964",
  "doctors.searchLabel":
    "\u09a1\u09be\u0995\u09cd\u09a4\u09be\u09b0 \u0996\u09c1\u0981\u099c\u09c1\u09a8",
  "doctors.searchPlaceholder":
    "\u09a8\u09be\u09ae, \u09b9\u09be\u09b8\u09aa\u09be\u09a4\u09be\u09b2 \u09ac\u09be \u098f\u09b2\u09be\u0995\u09be \u09a6\u09bf\u09af\u09bc\u09c7 \u0996\u09c1\u0981\u099c\u09c1\u09a8",
  "doctors.specialtyLabel": "\u09ac\u09bf\u09b6\u09c7\u09b7\u09a4\u09cd\u09ac",
  "doctors.allSpecialties": "\u09b8\u09ac \u09ac\u09bf\u09b6\u09c7\u09b7\u09a4\u09cd\u09ac",
  "doctors.sortLabel": "\u09b8\u09be\u099c\u09be\u09a8",
  "doctors.sortRating":
    "\u09b8\u09b0\u09cd\u09ac\u09cb\u099a\u09cd\u099a \u09b0\u09c7\u099f\u09bf\u0982",
  "doctors.sortExperience":
    "\u09b8\u09ac\u099a\u09c7\u09af\u09bc\u09c7 \u0985\u09ad\u09bf\u099c\u09cd\u099e",
  "doctors.sortFeeLow":
    "\u09ab\u09bf: \u0995\u09ae \u09a5\u09c7\u0995\u09c7 \u09ac\u09c7\u09b6\u09bf",
  "doctors.sortFeeHigh":
    "\u09ab\u09bf: \u09ac\u09c7\u09b6\u09bf \u09a5\u09c7\u0995\u09c7 \u0995\u09ae",
  "doctors.sortName": "\u09a8\u09be\u09ae (\u0985\u2013\u09b9)",
  "doctors.loading": "\u09b2\u09cb\u09a1 \u09b9\u099a\u09cd\u099b\u09c7\u2026",
  "doctors.searching": "\u0996\u09cb\u0981\u099c\u09be \u09b9\u099a\u09cd\u099b\u09c7\u2026",
  "doctors.specialistFallback": "\u09ac\u09bf\u09b6\u09c7\u09b7\u099c\u09cd\u099e",
  "doctors.experienceYears":
    "{n} \u09ac\u099b\u09b0\u09c7\u09b0 \u0985\u09ad\u09bf\u099c\u09cd\u099e\u09a4\u09be",
  "doctors.experienceUnlisted":
    "\u0985\u09ad\u09bf\u099c\u09cd\u099e\u09a4\u09be \u0989\u09b2\u09cd\u09b2\u09c7\u0996 \u09a8\u09c7\u0987",
  "doctors.consultation": "\u09aa\u09b0\u09be\u09ae\u09b0\u09cd\u09b6 \u09ab\u09bf",
  "doctors.previous": "\u0986\u0997\u09c7\u09b0",
  "doctors.next": "\u09aa\u09b0\u09c7\u09b0",
  "doctors.pageOf": "\u09aa\u09c3\u09b7\u09cd\u09a0\u09be {page} / {pages}",
  "doctors.emptyTitle":
    "\u0986\u09aa\u09a8\u09be\u09b0 \u0996\u09cb\u0981\u099c\u09be\u09b0 \u09b8\u0999\u09cd\u0997\u09c7 \u09ae\u09c7\u09b2\u09c7 \u098f\u09ae\u09a8 \u09a1\u09be\u0995\u09cd\u09a4\u09be\u09b0 \u09a8\u09c7\u0987",
  "doctors.emptyBody":
    "\u0985\u09a8\u09cd\u09af \u0995\u09cb\u09a8\u09cb \u09ac\u09bf\u09b6\u09c7\u09b7\u09a4\u09cd\u09ac \u09a6\u09c7\u0996\u09c1\u09a8, \u0985\u09a5\u09ac\u09be \u09b8\u09be\u09b0\u09cd\u099a \u09ac\u0995\u09cd\u09b8 \u0996\u09be\u09b2\u09bf \u0995\u09b0\u09c7 \u09b8\u09ac\u09be\u0987\u0995\u09c7 \u09a6\u09c7\u0996\u09c1\u09a8\u0964",
  "doctors.clearFilters":
    "\u09ab\u09bf\u09b2\u09cd\u099f\u09be\u09b0 \u09ae\u09c1\u099b\u09c1\u09a8",
  "doctors.noResults":
    "\u0995\u09bf\u099b\u09c1 \u09aa\u09be\u0993\u09af\u09bc\u09be \u09af\u09be\u09af\u09bc\u09a8\u09bf",
  "doctors.resultOne":
    "\u09e7\u099f\u09bf \u09a1\u09be\u0995\u09cd\u09a4\u09be\u09b0 \u09aa\u09be\u0993\u09af\u09bc\u09be \u0997\u09c7\u099b\u09c7",
  "doctors.resultMany":
    "{n}\u099f\u09bf \u09a1\u09be\u0995\u09cd\u09a4\u09be\u09b0 \u09aa\u09be\u0993\u09af\u09bc\u09be \u0997\u09c7\u099b\u09c7",
  "doctors.errorTitle":
    "\u09a4\u09be\u09b2\u09bf\u0995\u09be \u09b2\u09cb\u09a1 \u0995\u09b0\u09be \u09af\u09be\u09af\u09bc\u09a8\u09bf",
  "doctors.errorBody":
    "\u09b8\u09be\u09b0\u09cd\u09ad\u09be\u09b0 \u099a\u09be\u09b2\u09c1 \u0986\u099b\u09c7 \u0995\u09bf \u09a8\u09be \u09a6\u09c7\u0996\u09c7 \u0986\u09ac\u09be\u09b0 \u099a\u09c7\u09b7\u09cd\u099f\u09be \u0995\u09b0\u09c1\u09a8\u0964",

  // ---- specialty directory ----
  // Keyed by SLUG, not by name: the slug is what the API filters on and it is
  // stable, while the display name is editable. A specialty with no entry here
  // falls back to its stored English name, so adding a seventh breaks nothing.
  "specialty.cardiologist": "হৃদরোগ বিশেষজ্ঞ",
  "specialty.dermatologist": "চর্মরোগ বিশেষজ্ঞ",
  "specialty.ent-specialist": "নাক-কান-গলা বিশেষজ্ঞ",
  "specialty.neurologist": "স্নায়ুরোগ বিশেষজ্ঞ",
  "specialty.orthopedic": "অর্থোপেডিক বিশেষজ্ঞ",
  "specialty.general-physician": "সাধারণ চিকিৎসক",

  // ---- weekdays (mapped, not left to the browser locale) ----
  "day.monday": "সোমবার",
  "day.tuesday": "মঙ্গলবার",
  "day.wednesday": "বুধবার",
  "day.thursday": "বৃহস্পতিবার",
  "day.friday": "শুক্রবার",
  "day.saturday": "শনিবার",
  "day.sunday": "রবিবার",

  // ---- doctor profile ----
  "doctor.breadcrumbDoctors": "ডাক্তার",
  "doctor.breadcrumbProfile": "প্রোফাইল",
  "doctor.notConsulting": "চেম্বার নেই",
  "doctor.reviews": "({n}টি রিভিউ)",
  "doctor.hospital": "হাসপাতাল",
  "doctor.location": "এলাকা",
  "doctor.experience": "অভিজ্ঞতা",
  "doctor.years": "{n} বছর",
  "doctor.notListed": "উল্লেখ নেই",
  "doctor.contact": "যোগাযোগ",
  "doctor.about": "পরিচিতি",
  "doctor.weeklyHours": "সাপ্তাহিক চেম্বারের সময়",
  "doctor.unavailableTitle": "ডাক্তারের প্রোফাইল পাওয়া যাচ্ছে না",
  "doctor.backToDirectory": "তালিকায় ফিরুন",
  "doctor.notFound": "এই প্রোফাইল হয়তো এখনো অনুমোদনের অপেক্ষায়, অথবা আর নেই।",

  // ---- booking panel ----
  "booking.fee": "পরামর্শ ফি",
  "booking.chooseDate": "তারিখ বাছুন",
  "booking.availableTimes": "খালি সময়",
  "booking.pickDate": "খালি সময় দেখতে একটি তারিখ বাছুন।",
  "booking.checking": "খালি আছে কি না দেখা হচ্ছে…",
  "booking.noHours": "এই দিনে চেম্বার নেই।",
  "booking.alreadyBooked": "আগেই বুক হয়ে গেছে",
  "booking.timePassed": "এই সময় পেরিয়ে গেছে",
  "booking.slotsOpen": "{total}টির মধ্যে {open}টি সময় খালি",
  "booking.reason": "কী কারণে দেখাবেন",
  "booking.reasonPlaceholder": "সংক্ষেপে আপনার উপসর্গ লিখুন",
  "booking.reasonHint": "অ্যাপয়েন্টমেন্টের আগে ডাক্তার এটি দেখবেন।",
  "booking.confirm": "বুকিং নিশ্চিত করুন",
  "booking.notice":
    "বুক করার সঙ্গে সঙ্গেই আপনার সময়টি ধরে রাখা হয়। এখনই পেমেন্ট করতে পারেন, অথবা পরে আপনার অ্যাপয়েন্টমেন্ট থেকে — পেমেন্ট সম্পন্ন হলেই বুকিং নিশ্চিত হবে।",
  "booking.chooseTimeFirst": "আগে একটি সময় বাছুন।",
  "booking.booking": "বুক করা হচ্ছে…",
  "booking.booked": "অ্যাপয়েন্টমেন্ট বুক হয়েছে।",
  "booking.opening": "খোলা হচ্ছে…",
  "booking.slotHeld": "সময় ধরে রাখা হয়েছে",
  "booking.withDoctor": "{name}-এর সঙ্গে",
  "booking.yourDoctor": "আপনার ডাক্তার",
  "booking.payNow": "এখনই {fee} পেমেন্ট করুন",
  "booking.payLater": "পরে আমার অ্যাপয়েন্টমেন্ট থেকে পেমেন্ট করুন",
  "booking.viewAppointments": "আমার অ্যাপয়েন্টমেন্ট দেখুন",
  "booking.bookAnother": "অন্য সময় বুক করুন",
  "booking.signInToSee": "খালি সময় দেখতে ও {name}-এর সঙ্গে বুক করতে সাইন ইন করুন।",
  "booking.signInToBook": "বুক করতে সাইন ইন করুন",

  // ---- home page ----
  "home.heroRule": "रাজশাহী হেল্থ নেটওয়ার্ক",
  "home.h1": "সঠিক বিশেষজ্ঞ, অনুমান ছাড়াই।",
  "home.lede":
    "কেয়ারস্ফিয়ারে ডাক্তার খোঁজা, এআই-সহায়ক উপসর্গ পরামর্শ, অ্যাপয়েন্টমেন্ট ও জরুরি সহায়তা — সব এক প্ল্যাটফর্মে। কোথায় যাবেন তা বুঝতে আর সময় নষ্ট হবে না।",
  "home.ctaFind": "ডাক্তার খুঁজুন",
  "home.ctaRegister": "অ্যাকাউন্ট খুলুন",
  "home.trustSpecialties": "বিশেষত্ব",
  "home.trustProfiles": "যাচাই করা প্রোফাইল",
  "home.trustArea": "সেবার এলাকা",
  "home.trustAreaValue": "রাজশাহী",
  "home.trustSpecialtiesValue": "৬",
  "home.trustProfilesValue": "১২",

  "home.ebSpecialty": "বিশেষত্ব অনুযায়ী দেখুন",
  "home.h2Specialty": "যা অনুভব করছেন, তা দিয়েই শুরু করুন",
  "home.ledeSpecialty":
    "প্রতিটি প্রোফাইলে যোগ্যতা, হাসপাতাল, চেম্বারের সময় ও ফি আগেই দেওয়া থাকে, যাতে সিদ্ধান্ত নেওয়ার আগে তুলনা করতে পারেন।",

  "home.ocrNew": "নতুন",
  "home.ocrH2": "প্রেসক্রিপশন OCR",
  "home.ocrBody":
    "ছাপা প্রেসক্রিপশন বা ওষুধের লেবেলের ছবি তুলুন, কয়েক সেকেন্ডেই সম্পাদনাযোগ্য লেখা পান — টাইপ করতে হবে না, আর ছবি আপনার ডিভাইস ছেড়ে কোথাও যায় না।",
  "home.ocrTagPhotos": "ছবি ও স্ক্যান",
  "home.ocrTagLangs": "ইংরেজি ও বাংলা",
  "home.ocrTagPrivate": "ব্যক্তিগত, ব্রাউজারেই",
  "home.ocrCta": "OCR স্ক্যানার খুলুন",

  "home.ebHow": "যেভাবে কাজ করে",
  "home.h2How": "দুশ্চিন্তা থেকে চিকিৎসা, চার ধাপে",
  "home.step1H": "উপসর্গ লিখুন",
  "home.step1P": "সহজ ভাষায় লিখুন। সহায়ক আরও প্রশ্ন করবে এবং কতটা জরুরি তা অনুমান করবে।",
  "home.step2H": "বিশেষত্বের পরামর্শ পান",
  "home.step2P": "আপনি যা বলেছেন, তা যে ধরনের ডাক্তার দেখেন সেদিকে পথ দেখানো হবে।",
  "home.step3H": "তুলনা করে বেছে নিন",
  "home.step3P": "বিশেষত্ব, অভিজ্ঞতা ও ফি দিয়ে ছেঁকে নিন, তারপর পুরো প্রোফাইল পড়ুন।",
  "home.step4H": "বুক করে পেমেন্ট করুন",
  "home.step4P": "সময় নির্ধারণ করে অনলাইনে পেমেন্ট করুন। আপনার সব রেকর্ড অ্যাকাউন্টেই থাকবে।",
};
