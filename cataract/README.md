# Cataract Logs

A phone app (web app) for logging cataract patients: patient details, eye, cataract type, surgery type, IOL, surgery date, pre-op and post-op visits, all on a calendar.

- **Add to iPhone:** open the page in Safari → Share → **Add to Home Screen**.
- **Fill from photo:** take a photo of the OPD register / case notes (handwriting and ophthalmic shorthand like RE/LE, NS+2, PSC, CESx c̄ IOL ↓ LA, K/C/O DM). Claude reads it and fills in the form, including both eyes, done dates and several patients on one page.
  Turn it on in **Settings** with your own Anthropic API key (console.anthropic.com). Without a key, a basic on-phone reader is used, which only manages printed text.
- **Privacy:** saved records stay on the phone (browser storage). Nothing is uploaded to GitHub. With the AI reader on, only the scanned photo is sent to Anthropic to be read.
- **Backup:** use the Backup tab every week to save a backup file (and to restore it on a new phone).
