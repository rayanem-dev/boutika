<?php
/**
 * Structure de la base : une seule définition, utilisée pour créer les tables MySQL / MariaDB (ou SQLite pour les essais).
 * Types : i identifiant · s texte court · l texte long · f indicateur 0/1 · d2 montant · d3 quantité · n entier · j date AAAA-MM-JJ · t date et heure.
 * Toutes les tables d'une boutique portent tenant_id ; la première colonne (hors seq) est sa clé naturelle, unique par boutique.
 * Les lignes gardent leur ordre d'insertion (colonne seq), comme les lignes d'un classeur.
 */
class Schema
{
    /** Tables d'une boutique : nom Apps Script => [nom SQL, colonnes]. */
    public static function tenantTables()
    {
        return [
            'Agents' => ['agents', ['id' => 'i', 'nom' => 's', 'email' => 's', 'hash' => 's', 'role' => 's', 'actif' => 'f', 'type' => 's', 'contrat' => 's', 'tel' => 's', 'cree_le' => 'j'], [['email']]],
            'Params' => ['params', ['cle' => 'i', 'valeur' => 's'], []],
            'Categories' => ['categories', ['id' => 'i', 'nom' => 's', 'icone' => 's', 'couleur' => 's', 'ordre' => 'n'], []],
            'Produits' => ['produits', ['id' => 'i', 'code' => 's', 'nom' => 's', 'categorie_id' => 'i', 'unite' => 's', 'prix_achat' => 'd2', 'prix_vente' => 'd2', 'stock' => 'd3', 'seuil' => 's', 'peremption' => 's', 'marque' => 's', 'variante' => 's', 'icone' => 's', 'actif' => 'f', 'note' => 's', 'cree_le' => 'j'], [['code']]],
            'Fournisseurs' => ['fournisseurs', ['id' => 'i', 'nom' => 's', 'tel' => 's', 'adresse' => 's', 'note' => 's'], []],
            'Clientele' => ['clientele', ['id' => 'i', 'nom' => 's', 'tel' => 's', 'adresse' => 's', 'wilaya' => 's', 'solde' => 'd2', 'note' => 's', 'cree_le' => 'j'], [['tel']]],
            'Ventes' => ['ventes', ['id' => 'i', 'num' => 's', 'date' => 't', 'jour' => 'j', 'agent_id' => 'i', 'agent_nom' => 's', 'client_id' => 'i', 'client_nom' => 's', 'type' => 's', 'sous_total' => 'd2', 'remise' => 'd2', 'frais' => 'd2', 'tva' => 'd2', 'total' => 'd2', 'paye' => 'd2', 'mode' => 's', 'statut' => 's', 'cout' => 'd2', 'adresse' => 's', 'wilaya' => 's', 'tel' => 's', 'livreur_id' => 'i', 'livreur_nom' => 's', 'verse' => 'f', 'note' => 's'], [['jour'], ['statut'], ['client_id']]],
            'VenteLignes' => ['vente_lignes', ['id' => 'i', 'vente_id' => 'i', 'jour' => 'j', 'produit_id' => 'i', 'nom' => 's', 'qte' => 'd3', 'pu' => 'd2', 'total' => 'd2', 'cout' => 'd2'], [['jour'], ['vente_id']]],
            'Paiements' => ['paiements', ['id' => 'i', 'date' => 't', 'jour' => 'j', 'client_id' => 'i', 'client_nom' => 's', 'vente_id' => 'i', 'montant' => 'd2', 'mode' => 's', 'agent_nom' => 's', 'note' => 's'], [['jour'], ['client_id']]],
            'Achats' => ['achats', ['id' => 'i', 'num' => 's', 'date' => 't', 'jour' => 'j', 'fournisseur_id' => 'i', 'fournisseur_nom' => 's', 'total' => 'd2', 'paye' => 'd2', 'lignes' => 'l', 'note' => 's', 'agent_nom' => 's'], [['jour']]],
            'Mouvements' => ['mouvements', ['id' => 'i', 'date' => 't', 'jour' => 'j', 'produit_id' => 'i', 'nom' => 's', 'type' => 's', 'qte' => 'd3', 'ref' => 's', 'agent_nom' => 's', 'note' => 's'], [['jour'], ['produit_id']]],
            'Depenses' => ['depenses', ['id' => 'i', 'date' => 't', 'jour' => 'j', 'categorie' => 's', 'libelle' => 's', 'montant' => 'd2', 'agent_nom' => 's'], [['jour']]],
            'Zones' => ['zones', ['id' => 'i', 'wilaya' => 's', 'tarif' => 'd2', 'delai' => 's'], []],
        ];
    }
    /** Tables communes (annuaire de l'éditeur, sessions…). */
    public static function globalTables()
    {
        return [
            'tenants' => ['id INTEGER', ['code' => 'i', 'nom' => 's', 'statut' => 's', 'fin_licence' => 's', 'contact' => 's', 'exec_url' => 's', 'cree_le' => 'j', 'note' => 's', 'vitrine' => 'f', 'principal' => 'f'], [['code', true]]],
            'prospects' => ['id VARCHAR', ['id' => 'i', 'date' => 't', 'societe' => 's', 'nom' => 's', 'email' => 's', 'tel' => 's', 'message' => 'l', 'statut' => 's', 'note' => 's', 'client' => 's'], []],
            'sessions' => ['token VARCHAR', ['token' => 's', 'code' => 's', 'agent_id' => 'i', 'expires' => 'n'], []],
            'presence' => ['seq', ['tenant_id' => 'n', 'agent_id' => 'i', 'vu' => 'n', 'derniere' => 's', 'precedente' => 's', 'n' => 'n'], [['tenant_id', true]]],
            'journal' => ['seq', ['ts' => 's', 'code' => 's', 'nom' => 's', 'role' => 's'], []],
            'ratelimit' => ['k VARCHAR', ['k' => 'i', 'n' => 'n', 'expires' => 'n'], []],
            'kv' => ['k VARCHAR', ['k' => 'i', 'v' => 'l'], []],
        ];
    }
    private static function type($t, $mysql)
    {
        switch ($t) {
            case 'i': return $mysql ? 'VARCHAR(40) NOT NULL DEFAULT \'\'' : 'TEXT NOT NULL DEFAULT \'\'';
            case 's': return $mysql ? 'VARCHAR(255) NOT NULL DEFAULT \'\'' : 'TEXT NOT NULL DEFAULT \'\'';
            case 'l': return $mysql ? 'MEDIUMTEXT' : 'TEXT';
            case 'f': return $mysql ? 'CHAR(1) NOT NULL DEFAULT \'0\'' : 'TEXT NOT NULL DEFAULT \'0\'';
            case 'd2': return $mysql ? 'DECIMAL(14,2) NOT NULL DEFAULT 0' : 'NUMERIC NOT NULL DEFAULT 0';
            case 'd3': return $mysql ? 'DECIMAL(14,3) NOT NULL DEFAULT 0' : 'NUMERIC NOT NULL DEFAULT 0';
            case 'n': return $mysql ? 'BIGINT NOT NULL DEFAULT 0' : 'INTEGER NOT NULL DEFAULT 0';
            case 'j': return $mysql ? 'VARCHAR(10) NOT NULL DEFAULT \'\'' : 'TEXT NOT NULL DEFAULT \'\'';
            case 't': return $mysql ? 'VARCHAR(19) NOT NULL DEFAULT \'\'' : 'TEXT NOT NULL DEFAULT \'\'';
        }
        throw new Exception('type inconnu ' . $t);
    }
    /** Instructions CREATE TABLE / CREATE INDEX pour le moteur donné ('mysql' ou 'sqlite'). */
    public static function ddl($prefix, $driver)
    {
        $my = $driver === 'mysql'; $out = [];
        $q = function ($n) use ($my) { return $my ? '`' . $n . '`' : '"' . $n . '"'; };
        $seq = $my ? 'seq BIGINT NOT NULL AUTO_INCREMENT' : 'seq INTEGER PRIMARY KEY AUTOINCREMENT';
        $tail = $my ? ' ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci' : '';
        foreach (self::tenantTables() as $def) {
            $t = $prefix . $def[0]; $cols = [$seq, 'tenant_id INTEGER NOT NULL'];
            foreach ($def[1] as $c => $ty) $cols[] = $q($c) . ' ' . self::type($ty, $my);
            $first = array_keys($def[1])[0];
            if ($my) $cols[] = 'PRIMARY KEY (seq)';
            $cols[] = 'UNIQUE (tenant_id, ' . $q($first) . ')';
            $out[] = 'CREATE TABLE IF NOT EXISTS ' . $q($t) . " (\n  " . implode(",\n  ", $cols) . "\n)" . $tail;
            foreach ($def[2] as $i) $out[] = 'CREATE INDEX ' . $q('ix_' . $t . '_' . $i[0]) . ' ON ' . $q($t) . ' (tenant_id, ' . $q($i[0]) . ')' . ($my ? '' : '');
        }
        foreach (self::globalTables() as $name => $def) {
            $t = $prefix . $name; $cols = [];
            if ($name === 'tenants') { $cols[] = $my ? 'id INTEGER NOT NULL AUTO_INCREMENT' : 'id INTEGER PRIMARY KEY AUTOINCREMENT'; }
            elseif ($def[0] === 'seq') { $cols[] = $my ? 'seq BIGINT NOT NULL AUTO_INCREMENT' : 'seq INTEGER PRIMARY KEY AUTOINCREMENT'; }
            foreach ($def[1] as $c => $ty) $cols[] = $q($c) . ' ' . self::type($ty, $my);
            if ($my) { if ($name === 'tenants') $cols[] = 'PRIMARY KEY (id)'; elseif ($def[0] === 'seq') $cols[] = 'PRIMARY KEY (seq)'; else $cols[] = 'PRIMARY KEY (' . $q(array_keys($def[1])[0]) . ')'; }
            elseif ($name !== 'tenants' && $def[0] !== 'seq') $cols[] = 'PRIMARY KEY (' . $q(array_keys($def[1])[0]) . ')';
            if ($name === 'tenants') $cols[] = 'UNIQUE (' . $q('code') . ')';
            if ($name === 'presence') $cols[] = 'UNIQUE (tenant_id, ' . $q('agent_id') . ')';
            $out[] = 'CREATE TABLE IF NOT EXISTS ' . $q($t) . " (\n  " . implode(",\n  ", $cols) . "\n)" . $tail;
        }
        return $out;
    }
}
