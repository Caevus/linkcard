# Logos

Logos belong to their owners. LinkCard uses them only to identify the source of an article. They are not covered by the [MIT license](../LICENSE), and their use implies no affiliation with any publication or endorsement by it. A logo is removed on request: [open an issue](https://github.com/Caevus/linkcard/issues).

## Adding a logo

Every logo is stored here, and none is linked: a stored logo asks no other site for anything, so no other site can tell which Outlet a Card is for, and a Card can't lose its logo because another site moved a file.

Prefer a file that Wikimedia Commons labels public domain, after checking that it is the Outlet's current logo. If there is none, store the Outlet's own logo and record that no free license was found. Store a PNG with a transparent background, large enough to stay sharp on a 1200x630 Card (960 pixels wide is plenty) and small in bytes.

Give each new file a line in [SOURCES.md](SOURCES.md): its source link, its license or "no free license found", and whether it was turned white.

To store a logo, put the image here and name it in `outlets.yaml`:

```yaml
The New York Times:
  logo: logos/nyt.png
```

The path is relative to the page. A logo is never found by filename; it only shows if `logo:` names it. A logo that does not load is replaced by the Outlet name set in type.

## Sizing

There is nothing to adjust. LinkCard ignores transparent margins and sizes each logo by its visual area, so that wide, tall, and square logos look equally large, within the limits of each Layout. A wide logo centered in a Bar is drawn a little larger. If a logo still comes out too small, set `logo_size: large`.

## Background

A logo is drawn directly on the Card, with no white box behind it, and LinkCard never recolors it. The stored file must read on the color behind it:

| Layout | The logo sits on |
| --- | --- |
| `nameplate`, `open`, `printed`, and `frame` with `logo-inside` | `background` |
| `bar`, and `frame` with `logo-tab` | `accent` |

On a dark color, use a white or light logo. A single-color wordmark may be turned white for this before it is stored. A multicolor logo is never recolored: choose a Layout and a background that suit it. Check the result on the dev page, `dev/outlets.html` (see [CONTRIBUTING.md](../CONTRIBUTING.md)).
