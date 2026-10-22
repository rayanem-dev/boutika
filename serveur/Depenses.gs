/** Dépenses de la boutique (loyer, électricité, salaires…) : elles entrent dans le résultat. */
var Depenses = (function () {
  function liste(u, o) {
    o = o || {}; var du = Dates.valid(o.du) ? o.du : Dates.addDays(Dates.today(), -30); var au = Dates.valid(o.au) ? o.au : Dates.today();
    return Store.readWhile('Depenses', function (d) { return d.jour >= du; }).filter(function (d) { return d.jour <= au; }).reverse().map(function (d) { d.montant = num_(d.montant); return d; });
  }
  function save(u, o) {
    o = o || {}; var m = round2_(num_(o.montant)); if (!(m > 0)) throw httpErr_('Montant invalide');
    var lib = clip_(o.libelle, 120); if (lib.length < 2) throw httpErr_('Libellé obligatoire');
    var jour = Dates.valid(o.jour) ? o.jour : Dates.today(); if (jour > Dates.today()) throw httpErr_('Date dans le futur');
    var d = { id: newId_('D'), date: Dates.now(), jour: jour, categorie: clip_(o.categorie, 40) || 'Divers', libelle: lib, montant: String(m), agent_nom: u.nom };
    Store.append('Depenses', d); d.montant = m; return d;
  }
  function supprimer(u, id) { Store.remove('Depenses', id); return { supprime: id }; }
  return { liste: liste, save: save, supprimer: supprimer };
})();
