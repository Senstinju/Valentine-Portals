# Valentine Portals

A Bondage Club userscript that connects **Mansion Valentine~** and **Valentine's Basement** through designated map portals.

## Features

- Automatic room switching when stepping onto a portal.
- Supports the game's normal slow-leave countdown.
- Prevents immediate teleport loops after arrival.
- Draggable control panel with a saved position.
- Pause and manual retry controls.
- Works with any logged-in account; no admin rights required.

## Installation

1. Install the Tampermonkey browser extension.
2. Open `Valentine-Portals.user.js` in this repository.
3. Click **Raw** and confirm installation in Tampermonkey.
4. Reload the game.

If the installation screen does not open, create a new script in Tampermonkey, paste the complete file contents, and save.

## Portal Locations

| Room | Portal coordinates | Destination |
|------|--------------------|-------------|
| Mansion Valentine~ | X: 6, Y: 10 | Valentine's Basement |
| Valentine's Basement | X: 20, Y: 35 | Mansion Valentine~ |

Both portal fields must contain **Magic Mark (394)**.

## Usage

Step onto a portal and remain there until the room change completes.

During slow leave, the script waits for the game's normal countdown. Moving off the portal or having your departure interrupted cancels the teleport.

You arrive at the destination room's normal entrance. If you spawn on a portal, step off it before using it again.

Drag the **Valentine Portals** heading to move the control panel. Its position is saved in your browser.

- **Pause / Enable:** Disable or enable automatic portal activation.
- **Retry destination:** Retry a failed room join from room selection.
- **Close:** Remove the panel and stop the script until the page is reloaded.

## Requirements & Limitations

- Each participant must install the script individually.
- The destination room must exist and allow the player to join.
- The script does not bypass room access restrictions or blocked departures.
- Portal locations and room names are fixed in the script.

## License

MIT License.

Unofficial community userscript. Not affiliated with the Bondage Club developers.
