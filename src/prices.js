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
  "Pacote DMZ": "DMZ", "Pacote Multiplayer": "Multiplayer", "Pacote Warzone": "Warzone",
  "DMZ Bundle": "DMZ", "Multiplayer Bundle": "Multiplayer", "Warzone Bundle": "Warzone",
};
const ARSENAL = ["Divergence nas 33 armas", "Divergence on all 33 weapons"];
const FOUNDERS_END = Date.parse("2027-01-06T00:00:00-03:00"); // o dia 05 ainda vale

// Valor em numero, ou null quando e sob consulta.
const amount = ([brl, founders, regular], lang, now) => (lang === "br" ? Number(brl.replace(".", "")) : now < FOUNDERS_END ? founders : regular);
const money = (value, lang) => (lang === "br" ? `R$ ${value.toLocaleString("pt-BR")}` : `US$ ${value.toLocaleString("en-US")}`);
const sum = (names, lang, now) => names.reduce((total, n) => total + amount(PRICES[n], lang, now), 0);

function value(name, lang, now) {
  const mode = BUNDLES[name];
  if (mode && mode !== "DMZ") return sum(MODES[mode], lang, now);
  const price = PRICES[name] || PER_WEAPON[name] || (mode && DMZ_TRIO) || (ARSENAL.includes(name) && DIVERGENCE);
  return price ? amount(price, lang, now) : null;
}

export const bundleCamos = (name) => MODES[BUNDLES[name]] || [];

// Quanto custam as tres do DMZ juntas e separadas, ou null quando o pacote esta sob consulta.
export function dmzDeal(lang, now = Date.now()) {
  const together = amount(DMZ_TRIO, lang, now);
  return together && { together: money(together, lang), apart: money(sum(MODES.DMZ, lang, now), lang) };
}

export const isPerWeapon = (name) => name in PER_WEAPON;
export const isArsenal = (name) => ARSENAL.includes(name);

// Texto do preco, ou "" quando quem responde e a equipe (sob consulta).
export function priceText(name, lang, now = Date.now()) {
  const v = value(name, lang, now);
  return v ? money(v, lang) + (isPerWeapon(name) ? (lang === "br" ? " por arma" : " per weapon") : "") : "";
}

export function basesFor(name) {
  if (BUNDLES[name]) return ["Divergence"];
  const camos = Object.values(MODES).find((names) => names.includes(name));
  return camos ? ["Divergence", ...camos.slice(0, camos.indexOf(name))] : [];
}

// Total de quem nao tem nada: Divergence, as anteriores e a escolhida. O trio do DMZ sai pelo preco de pacote.
export function fromZeroText(name, lang, now = Date.now()) {
  if (!basesFor(name).length) return "";
  const camos = BUNDLES[name] ? MODES[BUNDLES[name]] : [...basesFor(name).slice(1), name];
  const isTrio = camos.length === 3 && camos.includes("Helio");
  const camosValue = isTrio ? amount(DMZ_TRIO, lang, now) : sum(camos, lang, now);
  return camosValue ? money(amount(DIVERGENCE, lang, now) + camosValue, lang) : "";
}
