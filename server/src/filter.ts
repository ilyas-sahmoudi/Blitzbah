// Filtre du chat : gros mots masqués (français, anglais, darija en lettres latines et arabes),
// liens retirés (arnaques), espaces et longueur limités. Utilisé par le chat des amis, des clans et des parties.

// Mots écrits « normalisés » : minuscules, sans accents, chiffres du darija et du leet remplacés (voir norm()).
const LATIN = [
  // français
  'con', 'connard', 'connasse', 'salope', 'salop', 'pute', 'putain', 'merde', 'encule', 'enculer', 'batard',
  'nique', 'niquer', 'ntm', 'fdp', 'pd', 'tg', 'bite', 'couille', 'couilles', 'salaud', 'chienne', 'tapette', 'pede',
  // anglais
  'fuck', 'fucking', 'fucker', 'motherfucker', 'shit', 'bitch', 'asshole', 'bastard', 'dick', 'cunt', 'whore', 'slut',
  'nigger', 'nigga', 'faggot', 'fag', 'wanker',
  // darija (lettres latines)
  'zamel', 'zamal', 'zebi', 'zeb', 'zbi', 'zabi', 'qahba', 'kahba', 'ka7ba', 'qa7ba', 'kahab', 'qhab', 'tqawd', 'tqwad',
  'tqawed', 'nikmok', 'nikomok', 'nik', 'khra', 'khara', 'tbon', 'tabon', 'mnyok', 'manyouk', 'mnayk', 'l7wa',
  'sharmouta', 'charmouta', 'wld l9ahba', 'weld l9ahba', 'ould l9ahba',
];
const ARABIC = ['زامل', 'زب', 'زبي', 'قحبة', 'قحاب', 'نيك', 'نيكمك', 'خرا', 'تقواد', 'شرموطة', 'شرموط', 'منيوك', 'كس', 'طبون', 'ولد القحبة'];
const ARABIC_SET = new Set(ARABIC);
// mot arabe entier, avec ou sans « و », « ال », « يا », « ب », « ل » collés devant (« والقحبة »)
const arabicHit = (w: string) => [w, w.replace(/^و/, ''), w.replace(/^(و?)(ال|يا|ب|ل)/, '')].some((x) => ARABIC_SET.has(x));

// é → e, 0 → o, 3 → e (leet) ; on garde 7 et 9 du darija tels quels (ka7ba, l9ahba)
const LEET: Record<string, string> = { '0': 'o', '1': 'i', '3': 'e', '4': 'a', '5': 's', '@': 'a', '$': 's', '€': 'e' };
function norm(s: string) {
  return s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[0134@$€5]/g, (c) => LEET[c] ?? c)
    .replace(/(.)\1+/g, '$1');              // « puuuute » → « pute » (la liste passe aussi par ici)
}
const LATIN_SET = new Set(LATIN.map(norm));
const LATIN_MULTI = LATIN.filter((w) => w.includes(' ')).map(norm);
// les chiffres du darija (7, 9) font partie des mots
const WORD = /[\p{L}\p{N}@$€]+/gu;

const URL_RE = /(https?:\/\/|www\.)\S+|\b[\w-]+\.(com|net|org|ma|fr|io|gg|xyz|ru|me|ly|co|app|link|site|online|info|biz)\b(\/\S*)?/gi;
// numéros de téléphone (8 chiffres ou plus, avec espaces, points ou tirets) : pas d'échange de numéro dans le chat
const PHONE_RE = /(\+?\d[\d .-]{7,}\d)/g;

const stars = (w: string) => w[0] + '*'.repeat(Math.max(1, [...w].length - 1));

export interface Cleaned { text: string; flagged: boolean }

export function cleanChat(raw: unknown, max = 300): Cleaned {
  let text = String(raw ?? '').replace(/[\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, ' ')
    .replace(/\s+/g, ' ').trim().slice(0, max);
  let flagged = false;
  text = text.replace(URL_RE, () => { flagged = true; return '[lien]'; });
  text = text.replace(PHONE_RE, (m) => { if (m.replace(/\D/g, '').length >= 8) { flagged = true; return '[numéro]'; } return m; });
  // mots latins, un par un
  text = text.replace(WORD, (w) => {
    if (/[\u0600-\u06ff]/.test(w)) {
      if (arabicHit(w)) { flagged = true; return stars(w); }
      return w;
    }
    const n = norm(w);
    if (LATIN_SET.has(n) || (n.length > 3 && /[sx]$/.test(n) && LATIN_SET.has(n.slice(0, -1)))) { flagged = true; return stars(w); }   // pluriels
    return w;
  });
  // expressions de plusieurs mots
  const low = norm(text);
  for (const m of LATIN_MULTI) {
    const i = low.indexOf(m);
    if (i >= 0) { flagged = true; text = text.slice(0, i) + stars(text.slice(i, i + m.length)) + text.slice(i + m.length); }
  }
  for (const a of ARABIC.filter((x) => x.includes(' '))) {
    if (text.includes(a)) { flagged = true; text = text.split(a).join(stars(a)); }
  }
  return { text, flagged };
}
