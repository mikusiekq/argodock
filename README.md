# ArgoDock

A macOS Tahoe style Dock and menu bar for Windows 11, built with Electron, React, TypeScript and CSS.

The interface is in Polish.

## Features

- **Dock** with magnification, drag to reorder, pinned and running apps, Downloads and Trash. It can hide always, never, or only when a window needs the space.
- **Menu bar** with the active app, volume, battery, network, clock and calendar.
- **App launcher** with search, categories and your most used apps.
- **Window title bars** with the three round buttons, on windows that use the standard Windows title bar.
- **Genie animation** when a window minimizes into the Dock.
- **Notifications** as glass banners, collected in a panel under the clock, with a Do Not Disturb mode.
- **Desktop icons** laid out like on a Mac.
- **Live glass** that refracts what is behind it.
- **Multiple displays**.

Most of these can be turned off separately in the settings.

The Windows taskbar is hidden only while ArgoDock is running. It comes back when you quit.

## Development

You need Windows 11 and Node.js.

```sh
npm install
npm run dev
```

| Command | What it does |
| --- | --- |
| `npm run dev` | Runs the app and reloads it when the code changes |
| `npm run typecheck` | Checks the types |
| `npm run build` | Checks the types and builds into `out/` |
| `npm run dist` | Builds the installer into `release/` |

The installer is not code signed, so Windows may show a SmartScreen warning.

## Project structure

- `src/main`: Electron main process, Windows API calls (through [koffi](https://koffi.dev)) and the installer
- `src/preload`: the bridge between the main process and the windows
- `src/renderer`: the Dock, menu bar, desktop, title bars, settings and installer screens
- `src/shared`: types used by all of them

## License

[MIT](LICENSE)

ArgoDock is an independent project. It is not affiliated with Apple or Microsoft.
