-- Boutika — structure MySQL / MariaDB (générée par bin/gen-schema.php, préfixe « bk_ »). Les tables sont aussi créées automatiquement à la première installation.
-- Après import : ouvrez le site, écran « Première installation » (ou : php bin/install.php).

SET NAMES utf8mb4;

CREATE TABLE IF NOT EXISTS `bk_agents` (
  seq BIGINT NOT NULL AUTO_INCREMENT,
  tenant_id INTEGER NOT NULL,
  `id` VARCHAR(40) NOT NULL DEFAULT '',
  `nom` VARCHAR(255) NOT NULL DEFAULT '',
  `email` VARCHAR(255) NOT NULL DEFAULT '',
  `hash` VARCHAR(255) NOT NULL DEFAULT '',
  `role` VARCHAR(255) NOT NULL DEFAULT '',
  `actif` CHAR(1) NOT NULL DEFAULT '0',
  `type` VARCHAR(255) NOT NULL DEFAULT '',
  `contrat` VARCHAR(255) NOT NULL DEFAULT '',
  `tel` VARCHAR(255) NOT NULL DEFAULT '',
  `cree_le` VARCHAR(10) NOT NULL DEFAULT '',
  PRIMARY KEY (seq),
  UNIQUE (tenant_id, `id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE INDEX `ix_bk_agents_email` ON `bk_agents` (tenant_id, `email`);

CREATE TABLE IF NOT EXISTS `bk_params` (
  seq BIGINT NOT NULL AUTO_INCREMENT,
  tenant_id INTEGER NOT NULL,
  `cle` VARCHAR(40) NOT NULL DEFAULT '',
  `valeur` VARCHAR(255) NOT NULL DEFAULT '',
  PRIMARY KEY (seq),
  UNIQUE (tenant_id, `cle`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `bk_categories` (
  seq BIGINT NOT NULL AUTO_INCREMENT,
  tenant_id INTEGER NOT NULL,
  `id` VARCHAR(40) NOT NULL DEFAULT '',
  `nom` VARCHAR(255) NOT NULL DEFAULT '',
  `icone` VARCHAR(255) NOT NULL DEFAULT '',
  `couleur` VARCHAR(255) NOT NULL DEFAULT '',
  `ordre` BIGINT NOT NULL DEFAULT 0,
  PRIMARY KEY (seq),
  UNIQUE (tenant_id, `id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `bk_produits` (
  seq BIGINT NOT NULL AUTO_INCREMENT,
  tenant_id INTEGER NOT NULL,
  `id` VARCHAR(40) NOT NULL DEFAULT '',
  `code` VARCHAR(255) NOT NULL DEFAULT '',
  `nom` VARCHAR(255) NOT NULL DEFAULT '',
  `categorie_id` VARCHAR(40) NOT NULL DEFAULT '',
  `unite` VARCHAR(255) NOT NULL DEFAULT '',
  `prix_achat` DECIMAL(14,2) NOT NULL DEFAULT 0,
  `prix_vente` DECIMAL(14,2) NOT NULL DEFAULT 0,
  `stock` DECIMAL(14,3) NOT NULL DEFAULT 0,
  `seuil` VARCHAR(255) NOT NULL DEFAULT '',
  `peremption` VARCHAR(255) NOT NULL DEFAULT '',
  `marque` VARCHAR(255) NOT NULL DEFAULT '',
  `variante` VARCHAR(255) NOT NULL DEFAULT '',
  `icone` VARCHAR(255) NOT NULL DEFAULT '',
  `actif` CHAR(1) NOT NULL DEFAULT '0',
  `note` VARCHAR(255) NOT NULL DEFAULT '',
  `cree_le` VARCHAR(10) NOT NULL DEFAULT '',
  PRIMARY KEY (seq),
  UNIQUE (tenant_id, `id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE INDEX `ix_bk_produits_code` ON `bk_produits` (tenant_id, `code`);

CREATE TABLE IF NOT EXISTS `bk_fournisseurs` (
  seq BIGINT NOT NULL AUTO_INCREMENT,
  tenant_id INTEGER NOT NULL,
  `id` VARCHAR(40) NOT NULL DEFAULT '',
  `nom` VARCHAR(255) NOT NULL DEFAULT '',
  `tel` VARCHAR(255) NOT NULL DEFAULT '',
  `adresse` VARCHAR(255) NOT NULL DEFAULT '',
  `note` VARCHAR(255) NOT NULL DEFAULT '',
  PRIMARY KEY (seq),
  UNIQUE (tenant_id, `id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `bk_clientele` (
  seq BIGINT NOT NULL AUTO_INCREMENT,
  tenant_id INTEGER NOT NULL,
  `id` VARCHAR(40) NOT NULL DEFAULT '',
  `nom` VARCHAR(255) NOT NULL DEFAULT '',
  `tel` VARCHAR(255) NOT NULL DEFAULT '',
  `adresse` VARCHAR(255) NOT NULL DEFAULT '',
  `wilaya` VARCHAR(255) NOT NULL DEFAULT '',
  `solde` DECIMAL(14,2) NOT NULL DEFAULT 0,
  `note` VARCHAR(255) NOT NULL DEFAULT '',
  `cree_le` VARCHAR(10) NOT NULL DEFAULT '',
  PRIMARY KEY (seq),
  UNIQUE (tenant_id, `id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE INDEX `ix_bk_clientele_tel` ON `bk_clientele` (tenant_id, `tel`);

CREATE TABLE IF NOT EXISTS `bk_ventes` (
  seq BIGINT NOT NULL AUTO_INCREMENT,
  tenant_id INTEGER NOT NULL,
  `id` VARCHAR(40) NOT NULL DEFAULT '',
  `num` VARCHAR(255) NOT NULL DEFAULT '',
  `date` VARCHAR(19) NOT NULL DEFAULT '',
  `jour` VARCHAR(10) NOT NULL DEFAULT '',
  `agent_id` VARCHAR(40) NOT NULL DEFAULT '',
  `agent_nom` VARCHAR(255) NOT NULL DEFAULT '',
  `client_id` VARCHAR(40) NOT NULL DEFAULT '',
  `client_nom` VARCHAR(255) NOT NULL DEFAULT '',
  `type` VARCHAR(255) NOT NULL DEFAULT '',
  `sous_total` DECIMAL(14,2) NOT NULL DEFAULT 0,
  `remise` DECIMAL(14,2) NOT NULL DEFAULT 0,
  `frais` DECIMAL(14,2) NOT NULL DEFAULT 0,
  `tva` DECIMAL(14,2) NOT NULL DEFAULT 0,
  `total` DECIMAL(14,2) NOT NULL DEFAULT 0,
  `paye` DECIMAL(14,2) NOT NULL DEFAULT 0,
  `mode` VARCHAR(255) NOT NULL DEFAULT '',
  `statut` VARCHAR(255) NOT NULL DEFAULT '',
  `cout` DECIMAL(14,2) NOT NULL DEFAULT 0,
  `adresse` VARCHAR(255) NOT NULL DEFAULT '',
  `wilaya` VARCHAR(255) NOT NULL DEFAULT '',
  `tel` VARCHAR(255) NOT NULL DEFAULT '',
  `livreur_id` VARCHAR(40) NOT NULL DEFAULT '',
  `livreur_nom` VARCHAR(255) NOT NULL DEFAULT '',
  `verse` CHAR(1) NOT NULL DEFAULT '0',
  `note` VARCHAR(255) NOT NULL DEFAULT '',
  PRIMARY KEY (seq),
  UNIQUE (tenant_id, `id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE INDEX `ix_bk_ventes_jour` ON `bk_ventes` (tenant_id, `jour`);

CREATE INDEX `ix_bk_ventes_statut` ON `bk_ventes` (tenant_id, `statut`);

CREATE INDEX `ix_bk_ventes_client_id` ON `bk_ventes` (tenant_id, `client_id`);

CREATE TABLE IF NOT EXISTS `bk_vente_lignes` (
  seq BIGINT NOT NULL AUTO_INCREMENT,
  tenant_id INTEGER NOT NULL,
  `id` VARCHAR(40) NOT NULL DEFAULT '',
  `vente_id` VARCHAR(40) NOT NULL DEFAULT '',
  `jour` VARCHAR(10) NOT NULL DEFAULT '',
  `produit_id` VARCHAR(40) NOT NULL DEFAULT '',
  `nom` VARCHAR(255) NOT NULL DEFAULT '',
  `qte` DECIMAL(14,3) NOT NULL DEFAULT 0,
  `pu` DECIMAL(14,2) NOT NULL DEFAULT 0,
  `total` DECIMAL(14,2) NOT NULL DEFAULT 0,
  `cout` DECIMAL(14,2) NOT NULL DEFAULT 0,
  PRIMARY KEY (seq),
  UNIQUE (tenant_id, `id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE INDEX `ix_bk_vente_lignes_jour` ON `bk_vente_lignes` (tenant_id, `jour`);

CREATE INDEX `ix_bk_vente_lignes_vente_id` ON `bk_vente_lignes` (tenant_id, `vente_id`);

CREATE TABLE IF NOT EXISTS `bk_paiements` (
  seq BIGINT NOT NULL AUTO_INCREMENT,
  tenant_id INTEGER NOT NULL,
  `id` VARCHAR(40) NOT NULL DEFAULT '',
  `date` VARCHAR(19) NOT NULL DEFAULT '',
  `jour` VARCHAR(10) NOT NULL DEFAULT '',
  `client_id` VARCHAR(40) NOT NULL DEFAULT '',
  `client_nom` VARCHAR(255) NOT NULL DEFAULT '',
  `vente_id` VARCHAR(40) NOT NULL DEFAULT '',
  `montant` DECIMAL(14,2) NOT NULL DEFAULT 0,
  `mode` VARCHAR(255) NOT NULL DEFAULT '',
  `agent_nom` VARCHAR(255) NOT NULL DEFAULT '',
  `note` VARCHAR(255) NOT NULL DEFAULT '',
  PRIMARY KEY (seq),
  UNIQUE (tenant_id, `id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE INDEX `ix_bk_paiements_jour` ON `bk_paiements` (tenant_id, `jour`);

CREATE INDEX `ix_bk_paiements_client_id` ON `bk_paiements` (tenant_id, `client_id`);

CREATE TABLE IF NOT EXISTS `bk_achats` (
  seq BIGINT NOT NULL AUTO_INCREMENT,
  tenant_id INTEGER NOT NULL,
  `id` VARCHAR(40) NOT NULL DEFAULT '',
  `num` VARCHAR(255) NOT NULL DEFAULT '',
  `date` VARCHAR(19) NOT NULL DEFAULT '',
  `jour` VARCHAR(10) NOT NULL DEFAULT '',
  `fournisseur_id` VARCHAR(40) NOT NULL DEFAULT '',
  `fournisseur_nom` VARCHAR(255) NOT NULL DEFAULT '',
  `total` DECIMAL(14,2) NOT NULL DEFAULT 0,
  `paye` DECIMAL(14,2) NOT NULL DEFAULT 0,
  `lignes` MEDIUMTEXT,
  `note` VARCHAR(255) NOT NULL DEFAULT '',
  `agent_nom` VARCHAR(255) NOT NULL DEFAULT '',
  PRIMARY KEY (seq),
  UNIQUE (tenant_id, `id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE INDEX `ix_bk_achats_jour` ON `bk_achats` (tenant_id, `jour`);

CREATE TABLE IF NOT EXISTS `bk_mouvements` (
  seq BIGINT NOT NULL AUTO_INCREMENT,
  tenant_id INTEGER NOT NULL,
  `id` VARCHAR(40) NOT NULL DEFAULT '',
  `date` VARCHAR(19) NOT NULL DEFAULT '',
  `jour` VARCHAR(10) NOT NULL DEFAULT '',
  `produit_id` VARCHAR(40) NOT NULL DEFAULT '',
  `nom` VARCHAR(255) NOT NULL DEFAULT '',
  `type` VARCHAR(255) NOT NULL DEFAULT '',
  `qte` DECIMAL(14,3) NOT NULL DEFAULT 0,
  `ref` VARCHAR(255) NOT NULL DEFAULT '',
  `agent_nom` VARCHAR(255) NOT NULL DEFAULT '',
  `note` VARCHAR(255) NOT NULL DEFAULT '',
  PRIMARY KEY (seq),
  UNIQUE (tenant_id, `id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE INDEX `ix_bk_mouvements_jour` ON `bk_mouvements` (tenant_id, `jour`);

CREATE INDEX `ix_bk_mouvements_produit_id` ON `bk_mouvements` (tenant_id, `produit_id`);

CREATE TABLE IF NOT EXISTS `bk_depenses` (
  seq BIGINT NOT NULL AUTO_INCREMENT,
  tenant_id INTEGER NOT NULL,
  `id` VARCHAR(40) NOT NULL DEFAULT '',
  `date` VARCHAR(19) NOT NULL DEFAULT '',
  `jour` VARCHAR(10) NOT NULL DEFAULT '',
  `categorie` VARCHAR(255) NOT NULL DEFAULT '',
  `libelle` VARCHAR(255) NOT NULL DEFAULT '',
  `montant` DECIMAL(14,2) NOT NULL DEFAULT 0,
  `agent_nom` VARCHAR(255) NOT NULL DEFAULT '',
  PRIMARY KEY (seq),
  UNIQUE (tenant_id, `id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE INDEX `ix_bk_depenses_jour` ON `bk_depenses` (tenant_id, `jour`);

CREATE TABLE IF NOT EXISTS `bk_zones` (
  seq BIGINT NOT NULL AUTO_INCREMENT,
  tenant_id INTEGER NOT NULL,
  `id` VARCHAR(40) NOT NULL DEFAULT '',
  `wilaya` VARCHAR(255) NOT NULL DEFAULT '',
  `tarif` DECIMAL(14,2) NOT NULL DEFAULT 0,
  `delai` VARCHAR(255) NOT NULL DEFAULT '',
  PRIMARY KEY (seq),
  UNIQUE (tenant_id, `id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `bk_tenants` (
  id INTEGER NOT NULL AUTO_INCREMENT,
  `code` VARCHAR(40) NOT NULL DEFAULT '',
  `nom` VARCHAR(255) NOT NULL DEFAULT '',
  `statut` VARCHAR(255) NOT NULL DEFAULT '',
  `fin_licence` VARCHAR(255) NOT NULL DEFAULT '',
  `contact` VARCHAR(255) NOT NULL DEFAULT '',
  `exec_url` VARCHAR(255) NOT NULL DEFAULT '',
  `cree_le` VARCHAR(10) NOT NULL DEFAULT '',
  `note` VARCHAR(255) NOT NULL DEFAULT '',
  `vitrine` CHAR(1) NOT NULL DEFAULT '0',
  `principal` CHAR(1) NOT NULL DEFAULT '0',
  PRIMARY KEY (id),
  UNIQUE (`code`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `bk_prospects` (
  `id` VARCHAR(40) NOT NULL DEFAULT '',
  `date` VARCHAR(19) NOT NULL DEFAULT '',
  `societe` VARCHAR(255) NOT NULL DEFAULT '',
  `nom` VARCHAR(255) NOT NULL DEFAULT '',
  `email` VARCHAR(255) NOT NULL DEFAULT '',
  `tel` VARCHAR(255) NOT NULL DEFAULT '',
  `message` MEDIUMTEXT,
  `statut` VARCHAR(255) NOT NULL DEFAULT '',
  `note` VARCHAR(255) NOT NULL DEFAULT '',
  `client` VARCHAR(255) NOT NULL DEFAULT '',
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `bk_sessions` (
  `token` VARCHAR(255) NOT NULL DEFAULT '',
  `code` VARCHAR(255) NOT NULL DEFAULT '',
  `agent_id` VARCHAR(40) NOT NULL DEFAULT '',
  `expires` BIGINT NOT NULL DEFAULT 0,
  PRIMARY KEY (`token`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `bk_presence` (
  seq BIGINT NOT NULL AUTO_INCREMENT,
  `tenant_id` BIGINT NOT NULL DEFAULT 0,
  `agent_id` VARCHAR(40) NOT NULL DEFAULT '',
  `vu` BIGINT NOT NULL DEFAULT 0,
  `derniere` VARCHAR(255) NOT NULL DEFAULT '',
  `precedente` VARCHAR(255) NOT NULL DEFAULT '',
  `n` BIGINT NOT NULL DEFAULT 0,
  PRIMARY KEY (seq),
  UNIQUE (tenant_id, `agent_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `bk_journal` (
  seq BIGINT NOT NULL AUTO_INCREMENT,
  `ts` VARCHAR(255) NOT NULL DEFAULT '',
  `code` VARCHAR(255) NOT NULL DEFAULT '',
  `nom` VARCHAR(255) NOT NULL DEFAULT '',
  `role` VARCHAR(255) NOT NULL DEFAULT '',
  PRIMARY KEY (seq)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `bk_ratelimit` (
  `k` VARCHAR(40) NOT NULL DEFAULT '',
  `n` BIGINT NOT NULL DEFAULT 0,
  `expires` BIGINT NOT NULL DEFAULT 0,
  PRIMARY KEY (`k`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `bk_kv` (
  `k` VARCHAR(40) NOT NULL DEFAULT '',
  `v` MEDIUMTEXT,
  PRIMARY KEY (`k`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
