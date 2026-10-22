/** E-mails : texte + version HTML mise en page (bouton d'action facultatif). */
var Mail = (function () {
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function send(o) {
    var html = '<div style="font:15px/1.55 system-ui,sans-serif;color:#1d2733;max-width:560px;margin:auto;padding:16px">' +
      '<div style="font-weight:700;font-size:18px;color:#3F7D1E;margin-bottom:12px">' + esc(CFG.NOM) + '</div>' +
      '<div style="white-space:pre-wrap">' + esc(o.body) + '</div>' +
      (o.cta ? '<p style="margin:20px 0"><a href="' + esc(o.cta.url) + '" style="background:#3F7D1E;color:#fff;text-decoration:none;padding:11px 20px;border-radius:10px;font-weight:600">' + esc(o.cta.label) + '</a></p>' : '') +
      '<div style="color:#6b7785;font-size:12px;margin-top:24px">' + esc(CFG.COPYRIGHT) + '</div></div>';
    var m = { to: o.to, subject: o.subject, body: o.body, htmlBody: html, name: CFG.NOM };
    if (o.replyTo) m.replyTo = o.replyTo;
    MailApp.sendEmail(m);
  }
  return { send: send };
})();
