<?php
/** Nouveautés par version (port de serveur/Changelog.gs ; données dans changelog.json). « # » = gérants et responsables, « § » = éditeur. */
class Changelog
{
    public static function view($mode)
    {
        $out = [];
        foreach (json_decode(file_get_contents(__DIR__ . '/changelog.json'), true) as $v) {
            $pts = [];
            foreach ($v['points'] as $p) {
                if (strpos($p, '§ ') === 0) { if ($mode !== 'proprio') continue; }
                elseif (strpos($p, '# ') === 0) { if ($mode !== 'proprio' && $mode !== 'staff') continue; }
                $pts[] = preg_replace('/^[§#] /u', '', $p);
            }
            if ($pts) $out[] = ['v' => $v['v'], 'date' => $v['date'], 'titre' => $v['titre'], 'points' => $pts];
        }
        return $out;
    }
    public static function current() { $c = json_decode(file_get_contents(__DIR__ . '/changelog.json'), true); return $c[0]['v']; }
}
