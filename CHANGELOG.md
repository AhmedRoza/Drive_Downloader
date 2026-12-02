# Changelog

## 2027.3.0

- The higher quality button now probes from the top down: 8000, 6000, 4800, 4000, 3600, 3200, then smaller, and stops at the first size the viewer serves.
- The result of the button stays visible in the panel instead of disappearing on the next refresh.
- New screenshots: desktop panel, phone-sized panel, tap-to-save bar and the library.

## 2027.2.0

- New panel button, "look for higher quality" (Arabic label shown in the panel). It probes 3200, 3600, 4000, 4800, 6000 and 8000 px on page 1, pulls the file again at the largest size the viewer returns, and shows the result.
- On files where 3200 px is the limit, the button reports that instead of changing anything.

## 2027.1.0

First public release of the Chromium build.

- Pulls every page of a view-only PDF, document, slide deck or sheet from the Google Drive viewer and saves it as one PDF.
- Asks Drive for the largest size it serves (3200 px) and keeps the page images lossless. No re-compression.
- Page count check: the panel shows the detected count, you can type your own, and the result is marked complete only when the pulled pages match.
- Re-pulls missing or too small pages automatically, up to three rounds.
- Saves into `Drive/<subject>/` in your downloads folder, with a subject list you manage.
- Folder jobs: lists a Drive folder and saves each file, as separate files or as one zip.
- Link log with search, so you can see what you already saved.
- Works on the desktop viewer and on the mobile viewer layout.
