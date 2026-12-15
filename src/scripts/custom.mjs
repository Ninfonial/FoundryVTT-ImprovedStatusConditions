/**
 * Custom conditions: reminders with a name of the user's choosing and no rules attached.
 *
 * Each one is an Active Effect with no changes and no statuses. Foundry draws its icon like any other, so it gets its
 * text on the token from labels.mjs.
 */
import { MODULE_ID } from "./constants.mjs";

const FLAG = "customCondition";
const ICON = `modules/${MODULE_ID}/icons/custom-condition.svg`;
const MAX_NAME_LENGTH = 60;

const getCustomConditions = actor => actor.effects.filter(e => e.getFlag(MODULE_ID, FLAG));

async function addCustomCondition(actor, name) {
  // Adding the same name twice does nothing, except to switch it back on if it was disabled on the sheet.
  const existing = getCustomConditions(actor).find(e => e.name.toLowerCase() === name.toLowerCase());
  if ( existing ) {
    if ( existing.disabled ) await existing.update({ disabled: false });
    return;
  }
  await ActiveEffect.implementation.create({
    name,
    img: ICON,
    showIcon: CONST.ACTIVE_EFFECT_SHOW_ICON.ALWAYS,
    flags: {
      [MODULE_ID]: { [FLAG]: true },
      dnd5e: { isTemporary: true } // Lists it under Temporary Effects on the sheet
    }
  }, { parent: actor });
}

/** Rebuild the list of this token's custom conditions. Clicking one removes it. */
function renderList(list, actor) {
  list.replaceChildren(...getCustomConditions(actor).map(effect => {
    const button = document.createElement("button");
    button.type = "button"; // The HUD is a form, and any other type would submit it
    button.className = "isc-custom-condition";
    const label = game.i18n.format("ISC.Custom.Remove", { name: effect.name });
    button.dataset.tooltipText = label;
    button.setAttribute("aria-label", label);
    const name = document.createElement("span");
    name.textContent = effect.name;
    const icon = document.createElement("i");
    icon.className = "fa-solid fa-xmark";
    icon.inert = true;
    button.append(name, icon);
    button.addEventListener("click", event => {
      event.preventDefault();
      event.stopPropagation();
      button.disabled = true;
      actor.effects.get(effect.id)?.delete();
    });
    return button;
  }));
}

/**
 * Create the custom condition box and list for the HUD.
 * @param {Actor} actor
 * @param {(input: HTMLInputElement) => void} onClear    Called after the box is emptied by adding a condition.
 * @returns {{ section: HTMLElement, input: HTMLInputElement, refresh: () => void }}
 */
export function createCustomSection(actor, onClear) {
  const section = document.createElement("div");
  section.className = "isc-custom";

  const input = document.createElement("input");
  input.type = "text";
  input.className = "isc-input isc-custom-input";
  input.maxLength = MAX_NAME_LENGTH;
  input.placeholder = game.i18n.localize("ISC.Custom.Placeholder");
  input.addEventListener("keydown", event => {
    if ( event.isComposing || (event.key !== "Enter") ) return;
    event.preventDefault();
    const name = input.value.trim().replace(/\s+/g, " ");
    if ( !name ) return;
    input.value = "";
    onClear(input);
    addCustomCondition(actor, name);
  });

  const list = document.createElement("div");
  list.className = "isc-custom-list";
  const refresh = () => renderList(list, actor);
  refresh();

  section.append(input, list);
  return { section, input, refresh };
}
