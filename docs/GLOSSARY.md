# LinkCard

Turns an article into a shareable image and a ready-to-paste Message, for articles whose sites block social media link previews.

## Output

**Card**:
The 1200x630 image representing one article, styled after its Outlet.
_Avoid_: Preview, link card, embed, thumbnail

**Message**:
The text (headline, Outlet, date, link) posted alongside the Card, written in one Format.
_Avoid_: Markdown, post (a Format may be named Markdown; the Message itself is never called "the markdown")

**Format**:
The text conventions a Message follows, named for where it gets pasted, such as Discord or Reddit. Markdown is the catch-all Format for anywhere else.
_Avoid_: Platform, style, mode

**Embed**:
A site's own automatic link preview, such as Discord's. Only used when talking about suppressing it.
_Avoid_: Using it to mean the Card

## Outlets

**Outlet**:
The publication or reference site an article comes from, identified by its domains and shown by name on the Card.
_Avoid_: Source, site, publisher

**Type**:
The kind of pages an Outlet publishes, which decides how its date and headline are read: news or info.

**Listed Outlet**:
An Outlet with its own Theme in LinkCard. Every other Outlet is unlisted and shares the default Theme.
_Avoid_: Customized outlet, supported outlet, curated outlet

**Theme**:
An Outlet's visual style on the Card: its Layout and options, colors, typeface, headline weight, and logo.
_Avoid_: Style, skin, template

**Layout**:
The arrangement of logo, rules, color, and headline that a Theme selects: Nameplate, Open, Bar, Frame, or Printed.

## Capture

**Collector**:
The code that runs inside the user's own browser tab and reads the article page as already loaded.
_Avoid_: Scraper, crawler, fetcher

**Snapshot**:
The raw, uninterpreted data the Collector captures from one article page.
_Avoid_: Metadata, payload, scrape
