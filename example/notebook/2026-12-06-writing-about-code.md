---
title: Writing about code
lede: A block of code that names its language gets its words marked by kind, in three tones.
---

Comments step back, the language's own words stand out by their weight, and what is written out, a string or a number, takes the accent. That is all the colour there is. The marking is done when the site is built, so the page you are reading carries the result and no script.

## JavaScript

The keys that walk the list, a shortened piece of this site's own script:

```js
// J and K walk the list in the second pane
document.addEventListener('keydown', event => {
  if (event.metaKey || event.ctrlKey || event.altKey) return

  const step = { j: 'nextElementSibling', k: 'previousElementSibling' }[event.key]

  if (step) document.querySelector('.pane--list [aria-current]')?.parentElement[step]?.querySelector('a')?.click()
})
```

## CSS

The rule under a row in the list:

```css
/* A row with more than one line of text gets a rule under it */
.list_row:has(.list_sub)::after {
  content: "";
  position: absolute;
  inset: auto 12px -2px;
  height: 1px;
  background: var(--co_line);
}
```

## HTML

And the row itself:

```html
<a class="list_row" href="/notebook/panes-not-pages/" aria-current="page">
  <span class="list_title">Panes, not pages</span>
  <time class="list_meta" datetime="2026-12-04">4 Dec</time>
</a>
```

## Other languages

Thirty-six are known. Swift is one:

```swift
struct Route {
    let bearing: Double   // degrees from north

    func score(wind: Wind) -> Int {
        guard wind.speed > 0 else { return 100 }
        return Int(cos((bearing - wind.direction) * .pi / 180) * 50) + 50
    }
}
```

The shell is another:

```sh
./s92 publish --dry-run   # lists what would go up, sends nothing
```

A block that names no language is left as it is:

```
studio92.dev/notebook/writing-about-code
```
