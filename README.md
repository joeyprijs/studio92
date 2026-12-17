# Studio92

A personal site laid out like an app: a menu, a list, and the thing you are
reading, side by side. You write Markdown, and one command turns it into plain
HTML pages and uploads them. No CMS, no database, nothing running on the host.

It runs [studio92.dev](https://studio92.dev).

## What you get

- **Three panes** that meet at a line: the menu, a list of what is in a folder,
  and the page you are reading. On a small screen there is one pane at a time,
  the menu slides in from a button, and an entry slides in over its list.
- **Folders:** the site is the folders of your content, as deep as you like.
  Each has its own address and its own list, and the menu is their tree. The
  example has writing, work and favorites, with folders in them. The home page
  is your own text, and a colophon is there once you write one.
- **One kind of entry:** a text, a link you keep, a song, a thing you made: all
  are a file in a folder, kept the same way. One with a link has a page with
  what it is, why you kept it in your own words, and a button that opens it.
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
- **One colour scheme, dark:** Radix's Slate and Blue, whatever the system says.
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
2. **Name and address:** `content/site.json` holds the site's name, its
   address, and your places on other sites (`elsewhere`), which the menu shows
   as a group of its own. The address goes into the feed, the sitemap and the
   tags for pasted links. The admin's Settings page edits all three. Nothing of
   yours is in the code, so pulling a newer version never touches it.

   ```json
   {
     "name": "Studio92",
     "url": "https://studio92.dev",
     "elsewhere": "GitHub https://github.com/you, Mastodon https://example.social/@you"
   }
   ```
3. **Colours, fonts and sizes:** `assets/stylesheets/setup/theme.css`. See
   [The look](#the-look).
4. **Icons:** `assets/images/favicon.svg` and `apple-touch-icon.png` (180 by 180,
   for a phone's home screen).

## Commands

| Command | What it does |
|---|---|
| `./s92 dev` | Preview at http://127.0.0.1:8092, admin at http://127.0.0.1:8092/admin/. Rebuilds and reloads the browser when you save. Shows drafts. Add a number for another port. Starts itself again when a file under `tools/` or `content/site.json` changes. |
| `./s92 new folder [title]` | Starts an entry in a folder (`./s92 new writing/notes A title`) and opens it in your editor: the one in `$VISUAL` or `$EDITOR`, or on a Mac the app that opens Markdown. |
| `./s92 build` | Writes the site to `dist/`, without drafts. |
| `./s92 publish` | Builds and uploads what changed since the last publish. |
| `./s92 publish --dry-run` | Lists what would be uploaded and removed. Sends nothing. |
| `./s92 publish --all` | Uploads every file again. |
| `npm test` | Checks what the build, the admin and publishing promise. The tests run on a copy of the tools with the example as its content, so nothing of yours is read or written. |

## The admin

`./s92 dev` also serves an admin at http://127.0.0.1:8092/admin/: forms in the
browser for every entry and folder, the home page and the colophon, with a
Publish button. Every previewed page has an Edit link that opens its form.

The admin is laid out like the site: the same menu and keys, the same lists,
and the same column for what you write. A form looks like the page it makes:
you type the title and the lede in their own sizes, with what is set about the
page as a short list under them (its day, folder, link, address, and whether
it is a draft), and then the text. The address reads as it will be, and shows
what it will be made of while it is left empty.

The bar at the top says how long the text is and when it was last saved, or
that it is unsaved; the tab's title then starts with a dot, and leaving asks
first. It holds View, Save (Cmd+S) and a menu with the rest: Duplicate as a
draft, Delete, and for a link entry, its picture fetched again, chosen by you
or taken away. Delete asks first, and the toast that says it was deleted has
Undo: a deleted entry is kept aside in `.s92/trash/` for a week.

A row in a list leads to the form of what it lists. Over a folder's list,
+ Entry (or N) starts an entry in it. A folder's own form has its name, its
description, the folder it is in and its address, and under it what it
holds, with a way to start a folder in it. Drag a folder in the menu to move
it among the folders beside it (or press Alt and an arrow on it, or use Up
and Down on its form), and drag an entry from the list onto a folder to move
it there: the pictures its text shows go along. In a new entry, a link typed
or pasted while the title is empty fills in the title and lede from the page
it leads to.

Search in the menu (Cmd+K) finds every entry, drafts too, and the admin's own
pages, and opens what it finds. Settings holds the site's name, its address
and your places elsewhere. Publish says how many changes wait for it, and
lists them by name before anything is sent.

Texts are written in [House](https://github.com/basecamp/writebook), the
Markdown editor from 37signals. Select words for a small toolbar, paste an
address over them to make them a link, or type / at the start of a line for a
heading, a list, a quote, code, a table, a rule or a picture. Markdown's signs
are out of sight, so bold reads as bold and a link as a link, until the caret
is in that part: then they show, faint, to be changed. Code, quotes and rules
look as they will, and a link opens with Cmd and a click. Click a picture to
change its description. A picture shows under its line; one that is added
or dropped on the text goes after the paragraph the caret is in, with its
description selected to be typed: what it shows, for whoever cannot see it.
What it saves is plain Markdown. The keys of the site work here too.

An entry with a design of its own has its stylesheet under + Page CSS. The
admin keeps that file, and the picture of its link, with its text: they move
when the text gets another name or another folder, and go when it is deleted.

The admin only writes the files described below, so it and your editor can be
used side by side. It runs on your machine alone, is never built into the
site, refuses a save that does not come from one of its own pages, and cannot be
shown inside a page of another website.

## Your content

Every file is an optional header between two `---` lines, then the text. A
header line is a name, a colon and a value.

### Folders

Every folder in `content/` is a folder of the site, with its address made of its
path: `content/writing/notes/` is `/writing/notes/`. A folder's name is written as
an address is: small letters, numbers and dashes. Folders can be as deep as you
like. The site's name at the top of the menu, after a small house, leads home.
The folders at the top are the menu's sections; each folder in one stands a
step in under it, in a group the arrow at the start of its row opens and closes.
A group opens where you go, and stays as you leave it: one you opened stays
open, from page to page and visit to visit, until you close it, as in the
sidebar of an app. Without JavaScript only the groups on the way to where you
are are open. Every row says how many entries are in it and
under it. Folders stand in the order of their names, unless a `folder.md` gives them
a place (`order`, below), and one shows only once something is in it. Your places
elsewhere follow the folders, under a name of their own. Search, the colophon
and the feed stand apart at the foot of the menu, and stay there while the
folders scroll above them; on a small screen the search also has a button at the
end of the bar.

A folder's page lists everything in it and in the folders under it, the newest
first, with nothing in the list picked yet: beside it stands the folder itself,
with how much is in it and since when, the `description` of its `folder.md`,
and the folders in it. Its title says the folder it is
in, as *Favorites / Links*, and that name leads up to it. Where the list stands
beside the text, a row opens its entry in the text's place only: the list you
are in stays, and the address becomes the entry's own, in its own folder.
Without script, or after a reload, the entry stands beside its own folder's
list.

A folder is called by its name on disk: `the-site` is The site. A `folder.md` in
it can say more, in its header:

```
---
title: 3D Models
description: Models to download and use.
order: 2
---
```

`title` is its name where the one on disk does not say it (`3d-models` would be
3d models). `description` is for search engines. `order` is its
place among the folders beside it, in the menu: 1
comes first, and the folders without one come after those that have one, by
their names. The number keys follow the menu. The admin writes
this file for you, and only when there is something to say; a folder dragged
in its menu gives every folder beside it its `order`. A top folder cannot be called
`about`, `admin`, `all`, `assets`, `colophon`, `edit`, `entry`, `feed`, `folder`,
`publish`, `settings` or `upload`: the site and the admin have pages there.

### Entries: `content/writing/notes/2026-12-04-a-title.md`

Every entry is a file in a folder, whatever it is about. The file name gives the
date and the address (`/writing/notes/a-title/`). The header has a `title` and,
if you like:

- `lede`: the line under the title, which the list shows under it too.
- `url`: what it is about, or where it can be had: a link you keep, a song on
  YouTube, a download. Its page ends with a button to it.

The text is Markdown, and says what you have to say: a whole essay, or a line
on why a link is kept. An entry can also be all header.

```
---
title: Massive Attack – Teardrop
lede: A harpsichord, a heartbeat, and Elizabeth Fraser.
url: https://www.youtube.com/watch?v=u7K72X4eo_s
---

Still stops me, every time.
```

**A picture of its link.** Beside an entry, with its name, may lie a picture
(`.jpg`, `.png` or `.webp`): the cover of a record, the still of a video, or the
picture a page offers for sharing. Not every one is a fine one, so its page does
not show it large: it lies small in the button. The admin fetches one when you
save an entry with a link, or change where it leads: from YouTube for a video,
from Spotify for what it holds, and from any other page the picture it offers
for sharing. It is fetched once and kept with your content, so the build asks
nobody and a reader's browser is sent nowhere for it. The example has none: a
picture is someone's work, and not ours to hand out.

**Moving.** An entry's address changes when it moves to another folder or a
folder it is in is renamed. Publishing keeps every address an entry had in
`content/addresses.json`, by its file name, and the next build gives the host a
rule (`.htaccess`) that leads each old address to the new one. An entry that gets
another name or day starts over.

Under the bar of every page lies a ribbon: the year in its 52 weeks, in the
greys of the rules. A week is as strong as what was added to the site in it:
faint when nothing was, as a rule when something was, a step stronger from three
things on. So the ribbon is the site's year at a glance. The week where the page
stands is in colour, its month's: the colours go once round the wheel in a year,
blue in January, then green, gold and plum. That is the week of an entry's day,
and on the home page the week the content last changed. A page with no day
shows the year the content last changed, with no week in colour. Drafts are not
counted.

**A design of its own.** Put a stylesheet beside an entry, with the same name
(`2026-12-04-a-title.css`), and it always has the whole window: on its own
page, and on the page of its folder when it is the newest. The menu and the
list step aside. On a wide screen the bar opens the list as a small sidebar
over the page, and the list opens the menu, as on a small screen. Its rules are
fenced to what is under the bar (`@scope`), so no rule can reach the bar, the
menu or another page, and `:scope` is the page itself: the place for its paper
and its ink. Every rule of yours wins over the house's, and the house's colours
(`--co_paper`, `--co_ink` and the like) can be set there, so links, rules and
code follow. The text can bring markup of its own for it, as HTML. No ribbon
lies over such an entry. What a scope cannot hold, `@font-face` and
`@keyframes`, is not there yet, nor is a picture named in the stylesheet.
`example/writing/the-site/2026-12-11-the-whole-window` is one.

- **Pictures in the text** are files in the entry's folder, named in it as
  `![what it shows](a-picture.png)`. They stay where they are when the entry
  moves to another folder: move them along, or name them from the top
  (`/writing/a-picture.png`).
- **Drafts:** start the file name with `_`. Drafts show in `./s92 dev` and are
  left out of `build`, `publish`, the feed and the search, and so are the
  pictures only a draft uses.

### About: `content/about.md`

The home page: your text, as long as you like, and under it one line with the
day something was last added to the site.
Header: `title`, `lede` and `description` (for search engines).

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
| 1, 2, 3… | Home, by the site's name at the top of the menu, then each folder at the top, in the order of the menu. The folders in them have no number: there may be many |
| J and K | Down and up the list in the second pane |

The foot of the search box lists them, so the site itself says what they are.
No key does anything while you type.

## What a build writes

`./s92 build` empties `dist/` and writes the whole site into it:

- **A page for every address**, as a folder with an `index.html`: the home page,
  each folder, each entry, the colophon, a page that explains the feed, and
  `404.html` for the host to show at an address that does not exist.
  A list of more than thirty rows also gets a page with every row
  (`/writing/all/`): it is where the cut list leads without script, and where
  the script takes the other rows from.
- **`feed.xml`:** the twenty newest entries as an Atom feed, in full, without
  drafts, each with the way to its link when it has one. "RSS feed" in the menu
  leads to a page that says what a feed is for and gives its address.
- **`search.json`:** everything the search box can find: the folders, and the
  entries, each by any word in its text and the host its link leads to.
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
ones: `/notebook/` to `/writing/` and `/bookmarks/` to `/favorites/`. A build
adds to it a rule for each entry that moved since it was published.
`assets/.htaccess` lets a browser keep the stamped files for a year. Other hosts
ignore both.

## The look

`assets/stylesheets/setup/theme.css` holds what makes the site look like itself:

- **Type:** six sizes, each with the one line height that goes with it. Every
  text on the site is set in one of these pairs.

  | Name | Size / line | Used for |
  |---|---|---|
  | label | 13 / 20 | Dates, counts, addresses; and code |
  | ui | 14 / 20 | The menu, the lists, small print |
  | text | 17 / 26 | Reading |
  | lede | 20 / 28 | The line under a title, a heading in a text |
  | head | 24 / 34 | A title on a small screen |
  | title | 30 / 42 | A title |

- **Faces:** Inter for everything, with figures of one width in dates and counts;
  JetBrains Mono for code.
  Both are in `assets/fonts`, so no page asks another site for anything.
- **Insets:** two distances that words keep from an edge, each under one name:
  in a row you can pick, and in a pane.
- **Colours:** Radix's Slate for the greys and Blue for the accent, always
  dark: `color-scheme` is dark. Three are the surfaces, a step of brightness
  apart: the menu lies furthest back, the list in between, the text nearest.
  One is an accent, used for links and little else. Code and the ribbon's
  twelve months take step 11 of Radix's other hues. Each colour is still given
  from Radix's light scales as well, so letting light back in is one line.

The stylesheets are plain CSS in layers: Grillplate's reset and variables, then
the colours and sizes, then one file for each component (`app`, `menu`, `list`,
`prose`, `ribbon`, `stage`, `button`, `search`, `arrow`). Under 64em wide there is one pane at a time; from
64em the panes sit side by side.

## How it is put together

There is no framework and no bundler: Node reads files and writes files.

| File | What it does |
|---|---|
| `s92` | The one command. Hands over to one of the tools below |
| `tools/site.mjs` | Where the site is on this machine, and its name, address and places elsewhere from `content/site.json` |
| `tools/text.mjs` | Small helpers for words and dates: text made safe for a page, a title made into an address |
| `tools/markdown.mjs` | Markdown to HTML, with what the site adds: code marked up by kind, notes, headings with an id, pictures with a size |
| `tools/content.mjs` | Reads `content/` into plain data: the folders, the entries in them, the two single pages |
| `tools/addresses.mjs` | Keeps the addresses entries had, and leads the old ones to the new |
| `tools/templates.mjs` | The HTML: the parts a page is made of (menu, list pane, content pane) and what goes in them. Every piece of the site's HTML is a function in this file |
| `tools/pages.mjs` | Which pages the site has, and what goes in each. The words of the feed page and the 404 page are here |
| `tools/feeds.mjs` | The files for programs, not readers: the feed, the search file, the sitemap |
| `tools/build.mjs` | Writes `dist/`: the pages, the one stylesheet, the stamps |
| `tools/publish.mjs` | Compares `dist/` with what was last sent, and uploads the difference over SFTP |
| `tools/dev.mjs` | The preview: serves a build with drafts, builds again when a file changes, reloads the browser |
| `tools/admin.mjs` | The admin: reads a request and hands it to the page it is for |
| `tools/admin/` | The admin's pages and what its forms do to your files, one file a part. Its stylesheet, its scripts (the forms, the editor, the order of things) and House are here too |
| `tools/new.mjs` | Starts an entry in a folder |
| `test/site.test.mjs` | The tests: pages built from made-up content, one real build of the example, the admin's saves, and what a publish sends |

In the browser, `assets/javascript/theme.js` runs before a page is drawn
(which way a change of page goes) and `application.js` after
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
- The colours are [Radix Colors](https://github.com/radix-ui/colors) by WorkOS,
  under the MIT licence.
- The admin's Markdown editor is House (MD) by 37signals, copied from
  [Writebook](https://github.com/basecamp/writebook) under the MIT licence:
  `vendor/javascript/house.min.js` as of commit `2dc8ec0` (24 June 2024),
  unchanged. Its licence is in `tools/admin/HOUSE-LICENSE`.

## Licence

MIT, see [LICENSE](LICENSE). The fonts keep their own licence.
