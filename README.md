# studio92

A personal site laid out like an app: a menu, a list, and the thing you are
reading, side by side. You write Markdown, and one command turns it into plain
HTML pages and uploads them. No CMS, no database, nothing running on the host.

It runs [studio92.dev](https://studio92.dev).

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
2. **Name and address:** `SITE` at the top of `tools/templates.mjs`.
3. **Colours and fonts:** `assets/stylesheets/setup/theme.css`.

## Commands

| Command | What it does |
|---|---|
| `./s92 dev` | Preview at http://127.0.0.1:8092, admin at http://127.0.0.1:8092/admin/. Rebuilds and reloads the browser when you save. Shows drafts. Add a number for another port. |
| `./s92 new [title]` | Starts a notebook entry and opens it in your editor. |
| `./s92 build` | Writes the site to `dist/`, without drafts. |
| `./s92 publish` | Builds and uploads what changed since the last publish. |
| `./s92 publish --dry-run` | Lists what would be uploaded and removed. Sends nothing. |
| `./s92 publish --all` | Uploads every file again. |

## The admin

`./s92 dev` also serves an admin at http://127.0.0.1:8092/admin/: forms in the
browser for the notebook, work, bookmarks and the home page, with a Publish
button. Every previewed page has an Edit link that opens its form.

The admin is laid out like the site: the same menu and keys, the same lists,
and forms in the column the site's text sits in. The bookmarks page is the
site's own, with each bookmark leading to its form.

Long texts are written in [House](https://github.com/basecamp/writebook), the
Markdown editor from 37signals: a toolbar, Cmd+B and Cmd+I, and pictures by
button or by dropping them on the text. What it saves is plain Markdown.

The admin only writes the Markdown files described below, so it and your editor
can be used side by side. It runs on your machine alone, is never built into the
site, and refuses a save that does not come from one of its own pages.

## Writing

Every file is an optional header between two `---` lines, then the text.

A link to another site opens in a new tab, wherever it is: in a text, in the
bookmarks or in the menu. Links within the site stay in the same tab.

### Notebook: `content/notebook/2026-12-04-a-title.md`

The file name gives the date and the address (`/notebook/a-title/`). The header
has a `title` and, if you like, a `lede`: the line under the title. The text is
Markdown, so a quote, a link or a picture goes in the text itself.

- **Drafts:** start the file name with `_`. Drafts show in `./s92 dev` and are
  left out of `build`, `publish` and the feed.
- **Code:** a block of code that names its language, as in ` ```js `, gets its
  words marked by kind in the build: comments, keywords, strings. The page
  carries the result and no script. It knows 36 languages, among them
  JavaScript, CSS, HTML, Swift, Ruby, Python, JSON and the shell.
- **Notes:** `[^1]` in the text points at a note, and a line further down that
  starts with `[^1]: ` holds it. Notes are numbered in the order the text points
  at them and listed under the text, each with a link back to its number.
- **Pictures:** put them next to the text in `content/notebook/` and name them by
  file inside the text: `![The harbour](harbour.jpg)`. The build reads how large
  a PNG, JPEG, GIF or WebP is, so the page keeps room for it while it loads.

### Work: `content/work/01-a-project.md`

Header: `title` and `lede`. The number sets the order and is left out of the
address (`/work/a-project/`).

### Bookmarks: `content/bookmarks.md`

One file. A `## Heading` starts a folder. A bookmark is a list item with a link,
and the lines under it are its note:

```
## Typography

- [Practical Typography](https://practicaltypography.com)
  Matthew Butterick’s book on type, published as a website.
```

### Colophon: `content/colophon.md`

How the site is made, who made it and what it owes to others. Header: `title`,
`lede` and `description`. With the file there, the menu gets a Colophon row at
its foot and the page is at `/colophon/`; under your text it says when the site
was built and from how much. Without the file there is no such page.

### About: `content/about.md`

The home page. Header: `title`, `lede` and `description` (for search engines).
`elsewhere` lists your places on other sites, which the menu shows as a group
of its own: a name and an address each, with commas between.

```
elsewhere: GitHub https://github.com/you, Mastodon https://example.social/@you
```

## Also built

Next to the pages, a build writes:

- `feed.xml`: the notebook as an Atom feed, in full, without drafts. "RSS feed"
  in the menu leads to a page that says what a feed is for and gives its address.
- `search.json`: everything the search box can find. The box opens from the
  menu, or with Cmd+K (Ctrl+K off a Mac), and finds sections, entries, projects
  and bookmarks by their words. An entry or a project is found by any word in
  its text. At its foot the box lists the keys that work anywhere on the site:
  1 to 4 for the sections, J and K down and up a list, T for the theme.
- `sitemap.xml`, the address of every page, and a `robots.txt` that tells
  search engines where it is. A `robots.txt` of your own in `root/` takes its
  place.
- In every page, the tags that give its address a title and a description when
  it is pasted in a chat, and an icon for a phone's home screen
  (`assets/images/apple-touch-icon.png`).

## Publishing

Copy `publish.example.json` to `publish.json` and fill it in: the SFTP `host`,
your `user`, the `path` of the web folder on the host, and the `key` to log in
with. Without `key` you are asked for the password. Add `"port"` if it is not 22.
`publish.json` stays on your machine: this repository ignores it.

`./s92 publish` remembers what it uploaded in `.s92/published.json` and only
sends files whose contents changed. If an upload fails, nothing is marked as
published and the next run tries again. If the host and that file ever disagree,
run `./s92 publish --all`.

Publishing only ever touches files it uploaded itself. Anything else in the web
folder is left alone.

If `content/` is a git repository, each publish also commits what changed there,
drafts included, so your writing keeps a history.

## Where things are

| Folder | What is in it |
|---|---|
| `example/` | Example content, built until you have a `content/` folder |
| `content/` | What you write. Not in this repository |
| `assets/` | Stylesheets, scripts, fonts and images. Copied as they are, except the stylesheets: the build joins them into one file. In a page each address gets a stamp of the file's contents (`?v=…`), so a changed file is fetched again |
| `assets/grillplate/` | A copy of Grillplate, the small CSS framework underneath |
| `root/` | Files for the top of the site, copied as they are. Its `.htaccess` gives Apache hosts the 404 page and sends `www.` to the bare address. `assets/.htaccess` lets a browser keep the stamped files for a year |
| `tools/` | The build: `content.mjs` reads the files, `templates.mjs` holds the HTML, `admin.mjs` is the admin |
| `dist/` | The built site. Written again on every build: never edit it |

## Credits

- The reset in Grillplate is Andy Bell’s
  [A more modern CSS reset](https://andy-bell.co.uk/a-more-modern-css-reset/).
- [Inter](https://rsms.me/inter/) by Rasmus Andersson and
  [JetBrains Mono](https://www.jetbrains.com/lp/mono/) by JetBrains, both under
  the SIL Open Font License. The licences sit next to the files in `assets/fonts`.
- Markdown is read by [marked](https://marked.js.org), and code is marked up
  by [highlight.js](https://highlightjs.org).
- The admin's Markdown editor is House (MD) by 37signals, copied from
  [Writebook](https://github.com/basecamp/writebook) under the MIT licence. Its
  licence is in `tools/admin/HOUSE-LICENSE`.

## Licence

MIT, see [LICENSE](LICENSE). The fonts keep their own licence.
