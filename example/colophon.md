---
title: Colophon
lede: How this site is made, who made it, and what it owes to others.
description: How studio92 is made: who built it, the site it started from, the type and the tools.
---

## Who made it

This site is made by Joey Prijs and Claude. Joey decides what the site should be, and what stays and what goes. Claude is an AI model made by [Anthropic](https://www.anthropic.com) (Fable 5.2 at first, Opus 5.5 since), working through [Claude Code](https://claude.com/claude-code). It wrote most of the code and the first version of texts like this one, and the entries that show what the site can do.

We say so because you should know when a machine had a hand in what you are looking at.

## What it borrows

The site started from someone else's. A menu, a list, and the thing you are reading, side by side, is how [Brian Lovin's site](https://web.archive.org/web/20220530011932/https://brianlovin.com/writing/design-critique-for-fun-and-profit) worked in 2022, and so did a good many of the details: panes that meet at a line, a list that stays put while you read, a title that moves into the bar once it has scrolled away, one pane at a time on a small screen. We liked it enough to build it again in plain HTML and CSS, and it is only fair to say where it came from.

An entry can have a design of its own: its own colours, type and layout, in a stylesheet kept beside the text. Such an entry gets the whole window, and the menu and the list step aside. That idea is older still. Around 2008, designers like [Jason Santa Maria](https://jasonsantamaria.com) and [Trent Walton](https://trentwalton.com) gave each article a look of its own and called it art direction.

The small picture beside a link or a piece of music is borrowed too: it is the cover, or the picture the page it leads to offers for sharing, fetched once when the link is kept.

## What grew from there

Much of what you see grew out of that start. Everything lives in folders inside folders, and each folder has a page of its own, with its list beside it. A list stays the list you chose while you read your way through it, and every entry has one address, in the folder it is kept in. The ribbon under the bar is the site's year in weeks, each in the colour of its month, lit where something was added and brightest at the week of the page you are on. The small icons are drawn to go with the house at the top of the menu, from straight lines of one weight.

## How it is built

The words are Markdown files. One command turns them into plain pages and sends them to the host. Nothing runs there: no database, no cookies, nothing that follows you around.

The system is called studio92 and anyone may use it: [the source is on GitHub](https://github.com/joeyprijs/studio92). It leans on two packages. [marked](https://marked.js.org) reads the Markdown, and [highlight.js](https://highlightjs.org) marks up code. The texts are written in House, the Markdown editor from 37signals' [Writebook](https://github.com/basecamp/writebook), in an admin that only runs on our own machine.

Every page works without JavaScript. With it you get the search, the keys and a few comforts.

## Type

Set in [Inter](https://rsms.me/inter/) by Rasmus Andersson, with [JetBrains Mono](https://www.jetbrains.com/lp/mono/) for code. There are six sizes, and each has one line height. The one exception is a title in a list, which gets a little more room between its two lines.

## Colour

The colours are [Tokyo Night](https://github.com/tokyo-night/tokyo-night-vscode-theme), enkia's scheme, in the values of [folke's port](https://github.com/folke/tokyonight.nvim): its Night, whether your system is light or dark. Code and the ribbon under the bar take its colours too.
