# What the first version's UI has, and what it leaves out

The first version is the spec's phase 1, the MVP: today's product, joined, that a new person
can start alone. Read the spec's "Phase 1 is the MVP" for the product; this page is what
its screens hold.

Check: **[QA]** a screen that draws something from "Left out" is a finding (rule broken:
this page). **[test]** the phase 2 flag is off in every build, and no phase 2 command is in
the registry.

## In the first version

| Piece | What the screens have |
|---|---|
| Surfaces | **The desktop app** (Pepe, 2 Dec 2026). The app on the web comes after it, with the same design. The bb extension (aweb inside bb, in the user's theme) follows this system too. Mobile is kept possible, not built: every design keeps bb's compact rules (≤767 px, touch sizes, drawers). |
| Pages in the sidebar | Home, Automations, Organization. Then the agents. Then the pages the user added. The foot: New agent, and a gear for Settings. |
| Home | Needs you (answer in place), Waits for your yes (admins), You asked, Working now, Problems. |
| An agent | Threads (default) or a terminal; the question with numbered choices; the side panel (Threads, Info, tabs the user added); a hosted agent (no terminal view). |
| New agent | A thread that has not started: header (name, Soul, Team), an empty thread, the composer with Options (Model, Effort, Machine). |
| Automations | Two tabs: Automations, Runs. An automation's page is one statement: When, Soul, Where. A run opens the agent's thread. |
| Organization | Four tabs: Teams (Overview first, then List), Souls, Capabilities, Machines. Then a team's page (six tabs), Admins, History of changes (admins), a soul's page, a capability's page, a machine's page. |
| You | Your id, invitations, organizations, machines, agents, what you allowed. |
| The aweb agent | The dock at the bottom right; the request line under the title of each Organization page and of Automations; its conversation in a sheet at the right. |
| Over a page | The list of everything (Ctrl K), all keys (?), the organization switcher, pickers, a row's menu, the sheet at the right, confirm in place, tooltips, feedback. |
| Moldable UI | A page, a panel tab or a command the user asks the aweb agent for. It uses the same slots as ours. |
| Themes | bb light, bb dark, and any theme a person makes. |
| Who sees what | A person sees what their teams give them. An admin also sees every team in the overview, and History of changes. |

## Left out of the first version

Never draw these. If a design needs one, say so to your person.

- **Onboarding** (Pepe, 2 Dec 2026: "we are not going to do onboarding yet"): the first run
  and the web dashboard (sign in, invitations, organizations, get the app). The reference
  screens have both; `pages.md` keeps their patterns for later. Don't build them yet.
- **The app on the web** comes after the desktop app. Design nothing that only the web needs.
- **Phase 2:** sandboxes, secrets, a machine that belongs to a team, an automation pinned to
  a sandbox. The words "ephemeral" and "permanent".
- The sign-in itself and the download itself (the web dashboard links to them).
- A difference between the app on the web and on the desktop.
- Machines and automations of the Admins team.
- Making an always-on automation.
- Swapping a default capability for another on one soul.
- A request that rents a machine.
- A case for an organization with no person.
- An agent in two teams, on any screen.
- Who can host an agent, and what it costs.
- One soul with different capabilities in two teams.
- Budgets (the worst case of the reference screens has a user's tab "Budgets": it is a
  user's page, not ours).

## Not designed yet (in scope, no screen)

These are in the first version and have no reference screen. Design them by this system,
and show them to your person before anyone builds them.

- A page for another person (their teams and their agents; spec feature 14).
- When a message starts a new thread, and when it goes on in the last one.
- Keys for most commands (`commands.md`).
- Comments on a published page reaching the agent (spec feature 16).
- The terminal (the `aw` command line): it uses the same words and commands; its look is
  not in this system.
