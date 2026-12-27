# dermot-cochran-films: rules for every session

This file carries Dermot's rulings for this repository. Cloud sessions cannot see his
local memory, so anything a session needs to follow belongs here. The decision record
is dermot-r-cochran/dermot-cochran-photography issue #421.

## What the site is

https://films.dermotcochran.com: short films made from his own photographs (which
ones: *Standing rules* below). Motion is generated with Grok from the photographs;
music is generated with MyTunes. It is kept apart from the photography portfolio,
whose rule is that a photograph's main subject is never generated.

**Not covered here:** Star Rangers theme music videos may use generated images.
His words, 20 Dec 2026: *"generated images may be used for Star Rangers theme
music videos"*. The photo criteria in this file are for films made from his
photographs. They do not limit those videos, which follow the star-rangers
repo's own image rules. **They live on the Star Rangers site, not here** (his
*"Agreed, put them on the Star Rangers site"*, 20 Dec 2026).

## Where the video files live (his ruling, 19 Dec 2026)

- *"Use cpanel as much as possible."* Clarified: *"use Cpanel rather than consider
  YouTube or Vimeo, but Pages sites are also just fine."*
- **MP4s and their posters live on cPanel only**: on the cPanel account that hosts
  dermotcochran.com, in the folder `films.dermotcochran.com/media/` under its home
  directory, served at `https://films.dermotcochran.com/media/<file>`.
- **Never YouTube or Vimeo. Never in git** (`.gitignore` blocks video and audio files
  and any `media/` folder).
- Upload a film with the WebPros MCP: `si_cpanel_user_api_method_upload_on_host`,
  method `fileman-upload_files`, arguments `{"dir": "films.dermotcochran.com/media", "overwrite": 0}` (a relative
  `dir` resolves against the account's home directory).
  Each file can be up to 100 MB. Then read the folder back with `fileman-list_files`.
- Upload only a film that Dermot has named as finished (on #421 or in chat).

**This repository is public (since 19 Dec 2026).** Never write the cPanel account
name, its home path, the server name or the WebPros serverGuid into any file here;
use paths relative to the account's home. Sessions on his PC have them in local memory.

## Where the site is served from

- **Now:** the cPanel subdomain. Its docroot is `films.dermotcochran.com` in the
  account's home directory.
  That docroot is deliberately **outside `public_html`**, because the photography
  site's deploy runs `rsync --delete` into `public_html`. Never move it inside.
- GitHub Pages is also allowed by his ruling. The site stays here for now
  because the media is on cPanel, and Pages would need the media URLs to point back to cPanel.
- The docroot also holds files that cPanel made: `.htaccess` (its PHP block),
  `.user.ini`, `php.ini`, `.well-known/` (SSL validation) and `cgi-bin/`.
  Leave them in place.
- The docroot `.htaccess` also has `Options -Indexes` below the cPanel block
  (added 19 Dec 2026), so `/media/` and other folders give no directory listing
  and a film is not discoverable before its page is up. This line lives on the
  server only. Keep it if the file is ever edited, and read it back after any save.

## Deploying

The site is plain static HTML in `site/`; there is no build tool to install.

**Nightly (since 20 Dec 2026, his "Yes, set it up"):** the cPanel account holds a
clone of this public repository at `repositories/dermot-cochran-films` under its
home. A cron line runs `scripts/cpanel-autopull.sh` at 02:30 server time each night
(the server clock is five hours behind Dublin, so about 07:30 there; the
photography pull runs at 02:00). It fast-forwards
the clone to `origin/main` and, only if `main` moved since the last good deploy,
runs `scripts/cpanel-deploy.sh`, which copies `site/` into the docroot with the
version stamped. So **merged means live the next morning**, like his other cPanel
sites. The cron is silent on success and mails only on failure. Its state and log
are in `.films-autopull/` in the account home. cPanel's *Deploy HEAD Commit* runs
the same script through `.cpanel.yml`.

**Same day, if it can't wait:** either run `versioncontrol-update` (branch `main`),
then `versioncontroldeployment-create` on that clone through the WebPros MCP, or
get an upload URL (`si_cpanel_user_api_method_upload_on_host`,
`fileman-upload_files`, on the server that `si_cpanel_allowed_hosts_list` gives
for dermotcochran.com) and run `node scripts/deploy.mjs "<uploadUrl>"`.

**Verify:** `curl -s https://films.dermotcochran.com/version.txt`. Its `commit:`
line must equal `git rev-parse HEAD` on `main`, and `version:` must not end in
`-dirty`.

**No deploy ever deletes anything.** Both scripts only add or overwrite the files
they build, and both refuse anything in `media/`. A page removed from `site/` must
be removed on the server by hand (`fileman-trash_file`). Never add
`rsync --delete`, or any other deleting step, against the docroot. Never edit files
in the server clone: the autopull fast-forwards only, and a local change there
stops it with a failure mail.

## Every film page

- Use the pattern in `docs/film-page-template.html`: an HTML5 `<video controls
  preload="metadata">` with a `poster`, an `aria-label` and a fallback download link.
  A film whose MP4 is not on the server yet shows "This film is not yet published"
  instead of a player, and carries `noindex`.
- **The provenance line on every film:**
  *Photographs and edit: Dermot Cochran. Motion: Created with Grok (SpaceXSI), from
  the photographs. Music generated with MyTunes (AI).*
  The #421 line, amended 20 Dec 2026 at his *"add Created with Grok to the film
  credits"*: Grok's Brand Guidelines (spacexsi.com/legal/brand-guidelines, dated
  14 Feb 2025) ask for the exact phrase *"Created with Grok"* (or *"Written with
  Grok"* for text), legible and noticeable wherever the material is published. Keep
  the phrase verbatim in every credit, the home and About page footers included.
- **The credit appears once on a film page** (27 Dec 2026, when he pointed out it
  was given twice). The provenance line is that credit. The music line gives only
  the track title, and a film page's footer has no Grok or MyTunes line.
  Its licence line is only "© <years> Dermot Cochran, CC BY-NC-ND 4.0 (music excluded)",
  so that it does not repeat the credit (his "Yes, shorten it", the same day).
  The years are those the film's photographs were taken, plus the year the film was
  made if later, each listed ("2024, 2026"); a range only where every year is present.
- List each scene's source photograph, linked to its page on dermotcochran.com.
  Write this only from his confirmation, never from a guess at what the frame shows.
- Add the page to `site/sitemap.xml` when its film is published (a `noindex` page stays
  out). `npm test` checks the list.
- **Comments** (27 Dec 2026, his "The photo site's existing board as recommended"):
  every published film page ends with the giscus box, on the photography
  repository's Discussions board, one thread per page by pathname. Moving a film
  page's address would lose its thread. The home and About pages have none.
- Never invent a film's title, description, sources or track. A film not yet made gets
  no page.

## Provenance tagging (his rule since 21 Nov 2026, videos included)

Every generated or altered image or video carries the IPTC Digital Source Type in
its own XMP. For an MP4 it goes in the `uuid` box; the poster JPEG gets it too.
Use `trainedAlgorithmicMedia` for a Grok clip made from his photographs, plus a
short plain description. Tag the file before it is uploaded to `media/`:

    node scripts/tag-provenance.mjs <film>.mp4 <film>-poster.jpg
    node scripts/tag-provenance.mjs <film>.mp4 --read

The default note is the #421 label and the rights line excludes the music.
`--source composite-ai` is for a cut that mixes generated footage with his own
unaltered footage. The tagger appends a box to the MP4 and inserts a segment in
the JPEG; it never re-encodes. Re-encoding afterwards drops the tag, so tag
last. `npm test` checks it.

## Standing rules from #421 (from Grok's and MyTunes' terms, read 19 Dec 2026)

- **Which photographs may be used (his ruling, 20 Dec 2026, which replaces the
  earlier published-only rule):** *"Anything that is not private, and does not
  show recognizable people without their consent, and is not a personal family
  photo, and does not show children or anything inappropriate, and is my original
  photo and meets the quality bar may be used."* So a frame qualifies when **all**
  of these hold:
  1. it is his own original photograph;
  2. it is not private;
  3. it is not a personal or family photo;
  4. it shows no recognisable person without that person's consent;
  5. it shows no children;
  6. it shows nothing inappropriate;
  7. it meets the quality bar.

  Read "the quality bar" as the bar a frame would need for dermotcochran.com
  itself. That reading is ours, not his words; ask him when a frame is borderline.
  A frame does not have to be published first. Being on the site, or being a
  version, a burst-mate or a near duplicate of a frame there, now only shows that
  it meets the bar.
- **Always at site size.** Never send competition masters or full-resolution
  frames: Grok's terms take a perpetual, sublicensable licence to uploads.
- The history behind the ruling: 19 Dec, published frames only (*"Yes, from
  19 Dec"*). On 20 Dec he widened it to whole bursts with one frame published, to
  near duplicates and to *"all versions"*, and then replaced it with the criteria
  above. *Meditative Pulse*, made earlier from his own phone and camera originals,
  needs no exception under the criteria.
- Use Grok only while logged in, with *Improve the model* off.
- People: only as the criteria above allow. A recognisable person needs their
  consent, and children never appear. (This replaces #421's "no people in any frame".)
- CC BY-NC-ND 4.0 covers the photographs, the edit and the text. The music is
  labelled AI-generated and is excluded. No monetisation.

## Music

His taste, for any music prompt a session drafts: classical, rock or Celtic techno;
beautiful, dramatic, haunting, enigmatic, mysterious and hopeful. Haunting should still
resolve toward hope. A track he chose or a prompt he wrote is used exactly as given.

## Starting points: bursts (his suggestion, 20 Dec 2026)

*"also consider using bursts as a starting point for videos"*. A burst is already a
short sequence of his own real frames, so there are two ways to use one:

- **No generator.** Align the frames and cut them together as motion. The
  alignment step of his burst-stack tool (ORB plus RANSAC on the static
  background) is the part that helps here; its darken blend is not. A film made
  this way has no generated motion. The #421 label does not fit it, and its own
  provenance line is his to word. It takes no `trainedAlgorithmicMedia` tag.
  Generated music on it is still labelled.
- **With Grok.** Use burst frames as the start and end frames for a generated
  clip, at site size. A burst qualifies under the same criteria as any frame (see
  *Standing rules*); one frame of it on the site shows it meets the bar.

The frames live on his PC, not here. Like the MP4s, the frames and any working cut
stay out of git.

## Related repositories

The whole map is `RELATED-REPOSITORIES.md` in `dermot-r-cochran/star-rangers`;
this names only this repository's neighbours.

- **`dermot-r-cochran/dermot-cochran-photography`**, the portfolio at
  dermotcochran.com. Frames for Grok are chosen by the criteria under *Standing
  rules*, always at site size; the site's own bar is the quality bar. Each film page links its scenes' photo pages,
  and the site links back to dermotcochran.com. Nothing from this repository goes
  into the portfolio, whose rule is that a photograph's main subject is never
  generated. The decision record for this site is that repository's issue #421.
- **`dermot-r-cochran/star-rangers`** holds the map, and nothing else crosses.

## Landing work

Branch, PR, merge on green. Green is the *Test and build* check
(`.github/workflows/ci.yml`: `npm test`, then `npm run build`). A new page rule
in this file gets its test in `test/site-pages.test.mjs`. Commit messages and PR
bodies are written to files.
Then deploy and check `/version.txt`. "Merged" is not "live" until that check passes.
