---
title: 'Glovebox'
outline: 'Web browsing and video for CarPlay, built to be used only while&nbsp;parked.'
description: 'A personal iOS app that puts video, a web browser and iPhone screen mirroring on a CarPlay screen, only while parked.'
icon: glovebox.png
meta: 'iOS · Swift · CarPlay · ReplayKit · Nov 2026'
status: 'A personal build for my own phone and car, installed through TestFlight. Not on the App&nbsp;Store.'
live: null
---

<p class="lead">CarPlay doesn’t let you watch video or browse the web on the car’s screen, and my car doesn’t support Apple’s video in the car. Glovebox puts video, a web browser and my iPhone’s screen on the car display, and only while the car is&nbsp;parked.</p>

<figure class="wide"><img src="/img/glovebox/carplay-home.jpg" alt="The Glovebox home screen on a CarPlay display: a large tile for a paused video called Weekend Drive, tiles for Browser and iPhone Screen, a row of recent videos, and a green Parked badge." width="1440" height="864" loading="eager"><figcaption>Home on the car screen. Big targets, and a Parked badge in the&nbsp;corner.</figcaption></figure>

## What it does

- **Video.** Stream a URL, or play files and videos from Photos, with the sound through the car speakers. Play, pause, scrub and skip in big touch&nbsp;targets.
- **Browser.** A real web view on the car screen, YouTube by default. Typing happens on the phone, which also works as a remote with a&nbsp;trackpad.
- **Mirror.** Shows the iPhone’s screen in the&nbsp;car.

The parked gate covers all three. Until I confirm I’m parked, the car screen shows nothing to watch. The phone says so and offers one button: I’m&nbsp;Parked.

<div class="shots">
<figure><img src="/img/glovebox/phone-home.jpg" alt="Glovebox on the iPhone in dark mode: a CarPlay card that says Connected, confirm parked to show video, with a blue I'm Parked button, then the current video and the sources." width="600" height="1304" loading="lazy"><figcaption>The phone side. Nothing plays in the car until I confirm I’m&nbsp;parked.</figcaption></figure>
<figure><img src="/img/glovebox/phone-browser.jpg" alt="The browser tab on the iPhone in light mode: an address bar and a grid of favourite sites." width="600" height="1304" loading="lazy"><figcaption>The browser on the phone, where the typing&nbsp;happens.</figcaption></figure>
</div>

## How it works

CarPlay normally gives apps fixed templates: lists, grids, a now-playing screen. Apple granted Glovebox the CarPlay audio and video entitlements, and with both, the iOS version on my phone gives the app its own window on the car screen. That window can hold a video player, a web view, anything an app can&nbsp;draw.

Mirroring uses a ReplayKit broadcast extension. It captures the phone’s screen, scales each frame down to 960 pixels, compresses it, and hands it to the app through a shared container, about ten frames a second. The extension has roughly 50&nbsp;MB of memory to work with, so it only ever holds one&nbsp;frame.

Protected video, like most streaming apps, shows up black when mirrored. That’s by design, and I left it that&nbsp;way.

## Why it’s a personal build

It only exists as a development build for my iPhone and my car, and I can’t ship it. Apple has called that custom window unintended, and iOS 27.2 closed it, so my phone stays on the version before. I built it to see whether it could be done well: a car UI with big targets, a phone that does the typing, and a gate that respects the&nbsp;road.

Next on the list: playlists and resume, a small player that stays on screen, and a gate that checks the car’s speed instead of trusting a&nbsp;button.
