---
title: Everything a text can hold
lede: One entry with each kind of thing you can put in a text, to see how it is set.
---

This is a test page with manners. It uses every thing a text can hold once, says what it is, and moves on.

## Words

A paragraph is the plain case. Inside it, words can be **strong** or *stressed*, a `word of code` sits a step smaller on its line, and a link either [stays on the site](/favorites/links/) or [leaves it](https://practicaltypography.com). One that leaves says so with two small windows, and opens in a new tab.

### A heading under a heading

A third level is there for when a part needs parts. It is the size of the text and told apart by its weight.

## Lists

- A list of loose things
- Each on a line of its own
  - And a list inside a list, for what belongs to one of them
  - Like these two

1. Or numbered,
2. when the order matters,
3. as it does in a recipe.

## A quote and a rule

> Typography exists to honor content.

Robert Bringhurst, *The Elements of Typographic Style*.

---

A rule like the one above closes a part of the text without naming the next.

## Code

A block that names its language gets its words marked by kind. There is more of that in [Writing about code](/writing/writing-about-code/).

```js
// Every entry, as an address and the page that goes there
const pages = entries.map(entry => [`/writing/${entry.slug}/`, render(entry)])
```

## A table

The sizes this site is set in, each with the one line height that goes with it:

| Name  | Size | Line | Used for                           |
|-------|-----:|-----:|------------------------------------|
| label |   13 |   20 | Dates, counts, addresses and code  |
| ui    |   14 |   20 | The menu, the lists, small print   |
| text  |   17 |   26 | Reading                            |
| lede  |   20 |   28 | The line under a title, a heading  |
| head  |   24 |   34 | A title on a small screen          |
| title |   30 |   42 | A title                            |

## A picture

A picture sits next to the text's file and is named in the text. The build reads how large it is, so the page keeps room for it while it loads.

![The site in a wide window: the menu, the list of entries and an entry, side by side](three-panes.png)

## HTML

What Markdown cannot say can be written as HTML, right in the text: Markdown lets it through as it is. A caption is one such thing. This one stands under a line of code:

<figure>
  <pre><code>./s92 dev</code></pre>
  <figcaption>The command that starts the preview.</figcaption>
</figure>

## Notes

A sentence can point at a note.[^where] Notes are numbered in the order the text points at them, whatever you call them,[^names] and each has a way back to its number.

[^where]: The notes are listed under the text, like this one.
[^names]: This one is called `names` in the file and comes out as 2.
