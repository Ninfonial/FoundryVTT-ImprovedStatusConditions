/**
 * Small text on tokens naming the effects whose icons Foundry draws there.
 *
 * The text lives in its own container next to Token#effects. Foundry lays out every child of Token#effects as if it
 * were an icon, so nothing is added there.
 */
import { MODULE_ID } from "./constants.mjs";

const MAX_LENGTH = 28;

/** @type {WeakMap<Token, PIXI.Container>} */
const containers = new WeakMap();

const setting = key => game.settings.get(MODULE_ID, key);

/* -------------------------------------------- */
/*  Content                                     */
/* -------------------------------------------- */

/** The effects that Foundry draws as icons on a token: the same test as Token#_drawEffects in v14. */
function getDrawnEffects(actor) {
  const { ALWAYS, CONDITIONAL } = CONST.ACTIVE_EFFECT_SHOW_ICON;
  return (actor?.appliedEffects ?? []).filter(e => e.img
    && ((e.showIcon === ALWAYS) || ((e.showIcon === CONDITIONAL) && e.isTemporary)));
}

/**
 * The text for one effect.
 * - Named after its status ("Restrained", "Exhaustion (2)", "Concentrating: Bless"): the effect's name.
 * - Grants a status under another name ("Web"): the status, since that is what the icon does not tell you.
 * - Grants no status ("Bless"): the effect's name.
 */
function getLabel(effect) {
  const ids = Array.from(effect.statuses ?? []);

  // Leave out statuses that another one already implies, such as Incapacitated alongside Paralyzed.
  const implied = new Set(ids.flatMap(id => CONFIG.statusEffects[id]?.statuses ?? []));
  const names = ids
    .filter(id => !implied.has(id))
    .map(id => CONFIG.statusEffects[id]?.name)
    .filter(Boolean)
    .map(name => game.i18n.localize(name));

  const own = effect.name.toLowerCase();
  const useOwnName = !names.length || names.some(name => own.includes(name.toLowerCase()));
  const label = useOwnName ? effect.name : names.join(", ");
  return label.length > MAX_LENGTH ? `${label.slice(0, MAX_LENGTH - 1).trimEnd()}…` : label;
}

function canSeeLabels(token) {
  if ( !setting("showLabels") ) return false;
  switch ( setting("labelAudience") ) {
    case "gm": return game.user.isGM;
    case "owner": return game.user.isGM || !!token.actor?.isOwner;
    default: return true;
  }
}

/**
 * One entry for each drawn icon, in drawing order. The label is null where the system hides the effect's identity
 * from this user, for example an effect from an unidentified item.
 */
function getEntries(token) {
  if ( !canSeeLabels(token) ) return [];
  const effects = getDrawnEffects(token.actor);
  const overlay = effects.findLast(e => e.getFlag("core", "overlay"));
  return effects.map(e => ({ label: e.isConcealed ? null : getLabel(e), isOverlay: e === overlay }));
}

/* -------------------------------------------- */
/*  Drawing                                     */
/* -------------------------------------------- */

/** Recreate the text objects, but only if what they say or their size has changed. */
function drawLabels(token) {
  const entries = getEntries(token);
  const fontSize = setting("labelFontSize") * canvas.dimensions.uiScale;
  const key = JSON.stringify([fontSize, entries]);

  let container = containers.get(token);
  if ( container?.destroyed || (container && (container.parent !== token)) ) container = null;
  if ( container?.iscKey === key ) return container;

  if ( !container ) {
    container = new PIXI.Container();
    container.eventMode = "none";
    containers.set(token, container);
    const index = token.children.indexOf(token.effects);
    if ( index >= 0 ) token.addChildAt(container, index + 1);
    else token.addChild(container);
  }

  const { PreciseText } = foundry.canvas.containers;
  for ( const child of container.removeChildren() ) child.destroy();
  const style = PreciseText.getTextStyle({
    fontSize,
    fill: 0xFFFFFF,
    stroke: 0x000000,
    strokeThickness: Math.max(2, fontSize / 4)
  });
  container.iscEntries = entries.map(entry => {
    if ( !entry.label ) return { ...entry, text: null };
    return { ...entry, text: container.addChild(new PreciseText(entry.label, style)) };
  });
  container.iscKey = key;
  return container;
}

/** The status icons that are currently drawn, without their background and the large overlay. */
function getIconRects(token) {
  const { bg, overlay, children } = token.effects;
  return children
    .filter(c => (c !== bg) && (c !== overlay) && (c instanceof PIXI.Sprite))
    .map(c => ({
      x: c.x - ((c.anchor?.x ?? 0) * c.width),
      y: c.y - ((c.anchor?.y ?? 0) * c.height),
      width: c.width,
      height: c.height
    }));
}

function place(text, x, y, anchorX, anchorY) {
  text.anchor.set(anchorX, anchorY);
  text.position.set(x, y);
}

function layoutLabels(token, container) {
  const entries = container.iscEntries;
  const texts = entries.map(e => e.text).filter(Boolean);
  if ( !texts.length ) return;
  for ( const text of texts ) text.scale.set(1);

  const { w, h } = token;
  const gap = 3 * canvas.dimensions.uiScale;
  const lineHeight = texts[0].height;

  switch ( setting("labelPosition") ) {
    case "above": {
      const offset = token.tooltip?.text ? token.tooltip.height : 0; // Leave room for the elevation
      texts.forEach((t, i) => place(t, w / 2, -gap - offset - ((texts.length - 1 - i) * lineHeight), 0.5, 1));
      return;
    }
    case "below": {
      const hasName = token.document.displayName !== CONST.TOKEN_DISPLAY_MODES.NONE;
      const offset = hasName ? (token.nameplate?.height ?? 0) : 0; // Leave room for the name, even when not hovered
      texts.forEach((t, i) => place(t, w / 2, h + gap + offset + (i * lineHeight), 0.5, 0));
      return;
    }
    case "right":
      texts.forEach((t, i) => place(t, w + gap, i * lineHeight, 0, 0));
      return;
  }

  // Beside the icons. With one column of icons, each name sits level with its own icon.
  const icons = getIconRects(token);
  const rows = entries.filter(e => !e.isOverlay);
  const right = Math.max(0, ...icons.map(r => r.x + r.width));
  const isOneColumn = icons.every(r => Math.abs(r.x - icons[0].x) < 1);
  if ( isOneColumn && (icons.length === rows.length) ) {
    rows.forEach(({ text }, i) => {
      if ( text ) place(text, right + gap, icons[i].y + (icons[i].height / 2), 0, 0.5);
    });
    const bottom = Math.max(0, ...icons.map(r => r.y + r.height));
    const overlay = entries.find(e => e.isOverlay)?.text;
    if ( overlay ) place(overlay, right + gap, bottom, 0, 0);
    return;
  }

  // With several columns, list the names to the right of all icons, shrinking them a little to fit the token.
  const scale = Math.clamp(h / (texts.length * lineHeight), 0.7, 1);
  texts.forEach((text, i) => {
    text.scale.set(scale);
    place(text, right + gap, i * lineHeight * scale, 0, 0);
  });
}

/* -------------------------------------------- */
/*  Hooks                                       */
/* -------------------------------------------- */

/**
 * This runs on every animation frame while a token moves, so text is only touched when a relevant flag is set.
 * Foundry sets refreshEffects once it has finished drawing the icons.
 */
export function onRefreshToken(token, flags) {
  if ( !token.effects || token.effects.destroyed ) return;
  let container = containers.get(token);
  const isMissing = !container || container.destroyed || (container.parent !== token);
  if ( isMissing || flags.refreshEffects || flags.refreshNameplate || flags.refreshTooltip ) {
    container = drawLabels(token);
    layoutLabels(token, container);
  }
  container.visible = token.effects.visible;
}

export function refreshAllLabels() {
  if ( !canvas?.ready ) return;
  for ( const token of canvas.tokens.placeables ) token.renderFlags.set({ refreshEffects: true });
}
