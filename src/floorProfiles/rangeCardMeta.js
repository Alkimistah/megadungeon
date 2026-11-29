const money = (value) => `T$ ${Number(value).toLocaleString("pt-BR")}`;

export function getRangeCardMeta(profile) {
  const parts = [];
  const cost = profile?.card?.entryCost;
  const levels = profile?.partyLevels;

  if (cost) parts.push(`Entrada ${money(cost.group)} (+${money(cost.extra)} por membro extra)`);
  if (levels) parts.push(`Nível esperado ${levels.entry} → ${levels.maximum}`);
  return parts.join(" · ");
}
