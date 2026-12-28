# Logos

Logos belong to their owners. LinkCard uses them only to identify the source of an article. They are not covered by the [MIT license](../LICENSE), and their use implies no affiliation with any publication or endorsement by it. A logo is removed on request: [open an issue](https://github.com/Caevus/linkcard/issues).

## Adding a logo

Prefer a file stored here: a stored logo asks no other site for anything, so no other site can tell which Outlet a Card is for. Store only a freely licensed file, such as one that Wikimedia Commons labels public domain. If a logo is not freely licensed, link to it instead.

Ten older files are exceptions, kept although no free license was found for them: `bloomberg.png`, `cnbc.png`, `dailyherald.png`, `foreign-affairs.png`, `kuer.jpg`, `kutv.png`, `pbs.png`, `standardexaminer.png`, `tc.png`, and `utah-news-dispatch.png`.

To store a logo, put the image (PNG, JPG, or WebP) here and name it in `outlets.yaml`:

```yaml
The New York Times:
  logo: logos/nyt.png
```

The path is relative to the page. A logo is never found by filename; it only shows if `logo:` names it. A link to an image works only if its host allows other sites to use its images (Wikimedia does). A logo that does not load is replaced by the Outlet name set in type.

## Sizing

There is nothing to adjust. LinkCard ignores transparent margins and sizes each logo by its visual area, so that wide, tall, and square logos look equally large, within the limits of each Layout. A wide logo centered in a Bar is drawn a little larger. If a logo still comes out too small, set `logo_size: large`.

## Background

A logo is drawn directly on the Card, with no white box behind it, and is never recolored. Pick one that reads on the color behind it, preferably with a transparent background:

| Layout | The logo sits on |
| --- | --- |
| `nameplate`, `open`, `printed`, and `frame` with `logo-inside` | `background` |
| `bar`, and `frame` with `logo-tab` | `accent` |

On a dark color, use a white or light logo. Check the result on the dev page, `dev/outlets.html` (see [CONTRIBUTING.md](../CONTRIBUTING.md)).
