/**
 * The text boxes in the Token HUD's "Assign Status Effects" palette: the filter above the icons and the custom
 * condition box below them.
 *
 * The HUD re-renders whenever the actor changes, including each time a status is toggled, so the typed text, the
 * cursor and which box was in use are kept here and restored onto the new elements.
 */
import { createCustomSection } from "./custom.mjs";

const HIDDEN = "isc-hidden";

const initialState = () => ({
  actor: null,
  uuid: null,
  query: "",
  customText: "",
  /** Was the user in the custom box? If not, the filter is the box that gets the cursor. */
  inCustomBox: false,
  filterInput: null,
  customInput: null,
  refreshCustom: null,
  observer: null
});
const state = initialState();

/** Fold case and accents so that "etourdi" finds "Étourdi". */
function normalize(text) {
  return String(text ?? "").normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().trim();
}

/** The searchable text of a status icon: its configured name and id or, for other modules' icons, its tooltip. */
function searchText(icon) {
  const { statusId, tooltipText, tooltip } = icon.dataset;
  const name = CONFIG.statusEffects[statusId]?.name;
  if ( name ) return normalize(`${game.i18n.localize(name)} ${statusId}`);
  return normalize(tooltipText || tooltip || icon.title || icon.getAttribute("aria-label") || statusId);
}

/** The element to hide for an icon: the icon itself, or the row another module has wrapped around it. */
function cellOf(icon, palette) {
  let cell = icon;
  while ( (cell.parentElement !== palette) && (cell.parentElement.querySelectorAll(".effect-control").length === 1) ) {
    cell = cell.parentElement;
  }
  return cell;
}

/**
 * Show only the icons that match the query. Every typed word must appear somewhere in the status.
 * @returns {HTMLElement[]} The icons that are still shown.
 */
function applyFilter(palette) {
  const words = normalize(state.query).split(/\s+/).filter(Boolean);
  const shown = [];
  for ( const icon of palette.querySelectorAll(".effect-control") ) {
    const text = searchText(icon);
    const match = words.every(word => text.includes(word));
    cellOf(icon, palette).classList.toggle(HIDDEN, !match);
    if ( match ) shown.push(icon);
  }
  palette.querySelector(".isc-no-match")?.classList.toggle(HIDDEN, shown.length > 0);
  return shown;
}

/**
 * Give an element the full width of the icon grid. This is set here, not in the stylesheet, so that a browser holding
 * an outdated stylesheet after an update cannot squeeze the element into a single icon's cell.
 */
function spanPalette(element) {
  element.style.gridColumn = "1 / -1";
}

/** Settings shared by both boxes. They have no name and their change event stops here: the HUD submits on change. */
function prepareInput(input, value) {
  spanPalette(input);
  input.style.width = "100%";
  input.autocomplete = "off";
  input.spellcheck = false;
  input.setAttribute("aria-label", input.placeholder);
  input.value = value;
  input.addEventListener("change", event => event.stopPropagation());
  input.addEventListener("keydown", event => {
    // Escape clears the text first. With no text it behaves as it normally does.
    if ( event.isComposing || (event.key !== "Escape") || !input.value ) return;
    event.preventDefault();
    event.stopPropagation();
    input.value = "";
    input.dispatchEvent(new Event("input"));
  });
}

function createFilterInput(palette) {
  const input = document.createElement("input");
  input.type = "text";
  input.className = "isc-input isc-filter";
  input.placeholder = game.i18n.localize("ISC.Filter.Placeholder");
  prepareInput(input, state.query);
  input.addEventListener("input", event => {
    event.stopPropagation();
    state.query = input.value;
    applyFilter(palette);
  });
  input.addEventListener("keydown", event => {
    if ( event.isComposing || (event.key !== "Enter") ) return;
    event.preventDefault(); // Enter must never submit the HUD form

    // With a single match, Enter toggles that status.
    const shown = applyFilter(palette);
    if ( state.query.trim() && (shown.length === 1) ) {
      input.select();
      shown[0].click();
    }
  });
  return input;
}

function createCustom(actor) {
  const custom = createCustomSection(actor, () => state.customText = "");
  const { input } = custom;
  prepareInput(input, state.customText);
  input.addEventListener("input", event => {
    event.stopPropagation();
    state.customText = input.value;
  });
  input.addEventListener("focus", () => state.inCustomBox = true);

  // Wait a moment before deciding that the user left, since a re-render can also take the focus away.
  input.addEventListener("blur", () => setTimeout(() => {
    if ( input.isConnected && (document.activeElement !== input) ) state.inCustomBox = false;
  }));
  return custom;
}

/** Focus a box, unless the user is typing somewhere else. */
function focusInput(input) {
  const active = document.activeElement;
  if ( active?.matches("input, textarea, select, [contenteditable], prose-mirror") && active !== input ) return;
  input.focus({ preventScroll: true });
}

export function onRenderTokenHUD(app, element) {
  const palette = element.querySelector(".status-effects");
  if ( !palette || palette.querySelector(".isc-filter") ) return;

  // Start fresh when the HUD moves to a different token.
  const uuid = app.document?.uuid ?? null;
  state.observer?.disconnect();
  if ( uuid !== state.uuid ) Object.assign(state, initialState(), { uuid });
  const { filterInput: priorFilter, customInput: priorCustom } = state;

  const filter = state.filterInput = createFilterInput(palette);
  const noMatch = document.createElement("div");
  spanPalette(noMatch);
  noMatch.className = `isc-no-match ${HIDDEN}`;
  noMatch.textContent = game.i18n.localize("ISC.Filter.NoMatch");
  palette.prepend(filter, noMatch);
  applyFilter(palette);
  if ( priorFilter ) filter.setSelectionRange(priorFilter.selectionStart, priorFilter.selectionEnd);

  // Custom conditions need an actor to hold them.
  const actor = state.actor = app.document?.actor ?? null;
  const custom = actor ? createCustom(actor) : null;
  state.customInput = custom?.input ?? null;
  state.refreshCustom = custom?.refresh ?? null;
  if ( custom ) {
    spanPalette(custom.list);
    palette.append(custom.input, custom.list);
    if ( priorCustom ) custom.input.setSelectionRange(priorCustom.selectionStart, priorCustom.selectionEnd);
  }

  // Opening the palette puts the cursor in the filter. A re-render puts it back in the box that was in use.
  let open = palette.classList.contains("active");
  if ( open ) focusInput((state.inCustomBox && custom) ? custom.input : filter);

  // Closing the palette clears both boxes.
  state.observer = new MutationObserver(() => {
    const active = palette.classList.contains("active");
    if ( active === open ) return;
    open = active;
    if ( open ) return focusInput(filter);
    Object.assign(state, { query: "", customText: "", inCustomBox: false });
    for ( const input of [filter, custom?.input] ) {
      if ( !input ) continue;
      input.value = "";
      input.blur();
    }
    applyFilter(palette);
  });
  state.observer.observe(palette, { attributes: true, attributeFilter: ["class"] });
}

export function onCloseTokenHUD() {
  state.observer?.disconnect();
  Object.assign(state, initialState());
}

/** Keep the list of custom conditions current, whether or not Foundry re-renders the HUD for this change. */
export function onChangeActiveEffect(effect) {
  if ( state.actor && (effect.parent === state.actor) ) state.refreshCustom?.();
}
