<div align="center">

<img src="docs/banner.gif" alt="argodock, written in white pixels above a night harbour with a moon and a sailboat" width="100%">

<h3>The macOS Tahoe Dock and menu bar, on Windows 11</h3>

<p>
  <img alt="Electron 45" src="https://img.shields.io/badge/Electron_45-000?style=for-the-badge&logo=electron&logoColor=9FEAF9">
  <img alt="React 19" src="https://img.shields.io/badge/React_19-000?style=for-the-badge&logo=react&logoColor=61DAFB">
  <img alt="TypeScript 7" src="https://img.shields.io/badge/TypeScript_7-000?style=for-the-badge&logo=typescript&logoColor=3178C6">
  <img alt="Vite 8" src="https://img.shields.io/badge/Vite_8-000?style=for-the-badge&logo=vite&logoColor=A259FF">
  <img alt="WebGL" src="https://img.shields.io/badge/WebGL-000?style=for-the-badge&logo=webgl&logoColor=F2545B">
</p>
<p>
  <a href="LICENSE"><img alt="MIT license" src="https://img.shields.io/badge/license-MIT-7B3FF2?style=flat-square&labelColor=000"></a>
  <img alt="Platform: Windows 11" src="https://img.shields.io/badge/platform-Windows_11-7B3FF2?style=flat-square&labelColor=000">
  <a href="https://github.com/mikusiekq/argodock/stargazers"><img alt="GitHub stars" src="https://img.shields.io/github/stars/mikusiekq/argodock?style=flat-square&labelColor=000&color=7B3FF2"></a>
  <a href="https://github.com/mikusiekq/argodock/issues"><img alt="Open issues" src="https://img.shields.io/github/issues/mikusiekq/argodock?style=flat-square&labelColor=000&color=7B3FF2"></a>
  <img alt="Last commit" src="https://img.shields.io/github/last-commit/mikusiekq/argodock?style=flat-square&labelColor=000&color=7B3FF2">
</p>

<p>
  <a href="#features">Features</a> &nbsp;•&nbsp;
  <a href="#getting-started">Getting started</a> &nbsp;•&nbsp;
  <a href="#how-it-works">How it works</a> &nbsp;•&nbsp;
  <a href="#faq">FAQ</a>
</p>

<img src="docs/desktop.webp" alt="A Windows desktop with the ArgoDock menu bar on top, a notes window with three round buttons and the Dock at the bottom" width="100%">

<sub>No, this is not macOS. This is Windows.</sub>

</div>

## Features

### A Dock that follows your cursor

Icons grow under the cursor and the ones next to them move along. Drag to reorder, drop a file to add it, and let the Dock hide when a window needs the space.

<img src="docs/dock.webp" alt="The Dock with the Maps icon magnified under the cursor" width="100%">

<table>
  <tr>
    <td width="60%"><img src="docs/launcher.webp" alt="The app launcher with a search field, categories and a grid of apps"></td>
    <td>
      <h3>Every app in one panel</h3>
      Start typing and press Enter. Browse by category, or pick from the apps you open most often at the top.
    </td>
  </tr>
  <tr>
    <td width="60%"><img src="docs/window.webp" alt="A dark notes window with red, yellow and green buttons"></td>
    <td>
      <h3>Three round buttons</h3>
      Regular Windows windows get a macOS style title bar. Minimize one and it is sucked into the Dock like a genie into a lamp.
    </td>
  </tr>
  <tr>
    <td width="60%"><img src="docs/settings.webp" alt="The purple settings window, open on the Dock tab"></td>
    <td>
      <h3>Settings for all of it</h3>
      Light or dark look, accent color, glass density, Dock size and contents, clock, menu bar icons, banners, animation speed, desktop icons. Turn off the parts you do not want.
    </td>
  </tr>
</table>

<table>
  <tr>
    <td width="42%"><img src="docs/notifications.webp" alt="The notification panel with three messages and a calendar"></td>
    <td>
      <h3>And the rest</h3>
      <ul>
        <li><b>Notifications</b> as glass banners, collected under the clock next to a calendar</li>
        <li><b>Do Not Disturb</b> when you need some quiet</li>
        <li><b>Menu bar</b> with the active app, volume, battery and network</li>
        <li><b>Volume keys</b> show a glass slider instead of the Windows flyout</li>
        <li><b>Live glass</b> that bends whatever is behind it</li>
        <li><b>Desktop icons</b> arranged like on a Mac</li>
        <li><b>Multiple displays</b></li>
        <li><b>Windows key</b> opens the app launcher instead of the Start menu, while shortcuts like Win+E keep working</li>
        <li><b>Automatic updates</b> from GitHub Releases, installed at startup or announced with a notification</li>
        <li><b>English and Polish</b>, matched to your Windows or picked by hand</li>
        <li><b>Its own installer</b> that also updates and uninstalls</li>
      </ul>
    </td>
  </tr>
</table>

## Getting started

You need **Windows 11** and [Node.js](https://nodejs.org).

```sh
git clone https://github.com/mikusiekq/argodock.git
cd argodock
npm install
npm run dev
```

To build the installer, run `npm run dist`. You will find it in `release/`.

| Command | What it does |
| :-- | :-- |
| `npm run dev` | Runs the app and reloads it when the code changes |
| `npm run typecheck` | Checks the types |
| `npm run build` | Checks the types and builds into `out/` |
| `npm run dist` | Builds the installer into `release/` |

## How it works

ArgoDock does not modify Windows files. It draws its own windows on top of the desktop and talks to the Windows API directly from Node.js through [koffi](https://koffi.dev), so there is no native module to compile.

```mermaid
flowchart LR
    W[Windows API] <-->|koffi| M[Main process]
    M <-->|preload bridge| R[React windows]
    R --> D[Dock and launcher]
    R --> B[Menu bar and notifications]
    R --> T[Title bars]
    R --> K[Desktop icons]
    R --> S[Settings and installer]
```

| Folder | What is inside |
| :-- | :-- |
| [`src/main`](src/main) | Windows API calls, app and window tracking, the installer |
| [`src/preload`](src/preload) | The bridge between the main process and the windows |
| [`src/renderer`](src/renderer) | Everything you see, including the WebGL glass |
| [`src/shared`](src/shared) | Types and translations used on both sides |

## FAQ

<details>
<summary><b>Will my Windows taskbar disappear for good?</b></summary>
<br>
No. It is hidden only while ArgoDock is running and comes back when you quit. You can also keep it visible in the settings.
</details>

<details>
<summary><b>Why does Windows warn me about the installer?</b></summary>
<br>
The installer is not code signed, so SmartScreen may show a warning. You can read the code here and build the installer yourself.
</details>

<details>
<summary><b>Do all windows get the three buttons?</b></summary>
<br>
No. Only the ones that use the standard Windows title bar. Apps that draw their own, like most browsers, keep it.
</details>

<details>
<summary><b>What language is the interface in?</b></summary>
<br>
English and Polish. ArgoDock follows the language of your Windows, and you can change it under <b>General</b> in the settings.
</details>

## Contributing

Found a bug or have an idea? [Open an issue](https://github.com/mikusiekq/argodock/issues). If you like the project, a star helps other people find it.

## License

[MIT](LICENSE). ArgoDock is an independent project and is not affiliated with Apple or Microsoft. The wallpaper in the screenshots belongs to Apple and is not covered by this license.
