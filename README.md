# dermot-cochran-films

Short films made from Dermot Cochran's published photographs: motion generated with Grok from the photographs, set to music generated with MyTunes. Served at https://films.dermotcochran.com.

Kept apart from the photography portfolio (dermot-cochran-photography), whose rule is that a photograph's main subject is never generated.

- `site/`: the static site (plain HTML and one stylesheet; no build tool).
- `scripts/deploy.mjs`: stamps the version and uploads `site/` to the cPanel subdomain, deleting nothing.
- `docs/film-page-template.html`: the video block for a film page.
- `CLAUDE.md`: the standing rules: where the films live, how to deploy, provenance.

The films themselves are on cPanel under `media/`, never in this repository. Decisions are recorded on dermot-cochran-photography issue #421.
