# dermot-cochran-films

Short films made from Dermot Cochran's own photographs (which ones: the standing rules in CLAUDE.md): motion generated with Grok from the photographs, set to music generated with MyTunes. Served at https://films.dermotcochran.com.

Kept apart from the photography portfolio (dermot-cochran-photography), whose rule is that a photograph's main subject is never generated.

- `site/`: the static site (plain HTML and one stylesheet; no build tool).
- `scripts/cpanel-autopull.sh` and `scripts/cpanel-deploy.sh`: the nightly pull and deploy on cPanel, deleting nothing; `scripts/deploy.mjs` uploads the same build from a PC.
- `docs/film-page-template.html`: the video block for a film page.
- `CLAUDE.md`: the standing rules: where the films live, how to deploy, provenance.

The films themselves are on cPanel under `media/`, never in this repository. Decisions are recorded on dermot-cochran-photography issue #421.
