// Pays (codes ISO 3166-1 alpha-2), avec drapeau et nom dans la langue de l'appli.
const CODES = ('MA DZ TN LY EG MR SN ML CI CM NG GH KE ET ZA SD SO TD NE BF BJ TG GN GA CG CD AO MZ MG TZ UG RW BI ZM ZW BW NA MW ER DJ KM MU SC CV GM GW LR SL ST GQ CF SS LS SZ ' +
  'FR BE CH LU MC ES PT IT DE AT NL GB IE DK SE NO FI IS PL CZ SK HU RO BG GR HR SI RS BA ME MK AL XK MT CY EE LV LT UA BY MD RU TR GE AM AZ ' +
  'SA AE QA KW BH OM YE IQ SY JO LB PS IL IR AF PK IN BD LK NP BT MV CN JP KR KP TW HK MO MN KZ UZ TM KG TJ TH VN KH LA MM MY SG ID PH BN TL ' +
  'US CA MX GT BZ HN SV NI CR PA CU DO HT JM TT BS BB GD LC VC AG DM KN PR CO VE EC PE BO CL AR UY PY BR GY SR AU NZ FJ PG SB VU WS TO KI FM MH PW NR TV AD LI SM VA RE GP MQ GF YT NC PF').split(' ');

export const COUNTRY_CODES: string[] = [...new Set(CODES)];

export const isCountry = (v: unknown): v is string => typeof v === 'string' && /^[A-Z]{2}$/.test(v) && COUNTRY_CODES.includes(v);

// 🇲🇦 : deux lettres « régionales » ; sous Windows, la police Twemoji Country Flags les dessine.
export const flagOf = (code: string) => (isCountry(code) ? String.fromCodePoint(...[...code].map((c) => 0x1f1e6 + c.charCodeAt(0) - 65)) : '');

const names = new Map<string, Intl.DisplayNames | null>();
export function countryName(code: string, lang: string) {
  if (!isCountry(code)) return code;
  if (!names.has(lang)) {
    try { names.set(lang, new Intl.DisplayNames([lang === 'ar' ? 'ar-MA' : lang], { type: 'region' })); } catch { names.set(lang, null); }
  }
  return names.get(lang)?.of(code) ?? code;
}

// Liste triée par nom, le Maroc en premier
export function countryOptions(lang: string) {
  const list = COUNTRY_CODES.map((c) => ({ code: c, name: countryName(c, lang) }));
  list.sort((a, b) => (a.code === 'MA' ? -1 : b.code === 'MA' ? 1 : a.name.localeCompare(b.name, lang)));
  return list;
}

// Un ancien pays écrit à la main (« Maroc », « France »…) retrouvé en code ISO quand c'est possible
export function guessCountry(text: string): string {
  const v = text.trim();
  if (!v) return '';
  if (isCountry(v.toUpperCase())) return v.toUpperCase();
  const norm = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  for (const lang of ['fr', 'en', 'ar']) {
    const hit = COUNTRY_CODES.find((c) => norm(countryName(c, lang)) === norm(v));
    if (hit) return hit;
  }
  return '';
}
