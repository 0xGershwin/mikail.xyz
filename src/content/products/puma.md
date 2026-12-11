---
title: 'Puma - Local Inference'
outline: 'A native iOS chat app where the language model runs on the phone. No server, so it keeps working in Airplane&nbsp;Mode.'
description: 'A native iOS chat app where the language model runs on the phone. No server, so it keeps working in Airplane Mode. Built as an iOS take-home for an on-device AI company.'
icon: puma.png
meta: 'iOS · SwiftUI · llama.cpp · Oct – Nov 2026'
status: 'Built as an iOS take&#8209;home. Tested on device and shipped to TestFlight; not on the App&nbsp;Store.'
live: null
---

<p class="lead">Puma started as an iOS take&#8209;home for an on-device AI company: build a private chat app. I built a native iPhone app where the language model runs on the phone itself. There is no chat server. Once a model is downloaded, you can turn on Airplane Mode and keep&nbsp;talking.</p>

<div class="shots">
<figure><img src="/img/puma/puma-empty-light.jpg" alt="The app's empty chat in light mode: a wide waveform of fine lines across the middle of the screen, and a composer at the bottom that reads “All inference runs locally on this device” with a SmolLM2 360M model pill." width="786" height="1704" loading="eager"><figcaption>The empty chat. A waveform where a greeting would&nbsp;be.</figcaption></figure>
<figure><img src="/img/puma/puma-loading-dark.jpg" alt="The same screen in dark mode while a model loads: an orange progress hairline under the header and the waveform glowing white." width="786" height="1704" loading="eager"><figcaption>Loading a model in dark mode. The hairline fills as it&nbsp;loads.</figcaption></figure>
</div>

## The brief

The ask was short. A usable conversation on mobile, desktop or both. Private by default. Send, reply and keep history locally. And a short note on the architecture and what I left out on purpose. I picked one platform, iPhone, and went fully native with&nbsp;SwiftUI.

## Constraints

- **The phone is the server.** Context is 1,024 tokens on the GPU and 512 on the CPU, and a reply never gets more than half of it. When the window fills, the oldest turns drop out of the prompt, never out of your&nbsp;history.
- **Models are big.** The presets run from 229&nbsp;MB to 1.12&nbsp;GB, so none ship in the app or the repo. Each one is pinned to a revision, a byte count and a SHA-256, and checked after&nbsp;download.
- **No Xcode where the code was written.** Much of it was written by coding agents I directed on a Linux box. The Mac and my phone were where things got&nbsp;proven.
- **llama.cpp on a phone is fragile.** Early on, freeing a model on the GPU crashed on device, so the first stable version ran on the CPU and kept the model loaded until exit. The GPU came back as the default later, with the CPU as a fallback you can&nbsp;pick.

The first plan used two models: a small router and a bigger one behind it. I cut it. One model per message was simpler, and much easier to&nbsp;prove.

## Architecture

The screens only talk to a chat engine with three verbs: send, stop and load history. The engine is its own Swift package with no SwiftUI in it, so a Mac client could reuse it later. llama.cpp runs inside the app, and prompts use each model’s own chat template from the GGUF file instead of a hardcoded&nbsp;format.

History is SQLite, but it only ever runs in memory. After each change, the database is serialized, sealed with AES-256-GCM, and only the sealed file touches disk. The key is a random 256-bit key in the Keychain, set to this device only and never synced. Profile and Notes, the context you can choose to hand the model, get their own encrypted files, and so does the network&nbsp;log.

The privacy claim had to be something you can check, not something you take on trust. One object owns the app’s only network session and counts every request, including failed attempts and redirects. Open Privacy, mark a baseline, turn on Airplane Mode and chat. The count stays at zero. Downloading a model or approving a page fetch raises it, and the screen says&nbsp;so.

What I left out on purpose: accounts, sync and a hosted fallback, because each one sends data off the phone. Automatic memory, so the model only sees context you write or turn on yourself. And desktop clients and image or audio input, to keep it to one iPhone app done&nbsp;properly.

## Design decisions

The first working build used the stock sheet and system colours. It worked, but it looked like a template. The redesign set a few rules and held every screen to&nbsp;them:

- **Paper and ink, one bright colour.** Orange is the only accent. No blue anywhere outside a model maker’s&nbsp;logo.
- **One way to do each thing, with one name.** The model pill in the composer picks the model for this chat. Models in the settings sheet manages&nbsp;downloads.
- **No fine print.** If a screen works without a caption, the caption goes. No orphan lines, and no&nbsp;dashes.
- **Light and dark are equal.** Every screen ships in both, and every review looks at&nbsp;both.

<figure class="shot-single"><img src="/img/puma/puma-sheet-dark.jpg" alt="An early build: a stock iOS sheet titled Conversation model, listing two installed models with a blue check mark and a Get more models button." width="554" height="1200" loading="lazy"><figcaption>An early build, before the redesign. Stock sheet, stock&nbsp;blue.</figcaption></figure>

### The waveform

The empty chat has no greeting. It shows a wide waveform of fine lines, and the same waveform fills the composer while a model loads into memory, for at least 0.6 seconds so a fast load doesn’t flicker. It took several rounds: ribbons that slid sideways, strands drawn in a Metal shader, a 3D surface that read as a grid. The one that stuck is just the lines. It breathes in place and never scrolls. With Reduce Motion on, it’s a still frame with a slow fade while&nbsp;loading.

### Every state, designed

Motion lives in four places only: the splash, loading, the download ring and progress hairlines. The chat stays still apart from the text streaming&nbsp;in.

The download ring has a state for idle, downloading, verifying, done and failed. Done closes the arc into a check, holds for a second, then the model moves to Installed. Failed turns the ring red, names the reason in a few words, and offers Try again and Remove. Stopping asks first, from the ring itself. There is no Pause, because a stopped download can’t be&nbsp;resumed.

Progress hairlines follow a perceived progress curve. They move fast to 78%, slow down through 86%, then finish quickly. They never move backwards, and they only reach 100% when the work is&nbsp;done.

## How I tested it

The engine ran on Linux first. Seventeen XCTest tests run the production Swift code with an injected runtime. The C bridge to llama.cpp compiles with warnings as errors against a strict fake backend that fails the test if any decode goes past the batch or context limit, including the exact 895-token edge. A source check confirms the model pins, the line between engine and UI, the single network owner, and that no weights are in&nbsp;git.

Then the phone. Over about fifty device builds, I reviewed each one by voice, on my phone, in light and dark. Each round became a numbered checklist the next build had to pass. The first hands-on round found that a sent message took seconds to appear and showed up below the composer. The fix was to insert it right away, stop re-hashing the model file on every send, and pin the sent message to the top of the&nbsp;screen.

The privacy check is one anyone can run: download, mark a baseline, Airplane Mode, chat, and watch the count stay at zero. Build fifty went to&nbsp;TestFlight.

## What I’d do next

- **A Mac app** on the same engine package. Android and Windows would reuse the llama.cpp bridge, but each needs its own key storage and network&nbsp;counting.
- **Optional end-to-end encrypted sync,** off by default, with each device still generating replies locally. I wouldn’t call it end-to-end until the protocol was built and reviewed&nbsp;independently.
- **A small decision layer** that isn’t a chat model. Rules first, a tiny classifier only where rules fail. Permissions stay outside the model, so it can never approve its own network&nbsp;request.
- **Memory you can see.** Suggested facts you accept into Profile, a bounded summary of long chats, and a request counter split by&nbsp;kind.

Small models still repeat themselves and miss context. In one test, the default 360M model was handed a name and still said it didn’t know it. The architecture is ready for bigger models. The phone decides how big they can&nbsp;get.

<p class="sig">Mikail · Toronto, December&nbsp;2026</p>
