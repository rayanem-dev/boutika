<?php
/**
 * Adaptateur Boutika de la brique commune « sauvegardes » (cœur : Sauvegardes.php, identique dans toutes les applications multisites).
 * Espace = une boutique (portée « espace ») ou l'espace de l'éditeur (code ADMIN, portée « editeur » = l'espace n°1).
 * Contenu d'un espace = toutes les lignes de ses tables (colonne tenant_id) en JSON ; jamais l'annuaire des clients, les demandes d'essai,
 * les sessions ni la configuration (tables communes). La restauration remplace les lignes de CET espace seulement, en une transaction : tout ou rien.
 */
class SauvegardesHoteBoutika implements SauvegardesHote
{
    public function application(): string { return 'boutika'; }
    public function version(): string { return Cfg::VERSION; }
    public function schema(): int { return Cfg::SCHEMA; }
    /** L'éditeur + les boutiques de l'annuaire ; jamais la démonstration publique (remise à zéro chaque nuit). */
    public function espaces(): array
    {
        $o = ['ADMIN' => ['code' => 'ADMIN', 'nom' => 'Éditeur', 'prefixe' => '1', 'portee' => 'editeur']];
        if (!Setup::installed()) return $o;
        foreach (Tenants::clientsRows() as $c) {
            if ($c['code'] === '' || $c['code'] === Demo::CODE || $c['code'] === Cfg::CODE_EDITEUR) continue;
            $o[(string) $c['code']] = ['code' => (string) $c['code'], 'nom' => (string) $c['nom'], 'prefixe' => (string) (int) $c['id'], 'portee' => 'espace'];
        }
        return $o;
    }
    private static function tid(array $e): int { return (int) $e['prefixe']; }
    public function exporter(array $espace): array
    {
        $tid = self::tid($espace); if ($tid < 1) throw new SauvegardesErreur('Espace introuvable');
        return Db::write(function () use ($tid) {            // une seule lecture cohérente
            $tables = []; $n = 0;
            foreach (Schema::tenantTables() as $nom => $def) {
                $cols = array_keys($def[1]);
                $rows = Db::all('SELECT ' . implode(',', array_map(['Db', 'q'], $cols)) . ' FROM ' . Db::q(Db::t($def[0])) . ' WHERE tenant_id = ? ORDER BY seq ASC', [$tid]);
                $tables[$nom] = array_map(function ($r) use ($cols) { $o = []; foreach ($cols as $c) $o[$c] = (string) $r[$c]; return $o; }, $rows); $n += count($rows);
            }
            return ['format' => 'boutika-json', 'tables' => $tables, 'lignes' => $n];
        });
    }
    /** Tout est vérifié AVANT de toucher à la base ; l'écriture se fait sous le verrou (exclusif) donc en transaction : une panne annule tout. */
    public function importer(array $espace, array $contenu): array
    {
        if (($contenu['format'] ?? '') !== 'boutika-json' || !is_array($contenu['tables'] ?? null)) throw new SauvegardesErreur('Contenu de sauvegarde inattendu');
        $defs = Schema::tenantTables(); $tid = self::tid($espace); if ($tid < 1) throw new SauvegardesErreur('Espace introuvable');
        foreach ($contenu['tables'] as $nom => $rows) {
            if (!isset($defs[$nom]) || !is_array($rows)) throw new SauvegardesErreur('Sauvegarde refusée : contenu inattendu dans le fichier');
            $cols = array_keys($defs[$nom][1]);
            foreach ($rows as $r) { if (!is_array($r)) throw new SauvegardesErreur('Sauvegarde refusée : contenu inattendu dans le fichier'); foreach ($r as $c => $v) if (!in_array($c, $cols, true) || !is_scalar($v)) throw new SauvegardesErreur('Sauvegarde refusée : contenu inattendu dans le fichier'); }
        }
        $n = 0;
        foreach ($defs as $nom => $def) {
            $t = Db::q(Db::t($def[0])); $cols = array_keys($def[1]);
            Db::run('DELETE FROM ' . $t . ' WHERE tenant_id = ?', [$tid]);
            $ins = 'INSERT INTO ' . $t . ' (tenant_id,' . implode(',', array_map(['Db', 'q'], $cols)) . ') VALUES (?' . str_repeat(',?', count($cols)) . ')';
            foreach ($contenu['tables'][$nom] ?? [] as $r) { $a = [$tid]; foreach ($cols as $c) $a[] = isset($r[$c]) ? (string) $r[$c] : ''; Db::run($ins, $a); $n++; }
        }
        return ['tables' => count($defs), 'lignes' => $n];
    }
    public function exclusif(callable $f) { return Db::write($f); }
    /** Nom de la boutique affiché à l'écran (réglage « prestataire_nom »), accepté en plus du code et du nom d'annuaire. */
    public function nomsConfirmation(array $espace): array
    {
        if ($espace['portee'] !== 'espace') return [];
        $keep = [Store::tenantId(), Store::tenantCode()];
        try { Store::setTenant(self::tid($espace), $espace['code']); $p = Params::get(); return [(string) ($p['prestataire_nom'] ?? '')]; }
        catch (Throwable $e) { return []; }
        finally { Store::setTenant($keep[0], $keep[1]); }
    }
    public function dossierDonnees(): string { return rtrim((string) (isset(Db::$cfg['data_dir']) ? Db::$cfg['data_dir'] : dirname(__DIR__) . '/data'), '/'); }
    /** Adresse publique (sans « / » final) : `base_url`, sinon l'adresse du site ; jamais relative (la console exige le même hôte). */
    public function urlBase(): string { return rtrim(isset(Db::$cfg['base_url']) && Db::$cfg['base_url'] !== '' ? (string) Db::$cfg['base_url'] : JawlaAdmin::adresse(), '/'); }
    public function cleConfiguree(): string
    {
        if (!empty(Db::$cfg['backup_key'])) return (string) Db::$cfg['backup_key'];
        $k = getenv('BOUTIKA_BACKUP_KEY'); if (!$k && isset($_SERVER['BOUTIKA_BACKUP_KEY'])) $k = $_SERVER['BOUTIKA_BACKUP_KEY'];
        return (string) $k;
    }
}
