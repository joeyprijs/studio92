---
title: Colophon
lede: How this site is made, who made it, and what it owes to others.
description: How studio92 is made: who built it, the site it borrows from, the type and the tools.
---

## Who made it

This site is made by Joey Prijs and Claude. Joey decides what the site should be, and what stays and what goes. Claude is an AI model made by [Anthropic](https://www.anthropic.com), Fable 5.2 when this was written, working through [Claude Code](https://claude.com/claude-code). It wrote most of the code and the first version of texts like this one, and the entries that show what the site can do.

We say so because you should know when a machine had a hand in what you are looking at.

## What it borrows

The layout is not ours. A menu, a list, and the thing you are reading, side by side, is how [Brian Lovin's site](https://web.archive.org/web/20220530011932/https://brianlovin.com/writing/design-critique-for-fun-and-profit) worked in 2022. So are a good many of the details: panes that meet at a line, a list that stays put while you read, a title that moves into the bar once it has scrolled away, one pane at a time on a small screen. We liked it enough to build it again in plain HTML and CSS, and it is only fair to say where it came from.

## How it is built

The words are Markdown files. One command turns them into plain pages and sends them to the host. Nothing runs there: no database, no cookies, nothing that follows you around.

The system is called studio92 and anyone may use it: [the source is on GitHub](https://github.com/joeyprijs/studio92). It leans on two packages. [marked](https://marked.js.org) reads the Markdown, and [highlight.js](https://highlightjs.org) marks up code. The texts are written in House, the Markdown editor from 37signals' [Writebook](https://github.com/basecamp/writebook), in an admin that only runs on our own machine.

Every page works without JavaScript. With it you get the search, the keys and a few comforts.

## Type

Set in [Inter](https://rsms.me/inter/) by Rasmus Andersson, with [JetBrains Mono](https://www.jetbrains.com/lp/mono/) for dates, addresses and code. There are six sizes, and each has one line height.

## Colour

Light and dark follow your system, with a switch in the menu for when you disagree. Keep pressing it, or the T key, and it goes on through six themes. None of those colours are ours: they are schemes other people spent years getting right, used with their own values and their own rules for what a colour is for. [Flexoki](https://stephango.com/flexoki) is Steph Ango's, [Gruvbox](https://github.com/morhetz/gruvbox) Pavel Pertsev's, [Everforest](https://github.com/sainnhe/everforest) sainnhe's, and [Tokyo Night](https://github.com/tokyo-night/tokyo-night-vscode-theme) enkia's. [Rosé Pine](https://rosepinetheme.com) and [Catppuccin](https://catppuccin.com), whose Mocha is here, are each the work of many.
