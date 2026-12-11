import { CREATE_TEAM_COPY, TEAM_ICON_NAMES } from './copy.js';
import { teamTile, teamIconSvg } from './team-icons.js';
import { TEAM_ICON_IDS } from '../../shared/team-icons.js';
import { cleanTeamName, validTeamName } from '../../shared/team-rules.js';

let createCount = 0;

// Create a team (team invites spec, Game (title flow)): one card opened from Pick your team. The
// name, the 20 icons and the colours of teams.colors, with an icon and a colour picked at random
// (random: a source in [0, 1), tests pass their own), so a name and Create is enough. A tile beside
// the name shows the choice. The card checks the name with the server's rule (cleanTeamName, then
// validTeamName), calls api.createTeam itself and resolves { team } once the server made it, or
// { team: null } when the server says the player is in a team already (the caller asks `me`
// again), or null for Back or Escape. A taken name or a failure stays on the card with its line.
// teams: config.teams.
export function showTeamCreate(root, { api, teams, random = Math.random, doc = document }) {
  return new Promise((resolve) => {
    createCount += 1;
    const id = `create-${createCount}`;
    const pick = (list) => list[Math.min(list.length - 1, Math.floor(random() * list.length))];
    let icon = pick(TEAM_ICON_IDS);
    let color = pick(teams.colors);

    const backdrop = doc.createElement('div');
    backdrop.className = 'card-backdrop';
    backdrop.innerHTML = `
      <form class="card team-create" role="dialog" aria-modal="true" aria-labelledby="${id}-title" novalidate>
        <h2 class="card__title" id="${id}-title"></h2>
        <label class="register__label" for="${id}-name"></label>
        <div class="team-create__name">
          <span data-slot="tile"></span>
          <input class="register__field" id="${id}-name" name="name" type="text" autocomplete="off" spellcheck="false" />
        </div>
        <p class="account__hint" data-hint="name"></p>
        <p class="account__error" data-error="name" role="alert"></p>
        <div class="register__label" id="${id}-icon"></div>
        <div class="team-create__icons" role="group" aria-labelledby="${id}-icon"></div>
        <div class="register__label" id="${id}-color"></div>
        <div class="team-create__colors" role="group" aria-labelledby="${id}-color"></div>
        <p class="account__error" data-error="form" role="alert"></p>
        <div class="card__actions">
          <button type="submit" class="card__button"></button>
          <button type="button" class="card__button card__button--secondary" data-action="back"></button>
        </div>
      </form>`;
    const form = backdrop.querySelector('form');
    backdrop.querySelector('.card__title').textContent = CREATE_TEAM_COPY.title;
    backdrop.querySelector('label.register__label').textContent = CREATE_TEAM_COPY.name;
    backdrop.querySelector(`#${id}-icon`).textContent = CREATE_TEAM_COPY.icon;
    backdrop.querySelector(`#${id}-color`).textContent = CREATE_TEAM_COPY.color;
    backdrop.querySelector('[data-hint="name"]').textContent = CREATE_TEAM_COPY.nameHint(teams.nameMin, teams.nameMax);
    const name = form.elements.name;
    const submit = backdrop.querySelector('[type="submit"]');
    submit.textContent = CREATE_TEAM_COPY.create;
    const back = backdrop.querySelector('[data-action="back"]');
    back.textContent = CREATE_TEAM_COPY.back;
    const errors = { name: backdrop.querySelector('[data-error="name"]'), form: backdrop.querySelector('[data-error="form"]') };
    let tile = backdrop.querySelector('[data-slot="tile"]');

    const icons = backdrop.querySelector('.team-create__icons');
    for (const choice of TEAM_ICON_IDS) {
      const button = doc.createElement('button');
      button.type = 'button';
      button.className = 'team-create__icon';
      button.dataset.icon = choice;
      button.title = TEAM_ICON_NAMES[choice] ?? choice;
      button.setAttribute('aria-label', TEAM_ICON_NAMES[choice] ?? choice);
      button.innerHTML = teamIconSvg(choice, 22);
      button.addEventListener('click', () => {
        icon = choice;
        paint();
      });
      icons.append(button);
    }
    const colors = backdrop.querySelector('.team-create__colors');
    teams.colors.forEach((value, index) => {
      const swatch = doc.createElement('button');
      swatch.type = 'button';
      swatch.className = 'team-create__color';
      swatch.dataset.color = value;
      swatch.style.background = value;
      swatch.setAttribute('aria-label', `${CREATE_TEAM_COPY.color} ${index + 1}`);
      swatch.addEventListener('click', () => {
        color = value;
        paint();
      });
      colors.append(swatch);
    });

    function paint() {
      for (const choice of icons.children) {
        const on = choice.dataset.icon === icon;
        choice.setAttribute('aria-pressed', String(on));
        choice.style.background = on ? color : '';
        choice.style.color = on ? teams.tileInk : '';
      }
      for (const swatch of colors.children) swatch.setAttribute('aria-pressed', String(swatch.dataset.color === color));
      const next = teamTile({ icon, color }, 44, { tileInk: teams.tileInk, doc });
      tile.replaceWith(next);
      tile = next;
    }
    paint();

    let busy = false;

    function clearErrors() {
      errors.name.textContent = '';
      errors.form.textContent = '';
      name.removeAttribute('aria-invalid');
    }

    function refuseName(message) {
      errors.name.textContent = message;
      name.setAttribute('aria-invalid', 'true');
      name.focus();
    }

    function finish(result) {
      doc.removeEventListener('keydown', onKeydown);
      backdrop.remove();
      resolve(result);
    }

    function onKeydown(event) {
      if (event.code !== 'Escape') return;
      // The tank's own Escape (pause) must not see this one; the picker under this card ignores
      // Escape while the card is open.
      event.stopPropagation();
      finish(null);
    }

    async function onSubmit(event) {
      event.preventDefault();
      if (busy) return;
      clearErrors();
      const clean = cleanTeamName(name.value);
      if (!validTeamName(clean, { teams })) return refuseName(CREATE_TEAM_COPY.nameError(teams.nameMin, teams.nameMax));
      busy = true;
      submit.disabled = true;
      const answer = await api.createTeam({ name: clean, icon, color });
      busy = false;
      submit.disabled = false;
      if (!backdrop.isConnected) return;
      if ((answer.status === 201 || answer.status === 200) && answer.body?.team) return finish({ team: answer.body.team });
      const code = answer.body?.error;
      if (code === 'in-team') return finish({ team: null });
      if (code === 'name-taken') return refuseName(CREATE_TEAM_COPY.nameTaken);
      if (code === 'name') return refuseName(CREATE_TEAM_COPY.nameError(teams.nameMin, teams.nameMax));
      errors.form.textContent = CREATE_TEAM_COPY.failed;
    }

    name.addEventListener('input', () => {
      if (errors.name.textContent) clearErrors();
    });
    form.addEventListener('submit', onSubmit);
    back.addEventListener('click', () => finish(null), { once: true });
    doc.addEventListener('keydown', onKeydown);
    root.append(backdrop);
    name.focus();
  });
}
