import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { NextIntlClientProvider } from "next-intl";
import frMessages from "@/messages/fr.json";
import type { BuildDemonWedgeSlot, ResolvedItemRef } from "@/lib/characters/builds";
import { DemonWedgeLayout } from "./DemonWedgeLayout";

// Pièces réelles, recopiées du catalogue pour ne pas charger tout mods.items.json
// dans Storybook. Les 4★ et 5★ d'une même famille partagent souvent l'icône :
// seul le halo derrière l’icône les distingue.
const piece = (itemId: string, name: string, icon: string, rarity: number, polarity: number): ResolvedItemRef => ({
  itemId,
  modId: Number(itemId.replace("mods-", "")),
  name,
  shortName: name,
  description: null,
  icon: `/assets/items/mods/${icon}.png`,
  href: `/items/mods/${itemId}`,
  rarity,
  element: null,
  polarity,
});

const slot = (position: number, item: ResolvedItemRef | null, track: number | null = null): BuildDemonWedgeSlot => ({
  position,
  item,
  track,
});

// Endless Enigma, « Base Conversion de Surabondance » : 5 pièces, cases 6 à 8 vides.
const enigmaPartial = [
  slot(1, piece("mods-52801", "Entrave · Débordement de Fenrir", "T_Mod_Fenrir01", 5, 2)),
  slot(2, piece("mods-52008", "Fureur · Entrave du Cerbère", "T_Mod_Cerberus01", 5, 2)),
  slot(3, piece("mods-42203", "Cycle · Entrave de Fenrir", "T_Mod_Fenrir01", 4, 4)),
  slot(4, piece("mods-42006", "Entrave du Cerbère", "T_Mod_Cerberus01", 4, 2)),
  slot(5, piece("mods-101003", "Floraison d’ombrelames de Fenrir", "T_Mod_Fenrir01", 4, 3)),
  slot(6, null),
  slot(7, null),
  slot(8, null),
];

// Feina, « Support Vigueur » : 8 pièces 5★, pistes ajustées sur 1 à 5.
const feinaFull = [
  slot(1, piece("mods-56164", "Ailes · Inspiration · Concentration de Sirène", "T_Mod_Siren01_Orange", 5, 2), 2),
  slot(2, piece("mods-51961", "Prisme spectral d’Hélios", "T_Mod_Yatagarasu01", 5, 4), 4),
  slot(3, piece("mods-51336", "Aurore · Soleil de minuit du Griffon", "T_Mod_Griffin01_Orange", 5, 3), 3),
  slot(4, piece("mods-51465", "Apogée · Exaltation du Typhon", "T_Mod_Typhon01_Orange", 5, 1), 1),
  slot(5, piece("mods-51763", "Ardeur · Éternité du Pactisant", "T_Mod_Mephisto01_Orange", 5, 3), 3),
  slot(6, piece("mods-51767", "Décision · Raffinement du Pactisant", "T_Mod_Mephisto01_Orange", 5, 3)),
  slot(7, piece("mods-51761", "Embrasement du Pactisant", "T_Mod_Mephisto01_Orange", 5, 1)),
  slot(8, piece("mods-51761", "Embrasement du Pactisant", "T_Mod_Mephisto01_Orange", 5, 1)),
];
const feinaCenter = piece("mods-51765", "Vigueur de Quetzalcoatl", "T_Mod_FeatheredSnake01_Orange", 5, 1);

const meta = {
  title: "DNA/Builds/DemonWedgeLayout",
  component: DemonWedgeLayout,
  tags: ["autodocs"],
  decorators: [
    (Story) => (
      <NextIntlClientProvider locale="fr" messages={frMessages}>
        <Story />
      </NextIntlClientProvider>
    ),
  ],
  parameters: {
    layout: "padded",
    docs: {
      description: {
        component:
          "Table de Demon Wedges d’un build, en lecture : fiches perso, fiches arme, builds communautaires. Les huit cases sont toujours dessinées ; une case sans pièce reste vide à sa place. La case garde la couleur de l’élément, la rareté de la pièce se lit dans un halo derrière son icône (violet 4★, or 5★).",
      },
    },
  },
  args: {
    slots: feinaFull,
    centerItem: feinaCenter,
    affinity: { FR: "Lumino" },
    elementKey: "Light",
    lang: "FR",
  },
} satisfies Meta<typeof DemonWedgeLayout>;
export default meta;

type Story = StoryObj<typeof meta>;

/** Build complet de personnage, pistes affichées. */
export const FullCharacterBuild: Story = {
  args: { showTrackAdjust: true },
};

/** Build d'arme à 5 pièces : les cases 6 à 8 restent vides, la table ne se décale pas. */
export const PartialWeaponBuild: Story = {
  args: {
    slots: enigmaPartial,
    centerItem: null,
    affinity: { FR: "Affinité libre" },
    elementKey: "Water",
  },
};

/** Données à trous (cases 6 à 8 absentes du JSON) : même rendu que des cases vides déclarées. */
export const MissingPositions: Story = {
  args: {
    slots: enigmaPartial.slice(0, 5),
    centerItem: null,
    affinity: { FR: "Affinité libre" },
    elementKey: "Water",
  },
};
