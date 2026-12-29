// Short names in scripts whose letters the width tables leave out, which a bundled font draws wider
// than the em the axis gave each such letter: DejaVu Sans draws the Arabic س ش ص ض and the Pashto ښ
// over 1.2em wide (their final forms wider still), ف just over an em and the Georgian ლ at 1.06em,
// and all three fonts draw the Greek Extended capitals with breathing marks (Ἥ, Ὅ, Ὕ) wider than an
// em. A short name is where that shows: one or two such letters leave no other letter whose room is
// larger than it draws, and a name of 10 characters or fewer must be shown whole or left out. The
// weekday names are what `Intl.DateTimeFormat(locale, { weekday: "narrow" })` gives in Arabic and
// Persian, drawn on a chart 144px wide (a tile of a dashboard), where all seven show with little to
// spare; the months are its short months in Hebrew, Georgian and Armenian; the letters are what a
// chart of letter frequencies names, and the pairs the widest letters two at a time, the second in
// its final form. Written out, so every machine draws the same names, and no two alike, so each
// label names one category.
//
// The promise is made for the bundled fonts, so every letter here is one a bundled font draws:
// e2e/whole-labels.spec.ts draws each name in them (the `label-scripts` fixtures in
// fixtures/fixtures.tsx), and a letter none of them draws would be drawn there in a font of the
// machine's, which the promise says nothing about. The Pashto ۍ is such a letter (DejaVu Sans has
// ی and ې, not ۍ), so the Pashto letters here end in ئ. src/tests/labels.test.tsx reads the same
// names, checks that a bundled font draws each letter of them, and checks names that hold letters
// none of the fonts draws (ۍ among them) at the em the README promises those.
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
