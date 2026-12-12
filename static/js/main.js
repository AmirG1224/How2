import { bindBlockEditorEvents } from "./admin/blocks-editor.js";
import { bindBuilderEvents } from "./admin/builders.js";
import { $, S, api, esc, refresh } from "./core.js";
import { bindAppEvents } from "./events.js";
import { bindPlayerEvents } from "./lessons/player.js";
import { render } from "./router.js";
import { bindMealPlannerEvents } from "./tools/meal-planner.js";
import { bindToolEvents } from "./tools/calculators.js";

async function boot() {
  try {
    const s = await api("session");
    S.user = s.user;
    S.csrf = s.csrf;
    await refresh();
    await render();
  } catch (e) {
    $("#main").innerHTML =
      `<div class="empty"><h1>We couldn't load How2.</h1><p>${esc(e.message)}</p>` +
      `<a class="button" href="/">Try again</a></div>`;
  }
}

// Same listener registration order as the old single-file app.js.
bindAppEvents();
boot();
bindBuilderEvents();
bindMealPlannerEvents();
bindToolEvents();
bindPlayerEvents();
bindBlockEditorEvents();
