// Bengali + English natural language voice-to-ledger parser

export const CATEGORIES = [
  { key: 'sales', label: 'বিক্রি / আয়' },
  { key: 'groceries', label: 'বাজার / কেনাকাটা' },
  { key: 'food', label: 'খাবার' },
  { key: 'transport', label: 'যাতায়াত / ভাড়া' },
  { key: 'bills', label: 'বিল / বিদ্যুৎ' },
  { key: 'salary', label: 'বেতন / মজুরি' },
  { key: 'loan', label: 'ধার / লেনদেন' },
  { key: 'business', label: 'ব্যবসা' },
  { key: 'other', label: 'অন্যান্য' }
];

const BN_DIGITS = {
  '০': '0', '১': '1', '২': '2', '৩': '3', '৪': '4',
  '৫': '5', '৬': '6', '৭': '7', '৮': '8', '৯': '9'
};

const WORD_UNITS = {
  'শূন্য': 0, 'এক': 1, 'একটি': 1, 'একটা': 1, 'একা': 1,
  'দুই': 2, 'দু': 2, 'দুটো': 2, 'দুটি': 2,
  'তিন': 3, 'তিনটে': 3, 'চার': 4, 'পাঁচ': 5, 'পাচ': 5,
  'ছয়': 6, 'ছয়': 6, 'ছ': 6, 'সাত': 7, 'আট': 8, 'নয়': 9, 'নয়': 9,
  'দশ': 10, 'এগারো': 11, 'এগার': 11, 'বারো': 12, 'বার': 12,
  'তেরো': 13, 'তের': 13, 'চৌদ্দ': 14, 'পনেরো': 15, 'পনের': 15,
  'ষোলো': 16, 'ষোল': 16, 'সতেরো': 17, 'সতের': 17,
  'আঠারো': 18, 'আঠার': 18, 'উনিশ': 19, 'বিশ': 20, 'কুড়ি': 20, 'কুড়ি': 20,
  'একুশ': 21, 'বাইশ': 22, 'তেইশ': 23, 'চব্বিশ': 24, 'পঁচিশ': 25, 'পচিশ': 25,
  'ছাব্বিশ': 26, 'সাতাশ': 27, 'আটাশ': 28, 'ঊনত্রিশ': 29, 'উনত্রিশ': 29,
  'ত্রিশ': 30, 'তিরিশ': 30, 'পঁয়ত্রিশ': 35, 'পয়ত্রিশ': 35,
  'চল্লিশ': 40, 'পঁয়তাল্লিশ': 45, 'পঞ্চাশ': 50, 'পঞ্চাশটা': 50,
  'পঞ্চান্ন': 55, 'ষাট': 60, 'পঁয়ষট্টি': 65, 'সত্তর': 70, 'পঁচাত্তর': 75,
  'আশি': 80, 'পঁচাশি': 85, 'নব্বই': 90, 'পঁচানব্বই': 95,
  'one': 1, 'two': 2, 'three': 3, 'four': 4, 'five': 5,
  'six': 6, 'seven': 7, 'eight': 8, 'nine': 9, 'ten': 10,
  'twenty': 20, 'thirty': 30, 'forty': 40, 'fifty': 50,
  'sixty': 60, 'seventy': 70, 'eighty': 80, 'ninety': 90
};

const MULTIPLIERS = {
  'শ': 100, 'শো': 100, 'শত': 100, 'hundred': 100,
  'হাজার': 1000, 'thousand': 1000,
  'লাখ': 100000, 'লক্ষ': 100000, 'lakh': 100000, 'lac': 100000,
  'কোটি': 10000000, 'crore': 10000000
};

const CREDIT_KEYWORDS = [
  'পেলাম', 'পেয়েছি', 'পেয়েছি', 'পেলুম', 'পাইছি', 'পেয়েছেন',
  'দিল', 'দিয়েছে', 'দিয়েছে', 'দিলেন', 'জমা', 'আয়', 'আয়',
  'বিক্রি', 'বিক্রয়', 'বিক্রয়', 'সেল', 'আদয়', 'আদায়', 'আদায়',
  'ফেরত পেলাম', 'বাকি আদায়', 'বাকি পেলাম', 'আসলো', 'আসল', 'এলো',
  'উপার্জন', 'লাভ', 'পাওনা পেলাম', 'বেতন পেলাম', 'ভাড়া পেলাম', 'ভাড়া পেলাম',
  'received', 'got', 'income', 'earned', 'sale', 'sales', 'sold',
  'credit', 'deposit', 'collected', 'refund', 'salary received'
];

const DEBIT_KEYWORDS = [
  'দিলাম', 'দিয়েছি', 'দিয়েছি', 'দিলুম', 'দিয়েছিলাম', 'খরচ', 'ব্যয়', 'ব্যয়',
  'কিনলাম', 'কিনেছি', 'কেনা', 'কেনাকাটা', 'ভাড়া', 'ভাড়া', 'বিল',
  'ধার দিলাম', 'বাকি দিলাম', 'পরিশোধ', 'পেমেন্ট', 'পাঠালাম', 'পাঠিয়েছি',
  'কাটল', 'গেল', 'লাগল', 'লাগলো', 'দিতে হলো', 'বেতন দিলাম', 'মজুরি দিলাম',
  'paid', 'spent', 'bought', 'purchase', 'purchased', 'expense', 'expenses',
  'debit', 'sent', 'gave', 'bill', 'rent', 'fee', 'transfer'
];

const CATEGORY_RULES = [
  { key: 'sales', words: ['বিক্রি', 'বিক্রয়', 'বিক্রয়', 'সেল', 'দোকানে বিক্রি', 'sale', 'sales', 'sold', 'customer', 'কাস্টমার'] },
  { key: 'groceries', words: ['বাজার', 'সবজি', 'চাল', 'ডাল', 'তেল', 'মাছ', 'মাংস', 'দুধ', 'মুদি', 'ফল', 'grocery', 'groceries', 'market', 'rice', 'vegetable'] },
  { key: 'food', words: ['খাবার', 'চা', 'কফি', 'নাস্তা', 'জলখাবার', 'দুপুরের', 'রাতের', 'হোটেল', 'রেস্টুরেন্ট', 'বিরিয়ানি', 'টিফিন', 'food', 'tea', 'coffee', 'lunch', 'dinner', 'breakfast', 'snack'] },
  { key: 'transport', words: ['ভাড়া', 'ভাড়া', 'বাস', 'ট্রেন', 'অটো', 'টোটো', 'রিকশা', 'উবার', 'ওলা', 'ট্যাক্সি', 'পেট্রোল', 'ডিজেল', 'তেল ভরা', 'টিকিট', 'bus', 'train', 'auto', 'cab', 'uber', 'taxi', 'petrol', 'fuel', 'rickshaw', 'transport', 'fare'] },
  { key: 'bills', words: ['বিল', 'বিদ্যুৎ', 'কারেন্ট', 'ইলেকট্রিক', 'রিচার্জ', 'মোবাইল', 'ইন্টারনেট', 'ওয়াইফাই', 'গ্যাস', 'জল', 'পানি', 'ডিশ', 'bill', 'electricity', 'recharge', 'internet', 'wifi', 'gas', 'water', 'phone'] },
  { key: 'salary', words: ['বেতন', 'মজুরি', 'মাইনে', 'স্টাফ', 'শ্রমিক', 'কাজের লোক', 'salary', 'wage', 'wages', 'staff', 'worker', 'bonus'] },
  { key: 'loan', words: ['ধার', 'বাকি', 'লোন', 'কিস্তি', 'ফেরত', 'পাওনা', 'দেনা', 'আদায়', 'আদায়', 'loan', 'emi', 'due', 'borrow', 'lend', 'advance', 'অ্যাডভান্স'] },
  { key: 'business', words: ['মাল', 'স্টক', 'পাইকারি', 'সাপ্লায়ার', 'গোডাউন', 'প্যাকিং', 'কুরিয়ার', 'দোকান', 'ব্যবসা', 'stock', 'wholesale', 'supplier', 'business', 'shop'] }
];

const IGNORE_PARTY_WORDS = new Set([
  'আজ', 'আজকে', 'গতকাল', 'কালকে', 'কাল', 'পরশু', 'টাকা', 'রুপি', 'রুপী', 'টাকার',
  'দোকানে', 'বাজারে', 'বাড়িতে', 'বাড়িতে', 'অফিসে', 'হাতে', 'নগদ', 'বিকাশে', 'ফোনপে',
  'গুগলপে', 'ব্যাংকে', 'ব্যাংক', 'অনলাইন', 'ক্যাশ', 'মোট', 'আবার', 'একটা', 'থেকে',
  'কাছ', 'কাছে', 'দিয়ে', 'দিয়ে', 'জন্য', 'খরচ', 'জমা', 'বিক্রি', 'হিসাব', 'বিল',
  'today', 'yesterday', 'cash', 'upi', 'bank', 'online', 'rs', 'inr', 'bdt', 'rupees',
  'taka', 'from', 'to', 'for', 'the', 'a', 'an', 'paid', 'received', 'spent', 'bought'
]);

export function bnToEnDigits(str) {
  return String(str || '').replace(/[০-৯]/g, (d) => BN_DIGITS[d] || d);
}

export function enToBnDigits(val) {
  const map = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];
  return String(val ?? '').replace(/\d/g, (d) => map[Number(d)]);
}

export function formatIsoDate(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function extractDate(text) {
  const lower = text.toLowerCase();
  const d = new Date();
  if (lower.includes('পরশু') || lower.includes('day before yesterday')) {
    d.setDate(d.getDate() - 2);
  } else if (lower.includes('গতকাল') || lower.includes('গত কাল') || lower.includes('কালকে') || lower.includes('yesterday')) {
    d.setDate(d.getDate() - 1);
  }
  return formatIsoDate(d);
}

function normalizeSpokenNumbers(raw) {
  let s = bnToEnDigits(raw)
    .replace(/,/g, '')
    .replace(/₹|৳/g, ' ')
    .replace(/\bRs\.?\s*/gi, ' ')
    .replace(/\bINR\s*/gi, ' ')
    .replace(/\bBDT\s*/gi, ' ');

  // Normalize attached Bengali "শ" / "শো" after digits like "৫শ" or "5শো"
  s = s.replace(/(\d+(?:\.\d+)?)\s*(শো|শত|শ)(?=\s|$|[.,।])/g, '$1 শ ');
  s = s.replace(/(\d+(?:\.\d+)?)\s*(হাজার|লাখ|লক্ষ|কোটি|k|K|lakh|lac|thousand)(?=\s|$|[.,।])/gi, '$1 $2 ');

  // Split common compound Bengali words like পাঁচশ -> পাঁচ শ, দুশো -> দুই শ, তিনশো -> তিন শ
  const prefixes = [
    ['পাঁচশো', 'পাঁচ শ'], ['পাচশো', 'পাঁচ শ'], ['পাঁচশ', 'পাঁচ শ'], ['পাচশ', 'পাঁচ শ'],
    ['চারশো', 'চার শ'], ['চারশ', 'চার শ'],
    ['তিনশো', 'তিন শ'], ['তিনশ', 'তিন শ'],
    ['দুশো', 'দুই শ'], ['দুইশো', 'দুই শ'], ['দুশ', 'দুই শ'], ['দুইশ', 'দুই শ'],
    ['একশো', 'এক শ'], ['একশ', 'এক শ'],
    ['ছয়শো', 'ছয় শ'], ['ছয়শো', 'ছয় শ'], ['ছশো', 'ছয় শ'], ['ছয়শ', 'ছয় শ'], ['ছশ', 'ছয় শ'],
    ['সাতশো', 'সাত শ'], ['সাতশ', 'সাত শ'],
    ['আটশো', 'আট শ'], ['আটশ', 'আট শ'],
    ['নয়শো', 'নয় শ'], ['নয়শো', 'নয় শ'], ['নশো', 'নয় শ'], ['নয়শ', 'নয় শ']
  ];
  for (const [k, v] of prefixes) {
    s = s.replaceAll(k, ` ${v} `);
  }
  return s.replace(/\s+/g, ' ').trim();
}

export function extractAmount(raw) {
  const s = normalizeSpokenNumbers(raw);
  const tokens = s.split(/\s+/);

  // First handle special Bengali fractions: দেড় (1.5), আড়াই (2.5), সাড়ে X (X + 0.5), সোয়া X (X + 0.25)
  for (let i = 0; i < tokens.length; i++) {
    const t = tokens[i].replace(/[.,।;:!?]/g, '').toLowerCase();
    const next = (tokens[i + 1] || '').replace(/[.,।;:!?]/g, '').toLowerCase();
    const next2 = (tokens[i + 2] || '').replace(/[.,।;:!?]/g, '').toLowerCase();

    if (t === 'দেড়' || t === 'দেড়') {
      if (MULTIPLIERS[next]) return 1.5 * MULTIPLIERS[next];
      return 150; // commonly "দেড় টাকা" is rare, default 1.5 if টাকা follows
    }
    if (t === 'আড়াই' || t === 'আড়াই') {
      if (MULTIPLIERS[next]) return 2.5 * MULTIPLIERS[next];
      return 250;
    }
    if (t === 'সাড়ে' || t === 'সাড়ে') {
      const baseNum = parseNumericToken(next);
      if (baseNum !== null && MULTIPLIERS[next2]) {
        return (baseNum + 0.5) * MULTIPLIERS[next2];
      }
      if (baseNum === 100 || next === 'শ' || next === 'শো') return 150;
    }
    if (t === 'সোয়া' || t === 'সোয়া') {
      const baseNum = parseNumericToken(next);
      if (baseNum !== null && MULTIPLIERS[next2]) {
        return (baseNum + 0.25) * MULTIPLIERS[next2];
      }
    }
  }

  // Handle direct "k" suffix (e.g. 1.5k)
  const kMatch = s.match(/(\d+(?:\.\d+)?)\s*k\b/i);
  if (kMatch) {
    return Math.round(Number(kMatch[1]) * 1000 * 100) / 100;
  }

  // General sequential numeric/word accumulator
  let best = null;
  let total = 0;
  let current = 0;
  let inNumber = false;

  const commit = () => {
    const val = total + current;
    if (inNumber && val > 0 && (best === null || val > best)) {
      best = val;
    }
    total = 0;
    current = 0;
    inNumber = false;
  };

  for (let i = 0; i < tokens.length; i++) {
    const clean = tokens[i].replace(/[.,।;:!?()]/g, '').toLowerCase();
    if (!clean) continue;

    const numVal = parseNumericToken(clean);
    if (numVal !== null) {
      if (inNumber && current > 0) {
        // Standalone new number if not building a larger multiplier
        if (current < 100 && numVal >= 100) {
          current += numVal;
        } else {
          commit();
          current = numVal;
          inNumber = true;
        }
      } else {
        current += numVal;
        inNumber = true;
      }
      continue;
    }

    if (MULTIPLIERS[clean]) {
      const mult = MULTIPLIERS[clean];
      if (!inNumber) {
        current = 1;
        inNumber = true;
      }
      if (mult === 100) {
        current = (current || 1) * 100;
      } else {
        total += (current || 1) * mult;
        current = 0;
      }
      continue;
    }

    if (inNumber) {
      commit();
    }
  }
  commit();

  if (best === null) return null;
  return Math.round(best * 100) / 100;
}

function parseNumericToken(token) {
  if (/^\d+(?:\.\d+)?$/.test(token)) {
    return Number(token);
  }
  if (Object.prototype.hasOwnProperty.call(WORD_UNITS, token)) {
    return WORD_UNITS[token];
  }
  return null;
}

export function detectType(text) {
  const lower = text.toLowerCase();
  // Check longer phrases first to disambiguate "বাকি আদায়" / "ধার পেলাম" vs "ধার দিলাম"
  const creditPhrases = CREDIT_KEYWORDS.filter((w) => w.includes(' '));
  for (const p of creditPhrases) {
    if (lower.includes(p)) return 'credit';
  }
  const debitPhrases = DEBIT_KEYWORDS.filter((w) => w.includes(' '));
  for (const p of debitPhrases) {
    if (lower.includes(p)) return 'debit';
  }

  let creditScore = 0;
  let debitScore = 0;
  for (const w of CREDIT_KEYWORDS) {
    if (lower.includes(w)) creditScore += 1;
  }
  for (const w of DEBIT_KEYWORDS) {
    if (lower.includes(w)) debitScore += 1;
  }
  if (creditScore > debitScore) return 'credit';
  if (debitScore > creditScore) return 'debit';
  return 'debit';
}

export function detectCategory(text, type) {
  const lower = text.toLowerCase();
  for (const rule of CATEGORY_RULES) {
    if (rule.words.some((w) => lower.includes(w))) {
      return rule.key;
    }
  }
  return type === 'credit' ? 'sales' : 'other';
}

function cleanPartyName(name) {
  const trimmed = name
    .replace(/[.,।;:!?'"()]+/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!trimmed || trimmed.length < 2 || trimmed.length > 40) return '';
  if (IGNORE_PARTY_WORDS.has(trimmed.toLowerCase())) return '';
  if (/^[0-9০-৯]+$/.test(trimmed)) return '';
  return trimmed;
}

export function extractParty(text) {
  // 1. "<name> এর কাছ থেকে" / "<name>ের কাছ থেকে" / "<name>য়ের কাছ থেকে" / "<name>ের থেকে" / "<name>র থেকে"
  const fromBn = text.match(/([\u0980-\u09FFa-zA-Z]+(?:\s+[\u0980-\u09FFa-zA-Z]+)?)(?=\s+(?:কাছ\s+)?থেকে)/);
  if (fromBn) {
    let rawName = fromBn[1].trim().replace(/\s+কাছ$/, '').trim();
    rawName = rawName.replace(/(?:য়ের|য়ের|ের|\s+এর|র)$/, '').trim();
    const candidate = cleanPartyName(rawName);
    if (candidate) return candidate;
  }

  // 2. "<name>কে" / "<name> কে" (dative - paid to)
  const toBn = text.match(/([\u0980-\u09FFa-zA-Z]+(?:\s+(?:ভাই|দা|দিদি|স্যার|কাকা|মামা|চাচা))?)কে(?=\s|$|[.,।])/);
  if (toBn) {
    const candidate = cleanPartyName(toBn[1]);
    if (candidate) return candidate;
  }

  // 3. "<name> এর কাছে"
  const nearBn = text.match(/([\u0980-\u09FFa-zA-Z]+(?:\s+[\u0980-\u09FFa-zA-Z]+)?)(?=\s+কাছে(?:\s|$|[.,।]))/);
  if (nearBn) {
    let rawName = nearBn[1].trim();
    rawName = rawName.replace(/(?:য়ের|য়ের|ের|\s+এর|র)$/, '').trim();
    const candidate = cleanPartyName(rawName);
    if (candidate) return candidate;
  }

  // 4. English "from <Name>" or "to <Name>"
  const fromEn = text.match(/\b(?:from|to)\s+([A-Z][a-zA-Z]+(?:\s+[A-Z][a-zA-Z]+)?)/);
  if (fromEn) {
    const candidate = cleanPartyName(fromEn[1]);
    if (candidate) return candidate;
  }
  const fromEnLower = text.match(/\b(?:from|to)\s+([a-zA-Z]{2,20})\b/i);
  if (fromEnLower) {
    const candidate = cleanPartyName(fromEnLower[1]);
    if (candidate) {
      return candidate.charAt(0).toUpperCase() + candidate.slice(1);
    }
  }

  return '';
}

export function getCategoryLabel(key) {
  return CATEGORIES.find((c) => c.key === key)?.label || 'অন্যান্য';
}

export function parseSingleEntry(sentence, currency = 'INR') {
  const cleaned = String(sentence || '').trim();
  if (!cleaned) return null;

  const amount = extractAmount(cleaned);
  if (!amount || !Number.isFinite(amount) || amount <= 0) {
    return null;
  }

  const type = detectType(cleaned);
  const category = detectCategory(cleaned, type);
  const party = extractParty(cleaned);
  const entryDate = extractDate(cleaned);

  return {
    type,
    amount,
    currency,
    party,
    category,
    description: cleaned.slice(0, 240),
    rawTranscript: cleaned.slice(0, 400),
    entryDate,
    source: 'voice'
  };
}

export function parseUtterance(rawText, currency = 'INR') {
  const text = String(rawText || '').trim();
  if (!text) return [];

  // Split multi-entry speech on newlines, semicolons, "এবং", "আর " when both halves contain numbers
  const parts = text
    .split(/\n+|;|।|\s+(?:এবং|আর|and)\s+/i)
    .map((p) => p.trim())
    .filter(Boolean);

  if (parts.length > 1) {
    const parsed = parts.map((p) => parseSingleEntry(p, currency)).filter(Boolean);
    if (parsed.length > 0) return parsed;
  }

  const single = parseSingleEntry(text, currency);
  return single ? [single] : [];
}
