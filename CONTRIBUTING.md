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

Run `git config core.hooksPath .githooks` once after cloning to enable the pre-commit sync check.

### Tests

Run the tests with:

```sh
node --test
```

The tests check that LinkCard parses saved snapshots of real articles correctly. To add a fixture, see `test/fixtures/README.md`. They also check the finished Message in every Format.

CI runs the syntax, sync, and test checks on every push.

## Customizing outlets

`outlets.yaml` holds the theme of each outlet. The header of the file documents the fields. Each entry is keyed by the name shown on the card, and entries sit under `outlets:`. Here is an example for a made-up outlet:

```yaml
outlets:
  Example News:
    domains: [example.com, news.example.com]
    background: "#ffffff"
    text: "#111111"
    accent: "#c8102e"
    font: serif
    header: band
    weight: bold
    logo: logos/example.png
```

| Field | Values | Notes |
| --- | --- | --- |
| `domains` | Site domains, such as `example.com` | Sites that map to this outlet. Subdomains match automatically. |
| `background`, `text`, `accent` | Colors in quotes, such as `"#ffffff"` | Card background, headline color, and header bar or stripe color. |
| `font` | `serif` or `sans` | Headline typeface. |
| `header` | `band` or `stripe` | `band` is a solid bar across the top. `stripe` is a thin bar down the left edge. |
| `weight` | `regular`, `bold`, or `black` | Headline weight. `black` thickens the bold font slightly, since there is no true Black. |
| `name_color` | Color in quotes (optional) | Outlet name color on the stripe header. Defaults to `accent`. Has no effect on a band. |
| `logo` | File in `logos/`, or an image URL (optional) | See Logos below. |

Any outlet that is not listed uses the `default` theme.

### Logos

1. Put the image (PNG, JPG, or WebP) in `logos/`.
2. Name it in `outlets.yaml`, for example `logo: logos/nyt.png`.

LinkCard shows a logo only when `logo:` names it. LinkCard fits the logo into a 460x52 box with no white background. Because of that, choose a logo that suits the theme. See `logos/README.md`.

## Fonts and alphabets

The fonts in `fonts/` are Google Fonts families, split into a Latin file and one file for each further alphabet. A Card loads only the files that its letters need. A typeface that lacks an alphabet borrows one that has it, for the whole headline or Outlet name. Chinese, Japanese, Korean, Hebrew, and Arabic use the device's fonts. `js/fonts.js` lists what each typeface holds, and `dev/outlets.html` has a sample of each alphabet.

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
