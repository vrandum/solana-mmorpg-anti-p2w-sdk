import { flattenCatalogItems, type NftFullCatalog } from "./config.js";

const ALLOWED_ORIGINS = new Set([
  "BossDrop",
  "MonsterDrop",
  "EventReward",
  "ChaosMachine",
  "QuestReward",
]);

export interface NftCandidateInput {
  itemUuid: string;
  itemGroup: number;
  itemNumber: number;
  level: number;
  lifeOption: number;
  hasLuck: boolean;
  supportsSkill: boolean;
  hasSkill: boolean;
  excellentOptionCount: number;
  hasOption380: boolean;
  socketCount: number;
  specialOption?: string | null;
  originSource: string;
  status: "Active" | "EscrowLocked" | "NftLocked" | "Destroyed" | "Quarantined";
  isAccountOffline: boolean;
}

export interface EligibilityDecision {
  isEligible: boolean;
  rejectionReason: string | null;
  categoryKey: string | null;
  itemName: string | null;
  qualificationProfile: string | null;
  tier: string | null;
}

export function evaluateFullNftEligibility(
  catalog: NftFullCatalog,
  candidate: NftCandidateInput,
): EligibilityDecision {
  const reject = (rejectionReason: string): EligibilityDecision => ({
    isEligible: false,
    rejectionReason,
    categoryKey: null,
    itemName: null,
    qualificationProfile: null,
    tier: null,
  });

  if (catalog.nftPolicy.requireAccountOfflineForBridge && !candidate.isAccountOffline) {
    return reject("Conta deve estar OFFLINE para converter item FULL em NFT (proteção anti-dupe).");
  }

  if (catalog.nftPolicy.requireTrackedItemUuid && (!candidate.itemUuid || candidate.itemUuid.trim().length < 16)) {
    return reject("Item sem UUID válido no registry.tracked_items não pode ser mintado.");
  }

  if (candidate.status !== "Active") {
    return reject(`Item em estado '${candidate.status}' não está disponível para lock/mint.`);
  }

  if (catalog.nftPolicy.mintOnlyFromInGameOrigin && !ALLOWED_ORIGINS.has(candidate.originSource)) {
    return reject(`Origem '${candidate.originSource}' proibida (Anti-P2W: somente itens obtidos in-game).`);
  }

  const allItems = flattenCatalogItems(catalog);
  const matched = allItems.find(
    (i) => i.group === candidate.itemGroup && i.number === candidate.itemNumber,
  );

  if (!matched) {
    return reject(`Item (${candidate.itemGroup}:${candidate.itemNumber}) não faz parte do catálogo de itens FULL elegíveis a NFT.`);
  }

  const profile = catalog.fullQualificationProfiles[matched.category.profile];
  if (!profile) {
    return reject(`Perfil '${matched.category.profile}' não encontrado.`);
  }

  if (candidate.level < profile.minLevel) {
    return reject(`Nível insuficiente: +${candidate.level} (exigido +${profile.minLevel} FULL).`);
  }
  if (candidate.lifeOption < profile.minLifeOption) {
    return reject(`Adicional Life insuficiente: +${candidate.lifeOption} (exigido +${profile.minLifeOption}).`);
  }
  if (profile.requireLuck && !candidate.hasLuck) {
    return reject("Item FULL exige Luck.");
  }
  if (profile.requireSkillIfSupported && candidate.supportsSkill && !candidate.hasSkill) {
    return reject("Item FULL exige Skill.");
  }
  if (candidate.excellentOptionCount < profile.minExcellentOptions) {
    return reject(`Opções Excellent insuficientes: ${candidate.excellentOptionCount}/${profile.minExcellentOptions}.`);
  }
  if (profile.requireOption380 && !candidate.hasOption380) {
    return reject("Item 380 FULL exige Opção 380 PvP ativa.");
  }
  if (candidate.socketCount < profile.minSocketCount) {
    return reject(`Sockets insuficientes: ${candidate.socketCount}/${profile.minSocketCount}.`);
  }
  if (
    profile.requiredSpecialOption &&
    (candidate.specialOption ?? "").toLowerCase() !== profile.requiredSpecialOption.toLowerCase()
  ) {
    return reject(`Opção especial obrigatória ausente: '${profile.requiredSpecialOption}'.`);
  }

  return {
    isEligible: true,
    rejectionReason: null,
    categoryKey: matched.category.categoryKey,
    itemName: matched.name,
    qualificationProfile: matched.category.profile,
    tier: matched.category.tier,
  };
}
