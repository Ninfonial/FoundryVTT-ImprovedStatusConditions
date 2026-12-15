import { MODULE_ID } from "./constants.mjs";
import { onChangeActiveEffect, onCloseTokenHUD, onRenderTokenHUD } from "./hud.mjs";
import { onRefreshToken, refreshAllLabels } from "./labels.mjs";

Hooks.once("init", () => {
  const register = (key, name, config) => game.settings.register(MODULE_ID, key, {
    name: `ISC.Settings.${name}.Name`,
    hint: `ISC.Settings.${name}.Hint`,
    config: true,
    onChange: refreshAllLabels,
    ...config
  });

  register("showLabels", "ShowLabels", { scope: "client", type: Boolean, default: true });
  register("labelPosition", "Position", {
    scope: "client",
    type: String,
    default: "beside",
    choices: {
      beside: "ISC.Settings.Position.Beside",
      right: "ISC.Settings.Position.Right",
      above: "ISC.Settings.Position.Above",
      below: "ISC.Settings.Position.Below"
    }
  });
  register("labelFontSize", "FontSize", {
    scope: "client", type: Number, default: 12, range: { min: 8, max: 20, step: 1 }
  });
  register("labelAudience", "Audience", {
    scope: "world",
    type: String,
    default: "all",
    choices: {
      all: "ISC.Settings.Audience.All",
      owner: "ISC.Settings.Audience.Owner",
      gm: "ISC.Settings.Audience.GM"
    }
  });
});

Hooks.on("renderTokenHUD", onRenderTokenHUD);
Hooks.on("closeTokenHUD", onCloseTokenHUD);
Hooks.on("refreshToken", onRefreshToken);
for ( const action of ["create", "update", "delete"] ) Hooks.on(`${action}ActiveEffect`, onChangeActiveEffect);
