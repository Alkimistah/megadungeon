// Descrição da criatura na ficha: o que contar aos jogadores e, fechado, o que se sabe dela.
import { getCreatureById } from "./creatureCatalog/index.js";
import { creatureLooks } from "./creatureCatalog/looks.js";
import { createElement } from "./dom.js";

const chimeraHeadLooks = {
  "Águia": "uma águia de bico curvo",
  Bode: "um bode de chifres retorcidos",
  Dragão: "um dragão com fogo na boca",
  Gorlogg: "um gorlogg, meio lagarto e meio pantera, de caninos enormes",
  Hidra: "uma hidra de pescoço comprido",
  Javali: "um javali de presas afiadas",
  Leão: "um leão de juba negra",
  Serpente: "uma serpente que mostra as presas",
  Tigre: "um tigre de pelo listrado",
  Tubarão: "um tubarão com fileiras de dentes"
};

const NUMBERS = { 1: "uma cabeça", 2: "duas cabeças", 3: "três cabeças", 4: "quatro cabeças" };

/** Corpo do livro com as cabeças sorteadas, na mesma ordem da ficha. */
function describeChimera(heads) {
  const looks = heads.map(({ name }) => chimeraHeadLooks[name]);
  return `O corpo é de um leão imenso, com asas de couro e uma cauda de crocodilo. Dele saem ${NUMBERS[looks.length]}: ` +
    `${looks.slice(0, -1).join(", ")} e ${looks.at(-1)}.`;
}

/**
 * `{ look, about, source }`, ou null para quem não tem descrição. A variante sem texto próprio usa o da ficha de origem.
 * `heads` são as cabeças sorteadas da Quimera do andar 20.
 */
export function getCreatureLook(creature, heads = null) {
  let owner = creature;
  while (owner && !creatureLooks[owner.id]) {
    owner = getCreatureById(owner.baseCreatureId || owner.regionalVariantOf || owner.variantOf);
  }
  if (!owner) return null;
  const { look, about } = creatureLooks[owner.id];
  const { book, bookPage } = owner.source ?? owner.sources?.[0] ?? {};
  return {
    look: heads?.length ? describeChimera(heads) : look,
    about,
    source: book && bookPage ? `${book}, p. ${bookPage}` : ""
  };
}

function createBlock(tagName, className, ...children) {
  const block = createElement(tagName, className);
  for (const child of children) block.appendChild(child);
  return block;
}

/** Os dois blocos da ficha: o texto em destaque e o "Sobre a criatura", que abre ao toque. */
export function createCreatureLook(description) {
  if (!description) return [];
  const { look, about, source } = description;
  const block = createBlock("div", "creature-look",
    createElement("strong", null, "Para contar aos jogadores"), createElement("p", null, look));
  if (!about) return [block];
  return [block, createBlock("details", "creature-about",
    createElement("summary", null, "Sobre a criatura"), createElement("p", null, source ? `${about} (${source})` : about))];
}
