export const MESSAGE_BOX = /\b(message|reply|chat|comment|post|tweet)\b/i;
export const TEXT_ROLES = new Set<string | undefined>(['TextField', 'TextArea', 'SearchField', 'ComboBox']);
export const CONTENT_ROLES = new Set<string | undefined>([
  'Link',
  'Row',
  'Cell',
  'StaticText',
  'Heading',
  ...TEXT_ROLES,
]);
const MAX_BUTTON_WORDS = 8;
const MAX_LINK_WORDS = 3;

const FINAL_START =
  /^(re)?(send|post|publish|tweet|delete|remove|erase|trash|empty|discard|buy|pay|purchase|checkout|check out|order|subscribe|unsubscribe|donate|transfer|withdraw|confirm|submit|merge|approve|accept|deploy|sign out|log out|deactivate|revoke|reset|uninstall|invite|share|book|reserve|apply|allow|grant|install|agree|authori[sz]e)\b/i;
const FINAL_VERB =
  /\b(send|delete|remove|erase|buy|pay|payment|purchase|checkout|order|post|publish|submit|unsubscribe|subscribe|transfer|bin|trash|clear (all|history|data)|(cancel|end) (my |your |the )?(subscription|plan|order|membership)|merge|confirm|deploy|uninstall)\b/i;
const FINAL_ELSEWHERE = new RegExp(
  String.raw`(?<!\p{L})(?:senden|abschicken|absenden|löschen|entfernen|kaufen|bezahlen|bestellen|veröffentlichen|bestätigen|überweisen|buchen|abonnieren|kündigen|envoyer|supprimer|effacer|acheter|payer|commander|publier|confirmer|valider|réserver|virer|enviar|eliminar|borrar|comprar|pagar|publicar|confirmar|reservar|excluir|apagar|invia|elimina|cancella|acquista|compra|paga|pubblica|conferma|ordina|prenota|verzenden|versturen|verwijderen|kopen|betalen|plaatsen|bevestigen)(?!\p{L})|发送|發送|删除|刪除|购买|購買|支付|付款|提交|确认|確認|发布|發布|送信|削除|購入`,
  'iu',
);
const LOOKS_ONLY = /^(view|show|see|sort|filter|search|copy|go to|back to|undo)\b/i;
const FINAL_AFTER_WRITING = /^(add (a )?)?(reply|comment|answer|respond|save|done|ok|yes|continue|update)\b/i;

export function isFinal(
  label: unknown,
  { role = 'Button', typed = false }: { role?: string; typed?: boolean } = {},
) {
  const name = String(label || '').trim();
  const words = name.split(/\s+/).length;
  if (!name || LOOKS_ONLY.test(name)) return false;
  const isShort = words <= (CONTENT_ROLES.has(role) ? MAX_LINK_WORDS : MAX_BUTTON_WORDS);
  if (!isShort) return false;
  if (FINAL_ELSEWHERE.test(name)) return true;
  if (CONTENT_ROLES.has(role)) return FINAL_START.test(name);
  if (FINAL_START.test(name) || FINAL_VERB.test(name)) return true;
  return typed && role !== 'Option' && FINAL_AFTER_WRITING.test(name);
}
