# dermot-cochran-films

Short films made from Dermot Cochran's own photographs (which ones: the standing rules in CLAUDE.md): motion generated with Grok from the photographs, set to music generated with MyTunes. Served at https://films.dermotcochran.com.

Kept apart from the photography portfolio (dermot-cochran-photography), whose rule is that a photograph's main subject is never generated.

- `site/`: the static site (plain HTML and one stylesheet; no build tool).
- `scripts/cpanel-autopull.sh` and `scripts/cpanel-deploy.sh`: the nightly pull and deploy on cPanel, deleting nothing; `scripts/deploy.mjs` uploads the same build from a PC.
- `docs/film-page-template.html`: the video block for a film page.
- `test/`: `npm test` checks the provenance tagger, the page rules in CLAUDE.md (the Grok credit, the player pattern, no YouTube or Vimeo) and that internal links reach a file. `.github/workflows/ci.yml` runs it and the build on every pull request.
- `CLAUDE.md`: the standing rules: where the films live, how to deploy, provenance.

The films themselves are on cPanel under `media/`, never in this repository. Decisions are recorded on dermot-cochran-photography issue #421.

## Licence

The photographs, edits and text are © Dermot Cochran, licensed [CC BY-NC-ND 4.0](https://creativecommons.org/licenses/by-nc-nd/4.0/). The full text is in `LICENSE`, and it matches the site's footer. The generated music is not covered by that licence: it keeps its own tool's terms.
