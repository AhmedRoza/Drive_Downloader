# Changelog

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
