# Improved Status Conditions

A Foundry VTT module for **Foundry v14** (verified 14.371) and **dnd5e 6** (verified 6.1.2).

## Features

**Status filter.** Right-click a token and open **Assign Status Effects**. The cursor is already in the filter box, so just type: `restr` leaves only Restrained.

- The text matches any part of the name and ignores case and accents.
- <kbd>Enter</kbd> toggles the status when only one is left.
- <kbd>Esc</kbd> clears the text.

**Status names on tokens.** Small text beside each status icon says what it is.

- Levels and concentration are included, such as "Exhaustion (2)" and "Concentrating: Bless".
- If an effect gives a status under another name, such as a Web spell that restrains, the text shows the status.
- Only effects that have an icon on the token get a name.

## Settings

| Setting | Applies to | Default |
| --- | --- | --- |
| Show status names on tokens | You | On |
| Status name position | You | Beside the icons |
| Status name text size | You | 12 |
| Who sees status names | Whole world | Everyone |

## Installation

In Foundry, go to **Add-on Modules → Install Module** and paste this manifest URL:

```
https://github.com/Ninfonial/FoundryVTT-ImprovedStatusConditions/releases/latest/download/module.json
```

## Releasing

Publish a GitHub release tagged `vX.Y.Z`. The Release workflow sets the version and attaches `module.json` and `module.zip`.
