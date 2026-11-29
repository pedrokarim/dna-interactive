import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { ChevronDown, SlidersHorizontal } from "lucide-react";
import { DnaSelect } from "./Select";

const TOOLBAR = "rounded-sm border border-white/10 bg-ink/60 px-2 py-2 text-sm text-parch";
const SMALL = "rounded-sm border border-white/10 bg-panel px-2 py-1 text-xs text-parch";

const meta = {
  title: "DNA/Contrôles/Select",
  component: DnaSelect,
  tags: ["autodocs"],
  args: { className: TOOLBAR, defaultValue: "id" },
  render: (args) => (
    <DnaSelect {...args}>
      <option value="id">Par id</option>
      <option value="rarityAsc">Rareté croissante</option>
      <option value="rarityDesc">Rareté décroissante</option>
    </DnaSelect>
  ),
} satisfies Meta<typeof DnaSelect>;
export default meta;

type Story = StoryObj<typeof meta>;

export const Toolbar: Story = { name: "Barre d’outils (md)" };

export const Small: Story = {
  name: "Petit (sm)",
  args: { density: "sm", className: SMALL, defaultValue: "24" },
  render: (args) => (
    <DnaSelect {...args}>
      {[12, 24, 48, 96].map((size) => (
        <option key={size} value={size}>
          {size}
        </option>
      ))}
    </DnaSelect>
  ),
};

export const Disabled: Story = { name: "Désactivé", args: { disabled: true } };

/** Libellé trop long pour sa largeur : il se coupe avant la flèche, jamais dessous. */
export const LongLabel: Story = {
  name: "Libellé long, largeur bornée",
  args: { wrapClassName: "w-40", defaultValue: "long" },
  render: (args) => (
    <DnaSelect {...args}>
      <option value="long">Rechercher par nom, description ou compatibilité</option>
      <option value="id">Par id</option>
    </DnaSelect>
  ),
};

/** La flèche doit tomber au même endroit et à la même taille que celle du bouton « Filtres ». */
export const NextToFiltersButton: Story = {
  name: "À côté du bouton Filtres",
  render: (args) => (
    <div className="flex items-center gap-3">
      <DnaSelect {...args}>
        <option value="id">Par id</option>
        <option value="rarityAsc">Rareté croissante</option>
      </DnaSelect>
      <button
        type="button"
        className="inline-flex items-center gap-2 rounded-sm border border-white/10 px-3 py-2 text-sm text-parch/85"
      >
        <SlidersHorizontal className="h-4 w-4" />
        Filtres
        <ChevronDown className="h-4 w-4" />
      </button>
    </div>
  ),
};
