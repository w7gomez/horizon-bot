// Fonte unica dos precos: o ticket e os textos do servidor leem daqui. [R$, US$ ate 05/01, US$ depois]
// PRICES esta na ordem do jogo, 3 por modo: toda maestria pede a Divergence e as anteriores do mesmo modo.
export const PRICES = {
  "Mercurial Drift": ["299", 59, 79], "Polyatomic Reforged": ["449", 89, 109], "Orion Reforged": ["499", 129, 149],
  Parallax: ["349", 69, 79], "Damascus Reforged": ["349", 69, 99], Empyros: ["499", 129, 139],
  Chiral: ["449", 89, 99], "Ripple Tide": ["499", 109, 119], Helio: ["549", 139, 179],
};
export const MODES = { Multiplayer: Object.keys(PRICES).slice(0, 3), Warzone: Object.keys(PRICES).slice(3, 6), DMZ: Object.keys(PRICES).slice(6) };
export const DMZ_TRIO = ["1.299", 299, null]; // depois de 05/01, sob consulta ate o Gomez decidir
const DIVERGENCE = ["1.199", 235, 235];
const PER_WEAPON = { Gold: ["45", 9, 9], Platinum: ["20", 4, 4], "Harmonic Break": ["15", 3, 3] };
// Opcao do menu de pacotes -> modo. So o DMZ tem preco de pacote, os outros somam.
const BUNDLES = {
  "Pacote de Maestria DMZ": "DMZ", "Pacote de Maestria Multiplayer": "Multiplayer", "Pacote de Maestria Warzone": "Warzone",
  "DMZ Mastery Bundle": "DMZ", "Multiplayer Mastery Bundle": "Multiplayer", "Warzone Mastery Bundle": "Warzone",
};
const ARSENAL = ["Divergence nas 33 armas", "Divergence on all 33 weapons"];
// Natal: 15% em tudo ate 05/01, anunciado pelo Gomez em #announcements em 25/12. Acaba sozinho, junto com o preco de fundador.
const PERCENT_OFF = 15;
const FOUNDERS_END = Date.parse("2027-01-06T00:00:00-03:00"); // o dia 05 ainda vale

// Valor cheio em numero, ou null quando e sob consulta.
const amount = ([brl, founders, regular], lang, now) => (lang === "br" ? Number(brl.replace(".", "")) : now < FOUNDERS_END ? founders : regular);
export const saleOn = (now = Date.now()) => now < FOUNDERS_END;
const sale = (value, now) => (saleOn(now) ? (value * (100 - PERCENT_OFF)) / 100 : value);
// Centavos so no preco por arma; no resto arredonda para baixo, a favor do cliente.
const money = (value, lang, cents = false) => {
  const v = cents ? value : Math.floor(value), digits = Number.isInteger(v) ? 0 : 2;
  return (lang === "br" ? "R$ " : "US$ ") + v.toLocaleString(lang === "br" ? "pt-BR" : "en-US", { minimumFractionDigits: digits, maximumFractionDigits: digits });
};
const sum = (names, lang, now) => names.reduce((total, n) => total + amount(PRICES[n], lang, now), 0);

function value(name, lang, now) {
  const mode = BUNDLES[name];
  if (mode && mode !== "DMZ") return sum(MODES[mode], lang, now);
  const price = PRICES[name] || PER_WEAPON[name] || (mode && DMZ_TRIO) || (ARSENAL.includes(name) && DIVERGENCE);
  return price ? amount(price, lang, now) : null;
}

export const bundleCamos = (name) => MODES[BUNDLES[name]] || [];

export const isPerWeapon = (name) => name in PER_WEAPON;
export const isArsenal = (name) => ARSENAL.includes(name);

// Texto do preco, ou "" quando quem responde e a equipe (sob consulta).
export function priceText(name, lang, now = Date.now()) {
  const v = value(name, lang, now);
  return v ? money(sale(v, now), lang, isPerWeapon(name)) + (isPerWeapon(name) ? (lang === "br" ? " por arma" : " per weapon") : "") : "";
}

// Preco sem os 15%, ou "" fora da promocao.
export const fullPriceText = (name, lang, now = Date.now()) => (saleOn(now) && value(name, lang, now) ? money(value(name, lang, now), lang) : "");

// Total de varias armas, para Gold, Platinum e Harmonic Break.
export const weaponsText = (name, count, lang, now = Date.now()) => money(sale(count * value(name, lang, now), now), lang);

export function basesFor(name) {
  if (BUNDLES[name]) return ["Divergence"];
  const camos = Object.values(MODES).find((names) => names.includes(name));
  return camos ? ["Divergence", ...camos.slice(0, camos.indexOf(name))] : [];
}

// Total de quem nao tem nada: Divergence, as anteriores e a escolhida. O trio do DMZ sai pelo preco de pacote.
export const fromZeroText = (name, lang, now = Date.now()) => totalText(name, lang, now, amount(DIVERGENCE, lang, now));
// Total de quem ja tem a Divergence, mas nao as maestrias anteriores.
export const fromDivergenceText = (name, lang, now = Date.now()) => totalText(name, lang, now, 0);

function totalText(name, lang, now, divergence) {
  if (!basesFor(name).length) return "";
  const camos = BUNDLES[name] ? MODES[BUNDLES[name]] : [...basesFor(name).slice(1), name];
  const isTrio = camos.length === 3 && camos.includes("Helio");
  const camosValue = isTrio ? amount(DMZ_TRIO, lang, now) : sum(camos, lang, now);
  return camosValue ? money(sale(divergence + camosValue, now), lang) : "";
}
