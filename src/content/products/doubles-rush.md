---
title: 'Doubles Rush'
outline: 'A Trinidadian street-food game: serve doubles, beat the&nbsp;rush.'
description: 'A mobile web game about running a doubles stand in Trinidad. Build each order fast, from bara and channa to pepper, and serve the line before it walks.'
icon: doubles.png
meta: 'Mobile web game · Portrait · 2026'
status: 'In progress. A portrait game for&nbsp;phones.'
live: { label: "Live link coming soon", url: null }
---

<p class="lead">Doubles are Trinidad’s street breakfast: two bara, curried channa, and whatever sauces you ask for. Doubles Rush puts you behind the stand. The line builds, each customer wants theirs a certain way, and you have to keep&nbsp;up.</p>

<div class="shots">
<figure><img src="/img/doubles-rush/full-heavy.jpg" alt="The game on a phone: a stall counter with a finished doubles on wax paper, the order ticket above with every topping checked, the sauce tubs along the bottom and a Serve button." width="600" height="1298" loading="eager"><figcaption>An order built and ready: everything, heavy&nbsp;pepper.</figcaption></figure>
<figure><img src="/img/doubles-rush/cooler-open.jpg" alt="The same counter with the cooler open, offering a Solo, a Coke and an Apple J." width="600" height="1298" loading="eager"><figcaption>The cooler: Solo, Coke and Apple&nbsp;J.</figcaption></figure>
</div>

## How it plays

Each customer has a ticket. You tap the bara, then the channa, then the toppings: tamarind, chadon beni, cucumber and pepper, where one tap is slight and two is heavy. “Everything” means all four with slight pepper. Some want a drink from the cooler. Get it right, serve it, and the next one steps up. Wait too long and they&nbsp;walk.

## What I built

The first version was a quick HTML prototype you could install to your home screen, and it worked. Then I studied it properly. I measured every tap and listed every bit of feedback it gave, and the list was long: a toast for every mistake, screen shake, coin bursts, emoji pops, a glowing hint on the next button. It was busy, and it was&nbsp;slow.

So I rebuilt the stand as a canvas game with a simpler rule: the result of a tap is drawn the same frame, and the flourish only decorates it. Nothing waits for an animation and no tap is ever refused for being fast. A full doubles, seven taps, now settles in about 1.75 seconds where the prototype took&nbsp;3.3.

<figure class="wide"><img src="/img/doubles-rush/toppings.jpg" alt="A close-up of the painted counter: a cooler, a pot of channa, and four sauce bowls labelled Tamarind, Chadon beni, Cucumber and Pepper." width="780" height="585" loading="lazy"><figcaption>The counter art, painted in one warm cartoon&nbsp;style.</figcaption></figure>

## Getting the details right

It has to feel like a real stand, so I researched the small things. A “red Solo” is a 600&nbsp;ml plastic bottle of Kola Champagne with a red cap and a red and gold label, and the drink inside is amber, not red. Apple J comes in a small glass bottle with a green label and a gold crown cap. Both are made by Solo Beverages, not by the bottler people often mix them up with. The first art had a Solo can and a plain apple juice bottle, so they were&nbsp;redrawn.
