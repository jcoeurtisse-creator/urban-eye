export interface CategoryInfo {
  label: string;
  icon: string;
  type: 'Ionicons' | 'MaterialCommunityIcons' | 'MaterialIcons';
  color: string;
}

const CATEGORY_MAP: Record<string, CategoryInfo> = {
  "🚧 Voirie & Routes": {
    label: "Voirie & Routes",
    icon: "construction",
    type: "MaterialIcons",
    color: "#795548",
  },
  "💡 Éclairage public": {
    label: "Éclairage public",
    icon: "lightbulb-outline",
    type: "MaterialCommunityIcons",
    color: "#FBC02D",
  },
  "🗑️ Déchets": {
    label: "Déchets",
    icon: "delete-outline",
    type: "MaterialCommunityIcons",
    color: "#607D8B",
  },
  "🚨 Accident": {
    label: "Accident",
    icon: "car-emergency",
    type: "MaterialCommunityIcons",
    color: "#D32F2F",
  },
  "⚠️ Danger": {
    label: "Danger",
    icon: "warning-outline",
    type: "Ionicons",
    color: "#E65100",
  },
  "🕳️ Nid-de-poule": {
    label: "Nid-de-poule",
    icon: "blur-off",
    type: "MaterialIcons",
    color: "#5D4037",
  },
  "🚦 Signalisation": {
    label: "Signalisation",
    icon: "traffic-light",
    type: "MaterialCommunityIcons",
    color: "#2E7D32",
  },
  "🚓 Sécurité / Vol": {
    label: "Sécurité / Vol",
    icon: "shield-alert-outline",
    type: "MaterialCommunityIcons",
    color: "#1565C0",
  },
  "🔥 Incendie": {
    label: "Incendie",
    icon: "fire",
    type: "MaterialCommunityIcons",
    color: "#E64A19",
  },
  "💧 Fuite d'eau": {
    label: "Fuite d'eau",
    icon: "water-pump",
    type: "MaterialCommunityIcons",
    color: "#0288D1",
  },
  "🌊 Inondation": {
    label: "Inondation",
    icon: "tsunami",
    type: "MaterialCommunityIcons",
    color: "#0097A7",
  },
  "🚗 Stationnement": {
    label: "Stationnement",
    icon: "car-outline",
    type: "Ionicons",
    color: "#455A64",
  },
  "🏗️ Travaux": {
    label: "Travaux",
    icon: "crane",
    type: "MaterialCommunityIcons",
    color: "#E67E22",
  },
  "🐕 Animaux errants": {
    label: "Animaux errants",
    icon: "dog",
    type: "MaterialCommunityIcons",
    color: "#8D6E63",
  },
  "🌳 Environnement": {
    label: "Environnement",
    icon: "tree-outline",
    type: "MaterialCommunityIcons",
    color: "#388E3C",
  },
  "🚍 Transport": {
    label: "Transport",
    icon: "bus-outline",
    type: "MaterialCommunityIcons",
    color: "#1976D2",
  },
  "🔊 Nuisance sonore": {
    label: "Nuisance sonore",
    icon: "volume-high-outline",
    type: "Ionicons",
    color: "#7E57C2",
  },
  "Autre": {
    label: "Autre",
    icon: "help-circle-outline",
    type: "Ionicons",
    color: "#78909C",
  },
};

export function getCategoryInfo(categoryName: string | null | undefined): CategoryInfo {
  if (!categoryName) {
    return {
      label: "Autre",
      icon: "help-circle-outline",
      type: "Ionicons",
      color: "#78909C",
    };
  }

  // Handle case where category is just the emoji or has no prefix in the map key
  const matched = CATEGORY_MAP[categoryName];
  if (matched) return matched;

  // Fallback check: find key containing the categoryName or vice-versa
  const foundKey = Object.keys(CATEGORY_MAP).find(
    (key) => key.includes(categoryName) || categoryName.includes(key)
  );

  if (foundKey) return CATEGORY_MAP[foundKey];

  return {
    label: categoryName,
    icon: "alert-circle-outline",
    type: "Ionicons",
    color: "#78909C",
  };
}
