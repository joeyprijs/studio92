/*
** ---------------------
** Title: site.test.mjs
** Description: What the tools promise: most of it checked on made-up
**              content, the build and the admin on the example.
**              Run them with: npm test
** ---------------------
*/
import assert from 'node:assert/strict'
import {
  cpSync, existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, symlinkSync, writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { Readable } from 'node:stream'
import { after, test } from 'node:test'
import { pathToFileURL } from 'node:url'

/*
** A copy to test on
** Description: The tools work on the folder they are in. So the tests run
**              on a copy of them in a folder of its own, with the example
**              as its content: nothing in your content/ or dist/ is read
**              or written, and the tests say the same on every machine.
** ---------------------
*/
const REPO = join(import.meta.dirname, '..')
const COPY = mkdtempSync(join(tmpdir(), 'studio92-'))

for (const name of ['tools', 'assets', 'root']) {
  cpSync(join(REPO, name), join(COPY, name), { recursive: true })
}

cpSync(join(REPO, 'example'), join(COPY, 'content'), { recursive: true })
symlinkSync(join(REPO, 'node_modules'), join(COPY, 'node_modules'), 'junction')

after(() => rmSync(COPY, { recursive: true, force: true }))

const tool = name => import(pathToFileURL(join(COPY, 'tools', name)))

const { admin }                      = await tool('admin.mjs')
const { TOKEN }                      = await tool('admin/layout.mjs')
const { youtubeStills }              = await tool('admin/covers.mjs')
const { DIST, build }                = await tool('build.mjs')
const { nameOf, readSite }           = await tool('content.mjs')
const { feed, searchIndex, sitemap } = await tool('feeds.mjs')
const { markdown }                   = await tool('markdown.mjs')
const { pages }                      = await tool('pages.mjs')
const { plan }                       = await tool('publish.mjs')
const { SITE }                       = await tool('site.mjs')
const { curly, hostOf, slugify }     = await tool('text.mjs')

/*
** A made-up site
** Description: Folders and entries as readSite() gives them: each entry
**              knows its folder, and each folder the ones in it and every
**              entry under it, the newest first.
** ---------------------
*/
// A text as it is in a file: one line of it for each line here
const text = (...lines) => lines.join('\n')

const entry = (slug, date, words, extra = {}) => ({
  slug, date, stem: `${date}-${slug}`, draft: false, title: `About ${slug}`, lede: '', sub: '',
  url: '', host: '', style: '', cover: null, words, ...extra,
})

// A folder at path, with its own entries and the folders in it
function folder(path, own = [], folders = [], extra = {}) {
  const made = {
    path, slug: path.split('/').at(-1), href: `/${path}/`, title: nameOf(path.split('/').at(-1)),
    description: '', parent: null, folders, ...extra,
  }

  made.own = own.map(each => ({
    ...each, folder: made, file: `${path}/${each.stem}`, href: `${made.href}${each.slug}/`,
    html: markdown(each.words, made.href),
  }))
  folders.forEach(sub => { sub.parent = made })
  made.entries = [...made.own, ...folders.flatMap(sub => sub.entries)]
    .sort((a, b) => b.date.localeCompare(a.date))

  return made
}

// The site the folders at the top make
function siteOf(...top) {
  const each = []
  const walk = one => each.push(one) && one.folders.forEach(walk)
  top.forEach(walk)

  const entries = top.flatMap(one => one.entries).sort((a, b) => b.date.localeCompare(a.date))

  return { folders: top, each, entries }
}

// The newest entry holds every kind of link, and a picture
const newest = text(
  `[Out](https://example.org/x), [in](/work/), [own](${SITE.url}/work/) and [mail](mailto:me@example.com).`,
  '',
  '![A picture](harbour.jpg)',
)

const writing = () => folder('writing', [
  entry('newest', '2026-03-03', newest),
  entry('middle', '2026-02-02', text('A claim.[^b] Another.[^a]', '', '[^a]: Second.', '[^b]: First.')),
  entry('oldest', '2026-01-01', 'Plain.'),
])

const tool_ = { url: 'https://www.tool.example/path/deeper', host: 'tool.example/path', lede: 'A note.' }

const favorites = () => folder('favorites', [], [
  folder('favorites/links', [], [
    folder('favorites/links/tools', [entry('a-tool', '2026-02-20', 'Why it is kept.', tool_)]),
  ]),
])

const about     = { title: 'Hello', lede: '', description: 'A site', html: '<p>About.</p>' }
const elsewhere = [{ label: 'Elsewhere', url: 'https://example.com/me' }]

const built = (top = [writing(), favorites()], extra = {}) => Object.fromEntries(pages({
  about, elsewhere, colophon: null, changed: '2026-03-03', site: siteOf(...top), ...extra,
}))
const page  = path => built()[path]
const links = html => [...html.matchAll(/<a\s[^>]*>/g)].map(match => match[0])

/*
** Reading content
** ---------------------
*/
test('an address is made of plain words', () => {
  assert.equal(slugify('Héllo, Wörld & more!'), 'hello-world-more')
  assert.equal(slugify('Panes - not pages'), 'panes-not-pages')
  assert.equal(slugify('-- Edges_ '), 'edges')
})

test('quotes are set curly in the text, and left as typed in tags and code', () => {
  const html = curly(markdown(text(
    '"It\'s here," Joey\'s note says, \'quietly\'.',
    '',
    'Code stays: `it\'s "so"`. <a title="it\'s">a link</a>',
  ), '/'))

  assert.match(html, /<p>“It’s here,” Joey’s note says, ‘quietly’\.<\/p>/)
  assert.match(html, /<code>it&#39;s &quot;so&quot;<\/code>/)
  assert.match(html, /<a title="it's">/)
  assert.equal(curly(curly('it\'s')), 'it’s', 'and a second time changes nothing')
})

test('a link is shown by its host and first folder', () => {
  assert.equal(hostOf('https://www.rsms.me/inter/font'), 'rsms.me/inter')
  assert.equal(hostOf('https://omarchy.org'), 'omarchy.org')
})

test('a heading gets an id of its words, and a second one a number', () => {
  const html = markdown(text(
    '## Same words',
    '',
    '## Same words',
    '',
    '### A *styled* one!',
    '',
    '## 🎉',
    '',
    '```',
    '## not a heading',
    '```',
  ), '/')

  assert.match(html, /<h2 id="same-words">Same words<\/h2>/)
  assert.match(html, /<h2 id="same-words-2">/)
  assert.match(html, /<h3 id="a-styled-one">A <em>styled<\/em> one!<\/h3>/)
  assert.match(html, /<h2>🎉<\/h2>/)
  assert.match(html, /## not a heading/)
})

test('notes are numbered in the order the text points at them', () => {
  const html = markdown(text(
    'One.[^z] Two.[^a] One again.[^z] None.[^nope] Code `[^a]`.',
    '',
    '[^a]: The second.',
    '[^z]: The *first*.',
    '[^unused]: Nobody points here.',
  ), '/')

  assert.match(html, /One\.<sup class="note_ref"><a href="#note-1" id="note-1-ref">1<\/a><\/sup>/)
  assert.match(html, /Two\.<sup class="note_ref"><a href="#note-2" id="note-2-ref">2<\/a><\/sup>/)
  assert.match(
    html,
    /again\.<sup class="note_ref"><a href="#note-1">1<\/a><\/sup>/,
    'a second pointer has no id of its own',
  )
  assert.match(html, /None\.\[\^nope\]/, 'a pointer without a note stays as written')
  assert.match(html, /<code>\[\^a\]<\/code>/)
  assert.match(html, /<li id="note-1">The <em>first<\/em>\. <a class="note_back" href="#note-1-ref"/)
  assert.equal(html.match(/<li id="note-/g).length, 2)
  assert.doesNotMatch(html, /Nobody points here/)
})

test('a note may point at another note', () => {
  const html = markdown(text('Text.[^a]', '', '[^a]: First, see.[^b]', '[^b]: Second.'), '/')

  assert.match(html, /<li id="note-1">First, see\.<sup class="note_ref"><a href="#note-2"/)
  assert.match(html, /<li id="note-2">Second\. /)
})

test('a note ends where the next thing starts', () => {
  const html = markdown(text(
    'Text.[^1]',
    '',
    '[^1]: The note,',
    '  on two lines.',
    '## Next part',
    '',
    'More.',
  ), '/')

  assert.match(html, /<li id="note-1">The note, on two lines\. /)
  assert.match(html, /<h2 id="next-part">Next part<\/h2>/)
})

test('names that mean something to JavaScript are only names here', () => {
  const html = markdown(text(
    'A.[^constructor] B.[^toString]',
    '',
    '## Constructor',
    '',
    '## Constructor',
    '',
    '[^toString]: A note.',
  ), '/')

  assert.match(html, /A\.\[\^constructor\]/)
  assert.match(html, /<li id="note-1">A note\. /)
  assert.match(html, /<h2 id="constructor">Constructor<\/h2>\s*<h2 id="constructor-2">/)
})

test('notes do not leak from one text into the next', () => {
  markdown(text('A.[^1]', '', '[^1]: A note.'), '/')
  assert.match(markdown('B.[^1]', '/'), /B\.\[\^1\]/)
})

test('code that names its language is marked up, other code is left alone', () => {
  const html = markdown(text(
    '```js',
    'const a = "<b>" // why',
    '```',
    '',
    '```',
    '<b>plain</b>',
    '```',
    '',
    '```nonsense',
    '1 < 2',
    '```',
  ), '/')

  assert.match(html, /<pre><code class="language-js"><span class="hljs-keyword">const<\/span>/)
  assert.match(html, /<span class="hljs-comment">\/\/ why<\/span>/)
  assert.match(html, /<pre><code>&lt;b&gt;plain&lt;\/b&gt;\n<\/code><\/pre>/)
  assert.match(html, /<pre><code>1 &lt; 2\n<\/code><\/pre>/)
})

test('a picture named by its file is looked for next to the text', () => {
  const three = '![Near](near.jpg) ![Far](https://example.com/far.jpg) ![Root](/root.jpg)'
  const html  = markdown(three, '/writing/')

  assert.match(html, /<img loading="lazy" src="\/writing\/near\.jpg" alt="Near">/)
  assert.match(html, /src="https:\/\/example\.com\/far\.jpg"/)
  assert.match(html, /src="\/root\.jpg"/)
  assert.match(
    markdown('![Sale](50%-off.png)', '/writing/'),
    /src="\/writing\/50%-off\.png"/,
    'an odd name does not stop the build',
  )
})

test('a picture larger than the text leads to its own file, once', () => {
  const zoom = '<a class="zoom" href="/writing/the-site/three-panes.png"><img'

  assert.ok(markdown('![Wide](three-panes.png)', '/writing/the-site/').includes(zoom))
  assert.ok(!markdown('<img src="/small.png" width="300" alt="">', '/').includes('class="zoom"'))
  assert.ok(!markdown('[![Wide](three-panes.png)](/work/)', '/writing/').includes('class="zoom"'),
    'a picture that is a link already stays that link')
})

/*
** Pages
** ---------------------
*/
test('every folder and entry has a page, an entry only in its own folder, and there is a 404', () => {
  assert.deepEqual(Object.keys(built()), [
    '/',
    '/writing/',
    '/writing/newest/',
    '/writing/middle/',
    '/writing/oldest/',
    '/favorites/',
    '/favorites/links/',
    '/favorites/links/tools/',
    '/favorites/links/tools/a-tool/',
    '/feed/',
    '/404.html',
  ])
})

test('a link that leaves the site opens in a new tab, and no other does', () => {
  const html  = page('/writing/newest/')
  const blank = links(html).filter(link => link.includes('target="_blank"'))

  assert.deepEqual(blank, [
    '<a class="menu_item" href="https://example.com/me" rel="me" target="_blank">',
    '<a href="https://example.org/x" target="_blank">',
  ])
  assert.ok(
    links(html).includes(`<a href="${SITE.url}/work/">`),
    'the site\'s own full address stays in this tab',
  )
  assert.ok(links(html).includes('<a href="mailto:me@example.com">'))
})

test('an entry with an url ends with the way to it, its picture small in the button', () => {
  const still = 'https://i.ytimg.com/vi/abcdefghijk/mqdefault.jpg'
  const cover = { src: '/favorites/links/tools/2026-02-20-a-tool.jpg', width: 640, height: 640 }
  const kept  = folder('favorites', [entry('a-tool', '2026-02-20', 'Why it is kept.', { ...tool_, cover })])
  const html  = built([kept])['/favorites/a-tool/']
  const out   = '<a class="button button--filled external" href="https://www.tool.example/path/deeper" '
    + `target="_blank"><img class="button_picture" src="${cover.src}" width="640" height="640" alt="">tool`

  const meta  = /<p class="prose_meta"><time datetime="2026-02-20">20 Feb 2026<\/time>, in <a href="\/favorites\/">Favorites<\/a><\/p>/

  assert.match(html, meta)
  assert.match(html, /<p class="prose_lede">A note\.<\/p>\s*<p>Why it is kept\.<\/p>/)
  assert.ok(html.includes(out))
  assert.doesNotMatch(page('/writing/newest/'), /button--filled/, 'one without an url has none')

  assert.equal(youtubeStills('https://youtu.be/abcdefghijk?si=x')[0], still)
  assert.equal(youtubeStills('https://music.youtube.com/watch?v=abcdefghijk&list=y')[0], still)
  assert.deepEqual(youtubeStills('https://open.spotify.com/album/abcdefghijk'), [])
})

test('an entry page marks its row, and ends with the rows on either side', () => {
  const html = page('/writing/middle/')

  assert.match(html, /<a class="list_row" href="\/writing\/middle\/" aria-current="page">/)
  assert.match(html, /<span class="list_kind">Newer<\/span>\s*<span class="list_title">About newest<\/span>/)
  assert.match(html, /<span class="list_kind">Older<\/span>\s*<span class="list_title">About oldest<\/span>/)
  assert.doesNotMatch(page('/writing/newest/'), /<span class="list_kind">Newer/)
  assert.doesNotMatch(page('/favorites/links/tools/a-tool/'), /rows--onward/, 'one on its own has none')
})

test('a folder\'s own address shows the folder beside its list, with nothing in the list picked', () => {
  const html = page('/favorites/')

  assert.doesNotMatch(html, /class="list_row"[^>]* aria-current/)
  assert.match(html, /<p class="prose_meta">1 entry, the newest from <time datetime="2026-02-20">/)
  assert.match(html, /<h1>Favorites<\/h1>\s*<p class="prose_lede">Pick something from the list\.<\/p>/)
  assert.match(html, /In folders of its own: <a href="\/favorites\/links\/">Links<\/a>\./)
})

test('the home page is the About text, and under it the day something was last added', () => {
  const draft = folder('drafts', [entry('later', '2026-04-04', 'Not yet.', { draft: true })])
  const home  = built([favorites(), draft, writing()])['/']
  const last  = /<p>About\.<\/p>\s*<p class="prose_meta">Last added on <time datetime="2026-03-03">/

  assert.match(home, last, 'a draft does not count')
  const house = path => built()[path].match(/<a class="menu_brand"[^>]*>/)[0]

  assert.match(house('/'), /data-hotkey="1"[^>]* aria-current="page">/, 'the way home says it is home')
  assert.doesNotMatch(house('/writing/middle/'), /aria-current/, 'and only there')
  assert.doesNotMatch(home, /class="rows|class="list_row" href/)
})

test('a folder lists all under it, says where it is, and the menu opens only where you are', () => {
  const kerning = folder('writing/type', [entry('kerning', '2026-03-04', 'Plain.')])
  const empty   = folder('writing/empty')
  const kept    = built([folder('writing', writing().own, [kerning, empty]), favorites()])
  const opened  = /<li class="menu_group">\s*<a [^>]*href="\/writing\/"[\s\S]*?<\/details>/
  const group   = html => html.match(opened)[0]
  const path    = /id="list-title"><span class="pane_path"><a class="pane_up" href="\/writing\/">writing<\/a>/
  const tools   = /<li style="--depth: 2"><a class="menu_item" href="\/favorites\/links\/tools\/">Tools <span/

  assert.ok(kept['/writing/type/kerning/'] && !kept['/writing/kerning/'], 'an entry is in its own folder')
  assert.match(kept['/writing/'], /href="\/writing\/type\/kerning\/"/, 'and in the list of the one above')
  assert.match(kept['/writing/type/'], path, 'whose list it leads up to')
  const said = /<span class="list_kind">Type<\/span>\s*<time class="list_when"/
  assert.match(kept['/writing/'], said, 'a row says its folder, and its day at the far end')
  assert.match(group(kept['/writing/type/kerning/']), /<details class="menu_subs" open>/, 'open here')
  assert.match(group(kept['/favorites/']), /<details class="menu_subs">/, 'and closed elsewhere')
  const all     = /href="\/writing\/"[^>]*>Writing <span class="menu_value">4</

  assert.match(group(kept['/']), all, 'a group counts everything under it')
  assert.doesNotMatch(kept['/'], /Empty/, 'a folder with nothing in it has no row')
  assert.match(kept['/'], tools, 'a row stands in as deep as its folder')
  assert.match(kept['/'], /<kbd>1<\/kbd>–<kbd>3<\/kbd> Home and folders/, 'a key for home and each top one')
})

test('a long list is cut short, and leads to a page with every row', () => {
  const date  = index => `2026-01-${String(35 - index).padStart(2, '0')}`
  const many  = Array.from({ length: 35 }, (_, index) => entry(`entry-${index + 1}`, date(index), 'Text.'))
  const long  = built([folder('writing', many)])
  const rows  = html => [...html.matchAll(/<a class="list_row[^"]*" href="([^"]+)"/g)].map(match => match[1])
  const paned = html => rows(html.slice(html.indexOf('class="list"'), html.indexOf('</ol>')))

  assert.equal(paned(long['/writing/']).length, 31)
  assert.equal(paned(long['/writing/']).at(-1), '/writing/all/')
  assert.match(long['/writing/'], /data-list-more>\s*<span class="list_title">All 35 entries<\/span>/)
  assert.equal(paned(long['/writing/all/']).length, 35)
  assert.doesNotMatch(long['/writing/all/'], /data-list-more/)
  assert.ok(
    !paned(long['/writing/entry-33/']).includes('/writing/entry-33/'),
    'a row past the cut is fetched by the script',
  )
  assert.equal(built()['/writing/all/'], undefined, 'a short list has no such page')
})

test('the colophon is there only when it is written', () => {
  const colophon = { title: 'Colophon', lede: '', description: 'How', html: '<p>Made by hand.</p>' }
  const written  = built(undefined, { colophon })

  assert.equal(built()['/colophon/'], undefined)
  assert.doesNotMatch(page('/'), /href="\/colophon\/"/)
  assert.match(
    written['/colophon/'],
    /Made by hand\.[\s\S]*Built from 4 entries in 4 folders\.<br>Last changed on 3 Mar 2026\./,
  )
  assert.match(written['/'], /<a class="menu_item" href="\/colophon\/"><svg[^>]*>.*?<\/svg>Colophon<\/a>/)
})

test('the ribbon is the site’s year: the page’s week bright, each week as strong as its additions', () => {
  const weeks = html => [...html.match(/<div class="ribbon"[^>]*>(.*?)<\/div>/)[1].matchAll(/<i([^>]*)>/g)]
    .map(match => match[1].trim())
  const here  = html => weeks(html).indexOf('data-here')
  const busy  = ['a', 'b', 'c'].map(slug => entry(slug, '2026-06-02', 'Plain.'))
  const draft = entry('draft', '2026-09-09', 'Plain.', { draft: true })
  const kept  = built([folder('writing', [entry('last', '2026-12-31', 'Plain.'), ...busy, draft,
    entry('oldest', '2026-01-01', 'Plain.')])])

  assert.equal(weeks(kept['/']).length, 52)
  assert.equal(here(kept['/writing/oldest/']), 0, 'a year starts in its first week')
  assert.equal(here(kept['/writing/last/']), 51, 'and ends in its last')
  assert.equal(weeks(kept['/'])[21], 'data-added="2"', 'three things in one week make it stronger')
  assert.equal(weeks(kept['/'])[35], '', 'a draft is not counted')
})

test('an entry with a stylesheet of its own has the whole window, and its rules stay under the bar', () => {
  const fenced = /<style>@scope \(\.pane_body\) \{\nh1 \{ color: red \} \/\* <\\\/style> \*\/\n\}<\/style>/
  const own    = entry('own', '2026-04-04', 'Its text.', { style: 'h1 { color: red } /* </style> */' })
  const kept   = built([folder('writing', [own, entry('older', '2026-01-01', 'Plain.')])])

  const opener = /<button class="pane_back pane_back--list" type="button" popovertarget="list">Writing</

  assert.match(kept['/writing/own/'], /<div class="app app--entry app--stage">/)
  assert.match(kept['/writing/own/'], fenced, 'and nothing in it can end the fence')
  assert.match(kept['/writing/own/'], opener, 'the bar opens the list over it')
  assert.doesNotMatch(kept['/writing/own/'], /class="ribbon"/, 'no ribbon lies over it')
  assert.doesNotMatch(kept['/writing/older/'], /app--stage|@scope|pane_back--list/, 'others are as always')
  assert.doesNotMatch(kept['/writing/'], /app--stage|@scope/, 'and the folder it is in too')
})

test('a small screen gets a list or an entry, in every folder', () => {
  assert.match(page('/writing/'), /class="app app--list"/)
  assert.match(page('/writing/newest/'), /class="app app--entry"/)
  assert.match(page('/favorites/links/tools/'), /class="app app--list"/)
  assert.match(page('/favorites/links/tools/a-tool/'), /class="app app--entry"/)
})

test('read across, the bars say the address: the brand, the list\'s folders, the last part', () => {
  const last   = /<p class="crumbs"><span class="crumbs_slash">\/<\/span>(.*?)<\/p>/
  const crumbs = path => page(path).match(last)[1]

  assert.match(page('/'), /<span class="menu_name">[^<]+<span>[^<]*\/<\/span>/)
  const title  = /id="list-title"><span class="pane_path">writing<span class="pane_slash">\/<\/span><\/span>/

  assert.match(page('/writing/newest/'), title, 'a list\'s title ends in a slash, as the brand does')
  assert.deepEqual(['/', '/writing/', '/writing/newest/'].map(crumbs), ['index.html', 'index.html', 'newest'])
})

test('the foot of the menu holds the places elsewhere and then the site\'s own rows', () => {
  const foot = /<\/ul>\s*<div class="menu_base">\s*<ul class="menu_list" role="list" aria-label="Elsewhere">[\s\S]*?rel="me"/
  const ends = /aria-label="Site">[\s\S]*?RSS feed<\/a><\/li>\s*<\/ul>\s*<\/div>\s*<\/nav>/

  assert.match(page('/'), foot)
  assert.match(page('/'), ends)
})

/*
** Feed, sitemap and search
** ---------------------
*/
test('the feed holds the newest entries in full, with whole addresses and no new tabs', () => {
  const { entries } = siteOf(writing(), favorites())
  const xml         = feed(entries)

  assert.equal(xml.match(/<entry>/g).length, 4)
  assert.doesNotMatch(xml, /target=/)
  assert.ok(xml.includes(`src=&quot;${SITE.url}/writing/harbour.jpg&quot;`))
  assert.ok(xml.includes(`href=&quot;${SITE.url}/work/&quot;`))
  assert.ok(
    xml.includes(`href=&quot;${SITE.url}/writing/middle/#note-1&quot;`),
    'a note\'s number leads to the entry on the site',
  )
  assert.match(xml, /<title>About a-tool<\/title>[\s\S]*?<category term="Tools"\/>/, 'with its folder')
  assert.ok(xml.includes('href=&quot;https://www.tool.example/path/deeper&quot;'), 'and the way to it')

  const far = feed(folder('writing', [entry('far', '2026-01-01', '<img src="//cdn.example/p.png">')]).own)
  assert.ok(far.includes('src=&quot;//cdn.example/p.png&quot;'), 'an address on another host is left alone')
})

test('the sitemap lists pages, not the 404', () => {
  const xml = sitemap(Object.keys(built()).filter(path => path.endsWith('/')))

  assert.equal(xml.match(/<loc>/g).length, 10)
  assert.ok(xml.includes(`<loc>${SITE.url}/writing/oldest/</loc>`))
  assert.doesNotMatch(xml, /404/)
})

test('the search file holds the folders and the entries', () => {
  const items = JSON.parse(searchIndex({ colophon: null, site: siteOf(writing(), favorites()) }))

  assert.deepEqual(items.map(item => item.kind), ['', '', '', '', 'Writing', 'Tools', 'Writing', 'Writing'])
  assert.equal(items.find(item => item.url === '/writing/oldest/').text, 'Plain.')
  assert.equal(items.find(item => item.kind === 'Tools').text, 'tool.example/path Why it is kept.')
})

/*
** The build itself
** Description: Builds the example into the copy's dist/, as ./s92 build does
** ---------------------
*/
test('a build writes one stylesheet, stamps what a page asks for, and the files beside the pages', () => {
  build()

  const home  = readFileSync(join(DIST, 'index.html'), 'utf8')
  const sheet = readFileSync(join(DIST, 'assets', 'stylesheets', 'application.css'), 'utf8')
  const asked = [...home.matchAll(/(?:href|src)="(\/assets\/[^"]+)"/g)].map(match => match[1])

  assert.doesNotMatch(sheet, /@import/)
  assert.match(sheet, /url\("\/assets\/fonts\/inter-latin\.woff2\?v=[0-9a-f]{8}"\)/)
  assert.ok(asked.length >= 5)
  for (const address of asked) {
    assert.match(address, /\?v=[0-9a-f]{8}$/)
    assert.ok(existsSync(join(DIST, address.split('?')[0])), `${address} is there`)
  }
  for (const name of ['feed.xml', 'search.json', 'sitemap.xml', 'robots.txt', '404.html']) {
    assert.ok(existsSync(join(DIST, name)), `${name} is there`)
  }
})

/*
** Publishing
** ---------------------
*/
test('a publish sends what changed, assets first, and removes what is gone with its empty folder', () => {
  const before = { 'index.html': '1', 'writing/old/index.html': '2', 'writing/kept/index.html': '3' }
  const now    = { 'index.html': '1!', 'writing/kept/index.html': '3', 'assets/site.css': '4' }

  assert.deepEqual(plan(now, before), {
    changed: ['assets/site.css', 'index.html'],
    removed: ['writing/old/index.html'],
    folders: ['assets'],
    emptied: ['writing/old'],
  })
  assert.equal(plan(now, before, true).changed.length, 3, 'all: every file goes up again')
})

/*
** The admin
** Description: The one part that writes, moves and deletes your files.
**              Here it works on the copy's content.
** ---------------------
*/
const ORIGIN = 'http://127.0.0.1:8092'

// A form as one of the admin's own pages sends it, with the token in it
function post(path, fields, token = TOKEN) {
  const form    = new URLSearchParams({ token, ...fields }).toString()
  const request = Object.assign(Readable.from([Buffer.from(form)]), {
    method:  'POST',
    headers: { origin: ORIGIN },
  })

  return admin(request, new URL(path, ORIGIN), [ORIGIN])
}

const file = (...path) => join(COPY, 'content', ...path)

// A page of the admin, as the browser asks for it
const get = path => admin(Object.assign(Readable.from([]), { method: 'GET', headers: {} }),
  new URL(path, ORIGIN), [ORIGIN])

test('every kind of admin page opens, and its search finds drafts and leads to their forms', async () => {
  const pages = ['/admin/about/', '/admin/colophon/', '/admin/settings/', '/admin/writing/',
    '/admin/folder/new', '/admin/entry/new?folder=writing',
    '/admin/entry?file=writing%2F2026-12-07-everything-a-text-can-hold']

  for (const path of pages) assert.equal((await get(path)).status, 200, path)

  // The editor's pictures come from content/: pictures alone, and nothing beside it
  assert.equal((await get('/admin/content/..%2Fpackage.json')).status, 404)
  assert.equal((await get('/admin/content/about.md')).status, 404)

  writeFileSync(file('writing', '_2026-05-04-unseen.md'), '---\ntitle: Unseen\n---\n')
  const finds = JSON.parse((await get('/admin/search.json')).body)
  rmSync(file('writing', '_2026-05-04-unseen.md'))

  const draft = finds.find(find => find.title === 'Unseen')
  assert.equal(draft?.url, `/admin/edit?path=${encodeURIComponent('/writing/unseen/')}`)
})


test('the admin saves an entry, moves it with what lies beside it, and deletes it when sure', async () => {
  const entry = {
    title: 'A test', lede: '', url: '', body: 'Text.', date: '2026-05-05', slug: '', style: 'h1 {}',
    folder: 'writing',
  }
  const named = folder => readdirSync(file(folder)).filter(name => name.includes('a-test')).sort()

  assert.equal((await post('/admin/entry/save', entry, 'not the token')).status, 403)
  assert.deepEqual(named('writing'), [], 'refused without the token')

  await post('/admin/entry/save', entry)
  const saved = readFileSync(file('writing', '2026-05-05-a-test.md'), 'utf8')

  assert.equal(saved, '---\ntitle: A test\n---\n\nText.\n')
  assert.equal(readFileSync(file('writing', '2026-05-05-a-test.css'), 'utf8'), 'h1 {}\n')

  // Made a draft, moved a day and into another folder: the same entry under another name
  writeFileSync(file('writing', '2026-05-05-a-test.jpg'), 'a picture')
  const moved = {
    ...entry, original: 'writing/2026-05-05-a-test', slug: 'a-test', date: '2026-05-06', draft: 'on',
    folder: 'writing/type',
  }

  await post('/admin/entry/save', moved)
  assert.deepEqual(named('writing'), [])
  const beside = ['css', 'jpg', 'md'].map(kind => `_2026-05-06-a-test.${kind}`)

  assert.deepEqual(named('writing/type'), beside)

  // Dragged onto a folder in the menu: the same entry, back where it started, with a copy of
  // the picture it shows from beside it
  writeFileSync(file('writing', 'type', 'shown.png'), 'a picture')
  const showing = '---\ntitle: A test\n---\n\n![It](shown.png)\n'
  writeFileSync(file('writing', 'type', '_2026-05-06-a-test.md'), showing)
  await post('/admin/entry/move', { file: 'writing/type/_2026-05-06-a-test', folder: 'writing' })
  assert.deepEqual(named('writing'), beside)
  assert.ok(existsSync(file('writing', 'shown.png')) && existsSync(file('writing', 'type', 'shown.png')))
  rmSync(file('writing', 'shown.png'))
  rmSync(file('writing', 'type', 'shown.png'))
  await post('/admin/entry/move', { file: 'writing/_2026-05-06-a-test', folder: 'writing/type' })

  // Duplicated: a draft of today beside it, with its stylesheet
  const copied = (await post('/admin/entry/duplicate', { file: 'writing/type/_2026-05-06-a-test' }))
    .headers.Location
  const copy   = new URLSearchParams(copied.split('?')[1]).get('file')
  assert.match(copy, /^writing\/type\/_\d{4}-\d\d-\d\d-a-test-copy$/)
  assert.match(readFileSync(file(`${copy}.md`), 'utf8'), /title: A test \(copy\)/)
  assert.ok(existsSync(file(`${copy}.css`)))
  await post('/admin/entry/delete', { file: copy, sure: 'on' })

  const taken = await post('/admin/entry/save', { ...entry, title: 'Honor content', folder: 'writing/type' })
  assert.equal(taken.status, 400, 'not at an address another entry has')

  await post('/admin/entry/delete', { file: 'writing/type/_2026-05-06-a-test' })
  assert.equal(named('writing/type').length, 3, 'not without the box ticked')

  const deleted = await post('/admin/entry/delete', { file: 'writing/type/_2026-05-06-a-test', sure: 'on' })
  assert.deepEqual(named('writing/type'), [])

  // Undone from the toast: all of it back where it was, and then deleted for good measure
  const stamp = new URL(deleted.headers.Location, ORIGIN).searchParams.get('deleted')
  // Not while another entry has taken its address in the meantime
  writeFileSync(file('writing', 'type', '2026-01-01-a-test.md'), '---\ntitle: Taken\n---\n')
  assert.equal((await post('/admin/entry/restore', { stamp })).status, 409)
  rmSync(file('writing', 'type', '2026-01-01-a-test.md'))

  await post('/admin/entry/restore', { stamp })
  assert.deepEqual(named('writing/type'), beside)
  await post('/admin/entry/delete', { file: 'writing/type/_2026-05-06-a-test', sure: 'on' })
})

test('the admin makes, names and moves a folder with what is in it, and deletes it when empty', async () => {
  await post('/admin/folder/save', { name: 'Notes', in: 'writing', description: '' })
  assert.ok(existsSync(file('writing', 'notes')))
  assert.ok(!existsSync(file('writing', 'notes', 'folder.md')), 'its name on disk says all there is to say')

  writeFileSync(file('writing', 'notes', '2026-05-05-kept.md'), '---\ntitle: Kept\n---\n')

  // Moved to the top and named in its own way: folder.md says the name, and the entry came along
  const named = { path: 'writing/notes', name: 'NOTES', in: '', slug: 'notes' }

  await post('/admin/folder/save', named)
  assert.equal(readFileSync(file('notes', 'folder.md'), 'utf8'), '---\ntitle: NOTES\n---\n')

  // A step up, before the folder that came first by its name: each beside it is given its place
  await post('/admin/folder/move', { path: 'notes', step: 'up', back: '/admin/settings/' })
  assert.deepEqual(readSite().folders.map(each => each.path), ['notes', 'favorites', 'work', 'writing'])
  assert.equal(readFileSync(file('notes', 'folder.md'), 'utf8'), '---\ntitle: NOTES\norder: 1\n---\n')
  assert.ok(existsSync(file('notes', '2026-05-05-kept.md')))

  // Dragged in the menu to the end: a place counted from 0
  await post('/admin/folder/move', { path: 'notes', to: '3', back: '/admin/' })
  assert.deepEqual(readSite().folders.map(each => each.path), ['favorites', 'work', 'writing', 'notes'])

  const reserved = await post('/admin/folder/save', { name: 'Feed', in: '' })
  assert.equal(reserved.status, 400, 'not at an address the site has of its own')

  await post('/admin/folder/delete', { path: 'notes', sure: 'on' })
  assert.ok(existsSync(file('notes')), 'not while it holds an entry')

  rmSync(file('notes', '2026-05-05-kept.md'))
  await post('/admin/folder/delete', { path: 'notes', sure: 'on' })
  assert.ok(!existsSync(file('notes')))
})

test('the admin\'s settings go into site.json, and only when they make sense', async () => {
  const settings = { name: 'Other', url: 'https://example.org/', elsewhere: 'Mastodon https://m.example/@me' }
  const saved    = () => JSON.parse(readFileSync(file('site.json'), 'utf8'))

  assert.equal((await post('/admin/settings/save', { ...settings, url: 'example.org' })).status, 400)
  assert.equal((await post('/admin/settings/save', { ...settings, elsewhere: 'Mastodon' })).status, 400)

  await post('/admin/settings/save', settings)
  assert.deepEqual(saved(), { ...settings, url: 'https://example.org' })
})

test('an entry that moved is led to from where it was published', () => {
  writeFileSync(file('addresses.json'), JSON.stringify({
    '2026-11-28-honor-content': ['/writing/honor-content/', '/writing/type/honor-content/'],
  }))
  build()

  const rules = readFileSync(join(DIST, '.htaccess'), 'utf8')

  const led   = /\nRewriteRule \^writing\/honor-content\/\?\$ \/writing\/type\/honor-content\/ \[R=301,L\]\n/

  assert.match(rules, led)
  assert.doesNotMatch(rules, /\^writing\/type\/honor-content/, 'not from where it is')
  rmSync(file('addresses.json'))
})

/*
** The code itself
** ---------------------
*/
test('no line of the tools, the scripts or the tests is longer than 110 characters', () => {
  // One HTML element or one pattern cannot be broken, and may be longer
  const whole = line => /^\s*<.*>$/.test(line) || /^\s*const \w+ += \/.*\/[a-z]*$/.test(line)

  const folders = ['tools', 'test', join('assets', 'javascript')]
  const files   = folders
    .flatMap(folder => readdirSync(join(REPO, folder), { recursive: true }).map(name => join(folder, name)))
    .filter(name => /\.m?js$/.test(name) && !name.endsWith('.min.js'))

  for (const name of ['s92', ...files]) {
    readFileSync(join(REPO, name), 'utf8').split('\n').forEach((line, index) => {
      assert.ok(line.length <= 110 || whole(line), `${name}:${index + 1} has ${line.length} characters`)
    })
  }
})
