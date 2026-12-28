// Fonte unica dos precos: o ticket e os textos do servidor leem daqui. [R$, US$ ate 05/01, US$ depois]
export const PRICES = {
  "Mercurial Drift": ["299", 59, 79], "Polyatomic Reforged": ["449", 89, 109], "Orion Reforged": ["499", 129, 149],
  Parallax: ["349", 69, 79], "Damascus Reforged": ["349", 69, 99], Empyros: ["499", 129, 139],
  Chiral: ["449", 89, 99], "Ripple Tide": ["499", 109, 119], Helio: ["549", 139, 179],
};
export const DMZ_TRIO = ["1.299", 299, null]; // depois de 05/01, sob consulta ate o Gomez decidir
const DIVERGENCE = ["1.199", 235, 235];
const PER_WEAPON = { Gold: ["45", 9, 9], Platinum: ["20", 4, 4], "Harmonic Break": ["15", 3, 3] };
const PACKAGES = { "As três do DMZ": DMZ_TRIO, "All three DMZ camos": DMZ_TRIO, "Arsenal todo (Divergence)": DIVERGENCE, "Whole arsenal (Divergence)": DIVERGENCE };
const FOUNDERS_END = Date.parse("2027-01-06T00:00:00-03:00"); // o dia 05 ainda vale

// Texto do preco, ou "" quando quem responde e a equipe (sob consulta, varias camos).
export function priceText(name, lang, now = Date.now()) {
  const price = PRICES[name] || PER_WEAPON[name] || PACKAGES[name];
  if (!price) return "";
  const [brl, founders, regular] = price;
  const value = lang === "br" ? brl : now < FOUNDERS_END ? founders : regular;
  if (!value) return "";
  const unit = PER_WEAPON[name] ? (lang === "br" ? " por arma" : " per weapon") : "";
  return `${lang === "br" ? "R$" : "US$"} ${value}${unit}`;
}

// Toda maestria pede a Divergence e as anteriores do mesmo modo. PRICES esta na ordem do jogo, 3 por modo.
export function basesFor(name) {
  if (PACKAGES[name] === DMZ_TRIO) return ["Divergence"];
  const names = Object.keys(PRICES), at = names.indexOf(name);
  return at < 0 ? [] : ["Divergence", ...names.slice(at - (at % 3), at)];
}
