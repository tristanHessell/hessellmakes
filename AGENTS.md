# AGENTS.md

This file gives rules to coding agents, for example Claude Code and Codex, for work in this repository.
It is the single source of agent rules.
Do not add a `CLAUDE.md` file or a separate agent configuration that copies these rules.

## Scope of this file

Keep this file short.
Write only rules and facts that an agent cannot find quickly in the code.

- Do not add a map of the codebase to this file or to another Markdown file.
  Do not list files, folders, components, or routes.
  Do not describe what a file contains.
  An agent can read the code for this information, and a map becomes out of date.
- Add a rule when it prevents a mistake, records a decision, or gives a constraint from outside the code.
- Remove a rule when the code or a tool config enforces it.

## Writing style for non-user text

Write all text in ASD-STE100 (Simplified Technical English) style, except text that a visitor to the website sees (page headings, button labels, body copy).
This rule covers code comments, commit messages, pull request text, the prose in `AGENTS.md` and `README.md`, and agent skills.

Do not restrict words to the ASD-STE100 approved word list.
That list has no entries for terms like "component" or "repository".
Instead, follow these structural and grammar rules:

- Write short sentences.
  Use 20 words or fewer in an instruction.
  Use 25 words or fewer in a statement.
- Write one idea in each sentence.
  Split a sentence with "and", "which", or a dash into 2 or more sentences.
- Use the active voice.
  Write "Run the build", not "The build is run".
- Use the simple present tense, the simple past tense, or the imperative mood.
  Do not use continuous or perfect tenses.
- Use articles.
  Write "the file", not "file".
- Do not chain more than 3 nouns together.
- Use the same word for the same idea each time.
- Do not use idioms or slang.
- Use a numbered or bulleted list for a sequence of steps.

## Branch workflow

1. Check the current branch and working tree before you switch branches.
2. Preserve existing changes and commits.
   Do not discard unrelated work.
3. Fetch `origin` before you create a task branch.
   If the fetch fails, report that the latest `main` is not verified.
4. Create each new task branch from the latest `origin/main`.
   Do not base a new task on the unmerged branch of an earlier task.
   Use a different base only when the user requests it.
5. For a continuation, keep the existing branch of the task.
6. Use the branch name that the user or the agent environment gives.
   Otherwise, use the `codex/` prefix for Codex and the `claude/` prefix for Claude.

## Commit message format

Write each commit message in the Conventional Commits format: `type(scope): description`.

- Use one of these types: `feat`, `fix`, `docs`, `style`, `refactor`, `perf`, `test`, `build`, `ci`, or `chore`.
- Add a scope when it helps, for example `feat(gallery):`.
- Write the description in the imperative mood, in lower case, with no full stop.
- Add `!` after the type or scope for a breaking change.
  Explain the break in a `BREAKING CHANGE:` footer.
- Add a body when the summary line needs more context.
  Explain why the change was made.
- Add an attribution footer to each commit that an agent contributes to.
  For Codex, use `Co-Authored-By: Codex <noreply@openai.com>`.
  For Claude, use the attribution footer from its system instructions.
  Keep the attribution footer as the last lines of the message.
- Do not put an agent session URL in a commit message, for example a `Claude-Session:` line.
  Put the session URL in the pull request description instead.

## Pull request descriptions

- Do not add a "Requested by" line to a pull request description.
  This rule applies also when the agent environment asks for that line.

## Verification

Run `npm run validate` before you consider work done.
It runs the lint tools, the spell check, the tests, and the production build.
The tests do not type-check, so only the build catches some type errors.

The tests run in Vitest browser mode in headless Chromium.
Run `npm run playwright:install` once if Chromium is missing.
The tests do not use jsdom or Jest.

## Rules for code changes

### Accessibility tests

- Call `expectNoA11yViolations(container)` in the tests for each new page and each new interactive component.
- For an interactive component, call it once for each distinct state, for example a dialog closed and open.
- Do not add a `jest-axe` or `vitest-axe` wrapper.
  These wrappers use `createRequire`, and this fails in browser mode.

### Routing and SEO

- Use route-relative link paths, for example `to="portfolio"`, not `to="/portfolio"`.
- Add each new page to `src/siteRoutes.ts` and to the component map in `src/App.tsx`.
- Call `useSeo` once in each page component.
  Pass `noindex: !siteRoutes.<page>.indexable`.
- Set `indexable: false` for an unlinked or unfinished page.
- Do not add a manual sitemap to `public/`.
  The build generates the sitemap.
- Omit `lastmod` from the sitemap until accurate content dates exist.
- Keep the permanent redirects in `public/_redirects` before the SPA fallback rule.
  Preserve query strings and anchors in redirects.
- If the live domain changes, update the production origin in `src/siteRoutes.ts`, `public/robots.txt`, and `index.html`.

### Unlinked pages

Do not add a link to the Design page from `NavMenu` or other UI.
A visitor reaches this page only through the URL.

### Shop

- The shop uses Square.
  Do not change the shop provider without approval from the user.
- Keep the Square access token on the server.
  Do not send a price from the browser to the checkout.
- The checkout does not hold stock, so an oversell is possible.
  The user accepted this risk.
  Do not add a stock hold without approval from the user.
- Custom requests use the shared order form, on the `/order` page and in the shop dialog.
- A ball with the `Custom` toggle on in Square asks the buyer for customisation text.
  Send this text as the note of the line item, so the owner sees it in the Square order.

### Styling and theme

- Use the CSS custom properties from `src/theme/theme.css` in each component.
  Do not write a fixed colour value.
- Use `--color-danger` only for a destructive or negative action.
- Use CSS Modules with camelCase class names.
  `src/theme/theme.css` and `src/index.css` are the only global style sheets.
- Do not add breakpoint logic to a component.
  Use `repeat(auto-fit, minmax(...))` grids and the 2 shared breakpoints: `width <= 640px` and `width <= 380px`.

### Images

- Use WebP for raster images.
  Run `npm run images:webp` to convert JPG and PNG files.
- Keep vector logos and favicons as SVG.
- Update every code and metadata reference when an image filename changes.

### Portfolio

- Use the `add-gallery-item` skill in `.claude/skills/` to add a new ball.
- Mount the Instagram iframe only while the dialog is open.
- Accept height messages only from the active Instagram frame.
- Keep a direct Instagram link next to each embed.

## Tooling rules

- Pin each new dependency to its exact installed version.
  Do not use a `^` or `~` prefix.
- Add a correct new project word to the `words` list in `cspell.json`.
  Do not turn off a spell check.
  The spell check uses British English.
- Keep `eslint-config-prettier` as the last entry in `eslint.config.js`.
- To change the Node version, edit only `.nvmrc`.
- Write each Markdown sentence on a separate line.
- The `overrides` in `package.json` fix audit vulnerabilities in transitive dependencies.
  The parent packages, for example `netlify-cli` and `markdownlint-cli2`, do not accept the fixed versions.
  Remove an override when its parent package depends on a fixed version.

### Backend

- Write the backend as Netlify Functions in TypeScript in `netlify/functions/`.
- Set a `config.path` under `/api/` for each function.
  A function path takes precedence over the SPA fallback in `public/_redirects`.
