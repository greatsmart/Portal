// Every country with its currency and phone code. Written out here, because the names built into browsers and
// servers differ slightly, and a page must read the same on both.
const TABLE = `AF Afghanistan AFN 93|AL Albania ALL 355|DZ Algeria DZD 213|AD Andorra EUR 376|AO Angola AOA 244|AG Antigua and Barbuda XCD 1268|AR Argentina ARS 54|AM Armenia AMD 374|AU Australia AUD 61|AT Austria EUR 43|AZ Azerbaijan AZN 994
BS Bahamas BSD 1242|BH Bahrain BHD 973|BD Bangladesh BDT 880|BB Barbados BBD 1246|BY Belarus BYN 375|BE Belgium EUR 32|BZ Belize BZD 501|BJ Benin XOF 229|BT Bhutan BTN 975|BO Bolivia BOB 591|BA Bosnia and Herzegovina BAM 387|BW Botswana BWP 267|BR Brazil BRL 55|BN Brunei BND 673|BG Bulgaria EUR 359|BF Burkina Faso XOF 226|BI Burundi BIF 257
KH Cambodia KHR 855|CM Cameroon XAF 237|CA Canada CAD 1|CV Cape Verde CVE 238|CF Central African Republic XAF 236|TD Chad XAF 235|CL Chile CLP 56|CN China CNY 86|CO Colombia COP 57|KM Comoros KMF 269|CG Congo XAF 242|CR Costa Rica CRC 506|CI Côte d’Ivoire XOF 225|HR Croatia EUR 385|CU Cuba CUP 53|CY Cyprus EUR 357|CZ Czechia CZK 420
CD DR Congo CDF 243|DK Denmark DKK 45|DJ Djibouti DJF 253|DM Dominica XCD 1767|DO Dominican Republic DOP 1809|EC Ecuador USD 593|EG Egypt EGP 20|SV El Salvador USD 503|GQ Equatorial Guinea XAF 240|ER Eritrea ERN 291|EE Estonia EUR 372|SZ Eswatini SZL 268|ET Ethiopia ETB 251
FJ Fiji FJD 679|FI Finland EUR 358|FR France EUR 33|GA Gabon XAF 241|GM Gambia GMD 220|GE Georgia GEL 995|DE Germany EUR 49|GH Ghana GHS 233|GR Greece EUR 30|GD Grenada XCD 1473|GT Guatemala GTQ 502|GN Guinea GNF 224|GW Guinea-Bissau XOF 245|GY Guyana GYD 592|HT Haiti HTG 509|HN Honduras HNL 504|HK Hong Kong HKD 852|HU Hungary HUF 36
IS Iceland ISK 354|IN India INR 91|ID Indonesia IDR 62|IR Iran IRR 98|IQ Iraq IQD 964|IE Ireland EUR 353|IL Israel ILS 972|IT Italy EUR 39|JM Jamaica JMD 1876|JP Japan JPY 81|JO Jordan JOD 962|KZ Kazakhstan KZT 7|KE Kenya KES 254|KI Kiribati AUD 686|XK Kosovo EUR 383|KW Kuwait KWD 965|KG Kyrgyzstan KGS 996
LA Laos LAK 856|LV Latvia EUR 371|LB Lebanon LBP 961|LS Lesotho LSL 266|LR Liberia LRD 231|LY Libya LYD 218|LI Liechtenstein CHF 423|LT Lithuania EUR 370|LU Luxembourg EUR 352|MG Madagascar MGA 261|MW Malawi MWK 265|MY Malaysia MYR 60|MV Maldives MVR 960|ML Mali XOF 223|MT Malta EUR 356|MH Marshall Islands USD 692|MR Mauritania MRU 222|MU Mauritius MUR 230|MX Mexico MXN 52|FM Micronesia USD 691|MD Moldova MDL 373|MC Monaco EUR 377|MN Mongolia MNT 976|ME Montenegro EUR 382|MA Morocco MAD 212|MZ Mozambique MZN 258|MM Myanmar MMK 95
NA Namibia NAD 264|NR Nauru AUD 674|NP Nepal NPR 977|NL Netherlands EUR 31|NZ New Zealand NZD 64|NI Nicaragua NIO 505|NE Niger XOF 227|NG Nigeria NGN 234|KP North Korea KPW 850|MK North Macedonia MKD 389|NO Norway NOK 47|OM Oman OMR 968|PK Pakistan PKR 92|PW Palau USD 680|PS Palestine ILS 970|PA Panama USD 507|PG Papua New Guinea PGK 675|PY Paraguay PYG 595|PE Peru PEN 51|PH Philippines PHP 63|PL Poland PLN 48|PT Portugal EUR 351
QA Qatar QAR 974|RO Romania RON 40|RU Russia RUB 7|RW Rwanda RWF 250|KN Saint Kitts and Nevis XCD 1869|LC Saint Lucia XCD 1758|VC Saint Vincent and the Grenadines XCD 1784|WS Samoa WST 685|SM San Marino EUR 378|ST São Tomé and Príncipe STN 239|SA Saudi Arabia SAR 966|SN Senegal XOF 221|RS Serbia RSD 381|SC Seychelles SCR 248|SL Sierra Leone SLE 232|SG Singapore SGD 65|SK Slovakia EUR 421|SI Slovenia EUR 386|SB Solomon Islands SBD 677|SO Somalia SOS 252|ZA South Africa ZAR 27|KR South Korea KRW 82|SS South Sudan SSP 211|ES Spain EUR 34|LK Sri Lanka LKR 94|SD Sudan SDG 249|SR Suriname SRD 597|SE Sweden SEK 46|CH Switzerland CHF 41|SY Syria SYP 963
TW Taiwan TWD 886|TJ Tajikistan TJS 992|TZ Tanzania TZS 255|TH Thailand THB 66|TL Timor-Leste USD 670|TG Togo XOF 228|TO Tonga TOP 676|TT Trinidad and Tobago TTD 1868|TN Tunisia TND 216|TR Türkiye TRY 90|TM Turkmenistan TMT 993|TV Tuvalu AUD 688|UG Uganda UGX 256|UA Ukraine UAH 380|AE United Arab Emirates AED 971|GB United Kingdom GBP 44|US United States USD 1|UY Uruguay UYU 598|UZ Uzbekistan UZS 998|VU Vanuatu VUV 678|VA Vatican City EUR 379|VE Venezuela VES 58|VN Vietnam VND 84|YE Yemen YER 967|ZM Zambia ZMW 260|ZW Zimbabwe USD 263`;

export type Country = { code: string; name: string; currency: string; dial: string };
export const COUNTRIES: Country[] = TABLE.split(/[|\n]/).map((line) => {
  const [, code, name, currency, dial] = line.match(/^(\w\w) (.+) ([A-Z]{3}) (\d+)$/)!;
  return { code, name, currency, dial };
});
const BY_CODE = new Map(COUNTRIES.map((c) => [c.code, c]));
export const CURRENCIES = [...new Set(COUNTRIES.map((c) => c.currency))].sort();

export const isCountry = (value: unknown): value is string => typeof value === 'string' && BY_CODE.has(value);
export const isCurrency = (value: unknown): value is string => typeof value === 'string' && CURRENCIES.includes(value);
export const countryName = (code: string) => BY_CODE.get(code)?.name ?? code;
export const currencyOf = (code: string | null | undefined) => (code ? BY_CODE.get(code)?.currency : undefined);
export const dialOf = (code: string | null | undefined) => (code ? BY_CODE.get(code)?.dial : undefined);

/** Suggestions while typing. Any other city works too. */
export const CITIES: Record<string, string[]> = {
  NG: ['Port Harcourt', 'Lagos', 'Abuja', 'Aba', 'Asaba', 'Benin City', 'Calabar', 'Enugu', 'Ibadan', 'Ilorin', 'Jos', 'Kaduna', 'Kano', 'Onitsha', 'Owerri', 'Uyo', 'Warri', 'Yenagoa'],
  GH: ['Accra', 'Kumasi', 'Takoradi', 'Tamale'], KE: ['Nairobi', 'Mombasa', 'Kisumu', 'Nakuru'], ZA: ['Johannesburg', 'Cape Town', 'Durban', 'Pretoria'],
  CM: ['Douala', 'Yaoundé'], RW: ['Kigali'], UG: ['Kampala'], TZ: ['Dar es Salaam', 'Arusha'], SN: ['Dakar'], CI: ['Abidjan'], EG: ['Cairo', 'Alexandria'],
  GB: ['London', 'Birmingham', 'Glasgow', 'Leeds', 'Manchester'], US: ['Atlanta', 'Chicago', 'Houston', 'Los Angeles', 'New York'],
  CA: ['Calgary', 'Montréal', 'Toronto', 'Vancouver'], IN: ['Bengaluru', 'Delhi', 'Hyderabad', 'Mumbai'], AE: ['Abu Dhabi', 'Dubai'],
};

/** "Bogotá", " bogota" and "BOGOTA" are one city. The database works out `city_key` the same way. */
export const cityKey = (city: string) =>
  city.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
/** Tidies what somebody typed as a city or area. */
export const toPlace = (input: string) => {
  const place = input.replace(/\s+/g, ' ').trim().slice(0, 60);
  return place === place.toLowerCase() ? place.replace(/(^|[ -])\p{L}/gu, (letter) => letter.toUpperCase()) : place;
};

type Placed = { area: string; city: string; country: string; remote?: boolean };
/** "Woji, Port Harcourt", with the country when the page can't be sure it is known. */
export const placeText = (p: Placed, far = true) =>
  [p.remote && 'Online', p.area, cityKey(p.area) === cityKey(p.city) ? '' : p.city, far && countryName(p.country)].filter(Boolean).join(', ');

const SIGNS: Record<string, string> = { NGN: '₦', USD: '$', GBP: '£', EUR: '€', GHS: 'GH₵', INR: '₹', JPY: '¥', KRW: '₩', PHP: '₱', TRY: '₺', UAH: '₴', VND: '₫', ILS: '₪' };
const number = new Intl.NumberFormat('en');
/** Signs only where they name one currency. The rest carry their code, because many countries have a dollar or a shilling. */
export const money = (amount: number, currency: string) =>
  SIGNS[currency] ? `${SIGNS[currency]}${number.format(amount)}` : `${currency} ${number.format(amount)}`;

/** The shortest name for where somebody is looking. */
export const placeName = (p: { country?: string; city?: string; area?: string }) => p.area ?? p.city ?? (p.country ? countryName(p.country) : 'Everywhere');

/** The city and country of a person, in words. */
export const placeOf = (p: { country: string | null; city: string }) => (p.country ? `${p.city ? `${p.city}, ` : ''}${countryName(p.country)}` : p.city);
