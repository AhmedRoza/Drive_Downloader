<p align="center">
  <img src="assets/banners/banner-top.gif" alt="Drive Downloader" width="100%">
</p>

<p align="center">
  <a href="https://github.com/AhmedRoza/Drive_Downloader/releases/latest"><img alt="Release" src="https://img.shields.io/badge/release-2027.3.0-4a9a8e?style=for-the-badge"></a>
  <img alt="Chromium" src="https://img.shields.io/badge/Chromium-browsers-4c8bf5?style=for-the-badge&logo=googlechrome&logoColor=white">
  <img alt="Manifest V3" src="https://img.shields.io/badge/Manifest-V3-4c8bf5?style=for-the-badge">
  <a href="LICENSE"><img alt="License MIT" src="https://img.shields.io/badge/license-MIT-2ea44f?style=for-the-badge"></a>
</p>

<p align="center">
  <a href="https://github.com/AhmedRoza/Drive_Downloader/releases/latest"><b>Download</b></a> ·
  <a href="#features">Features</a> ·
  <a href="#screenshots">Screenshots</a> ·
  <a href="#install">Install</a> ·
  <a href="#how-it-works">How it works</a> ·
  <a href="#limits">Limits</a>
</p>

# Drive Downloader

A browser extension that saves Google Drive files you can only view. It reads the pages the Drive viewer shows you, checks that none are missing, and writes them into one clean PDF.

<p align="center">
  <img src="assets/banners/banner-features.gif" alt="Pull every page. Check the count. Save once." width="100%">
</p>

## Features

| Feature | What it does |
| --- | --- |
| Full-size pages | Requests every page at 3200 px, the largest size the Drive viewer serves, and keeps the page images lossless. |
| Page count check | Shows the page count it detected and lets you type your own. The result is marked complete only when the pulled pages match. |
| Look for higher quality | A panel button asks the viewer for page 1 starting at 8000 px and stepping down (6000, 4800, 4000, 3600, 3200, then smaller) until the viewer answers with an image. If that size is above 3200 px it pulls the file again at it. If 3200 is the limit, it says so. |
| Automatic re-pull | Pages that are missing or came back too small are fetched again, up to three rounds. |
| One PDF | Builds a PDF from the page images. PNG data goes into the file unchanged, so the file stays sharp. |
| Subjects | Saves into `Drive/<subject>/` in your downloads folder. Add a subject inline. |
| Folder jobs | Lists a Drive folder and saves every file, either as separate files or as one zip. Blocked files are listed so you can open them. |
| Link log | Every file you open or save is logged and searchable. |
| Mobile layout | Reads the page count and pages from the mobile viewer too. |
| Open-permission files | If the file already allows downloads, you get a direct link instead. |

### Supported pages

| Page | Result |
| --- | --- |
| PDF in the Drive viewer | One PDF |
| Google Docs, Slides, Sheets in view mode | One PDF from the rendered pages |
| Office files in the Drive viewer | One PDF from the rendered pages |
| Video | Saved as the stream the player loaded, with audio as a separate file when needed |
| Files Drive does not render (zip, binaries) with downloads turned off | Not possible. The panel says so. |

## Screenshots

<p align="center">
  <img src="assets/screenshots/panel-desktop.png" alt="The panel on desktop after pulling 24 of 24 pages, with the higher quality result" width="640">
</p>

The panel on a Drive PDF viewer after a full pull: file name, pages pulled, quality, the page count box, the green complete bar, the save and re-pull buttons, and the result of the higher quality button.

<table align="center">
  <tr>
    <td align="center"><img src="assets/screenshots/panel-phone.png" alt="The panel on a phone-sized screen" width="300"></td>
    <td align="center"><img src="assets/screenshots/save-tray.png" alt="The tap-to-save bar on a phone-sized screen" width="420"></td>
  </tr>
  <tr>
    <td align="center">Panel on a phone-sized screen</td>
    <td align="center">Tap-to-save bar: save, open or dismiss</td>
  </tr>
</table>

<p align="center">
  <img src="assets/screenshots/library.png" alt="The library page with the link log" width="640">
</p>

The library page keeps the link log: every file you opened or saved, with its status and the last time.

## Install

| Step | Do this |
| --- | --- |
| 1 | Download `drive-downloader-chromium-2027.3.0.zip` from the [latest release](https://github.com/AhmedRoza/Drive_Downloader/releases/latest) and extract it. |
| 2 | Open the extensions page of your browser, for example `chrome://extensions`. |
| 3 | Turn on Developer mode. |
| 4 | Choose **Load unpacked** and select the extracted folder. |
| 5 | Open a Drive file. A floating **Drive** button appears on the page. |

Works in Chrome, Edge, Brave, Vivaldi and other Chromium browsers that load unpacked extensions. The source in `extension/` is the same folder, so you can load it directly.

## How it works

1. Open a file in the Drive viewer and tap **Drive**.
2. The panel reads the page count from the viewer. Type a different number if you know the real one.
3. Press **Load pages automatically** to scroll and fetch, then **Download**.
4. If pages are missing, the extension re-pulls them. A file with a mismatch is saved but marked incomplete.

## Limits

| Limit | Detail |
| --- | --- |
| Image PDF | The PDF is made of page images. Text is not selectable. |
| Size | Drive serves at most 3200 px wide for the files tested, so that is the usual ceiling. The higher quality button checks each file. |
| Files without a viewer | Files Drive cannot render cannot be saved when downloads are off. |
| Phones | Mobile browsers block automatic downloads, so a tap on the save bar is needed. |
| Your rights | Use it only on files you are allowed to keep a copy of. |

## Project layout

| Path | Contents |
| --- | --- |
| `extension/` | The extension source, loadable as is. |
| `assets/` | Banners and screenshots used by this page. |
| `CHANGELOG.md` | What changed in each version. |
| `LICENSE` | MIT. |

## Build from source

There is no build step. Zip the contents of `extension/` to get the release file.

```bash
cd extension
zip -r ../drive-downloader-chromium-2027.3.0.zip .
```

## License

[MIT](LICENSE). Copyright (c) 2026 Ahmed Roza.
