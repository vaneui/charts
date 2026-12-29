// Names in letters the width tables leave out, some over 1em wide. A bundled font draws each; others are not promised.
export const arabicNarrowDays = ["ح", "ن", "ث", "ر", "خ", "ج", "س"];
export const persianNarrowDays = ["ی", "د", "س", "چ", "پ", "ج", "ش"];
export const arabicLetters = Array.from("ابتثجحخدذرزسشصضطظعغفقكلمنهوي");
export const persianLetters = Array.from("ابپتثجچحخدذرزژسشصضطظعغفقکگلمنوهی");
export const pashtoLetters = ["ټ", "ځ", "څ", "ډ", "ړ", "ږ", "ښ", "ګ", "ڼ", "ې", "ی", "ئ"];
export const widePairs = ["س", "ش", "ص", "ض"].flatMap((a) => ["س", "ش", "ص", "ض"].map((b) => a + b)).slice(0, 14);
export const hebrewMonths = ["ינו׳", "פבר׳", "מרץ", "אפר׳", "מאי", "יוני", "יולי", "אוג׳", "ספט׳", "אוק׳", "נוב׳", "דצמ׳"];
export const hebrewNarrowDays = ["א׳", "ב׳", "ג׳", "ד׳", "ה׳", "ו׳", "ש׳"];
export const georgianMonths = ["იან", "თებ", "მარ", "აპრ", "მაი", "ივნ", "ივლ", "აგვ", "სექ", "ოქტ", "ნოე", "დეკ"];
export const georgianLetters = Array.from("აბგდევზთიკლმნოპჟრსტუფქღყშჩცძწჭხჯჰ");
export const armenianMonths = ["հնվ", "փտվ", "մրտ", "ապր", "մյս", "հնս", "հլս", "օգս", "սեպ", "հոկ", "նոյ", "դեկ"];
export const polytonicNames = ["Ἥρα", "Ἄρης", "Ἑρμῆς", "Ὅμηρος", "Ὕδρα", "Ἀθηνᾶ", "Ἥβη", "Ὦτος", "Ἣρως", "Ὃς"];
