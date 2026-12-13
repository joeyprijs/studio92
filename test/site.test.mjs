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
const { DIST, build }                = await tool('build.mjs')
const { parseLinks }             = await tool('content.mjs')
const { addLink }                = await tool('admin/links-file.mjs')
const { youtubeStills }          = await tool('admin/covers.mjs')
const { feed, searchIndex, sitemap } = await tool('feeds.mjs')
const { markdown }                   = await tool('markdown.mjs')
const { pages }                      = await tool('pages.mjs')
const { plan }                       = await tool('publish.mjs')
const { SITE }                       = await tool('site.mjs')
const { curly, hostOf, slugify }     = await tool('text.mjs')

/*
** A made-up site
** ---------------------
*/
// A text as it is in a file: one line of it for each line here
const text = (...lines) => lines.join('\n')

const entry = (slug, date, words, category = '') => ({
  slug, date, draft: false, file: `${date}-${slug}`, category,
  href: `/writing/${category ? `${category}/` : ''}${slug}/`,
  title: `About ${slug}`, lede: '', sub: '', html: markdown(words, '/writing/'),
})

// The newest entry holds every kind of link, and a picture
const newest = text(
  `[Out](https://example.org/x), [in](/work/), [own](${SITE.url}/work/) and [mail](mailto:me@example.com).`,
  '',
  '![A picture](harbour.jpg)',
)

const site = {
  about: {
    title: 'Hello', lede: '', description: 'A site',
    elsewhere: [{ label: 'Elsewhere', url: 'https://example.com/me' }],
    html: '<p>About.</p>',
  },
  colophon: null,
  changed: '2026-03-03',
  entries: [
    entry('newest', '2026-03-03', newest),
    entry('middle', '2026-02-02', text('A claim.[^b] Another.[^a]', '', '[^a]: Second.', '[^b]: First.')),
    entry('oldest', '2026-01-01', 'Plain.'),
  ],
  projects: [{
    slug: 'one', draft: false, file: '01-one', category: '', href: '/work/one/',
    title: 'One', lede: '', sub: '', html: '<p>A project.</p>',
  }],
  links: {
    links: parseLinks(text(
      '## Tools',
      '',
      '- [A tool](https://www.tool.example/path/deeper)',
      '  A note',
      '  over two lines.',
      '  > Why it is kept.',
      '- [Another](https://other.example)',
      '',
    )),
    music: [],
  },
}

const built = extra => Object.fromEntries(pages({ ...site, ...extra }))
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

test('links: folders, links, notes over several lines, and your own remark', () => {
  const [tools] = site.links.links

  assert.equal(tools.id, 'tools')
  assert.deepEqual(tools.links.map(link => link.title), ['A tool', 'Another'])
  assert.equal(tools.links[0].host, 'tool.example/path')
  assert.equal(tools.links[0].note, 'A note over two lines.')
  assert.equal(tools.links[0].remark, 'Why it is kept.')
  assert.deepEqual([tools.links[0].from, tools.links[0].to], [2, 5])
  assert.deepEqual(tools.links.map(link => link.slug), ['a-tool', 'another'])
})

test('links: an address may have brackets of its own', () => {
  const [folder] = parseLinks(text(
    '## Words',
    '',
    '- [Markdown](https://en.wikipedia.org/wiki/Markdown_(markup_language)) A note.',
    '',
  ))

  assert.equal(folder.links[0].url, 'https://en.wikipedia.org/wiki/Markdown_(markup_language)')
  assert.equal(folder.links[0].note, 'A note.')
})

test('links: what cannot be placed is said, not built', () => {
  const warnings = []
  const folders  = parseLinks(
    text('- [Early](https://example.com)', '', '## Folder', '', '- [Half](not-an-address)', ''),
    warning => warnings.push(warning),
  )

  assert.deepEqual(folders.map(folder => folder.links.length), [1])
  assert.equal(warnings.length, 2)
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
  const zoom = '<a class="zoom" href="/writing/three-panes.png"><img'

  assert.ok(markdown('![Wide](three-panes.png)', '/writing/').includes(zoom))
  assert.ok(!markdown('<img src="/small.png" width="300" alt="">', '/').includes('class="zoom"'))
  assert.ok(!markdown('[![Wide](three-panes.png)](/work/)', '/writing/').includes('class="zoom"'),
    'a picture that is a link already stays that link')
})

/*
** Pages
** ---------------------
*/
test('every section, entry and project has a page, and there is a 404', () => {
  assert.deepEqual(Object.keys(built()), [
    '/',
    '/writing/',
    '/writing/newest/',
    '/writing/middle/',
    '/writing/oldest/',
    '/favorites/',
    '/favorites/links/',
    '/favorites/links/a-tool/',
    '/favorites/links/another/',
    '/work/',
    '/work/one/',
    '/feed/',
    '/404.html',
  ])
})

test('a link that leaves the site opens in a new tab, and no other does', () => {
  const html  = page('/writing/newest/')
  const blank = links(html).filter(link => link.includes('target="_blank"'))

  assert.deepEqual(blank, [
    '<a class="menu_item external" href="https://example.com/me" rel="me" target="_blank">',
    '<a href="https://example.org/x" target="_blank">',
  ])
  assert.ok(
    links(html).includes(`<a href="${SITE.url}/work/">`),
    'the site\'s own full address stays in this tab',
  )
  assert.ok(links(html).includes('<a href="mailto:me@example.com">'))
})

test('a link has a page: its folder, what it is, your remark, and the way to it', () => {
  const html   = page('/favorites/links/a-tool/')
  const out    = /<a class="button button--filled external" href="https:\/\/www\.tool\.example\/path\/deeper" target="_blank">/
  const marked = /aria-current="page">\s*<span class="list_kind">Tools<\/span>\s*<span class="list_title">A tool<\/span>/

  assert.match(html, /<p class="prose_meta">Tools<\/p>\s*<h1>A tool<\/h1>/)
  assert.match(html, /<p class="prose_lede">A note over two lines\.<\/p>\s*<p>Why it is kept\.<\/p>/)
  assert.match(html, out)
  assert.match(html, marked)
  assert.match(html, /<span class="list_kind">Next<\/span>\s*<span class="list_title">Another<\/span>/)
})

test('an entry page marks its row, and ends with the rows on either side', () => {
  const html = page('/writing/middle/')

  assert.match(html, /<a class="list_row" href="\/writing\/middle\/" aria-current="page">/)
  assert.match(html, /<span class="list_kind">Newer<\/span>\s*<span class="list_title">About newest<\/span>/)
  assert.match(html, /<span class="list_kind">Older<\/span>\s*<span class="list_title">About oldest<\/span>/)
  assert.doesNotMatch(page('/writing/newest/'), /<span class="list_kind">Newer/)
  assert.doesNotMatch(page('/work/one/'), /rows--onward/, 'a project on its own has nothing on either side')
})

test('a section\'s own address shows its first item beside the list', () => {
  const html = page('/writing/')

  assert.match(html, /<a class="list_row" href="\/writing\/newest\/" aria-current="true">/)
  assert.match(html, /<h1>About newest<\/h1>/)
})

test('the home page is the About text, and under it one sentence of what was added lately', () => {
  const home = built({ projects: [{ ...site.projects[0], date: '2026-02-20' }] })['/']

  assert.match(home, /<h1>Hello<\/h1>\s*<p>About\.<\/p>\s*<h2>Lately<\/h2>/)
  const wrote = '<a href="/writing/newest/">About newest</a>'
  const put   = '<a href="/work/one/">One</a>'

  assert.ok(home.includes(`<p>I wrote ${wrote} and put ${put} in the work.</p>`),
    'the newest of each section with a day; links with none are left out')
  assert.match(home, /Between 20 Feb and 3 Mar 2026/)
  assert.doesNotMatch(home, /class="rows|class="list_row" href/)
})

test('a category has its own list, and the menu opens only the group you are in', () => {
  const tool  = { ...site.projects[0], slug: 'tool', category: 'software', href: '/work/software/tool/' }
  const kept  = built({
    entries:  [entry('kerning', '2026-03-04', 'Plain.', 'type'), ...site.entries],
    projects: [tool, ...site.projects],
  })
  const group = html => html.match(/<li class="menu_group">\s*<a [^>]*href="\/writing\/"[\s\S]*?<\/li>/)[0]

  assert.ok(kept['/writing/type/kerning/'], 'an entry is at its category’s address')
  assert.equal(kept['/writing/kerning/'], undefined, 'and only there')
  assert.ok(kept['/work/software/tool/'] && !kept['/work/tool/'], 'and so is a project')
  assert.match(kept['/writing/type/'], /value="\/writing\/type\/" selected data-count="1">Type 1</, 'picked')
  assert.match(kept['/writing/'], /href="\/writing\/type\/kerning\/"/, 'the writing lists every entry')
  assert.match(kept['/writing/'], /<span class="list_kind">Type · <time/, 'a row says its category')
  assert.doesNotMatch(kept['/writing/type/'], /list_kind">Type/, 'but not in its own list')
  assert.match(group(kept['/writing/type/kerning/']), /<details class="menu_subs" open>/, 'open here')
  assert.match(group(kept['/work/one/']), /<details class="menu_subs">/, 'and closed elsewhere')
  assert.doesNotMatch(group(kept['/']), /Pictures/, 'a category with nothing in it has no row')
})

test('a long list is cut short, and leads to a page with every row', () => {
  const date  = index => `2026-01-${String(35 - index).padStart(2, '0')}`
  const many  = Array.from({ length: 35 }, (_, index) => entry(`entry-${index + 1}`, date(index), 'Text.'))
  const long  = built({ entries: many })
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
  const written  = built({ colophon })

  assert.equal(built()['/colophon/'], undefined)
  assert.doesNotMatch(page('/'), /href="\/colophon\/"/)
  assert.match(
    written['/colophon/'],
    /Made by hand\.[\s\S]*Built from 3 entries, 2 favorites and 1 project\.<br>Last changed on 3 Mar 2026\./,
  )
  assert.match(written['/'], /<a class="menu_item menu_foot" href="\/colophon\/">Colophon<\/a>/)
})

test('there is music when some is kept, and it is laid out as the links are', () => {
  const music = parseLinks(text('## On repeat', '', '- [A song](https://music.example/a-song)'))
  const kept  = built({ links: { ...site.links, music } })
  const song  = /<h1>A song<\/h1>[\s\S]*<a class="button button--filled external" href="https:\/\/music\.example\/a-song"/

  assert.equal(page('/favorites/music/'), undefined)
  assert.doesNotMatch(page('/'), /href="\/favorites\/music\/"/)
  assert.match(kept['/'], /menu_item--under" href="\/favorites\/music\/">Music <span class="menu_value">1</)
  assert.match(kept['/'], /<kbd>1<\/kbd>–<kbd>4<\/kbd> Sections/, 'a number key for each of the four first')
  const list  = /class="app app--list"[\s\S]*<span class="list_kind">On repeat<\/span>/

  assert.match(kept['/favorites/music/'], list)
  assert.match(kept['/favorites/music/a-song/'], song)

  // The favorites hold both, and a row leads to its page in its own section
  const row = (href, kind) => new RegExp(`href="${href}"[^>]*>\\s*<span class="list_kind">${kind}[ <]`)

  assert.match(kept['/favorites/'], row('/favorites/links/a-tool/', 'Links'))
  assert.match(kept['/favorites/'], row('/favorites/music/a-song/', 'Music'))
})

test('a list of links can be narrowed to one folder, when there is more than one', () => {
  const tools  = ['## Tools', '', '- [A tool](https://tool.example)', '']
  const type   = ['## Type', '', '- [A face](https://face.example)']
  const kept   = built({ links: { ...site.links, links: parseLinks(text(...tools, ...type)) } })
  const choice = /data-count="2">All 2<\/option>\s*<option value="tools" data-count="1">Tools 1<\/option>/

  assert.doesNotMatch(page('/favorites/links/'), /data-list-pick/)
  assert.match(kept['/favorites/links/'], choice)
  assert.match(kept['/favorites/links/'], /href="\/favorites\/links\/a-face\/" data-folder="type">/)
})

test('links are listed by the day they were added, the newest first', () => {
  const warnings = []
  const folders  = parseLinks(text(
    '## Tools',
    '',
    '- [Old](https://old.example) 2026-01-02',
    '- [No day](https://none.example)',
    '',
    '## Type',
    '',
    '- [New](https://new.example) 2026-03-04 A note.',
    '- [Wrong](https://wrong.example) 2026-02-31',
  ), warning => warnings.push(warning))

  const kept  = built({ links: { ...site.links, links: folders } })
  const row   = /data-folder="\w+"[^>]*>\s*<span class="list_kind">.*?<\/span>\s*<span class="list_title">([^<]+)</g
  const rows  = [...kept['/favorites/links/'].matchAll(row)].map(match => match[1])
  const again = parseLinks(addLink('', { folder: 'Tools', ...folders[1].links[0] }))

  assert.deepEqual(rows, ['New', 'Old', 'No day', 'Wrong'])
  assert.equal(warnings.length, 1)
  assert.match(kept['/favorites/links/'], /<h1>New<\/h1>\s*<p class="prose_lede">A note\.<\/p>/)
  assert.match(kept['/favorites/links/new/'], /Type · <time datetime="2026-03-04">4 Mar 2026<\/time><\/p>/)
  assert.equal(again[0].links[0].date, '2026-03-04')
})

test('a piece of music has a picture: where a video keeps one, and where it stands', () => {
  const still = 'https://i.ytimg.com/vi/abcdefghijk/mqdefault.jpg'
  const lines = ['## On repeat', '', '- [A song](https://music.example/a-song) 2026-05-05', '  > Why.']
  const music = parseLinks(text(...lines))
  const small = /target="_blank"><img class="button_picture" src="\/favorites\/music\/a-song\.jpg" width="640" height="640" alt="">music/

  assert.equal(youtubeStills('https://youtu.be/abcdefghijk?si=x')[0], still)
  assert.equal(youtubeStills('https://music.youtube.com/watch?v=abcdefghijk&list=y')[0], still)
  assert.deepEqual(youtubeStills('https://open.spotify.com/album/abcdefghijk'), [])

  music[0].links[0].cover = { src: '/favorites/music/a-song.jpg', width: 640, height: 640 }

  const page = built({ links: { ...site.links, music } })['/favorites/music/a-song/']

  assert.match(page, small)
  assert.doesNotMatch(feed([], { music }), /a-song\.jpg/, 'a feed reader would show it large')
})

test('the ribbon is the site’s year: the page’s week bright, each week as strong as what was added', () => {
  const weeks = html => [...html.match(/<div class="ribbon"[^>]*>(.*?)<\/div>/)[1].matchAll(/<i([^>]*)>/g)]
    .map(match => match[1].trim())
  const here  = html => weeks(html).indexOf('data-here')
  const busy  = ['a', 'b', 'c'].map(slug => entry(slug, '2026-06-02', 'Plain.'))
  const draft = { ...entry('draft', '2026-09-09', 'Plain.'), draft: true }
  const dated = { ...site.projects[0], slug: 'dated', href: '/work/dated/', date: '2026-08-15' }
  const kept  = built({
    entries: [entry('last', '2026-12-31', 'Plain.'), ...busy, draft, ...site.entries],
    projects: [...site.projects, dated],
  })

  assert.equal(weeks(kept['/']).length, 52)
  assert.equal(here(kept['/writing/oldest/']), 0, 'a year starts in its first week')
  assert.equal(here(kept['/writing/last/']), 51, 'and ends in its last')
  assert.equal(here(kept['/work/dated/']), 32, 'a project stands where it was published')
  assert.equal(here(kept['/work/one/']), -1, 'a project with no day has no place')
  assert.equal(weeks(kept['/'])[21], 'data-added="2"', 'three things in one week make it stronger')
  assert.equal(weeks(kept['/'])[35], '', 'a draft is not counted')
})

test('an entry with a stylesheet of its own has the whole window, and its rules stay under the bar', () => {
  const fenced = /<style>@scope \(\.pane_body\) \{\nh1 \{ color: red \} \/\* <\\\/style> \*\/\n\}<\/style>/
  const own    = { ...entry('own', '2026-04-04', 'Its text.'), style: 'h1 { color: red } /* </style> */' }
  const kept   = built({ entries: [own, ...site.entries] })

  const opener = /<button class="pane_back pane_back--list" type="button" popovertarget="list">Writing<\/button>/

  assert.match(kept['/writing/own/'], /<div class="app app--entry app--stage">/)
  assert.match(kept['/writing/own/'], fenced, 'and nothing in it can end the fence')
  assert.match(kept['/writing/own/'], opener, 'the bar opens the list over it')
  assert.doesNotMatch(kept['/writing/own/'], /class="ribbon"/, 'no ribbon lies over it')
  assert.doesNotMatch(kept['/writing/newest/'], /app--stage|@scope|pane_back--list/, 'others are as always')

  // As the newest entry it is what the writing opens on, and has the whole window there too
  assert.match(kept['/writing/'], /<div class="app app--list app--stage">/)
  assert.match(kept['/writing/'], fenced)
})

test('a project shows the day it was published, and where it can be had, when it names them', () => {
  const day   = /<p class="prose_meta">Project · <time datetime="2026-12-04">4 Dec 2026<\/time><\/p>/
  const dated = { ...site.projects[0], slug: 'dated', href: '/work/dated/', date: '2026-12-04' }
  const had   = { url: 'https://models.example/lamp', host: 'models.example' }
  const kept  = built({ projects: [{ ...site.projects[0], ...had }, dated] })

  assert.match(kept['/work/dated/'], day)
  assert.match(kept['/work/one/'], /<p class="prose_meta">Project<\/p>/)
  const button = /class="button button--filled external" href="https:\/\/models.example\/lamp"[^>]*>models/
  assert.match(kept['/work/one/'], button, 'it ends with the button to it, as a favorite does')
  assert.doesNotMatch(kept['/work/dated/'], /button--filled/, 'one without a link has none')
})

test('the menu counts what each section holds', () => {
  assert.match(page('/'), /Writing <span class="menu_value">3<\/span>/)
  assert.match(page('/'), /Links <span class="menu_value">2<\/span>/)
  assert.match(page('/'), /Work <span class="menu_value">1<\/span>/)
})

test('a small screen gets a list or an entry, in every section', () => {
  assert.match(page('/writing/'), /class="app app--list"/)
  assert.match(page('/writing/newest/'), /class="app app--entry"/)
  assert.match(page('/favorites/links/'), /class="app app--list"/)
  assert.match(page('/favorites/links/another/'), /class="app app--entry"/)
})

test('the bar says the last part of the address, and the home page its domain', () => {
  assert.match(page('/'), /<p class="crumbs">[^/<]+\.[^/<]+<\/p>/)
  assert.match(page('/writing/'), /<p class="crumbs">\/writing<\/p>/)
  assert.match(page('/writing/newest/'), /<p class="crumbs">\/newest<\/p>/)
})

test('the last group of the menu has a name, as the places elsewhere have', () => {
  // A label, and right under it the list that carries its name. The last
  // group runs from Search to Theme, and the menu ends with it.
  const labelled = /<p class="menu_label[^"]*" id="([\w-]+)">(\w+)<\/p>\s*<ul class="menu_list" role="list" aria-labelledby="\1">/g
  const lastOne  = /aria-labelledby="menu-site">\s*<li><button class="menu_item menu_search"[\s\S]*?RSS feed<\/a><\/li>\s*<li><button class="menu_item menu_theme"[^>]*>Theme [^\n]*<\/li>\s*<\/ul>\s*<\/nav>/
  const groups   = [...page('/').matchAll(labelled)].map(match => match[2])

  assert.deepEqual(groups, ['Elsewhere', 'Site'])
  assert.match(page('/'), lastOne)
})

/*
** Feed, sitemap and search
** ---------------------
*/
test('the feed holds the newest entries in full, with whole addresses and no new tabs', () => {
  const xml = feed(site.entries)

  assert.equal(xml.match(/<entry>/g).length, 3)
  assert.doesNotMatch(xml, /target=/)
  assert.ok(xml.includes(`src=&quot;${SITE.url}/writing/harbour.jpg&quot;`))
  assert.ok(xml.includes(`href=&quot;${SITE.url}/work/&quot;`))
  assert.ok(
    xml.includes(`href=&quot;${SITE.url}/writing/middle/#note-1&quot;`),
    'a note\'s number leads to the entry on the site',
  )

  // A link with a day is in the feed too, one without a day is not
  const lines = ['## Tools', '', '- [Dated](https://d.example) 2027-01-01', '- [No day](https://n.example)']
  const both  = feed(site.entries, { links: parseLinks(text(...lines)) })

  assert.equal(both.match(/<entry>/g).length, 4)
  assert.match(both, /<entry>\s*<title>Dated<\/title>[\s\S]*?<category term="Links"\/>/)
  assert.ok(both.includes('href=&quot;https://d.example&quot;'))

  const far = feed([entry('far', '2026-01-01', '<img src="//cdn.example/p.png">')])
  assert.ok(far.includes('src=&quot;//cdn.example/p.png&quot;'), 'an address on another host is left alone')
})

test('the sitemap lists pages, not the 404', () => {
  const xml = sitemap(Object.keys(built()).filter(path => path.endsWith('/')))

  assert.equal(xml.match(/<loc>/g).length, 12)
  assert.ok(xml.includes(`<loc>${SITE.url}/writing/oldest/</loc>`))
  assert.doesNotMatch(xml, /404/)
})

test('the search file holds sections, entries, projects and links', () => {
  const items = JSON.parse(searchIndex(site))

  const kinds = ['', '', '', '', '', 'Writing', 'Writing', 'Writing', 'Work', 'Links', 'Links']

  assert.deepEqual(items.map(item => item.kind), kinds)
  assert.equal(items.find(item => item.url === '/writing/oldest/').text, 'Plain.')
  assert.equal(items.at(-2).url, '/favorites/links/a-tool/')
  assert.equal(items.at(-2).text, 'tool.example/path Tools Why it is kept.')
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

test('the admin saves an entry, moves its file with its name, and deletes it only when sure', async () => {
  const entry = { title: 'A test', lede: '', body: 'Text.', date: '2026-05-05', slug: '', style: 'h1 {}' }

  assert.equal((await post('/admin/writing/save', entry, 'not the token')).status, 403)
  assert.ok(!existsSync(file('writing', '2026-05-05-a-test.md')), 'refused without the token')

  await post('/admin/writing/save', entry)
  assert.equal(
    readFileSync(file('writing', '2026-05-05-a-test.md'), 'utf8'),
    '---\ntitle: A test\n---\n\nText.\n',
  )
  assert.equal(readFileSync(file('writing', '2026-05-05-a-test.css'), 'utf8'), 'h1 {}\n')

  // Made a draft and moved a day: the same entry under another name
  const moved = { ...entry, original: '2026-05-05-a-test', slug: 'a-test', date: '2026-05-06', draft: 'on' }

  const named = () => readdirSync(file('writing')).filter(name => name.includes('a-test')).sort()

  await post('/admin/writing/save', moved)
  assert.deepEqual(named(), ['_2026-05-06-a-test.css', '_2026-05-06-a-test.md'], 'with its stylesheet')

  await post('/admin/writing/delete', { file: '_2026-05-06-a-test' })
  assert.ok(existsSync(file('writing', '_2026-05-06-a-test.md')), 'not without the box ticked')

  await post('/admin/writing/delete', { file: '_2026-05-06-a-test', sure: 'on' })
  assert.deepEqual(named(), [])
})

test('the admin changes a link in its own lines, and leaves the rest of the file alone', async () => {
  const before = readFileSync(file('favorites', 'links.md'), 'utf8').trimEnd()
  const added  = { url: 'https://example.com/x', title: 'A test', new_folder: 'Tests', note: '' }
  const which  = { from: 'tests', index: '0', was: 'https://example.com/x' }
  const later  = { title: 'Renamed', note: 'With a note', remark: 'And why' }

  await post('/admin/links/add', added)
  await post('/admin/links/update', { ...which, ...added, ...later })

  assert.equal(
    readFileSync(file('favorites', 'links.md'), 'utf8'),
    `${before}\n\n## Tests\n\n- [Renamed](https://example.com/x)\n  With a note\n  > And why\n`,
  )
})

test('the admin adds a kind of favorites, and deletes it only when it is empty', async () => {
  const kinds  = () => JSON.parse(readFileSync(file('site.json'), 'utf8')).favorites
  const remove = () => post('/admin/favorites/delete', { id: 'books', sure: 'on' })

  await post('/admin/favorites/save', { name: 'Books' })
  assert.equal(kinds().books, 'Books')
  assert.ok(existsSync(file('favorites', 'books.md')), 'with a file of its own')
  const taken = await post('/admin/favorites/save', { name: 'Writing' })
  assert.equal(taken.status, 400, 'not at an address that is taken')

  writeFileSync(file('favorites', 'books.md'), '## Read\n\n- [A book](https://example.com/a-book)\n')
  await remove()
  assert.equal(kinds().books, 'Books', 'not while it holds a link')

  writeFileSync(file('favorites', 'books.md'), '')
  await remove()
  assert.equal(kinds().books, undefined)
  assert.ok(!existsSync(file('favorites', 'books.md')))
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
