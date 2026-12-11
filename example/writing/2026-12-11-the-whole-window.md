---
title: The whole window
lede: An entry can have a design of its own. When it does, the menu and the list step aside, and it gets everything under the bar.
---

Every other entry here looks the same, on purpose. This one does not. It has a stylesheet of its own, and a page with one is handed the whole window to show it in.

<figure class="plan">
  <div class="window" aria-hidden="true"><span>Menu</span><span>List</span><span>Text</span></div>
  <div class="window window--whole" aria-hidden="true"><span>This entry</span></div>
  <figcaption>An entry beside its list, and this one.</figcaption>
</figure>

It is an old idea. Around 2008, designers like Jason Santa Maria and Trent Walton stopped dressing their articles alike. A piece got its own colours, its own type and sometimes its own layout, the way a magazine gives a story its own spread. They called it art direction.

## How it works

Next to the file of an entry goes a stylesheet with the same name:

```
2026-12-11-the-whole-window.md
2026-12-11-the-whole-window.css
```

That is all. An entry with a stylesheet takes the stage, and one without is set like all the others. Its rules reach what is under the bar and nothing else, so a piece can be as loud as it likes and never break the way back. In the stylesheet `:scope` is the page itself: the place for its paper and its ink.

A design measures its own page, not the window, because it has two homes. Open the writing and the newest entry stands beside the list: if that is this one, it is there in blue, in the third pane. Follow its row and it has the whole window.

The text can bring markup of its own as well. Markdown lets HTML through as it is, so the plan above is a `figure` written by hand in the text, and the stylesheet draws it.

## What stays

The bar stays, with the way back to the list. The ribbon of the year is not here: it would argue with the colours under it. The address, the feed, the search and the keys are as they were. On a small screen nothing changes at all: there an entry always had the whole window.

## What it is for

Not for every entry. Most things are best said in the house's own voice. But now and then a piece wants to look like what it says, and then it can.
