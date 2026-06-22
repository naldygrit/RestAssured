// Self-contained bilingual data for the hero <HeroVaultCard /> (no message-file
// dependency). Shamir 2-of-3 holders: B is the RestAssured server (heirs hold no
// shard pre-mortem).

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
  status: "Coffre individuel",
  owner: "Marie Laurent",
  active: "Actif",
  docs: [
    { name: "Testament olographe", date: "Scellé · 12 mars" },
    { name: "Contrat d'assurance-vie", date: "Scellé · 12 mars" },
    { name: "Acte de propriété", date: "Scellé · 3 avril" },
    { name: "Instructions à mes proches", date: "Ajouté · 28 mai" },
  ],
  shardsLabel: "Clé chiffrée · 2 fragments sur 3",
  shards: ["A · Vous", "B · Serveur RestAssured", "C · Votre notaire"],
  steps: ["Créé", "Ancré", "Transmission"],
};

const EN: HeroVaultProps = {
  status: "Individual vault",
  owner: "Marie Laurent",
  active: "Active",
  docs: [
    { name: "Holographic will", date: "Sealed · Mar 12" },
    { name: "Life-insurance policy", date: "Sealed · Mar 12" },
    { name: "Property deed", date: "Sealed · Apr 3" },
    { name: "Instructions to my loved ones", date: "Added · May 28" },
  ],
  shardsLabel: "Encrypted key · 2 shards of 3",
  shards: ["A · You", "B · RestAssured server", "C · Your notaire"],
  steps: ["Created", "Anchored", "Transfer"],
};

export function heroVaultData(locale: string): HeroVaultProps {
  return locale === "en" ? EN : FR;
}
