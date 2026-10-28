<?php
/** E-mails : texte + version HTML mise en page, par la fonction mail() de PHP (adresse d'expédition : mail_from). */
class Mail
{
    public static $sent = [];   // copie des messages (essais)
    private static function esc($s) { return htmlspecialchars((string) $s, ENT_QUOTES, 'UTF-8'); }
    public static function send($o)
    {
        $html = '<div style="font:15px/1.55 system-ui,sans-serif;color:#1d2733;max-width:560px;margin:auto;padding:16px">'
            . '<div style="font-weight:700;font-size:18px;color:#3F7D1E;margin-bottom:12px">' . self::esc(Cfg::NOM) . '</div>'
            . '<div style="white-space:pre-wrap">' . self::esc($o['body']) . '</div>'
            . (!empty($o['cta']) ? '<p style="margin:20px 0"><a href="' . self::esc($o['cta']['url']) . '" style="background:#3F7D1E;color:#fff;text-decoration:none;padding:11px 20px;border-radius:10px;font-weight:600">' . self::esc($o['cta']['label']) . '</a></p>' : '')
            . '<div style="color:#6b7785;font-size:12px;margin-top:24px">' . self::esc(Cfg::COPYRIGHT) . '</div></div>';
        self::$sent[] = ['to' => $o['to'], 'replyTo' => isset($o['replyTo']) ? $o['replyTo'] : null, 'subject' => $o['subject'], 'body' => $o['body']];
        if (!empty(Db::$cfg['mail_log'])) file_put_contents(Db::$cfg['mail_log'], json_encode(self::$sent[count(self::$sent) - 1], JSON_UNESCAPED_UNICODE) . "\n", FILE_APPEND | LOCK_EX);
        if (!empty(Db::$cfg['mail_disabled'])) return;
        $b = 'bk' . bin2hex(random_bytes(6));
        $headers = ['MIME-Version: 1.0', 'From: ' . (isset(Db::$cfg['mail_from']) ? Db::$cfg['mail_from'] : 'Boutika <noreply@localhost>'), 'Content-Type: multipart/alternative; boundary="' . $b . '"'];
        if (!empty($o['replyTo'])) $headers[] = 'Reply-To: ' . preg_replace('/[\r\n]+/', '', $o['replyTo']);
        $body = "--$b\r\nContent-Type: text/plain; charset=UTF-8\r\n\r\n" . $o['body'] . "\r\n--$b\r\nContent-Type: text/html; charset=UTF-8\r\n\r\n" . $html . "\r\n--$b--";
        @mail(preg_replace('/[\r\n]+/', '', $o['to']), '=?UTF-8?B?' . base64_encode(preg_replace('/[\r\n]+/', ' ', $o['subject'])) . '?=', $body, implode("\r\n", $headers));
    }
}
