# studio92

A personal site laid out like an app: a menu, a list, and the thing you are
reading, side by side. You write Markdown, and one command turns it into plain
HTML pages and uploads them. No CMS, no database, nothing running on the host.

It runs [studio92.dev](https://studio92.dev).

## What you get

- **Three panes** that meet at a line: the menu, a list of what is in a section,
  and the page you are reading. On a small screen there is one pane at a time,
  the menu slides in from a button, and an entry slides in over its list.
- **Four sections:** a home page with your own text and what you added lately,
  favorites, writing, and work. The favorites come in kinds, each a section of
  its own under them: links sorted into folders, music kept the same way, and
  any kind you add, such as books or films. A kind is there once it holds
  something, and so is a colophon once you write one.
- **A page for every link:** a link or a piece of music is not only a line
  in a list. It has a page with what it is, why you kept it in your own words,
  and a button that opens it.
- **Lists that can grow:** a page carries the first thirty rows of a list, and
  the rest arrives as you scroll.
- **Search** over all of it, from the menu or with Cmd+K, and keys to move
  around: see [Keys](#keys).
- **A text can hold** headings you can link to, lists, quotes, tables, pictures
  that say how large they are, notes under the text, and code marked up by
  kind. A link that leaves the site opens in a new tab and says so with a small
  mark: two windows.
- **A design of its own** for an entry that wants one: give it a stylesheet and
  its page gets the whole window, as the art-directed articles of 2008 did.
- **Light and dark**, following the system, with a switch in the menu, and six
  themes after them: Flexoki, Gruvbox, Everforest, Rosé Pine, Catppuccin Mocha
  and Tokyo Night.
- **For others' machines:** an Atom feed, a sitemap, and a title and description
  for a link pasted in a chat.
- **An admin** on your own machine: forms in the browser for everything above,
  with a Publish button.

Every page works without JavaScript. With it you get the search, the keys and
a few comforts: under 400 lines, no framework. The build has two dependencies.

## Try it

```
git clone https://github.com/joeyprijs/studio92.git
cd studio92
npm install
./s92 dev
```

That previews the example content at http://127.0.0.1:8092. Needs Node 22 or newer.

## Make it your own

1. **Your writing:** `cp -R example content`. From then on `content/` is what gets
   built. This repository ignores that folder, so your writing stays yours: keep
   it private, or make it a repository of its own.
2. **Name and address:** `content/site.json` holds the site's name, its address,
   the kinds of favorites and a line on each section for search engines. The address goes into the
   feed, the sitemap and the tags for pasted links. Nothing of yours is in the
   code, so pulling a newer version never touches it.
3. **Colours, fonts and sizes:** `assets/stylesheets/setup/theme.css`. See
   [The look](#the-look).
4. **Icons:** `assets/images/favicon.svg` and `apple-touch-icon.png` (180 by 180,
   for a phone's home screen).

## Commands

| Command | What it does |
|---|---|
| `./s92 dev` | Preview at http://127.0.0.1:8092, admin at http://127.0.0.1:8092/admin/. Rebuilds and reloads the browser when you save. Shows drafts. Add a number for another port. Starts itself again when a file under `tools/` or `content/site.json` changes. |
| `./s92 new [title]` | Starts an entry in the writing and opens it in your editor: the one in `$VISUAL` or `$EDITOR`, or on a Mac the app that opens Markdown. |
| `./s92 build` | Writes the site to `dist/`, without drafts. |
| `./s92 publish` | Builds and uploads what changed since the last publish. |
| `./s92 publish --dry-run` | Lists what would be uploaded and removed. Sends nothing. |
| `./s92 publish --all` | Uploads every file again. |
| `npm test` | Checks what the build, the admin and publishing promise. The tests run on a copy of the tools with the example as its content, so nothing of yours is read or written. |

## The admin

`./s92 dev` also serves an admin at http://127.0.0.1:8092/admin/: forms in the
browser for the writing, work, links, music, the home page and the colophon,
with a Publish button. Every previewed page has an Edit link that opens its form.

The admin is laid out like the site: the same menu and keys, the same lists,
and forms in the column the site's text sits in. A row in a list leads to the
form of what it lists.

Long texts are written in [House](https://github.com/basecamp/writebook), the
Markdown editor from 37signals: a toolbar, Cmd+B and Cmd+I, and pictures by
button or by dropping them on the text. What it saves is plain Markdown.

Cmd+S saves the form you are in. The keys of the site work here too: 3 leads to
the music, also before there is any, and 6 to the colophon.

The form of an entry or a project has a box for its stylesheet, for one with a
design of its own. The admin keeps that file with its text: it moves when the
text gets another name and goes when the text is deleted.

The admin only writes the files described below, so it and your editor can be
used side by side. It runs on your machine alone, is never built into the
site, refuses a save that does not come from one of its own pages, and cannot be
shown inside a page of another website.

## Your content

Every file is an optional header between two `---` lines, then the text. A
header line is a name, a colon and a value.

### Writing: `content/writing/2026-12-04-a-title.md`

The file name gives the date and the address (`/writing/a-title/`). The header
has a `title` and, if you like, a `lede`: the line under the title, which is
also what the list shows under the title.

**Categories.** The writing can have categories, as the favorites have kinds.
They are named in `content/site.json`, in the order the menu shows them, and
an entry names its own in its header (`category: notes`). Its file stays where
it is; its address moves under the category (`/writing/notes/a-title/`), and
its page has the category's list beside it. `/writing/` still lists every
entry. The admin's Writing list has a Categories tab to add, rename and delete
them, and an entry's form a choice of category. The work can have categories
the same way, under `"work"` in `site.json` (`/work/software/a-project/`).

```json
"writing": {
  "notes": "Notes",
  "essays": "Essays"
}
```

In the menu the kinds of favorites and the categories stand a step in under
their section, in a group a chevron opens and closes. A group is open where you
are and closed everywhere else, so the menu stays short however many there are.
A kind or a category shows only once it holds something.

Under the bar of every page lies a ribbon: the year in its 52 weeks, each in
the colour of its month. The colours go once round the wheel in a year: blue in
January, then green, gold and plum. A week is as strong as what was added to the
site in it: faint when nothing was, near the paper when something was (a tint on
light paper, deep on dark), a step stronger from three things on. So the ribbon
is the site's year at a glance. The week where the page stands is bright: the
week an entry was written, a link was added or a project was published, and on
the home page the week the content last changed. A page with no day shows the
year the content last changed, with no bright week. Drafts are not counted.

**A design of its own.** Put a stylesheet beside an entry, with the same name
(`2026-12-04-a-title.css`), and it always has the whole window: on its own
page, and on the page of the writing when it is the newest. The menu and the
list step aside. On a wide screen the bar opens the list as a small sidebar
over the page, and the list opens the menu, as on a small screen. Its rules are
fenced to what is under the bar (`@scope`), so no rule can reach the bar, the
menu or another page, and `:scope` is the page itself: the place for its paper
and its ink. Every rule of yours wins over the house's, and the house's colours
(`--co_paper`, `--co_ink` and the like) can be set there, so links, rules and
code follow. The text can bring markup of its own for it, as HTML. No ribbon
lies over such an entry. What a scope cannot hold, `@font-face` and
`@keyframes`, is not there yet, nor is a picture named in the stylesheet.
`example/writing/2026-12-11-the-whole-window` is one. A project in `work/` can
have a stylesheet the same way.

- **Drafts:** start the file name with `_`. Drafts show in `./s92 dev` and are
  left out of `build`, `publish`, the feed and the search, and so are the
  pictures only a draft uses.

### Work: `content/work/01-a-project.md`

Header: `title` and `lede`. The number sets the order, 2 before 10, and is left
out of the address (`/work/a-project/`). A name that starts with `_` is a draft.
A project can be in a category, as an entry can (`category: software`).
A `url` in the header is where it can be had, such as a download on a site for
3D models: its page ends with the same button a favorite's page has.

A `date` in the header (`2026-12-04`) is the day the project was published. It
stands above its title, and its week is the bright one of the ribbon.
Without the line neither is shown.

### Links: `content/favorites/links.md`

One file. A `## Heading` starts a folder. A link is a list item: `- [Title](address)`.
The day you added it may stand right after the link, as `2026-11-21`: the admin
writes today's when you add one there. Its note, what it is, follows on the same
line or on the lines under it. A line among them that starts with `>` is part of
your own remark: why it is here. A `>` on its own starts a new paragraph of it.

```
## Typography

- [Practical Typography](https://practicaltypography.com) 2026-11-21
  Matthew Butterick’s book on type, published as a website.
  > The one to read first.
  >
  > Most of what this site does with type is in it.
```

The list shows every link as a row, the newest first: its title, and the
folder it is in. Links of one day keep the order of the file, and so do the
ones without a day, which come last. With more than one folder, the bar over
the list has a choice of folder where its count stands: pick one, and the list
shows the links in it. The address says the folder (`/favorites/links/#typography`),
so a folder can be passed on. A link can have a picture, as a piece of music
can: see [Music](#music-contentfavoritesmusicmd). Each has a page of its own, at an address made of
its title (`/favorites/links/practical-typography/`): the folder and the day, the title,
the note, your remark as the text of the page, and a button that opens the link.
A find in the search leads to that page too.

### Music: `content/favorites/music.md`

Music to pass on, kept and shown exactly as the links are: folders, and
under each the links, with a note and a remark of your own if you like. A link
is the address of a video, a song, an album or a playlist, on YouTube, Spotify
or anywhere else, and the button on its page opens it there:

```
## On repeat

- [Massive Attack – Teardrop](https://www.youtube.com/watch?v=u7K72X4eo_s)
  A harpsichord, a heartbeat, and Elizabeth Fraser.
```

A piece of music can have a picture, the cover of a record or the still of a
video, and so can a link: the picture its page offers for sharing. A link's
page does not show it large, since not every picture is a fine one: it lies
small in the button. It is a file named after the link's address on the site,
in a folder named after its kind: `content/favorites/music/massive-attack-teardrop.jpg`
for `/favorites/music/massive-attack-teardrop/`. The admin fetches one when you add a link or
change its address: from YouTube for a video, from Spotify for what it holds,
and from any other page the picture it offers for sharing. A page that offers
none has none. It is fetched once and kept with your content, so the build asks
nobody and a reader's browser is sent nowhere for it. The example has none: a
picture is someone's work, and not ours to hand out.

Without the file, or with no link in it, the site has no music: no row in the
menu and no page.

### Favorites

Every kind together, at `/favorites/`: one list, the newest first, each row
saying which kind it is. It has no file of its own, and a favorite's page stays
in its own kind: a row leads there.

The kinds are named in `content/site.json`, in the order the menu shows them:

```json
"favorites": {
  "links": "Links",
  "music": "Music",
  "books": "Books"
}
```

Each is kept as the links are, in the file named after it (`content/favorites/books.md`),
at the address named after it (`/favorites/books/`), with its pictures in its own folder.
The admin's Favorites page adds a kind by its name, renames one, and deletes
one once it holds nothing. The links and the music are told apart from the rest
only on the home page, where each kind has its own verb: a kind you add is
"added to the books".

### About: `content/about.md`

The home page: your text, and under it one sentence of what you added lately,
written by the site: the newest entry, link, piece of music and project
that have a day, and the days they span.
Header: `title`, `lede` and `description` (for search engines).
`elsewhere` lists your places on other sites, which the menu shows as a group
of its own: a name and an address each, with commas between.

```
elsewhere: GitHub https://github.com/you, Mastodon https://example.social/@you
```

### Colophon: `content/colophon.md`

How the site is made, who made it and what it owes to others. Header: `title`,
`lede` and `description`. With the file there, the menu gets a Colophon row at
its foot and the page is at `/colophon/`; under your text it says from how much
the site is built and on which day your content last changed. Without the file
there is no such page.

### What a text can hold

The text is Markdown, as [marked](https://marked.js.org) reads it: headings,
lists, quotes, tables, links, pictures, code. A few things are done for you:

- **Links:** a link to another site opens in a new tab and gets a small mark,
  two windows, wherever it is: in a text, in a list of links or in the menu. Links within the
  site stay in the same tab.
- **Quotes:** type `'` and `"`, and the page sets them as ‘ ’ and “ ”: an
  apostrophe as ’. Code keeps them as typed. A word that starts with an
  apostrophe, as in ’90s, needs the ’ typed.
- **Headings:** a heading gets an id made of its words, so `#a-heading` after
  the page's address opens the page there. A second heading with the same
  words gets a number.
- **Code:** a block of code that names its language, as in ` ```js `, gets its
  words marked by kind in the build: comments, keywords, strings. The page
  carries the result and no script. It knows 36 languages, among them
  JavaScript, CSS, HTML, Swift, Ruby, Python, JSON and the shell. With
  script, every block has a button that copies it.
- **Notes:** `[^1]` in the text points at a note, and a line further down that
  starts with `[^1]: ` holds it. Notes are numbered in the order the text points
  at them and listed under the text, each with a link back to its number.
- **Pictures:** put them next to the text's file and name them by file inside
  the text: `![The harbour](harbour.jpg)`. The build reads how large a PNG,
  JPEG, GIF or WebP is, so the page keeps room for it while it loads, and every
  picture is fetched only when it comes near the screen. A picture wider than
  the text opens at its own size: over the page with script, as its file
  without.
- **HTML:** anything Markdown cannot say can be written as HTML in the text.

The example's writing has an entry that uses each of these once.

## Keys

| Key | What it does |
|---|---|
| Cmd+K, or Ctrl+K off a Mac | Opens and closes the search |
| ↑ ↓ and Enter | In the search: choose a find and open it |
| 1 to 4 | Home, favorites, writing, work. The kinds of favorites have no number: there may be many |
| J and K | Down and up the list in the second pane |
| T | Switches the theme: auto, light, dark, and then the themes |

The foot of the search box lists them, so the site itself says what they are.
No key does anything while you type.

## What a build writes

`./s92 build` empties `dist/` and writes the whole site into it:

- **A page for every address**, as a folder with an `index.html`: the home page,
  each section, each entry, project, link and piece of music, the colophon, a page that explains the
  feed, and `404.html` for the host to show at an address that does not exist.
  A list of more than thirty rows also gets a page with every row
  (`/writing/all/`): it is where the cut list leads without script, and where
  the script takes the other rows from.
- **`feed.xml`:** the twenty newest things as an Atom feed: the entries of the
  writing in full, without drafts, and the links and the music that have a
  day, each with its note, your remark and its address. "RSS feed" in the menu
  leads to a page that says what a feed is for and gives its address.
- **`search.json`:** everything the search box can find. An entry or a project
  is found by any word in its text.
- **`sitemap.xml`**, the address of every page, and a `robots.txt` that tells
  search engines where it is. A `robots.txt` of your own in `root/` takes its
  place.
- **`assets/`:** scripts, fonts and images as they are, and the stylesheets
  joined into one file. In a page every address under `/assets/` carries a stamp
  of the file's contents (`?v=…`), so a changed file is fetched again and an
  unchanged one never is.
- **Your pictures** and other files from `content/` that a page points at, in
  the place they had there. A file no page names stays behind.
- **What is in `root/`**, as it is.

## Publishing

Copy `publish.example.json` to `publish.json` and fill it in: the SFTP `host`,
your `user`, the `path` of the web folder on the host, and the `key` to log in
with. Without `key` you are asked for the password. Add `"port"` if it is not 22.
`publish.json` stays on your machine: this repository ignores it.

`./s92 publish` remembers what it uploaded in `.s92/published.json` and only
sends files whose contents changed, the assets before the pages that name them.
What is gone from the site is removed from the host, and a folder that is left
empty with it. If an upload fails, nothing is marked as published and the next
run tries again. If the host and that file ever disagree, run
`./s92 publish --all`, which sends every file again. Without a `content/` folder
nothing is published: the example never goes over a site.

Publishing only ever touches files it uploaded itself. Anything else in the web
folder is left alone.

If `content/` is a git repository, each publish also commits what changed there,
drafts included, so your writing keeps a history.

### The host

Any host that serves files will do. For an Apache host two files in `root/` do
some work: `.htaccess` gives a missing address the site's own 404 page, sends
`www.` to the bare address, and the old addresses of two sections to their new
ones: `/notebook/` to `/writing/` and `/bookmarks/` to `/favorites/`.
`assets/.htaccess` lets a browser keep the stamped files for a year. Other hosts
ignore both.

## The look

`assets/stylesheets/setup/theme.css` holds what makes the site look like itself:

- **Type:** six sizes, each with the one line height that goes with it. Every
  text on the site is set in one of these pairs.

  | Name | Size / line | Used for |
  |---|---|---|
  | label | 13 / 20 | The code face: dates, counts, addresses, code |
  | ui | 14 / 20 | The menu, the lists, small print |
  | text | 17 / 26 | Reading |
  | lede | 20 / 28 | The line under a title, a heading in a text |
  | head | 24 / 34 | A title on a small screen |
  | title | 30 / 42 | A title |

- **Faces:** Inter for everything, JetBrains Mono for dates, addresses and code.
  Both are in `assets/fonts`, so no page asks another site for anything.
- **Insets:** two distances that words keep from an edge, each under one name:
  in a row you can pick, and in a pane.
- **Colours:** ten, each given once for light and once for dark. Three are the
  surfaces, a step of brightness apart: the menu lies furthest back, the list
  in between, the text nearest. One is an accent, used for links and little
  else.

- **Themes:** `assets/stylesheets/setup/themes.css` holds the themes the switch
  offers after light and dark. Each is a colour scheme by someone else, with
  its own values and its own rules for what a colour is for, down to the
  colours of code. A theme is its name in `--themes` and one block that gives
  the colours other values; add both and the switch has it. Every text in
  every theme has a contrast of at least 4.5 to 1 with what it lies on.

The stylesheets are plain CSS in layers: Grillplate's reset and variables, then
the theme, then one file for each component (`app`, `menu`, `list`, `prose`,
`ribbon`, `stage`, `button`, `search`, `arrow`), and the themes last, so a
theme can change anything. Under 64em wide there is one pane at a time; from
64em the panes sit side by side.

## How it is put together

There is no framework and no bundler: Node reads files and writes files.

| File | What it does |
|---|---|
| `s92` | The one command. Hands over to one of the tools below |
| `tools/site.mjs` | Where the site is on this machine, and its name and address from `content/site.json` |
| `tools/text.mjs` | Small helpers for words and dates: text made safe for a page, a title made into an address |
| `tools/markdown.mjs` | Markdown to HTML, with what the site adds: code marked up by kind, notes, headings with an id, pictures with a size |
| `tools/content.mjs` | Reads `content/` into plain data: entries, projects, folders of links and of music, the two single pages |
| `tools/templates.mjs` | The HTML: the parts a page is made of (menu, list pane, content pane) and what goes in them. Every piece of the site's HTML is a function in this file |
| `tools/pages.mjs` | Which pages the site has, and what goes in each. The words of the feed page and the 404 page are here |
| `tools/feeds.mjs` | The files for programs, not readers: the feed, the search file, the sitemap |
| `tools/build.mjs` | Writes `dist/`: the pages, the one stylesheet, the stamps |
| `tools/publish.mjs` | Compares `dist/` with what was last sent, and uploads the difference over SFTP |
| `tools/dev.mjs` | The preview: serves a build with drafts, builds again when a file changes, reloads the browser |
| `tools/admin.mjs` | The admin: reads a request and hands it to the page it is for |
| `tools/admin/` | The admin's pages and what its forms do to your files, one file a section. Its stylesheet, its script and the editor are here too |
| `tools/new.mjs` | Starts an entry in the writing |
| `test/site.test.mjs` | The tests: pages built from made-up content, one real build of the example, the admin's saves, and what a publish sends |

In the browser, `assets/javascript/theme.js` runs before a page is drawn (the
saved theme, and which way a change of page goes) and `application.js` after
it (the search, the keys, the list's place, the title in the bar).

The pages lean on things browsers have only had for a few years: popovers for
the menu and the list, `<dialog>` for the search, cross-fades between pages,
`light-dark()` colours, nested CSS. A browser without one of them gets the
plainer behaviour: a menu that is simply there, a text with a design of its
own beside its list like any other, pages that change without a fade.

## Where things are

| Folder | What is in it |
|---|---|
| `example/` | Example content, built until you have a `content/` folder |
| `content/` | What you write. Not in this repository |
| `assets/` | Stylesheets, scripts, fonts and images |
| `assets/grillplate/` | A copy of Grillplate, the small CSS framework underneath |
| `root/` | Files for the top of the site, copied as they are |
| `tools/` | The build, the preview, the admin and publishing |
| `dist/` | The built site. Written again on every build: never edit it |
| `.s92/` | What this machine last published, and the preview's own build |

## Credits

- The layout is borrowed from [Brian Lovin's site](https://brianlovin.com) as it
  was in 2022: three panes that meet at a line, a list that stays put while you
  read, one pane at a time on a small screen.
- Designed and built by Joey Prijs together with Claude, an AI model made by
  Anthropic, working through Claude Code. Claude wrote most of the code and
  the example's texts.
- The reset in Grillplate is Andy Bell’s
  [A more modern CSS reset](https://andy-bell.co.uk/a-more-modern-css-reset/).
- [Inter](https://rsms.me/inter/) by Rasmus Andersson and
  [JetBrains Mono](https://www.jetbrains.com/lp/mono/) by JetBrains, both under
  the SIL Open Font License. The licences sit next to the files in `assets/fonts`.
- Markdown is read by [marked](https://marked.js.org), and code is marked up
  by [highlight.js](https://highlightjs.org).
- The themes are other people's colour schemes, used with their own values:
  [Flexoki](https://stephango.com/flexoki) by Steph Ango,
  [Gruvbox](https://github.com/morhetz/gruvbox) by Pavel Pertsev,
  [Everforest](https://github.com/sainnhe/everforest) by sainnhe,
  [Rosé Pine](https://rosepinetheme.com),
  [Catppuccin](https://catppuccin.com) and
  [Tokyo Night](https://github.com/tokyo-night/tokyo-night-vscode-theme) by
  enkia. All are under the MIT licence.
- The admin's Markdown editor is House (MD) by 37signals, copied from
  [Writebook](https://github.com/basecamp/writebook) under the MIT licence:
  `vendor/javascript/house.min.js` as of commit `2dc8ec0` (24 June 2024),
  unchanged. Its licence is in `tools/admin/HOUSE-LICENSE`.

## Licence

MIT, see [LICENSE](LICENSE). The fonts keep their own licence.
