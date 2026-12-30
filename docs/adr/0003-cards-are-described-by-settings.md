# A Card is described by a short, closed list of settings

An Outlet's Card is described only by the settings of its entry in `outlets.yaml`: one of five Layouts and a few named options, colors, a typeface, a weight, and a logo. No code is written for a single Outlet, drawing code never checks which Outlet it is drawing, and there are no settings for position or exact size. This keeps adding an Outlet a matter of writing a few lines, so the list can grow past 100 and a change to a Layout improves every Card that uses it. The cost is that a Card only echoes its Outlet's own design and cannot copy it.

A new option is added only when at least three Outlets would use it. The user may accept an option with fewer. The current ones are `fine-lines`, `dark-edge`, `light-edge`, `logo-inside`, `block-left`, `headline_align`, `headline_case`, `center-underline`, the `none` detail of Nameplate, and the `display-serif` typeface.

## Considered Options

- **Drawing code for single Outlets**: rejected; 100 or more would not stay manageable, and a change to the rules every Card follows would have to be repeated in each.
- **Free settings for position and size**: rejected; every Outlet would need hand adjustment, and Cards would no longer read as one family.
