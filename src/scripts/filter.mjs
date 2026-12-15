/**
 * The filter box in the Token HUD's "Assign Status Effects" palette.
 *
 * The HUD re-renders whenever the actor changes, including each time a status is toggled, so the typed text and the
 * cursor are kept here and restored onto the new element.
 */

const HIDDEN = "isc-hidden";

/** @type {{ uuid: string|null, query: string, input: HTMLInputElement|null, observer: MutationObserver|null }} */
const state = { uuid: null, query: "", input: null, observer: null };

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

function onKeyDown(event, palette) {
  if ( event.isComposing ) return;
  const input = event.currentTarget;

  // Enter must never submit the HUD form. With a single match it toggles that status.
  if ( event.key === "Enter" ) {
    event.preventDefault();
    const shown = applyFilter(palette);
    if ( state.query.trim() && (shown.length === 1) ) {
      input.select();
      shown[0].click();
    }
  }

  // Escape clears the text first. With no text it behaves as it normally does.
  else if ( (event.key === "Escape") && input.value ) {
    event.preventDefault();
    event.stopPropagation();
    input.value = state.query = "";
    applyFilter(palette);
  }
}

/** Focus the box, unless the user is typing somewhere else. */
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
  const prior = (uuid === state.uuid) ? state.input : null;
  if ( uuid !== state.uuid ) state.query = "";
  state.uuid = uuid;

  // The input has no name, and its change event stops here, because the HUD is a form that submits on change.
  const input = document.createElement("input");
  input.type = "text";
  input.className = "isc-filter";
  input.autocomplete = "off";
  input.spellcheck = false;
  input.placeholder = game.i18n.localize("ISC.Filter.Placeholder");
  input.setAttribute("aria-label", input.placeholder);
  input.value = state.query;
  input.addEventListener("input", event => {
    event.stopPropagation();
    state.query = input.value;
    applyFilter(palette);
  });
  input.addEventListener("change", event => event.stopPropagation());
  input.addEventListener("keydown", event => onKeyDown(event, palette));

  const noMatch = document.createElement("div");
  noMatch.className = `isc-no-match ${HIDDEN}`;
  noMatch.textContent = game.i18n.localize("ISC.Filter.NoMatch");

  palette.prepend(input, noMatch);
  applyFilter(palette);
  if ( prior ) input.setSelectionRange(prior.selectionStart, prior.selectionEnd);
  state.input = input;

  // Focus the box when the palette opens and clear it when the palette closes.
  let open = palette.classList.contains("active");
  if ( open ) focusInput(input);
  state.observer?.disconnect();
  state.observer = new MutationObserver(() => {
    const active = palette.classList.contains("active");
    if ( active === open ) return;
    open = active;
    if ( open ) return focusInput(input);
    input.value = state.query = "";
    input.blur();
    applyFilter(palette);
  });
  state.observer.observe(palette, { attributes: true, attributeFilter: ["class"] });
}

export function onCloseTokenHUD() {
  state.observer?.disconnect();
  Object.assign(state, { uuid: null, query: "", input: null, observer: null });
}
