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

  // ---- home page ----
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
