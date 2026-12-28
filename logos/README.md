# Logos

Put an Outlet's logo image here (PNG, JPG, or WebP) and reference it in `outlets.yaml`:

```yaml
The New York Times:
  logo: logos/nyt.png
```

The path is relative to the page. A logo is never found by filename; it only shows if `logo:` names it. It is drawn with no white chip and never recolored, so pick one that suits the background it sits on.

An entry with no `header` sizes its logo by visual area, ignoring transparent margins, so there is nothing to adjust. A link must come from a host that allows other sites to use its images. An entry that still has a `header` fits the logo into a 460x52 box.
