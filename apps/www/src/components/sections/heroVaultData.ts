// Self-contained bilingual data for the hero <HeroVaultCard /> (no message-file
// dependency). Shamir 2-of-3 holders: B is the RestAssured server (heirs hold no
// shard pre-mortem). Specific, realistic sample content (à la the Figma mockup).

type Doc = { name: string; date: string };
type HeroVaultProps = {
  status: string;
  owner: string;
  active: string;
  docs: readonly Doc[];
  shardsLabel: string;
  shards: readonly string[];
  steps: readonly string[];
};

const FR: HeroVaultProps = {
  status: "Coffre solo",
  owner: "Marie-Claire Fontaine",
  active: "Actif",
  docs: [
    { name: "Testament olographe", date: "12 mars 2024" },
    { name: "Acte de propriété, Bordeaux", date: "3 janv. 2023" },
    { name: "Assurance-vie AXA", date: "18 nov. 2023" },
    { name: "Mandat de protection future", date: "7 févr. 2024" },
  ],
  shardsLabel: "Fragments cryptographiques",
  shards: [
    "Fragment A : votre appareil",
    "Fragment B : serveur RestAssured",
    "Fragment C : Maître Leroux, notaire",
  ],
  steps: ["Réunissez vos documents", "Votre notaire reçoit un fragment", "Vos proches accèdent au bon moment"],
};

const EN: HeroVaultProps = {
  status: "Solo vault",
  owner: "Marie-Claire Fontaine",
  active: "Active",
  docs: [
    { name: "Holographic will", date: "12 Mar 2024" },
    { name: "Property deed, Bordeaux", date: "3 Jan 2023" },
    { name: "Life insurance, AXA", date: "18 Nov 2023" },
    { name: "Future protection mandate", date: "7 Feb 2024" },
  ],
  shardsLabel: "Cryptographic shards",
  shards: [
    "Shard A: your device",
    "Shard B: RestAssured server",
    "Shard C: Maître Leroux, notaire",
  ],
  steps: ["Gather your documents", "Your notaire receives a shard", "Your loved ones access in time"],
};

export function heroVaultData(locale: string): HeroVaultProps {
  return locale === "en" ? EN : FR;
}
