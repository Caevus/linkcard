# Logos

Put an Outlet's logo image here (PNG, JPG, or WebP) and name it in `outlets.yaml`:

```yaml
The New York Times:
  logo: logos/nyt.png
```

The path is relative to the page. A logo is never found by filename; it only shows if `logo:` names it. It can also be a link to an image, from a host that allows other sites to use its images (Wikimedia does). If the host does not, save a copy here. A logo that does not load is replaced by the Outlet name set in type.

## Sizing

There is nothing to adjust. LinkCard ignores transparent margins and sizes each logo by its visual area, so that wide, tall, and square logos look equally large, within the limits of each Layout. A wide logo centered in a Bar is drawn a little larger. If a logo still comes out too small, set `logo_size: large`.

## Background

A logo is drawn directly on the Card, with no white box behind it, and is never recolored. Pick one that reads on the color behind it, preferably with a transparent background:

| Layout | The logo sits on |
| --- | --- |
| `nameplate`, `open`, `printed`, and `frame` with `logo-inside` | `background` |
| `bar`, and `frame` with `logo-tab` | `accent` |

On a dark color, use a white or light logo. Check the result on the dev page, `dev/outlets.html` (see [CONTRIBUTING.md](../CONTRIBUTING.md)).
