# Skills Toolkit

Eight third-party Claude Code skills collected for the build (2026-12-07). All are public GitHub repos; each SKILL.md was read and bundled scripts were scanned — no remote execution, secret access or data upload found.

**Where they run:** Claude Code (VS Code / terminal). They are multi-file packages (scripts, style libraries, templates).
**Rule:** every skill carries its own taste. `decisions.md` wins; skills are for execution and review, not for setting direction.

---

| # | Skill | What it does | When we use it | Watch out |
|---|---|---|---|---|
| 1 | **Hallmark** · `nutlope/hallmark` | Makes new pages look designed, not generated; includes a sloplint check | Starting new pages; checking for "AI look" | Auto-triggers only on new builds; call `/hallmark` explicitly for existing pages |
| 2 | **UI/UX Pro Max** · `nextlevelbuilder/ui-ux-pro-max-skill` | Large design knowledge base: styles, palettes, type pairings, components, accessibility | Type pairing, accessibility and responsive questions | Palette and style are already decided — don't let it re-pick |
| 3 | **Taste Skill** · `Leonxlnx/taste-skill` | Art direction, composition, finish; screenshot review script | Figma → code, checking overall finish and consistency | Strong opinions, may clash with Hallmark; our docs win |
| 4 | **Scroll World** · `oso95/scroll-world` | Turns a landing page into a 3D fly-through scroll | Possibly the home camera move only | Tension with the quiet tone — use with care |
| 5 | **Jakub's Skills** · `jakubkrehel/skills` | 16 polish skills: better-typography / better-motion / better-layout / better-colors / better-accessibility / better-writing / interface-review, etc. | Polish stage; interface-review report before launch | Closest fit for "delicate" |
| 6 | **Frontend Slides** · `zarazhangrui/frontend-slides` | Animated HTML presentations, exportable to PPT | Outside the site: portfolio walkthroughs, proposals | Not for the site itself |
| 7 | **Diagram Design** · `cathrynlavery/diagram-design` | 50+ publication-grade diagram types as HTML / SVG | "How this site is built" architecture diagram; case-study flows and funnels | Overlaps with #8 — pick one |
| 8 | **Archify** · `tt-a1i/archify` | Interactive HTML diagrams of system architecture, data flow and code structure | Site architecture, AI agent workflows | Official install pulls from archify.si (not GitHub); ~170 MB repo |

---

## Install (in Claude Code inside VS Code)

```
/plugin marketplace add nutlope/hallmark
/plugin install hallmark@hallmark

/plugin marketplace add nextlevelbuilder/ui-ux-pro-max-skill
/plugin install ui-ux-pro-max@ui-ux-pro-max-skill

/plugin marketplace add Leonxlnx/taste-skill
/plugin install taste-skill@taste-skill

/plugin marketplace add oso95/scroll-world
/plugin install scroll-world@scroll-world

/plugin marketplace add https://github.com/zarazhangrui/frontend-slides
/plugin install frontend-slides@frontend-slides

/plugin marketplace add cathrynlavery/diagram-design
/plugin install diagram-design@diagram-design
```

Jakub's Skills and Archify have no plugin marketplace; install from the terminal (Node.js required):

```
npx skills add jakubkrehel/skills
npx -y skills@latest add https://archify.si --skill archify --agent claude-code --global --copy --yes
```

## Order of use
1. **Creative direction:** none needed
2. **Figma → code:** Hallmark (avoid the AI look) + Taste Skill (finish)
3. **Polish:** Jakub's better-typography / better-motion / better-layout
4. **Pre-launch review:** Jakub's interface-review + better-accessibility
5. **"How this site is built":** Diagram Design or Archify (one of them)
6. **Outside the site:** Frontend Slides for walkthroughs and proposals
