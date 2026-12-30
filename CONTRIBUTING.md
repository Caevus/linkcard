# Contributing to LinkCard

The glossary of project terms is in [docs/GLOSSARY.md](docs/GLOSSARY.md), and architecture decisions are in [docs/adr/](docs/adr/).

## Development

LinkCard is a set of static files.

### Run locally

1. Serve the repo root with any static server, for example:

   ```sh
   python -m http.server 8000 --bind 127.0.0.1
   ```

   Binding to 127.0.0.1 keeps the server local and avoids a firewall prompt.

2. Open http://localhost:8000/.
3. To see the page in each state, open http://localhost:8000/dev/states.html. It links every test fixture as a read-from-tab result, gives each article link to paste for the guessed state, and shows the page in an 800x600 frame like the extension popup.
4. To check Cards by eye, open http://localhost:8000/dev/outlets.html. It draws every Outlet in `outlets.yaml` and some unlisted samples at a chosen headline length, opens a Card at full size on a click, and lists unknown settings and logos that did not load.
5. After editing, hard reload (Ctrl+Shift+R). This server sends no cache headers, so browsers keep serving old copies of the scripts.

### Check the page at popup size

```sh
node dev/check-popup.mjs
```

This loads a test fixture in an 800x600 frame in a headless Edge or Chrome, with its own server, so you do not need one running. For each Format it reports whether the page scrolls, the Format menu or the row under the Message wraps, a button falls outside the frame, or the page logs an error, and shows what **Copy message** copies (your clipboard is not changed). It saves a screenshot of each Format to a new folder in the system temp directory. The exit code is 1 if it finds a problem.

| Option | Effect |
| --- | --- |
| `--fixture nyt` | Use `test/fixtures/nyt.snapshot.json`. The default is `ap-news`. |
| `--headline "..."` | Type this headline into Edit details first. |
| `--format social` | Check one Format only. |
| `--out <folder>` | Save the screenshots here. |

If it cannot find your browser, set `LINKCARD_BROWSER` to the browser's program file. It does not cover Firefox, so check Firefox by hand.

### Point the extension at your local server

1. Set `SITE_URL` in `extension/config.js` to your local server, for example `http://localhost:8000/`.
2. Reload the extension.

Do not commit that change.

### Keep extension copies in sync

`extension/lib/` holds copies of `js/collector.js` and `js/fragment.js`. After you change either file, run:

```sh
node scripts/sync-extension.mjs
```

To compare without copying, add `--check`.

Run `git config core.hooksPath .githooks` once after cloning to enable the pre-commit hook, which runs the sync check and the [Outlet check](#customizing-outlets).

### Tests

Run the tests with:

```sh
node --test
```

The tests check that LinkCard parses saved snapshots of real articles correctly. To add a fixture, see `test/fixtures/README.md`. They also check the finished Message in every Format.

CI runs the syntax, extension sync, Outlet, extension lint, and test checks on every push.

## Customizing outlets

`outlets.yaml` sets the Theme of each Outlet. Each entry is keyed by the name shown on the Card, and entries sit under `outlets:`. There is no code for single Outlets: an entry holds only the settings below. Here is an example for a made-up Outlet:

```yaml
outlets:
  Example News:
    domains: [example.com, news.example.com]
    layout: bar
    detail: dark-edge
    accent: "#c8102e"
    font: neutral-sans
    weight: black
    logo: logos/example.png   # white, since a Bar puts it on the accent color
```

Write only what differs from the default.

| Setting | Values | Default | What it does |
| --- | --- | --- | --- |
| `domains` | Site domains, such as `[example.com]` | None | Sites that map to this Outlet, and give its Theme. List every one it publishes on. Subdomains match automatically. `"*.example.com"`, in quotes, matches only the subdomains, not `example.com` itself. The most specific domain wins. |
| `type` | `news`, `info` | `news` | The kind of pages the Outlet publishes, set for its domains. An `info` page, such as an encyclopedia article, is dated by its last revision ("Revised November 9, 2026", or no date) and takes its headline from the page's own heading. |
| `layout` | `nameplate`, `open`, `bar`, `frame`, `printed` | `printed` | The arrangement of the Card. See below. |
| `detail` | An option of the Layout | The Layout's first | See below. |
| `align` | `left`, `center`, `right` | `center` for Printed, `left` for the others | Where the logo sits. |
| `headline_align` | `left`, `center` | `center` when the logo is centered, `left` otherwise | How the headline is set. |
| `headline_case` | `normal`, `upper` | `normal` | `upper` draws the headline in capitals. The Message keeps the headline as written. |
| `accent` | A color | `"#2e4a6b"` (navy) | The color of the rules, the Bar, and the Frame. |
| `font` | `news-serif`, `reading-serif`, `neutral-sans`, `geometric-sans`, `american-sans`, `display-serif` | `american-sans` | Typeface of the headline, and of a name set in type. |
| `weight` | `regular`, `bold`, `black` | `bold` | Headline weight. |
| `background` | A color | `"#ffffff"` | Card color. |
| `text` | A color | `"#121212"` | Headline color. |
| `logo` | A file in `logos/` | None: the Outlet name is set in type | See Logos below. |
| `logo_size` | `normal`, `large` | `normal` | `large` is for a logo that comes out too small. |
| `site_icon` | `true`, `false` | `false` for a listed Outlet, `true` for an unlisted one | Shows the site's icon beside the name, when there is no logo. |

A color is `#` and six hex digits, in quotes.

| Layout | What it looks like | `detail` options (the first is the default) |
| --- | --- | --- |
| `nameplate` | Large logo over a rule | `short-underline`, `full-rule`, `double-rule`, `center-underline` (a rule a third as wide as the Card, at its center, wherever the logo is), `none` (no rule) |
| `open` | Small logo on a quiet page, with a line above the footer | `accent-block`, `none`, `block-left` (the block at the left, for a centered or right logo) |
| `bar` | Logo in a solid accent bar across the top | `plain`, `dark-edge`, `light-edge` (white line, for a Card that is not white), `fine-lines` |
| `frame` | Accent border around the Card | `logo-tab` (the border widens to hold the logo), `logo-inside` |
| `printed` | Small logo with a fine rule, grouped with the headline | `line-beside`, `line-below` |

Any Outlet that is not listed uses the `default` entry. After a change, check the Card on the dev page, http://localhost:8000/dev/outlets.html (see [Run locally](#run-locally)). It lists mistyped settings, and any domain that two Outlets claim; both also appear as warnings in the browser console. Its **Outlets** switch shows all Outlets, or only those that are new or changed compared with the live `outlets.yaml`. A logo file that changed while its entry did not is not detected. If the live file cannot be loaded, the page shows all Outlets and says why.

A new Outlet also needs a row in the table of [docs/OUTLETS.md](docs/OUTLETS.md), and the count in that page's opening sentence goes up by one. Then run:

```sh
node scripts/check-outlets.mjs
```

It checks for mistyped settings and shared domains, that `logos/` and `logo:` agree (letter case included), that every logo has one row in [logos/SOURCES.md](logos/SOURCES.md), and that the table and count in docs/OUTLETS.md match `outlets.yaml`. CI and the pre-commit hook run it.

### Logos

Every logo is stored in `logos/`; none is linked.

1. Put a PNG with a transparent background in `logos/`. Prefer a file that Wikimedia Commons labels public domain. If there is none, use the Outlet's own logo.
2. Name it in `outlets.yaml`, for example `logo: logos/nyt.png`.
3. Add a line to [logos/SOURCES.md](logos/SOURCES.md): the file, its source link, its license or "no free license found", and whether it was turned white.

LinkCard shows a logo only when `logo:` names it, and sizes it automatically. It never recolors a logo, so the file must suit the color behind it. A single-color wordmark may be turned white before it is stored; a multicolor logo is never recolored. See [logos/README.md](logos/README.md).

## Fonts and alphabets

The fonts in `fonts/` are Google Fonts families, split into a Latin file and one file for each further alphabet. A Card loads only the files that its letters need. A typeface that lacks an alphabet borrows one that has it, for the whole headline or Outlet name. `display-serif` is Fraunces, which the page itself uses too. Only its Latin file is stored, so a text with letters beyond it is set in `news-serif`, or else `neutral-sans`. Chinese, Japanese, Korean, Hebrew, and Arabic use the device's fonts. `js/fonts.js` lists what each typeface holds, and `dev/outlets.html` has a sample of each alphabet.

## Releasing the extension

The Firefox extension is signed by addons.mozilla.org (AMO) as an unlisted add-on and distributed through [GitHub releases](https://github.com/Caevus/linkcard/releases). It has no public AMO listing. Releases are done by the maintainer only: the release scripts and the AMO credentials are not in the repository. The release script also needs the [GitHub CLI](https://cli.github.com/), signed in with `gh auth login`.

To release a new version:

1. Bump `version` in `extension/manifest.json`, commit it, and push `main`. AMO accepts each version number only once.
2. Run `node scripts/sign-firefox.mjs`. This runs the lint and sync checks, signs the extension, and downloads the `.xpi` to `web-ext-artifacts/`.
3. Write the release notes in `web-ext-artifacts/notes.md`.
4. Run `node scripts/release.mjs`. This tags the commit and publishes a GitHub release with the `.xpi` attached.

Add `--check` to either script to run its checks without submitting or publishing anything.

The extension does not update itself. Firefox users install each new version from the latest release.

## Python app

The `python-final` tag holds the last version of the old Python app.
