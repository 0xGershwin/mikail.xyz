---
title: 'University of Waterloo Campus Explorer'
outline: 'Walk the University of Waterloo campus in 3D, right in your&nbsp;browser.'
description: 'A walkable, stylized University of Waterloo main campus in the browser, built with three.js from OpenStreetMap data. Unofficial fan project.'
icon: uwaterloo.svg
meta: 'Web · TypeScript · three.js · Cloudflare Workers'
status: 'Working build with multiplayer. Unofficial fan&nbsp;project.'
live: { label: "Live link coming soon", url: null }
notes:
  - "Unofficial fan project. Not affiliated with or endorsed by the University of&nbsp;Waterloo."
  - "Map data © <a href=\"https://www.openstreetmap.org/copyright\" target=\"_blank\" rel=\"noopener noreferrer\">OpenStreetMap contributors</a>, ODbL. Character “Man” by Quaternius (CC0)."
---

<p class="lead">A stylized University of Waterloo main campus you can walk around in a browser tab. Ring Road, the quads, the geese, a few of the buildings you can walk into. Everyone who opens it lands on the same campus and sees each other&nbsp;walking.</p>

<figure class="wide"><img src="/img/campus-explorer/aerial.jpg" alt="An aerial view of the 3D campus: buildings extruded from map data, footpaths across green quads, parking lots and Ring Road looping around." width="1280" height="720" loading="eager"><figcaption>The whole main campus, built from OpenStreetMap&nbsp;data.</figcaption></figure>

## What it is

You play a low-poly student in third person. You pick a shirt, hair colour, name tag and a campus role (Math, Engineering, Arts, or Goose Whisperer if you prefer). Then you walk. You can honk at geese, sit on any of the benches, and take on missions from a cork board next to the coffee cart by&nbsp;SLC.

The missions are small: a coffee run from SLC to the far side of MC, a sprint from DC to E7 to MC, a goose patrol, and a daily scavenger hunt with hidden plaques, some of them indoors. Five buildings have walk-in lobbies: Davis Centre, the Student Life Centre, MC with its long Math hallway, the PAC gym and the Dana Porter&nbsp;library.

<figure class="wide"><img src="/img/campus-explorer/third-person.jpg" alt="Third-person view on the path by Ring Road outside the Davis Centre, with two other players walking ahead, each with a name tag." width="1280" height="720" loading="lazy"><figcaption>Outside DC, with two other players in the same&nbsp;room.</figcaption></figure>

## How I built it

It’s Vite, TypeScript and three.js. The buildings come from OpenStreetMap: I clean the data into one file first (stepped building parts, entrances, Ring Road joined into one loop, footpaths cut where they ran through buildings), then extrude every footprint to a whole number of&nbsp;storeys.

Generic buildings get one of eleven facade palettes from a single procedural texture atlas, so variety doesn’t add draw calls. The landmarks are hand-modelled in code from their real OSM outlines: DC’s glass barrel vault, MC’s concrete layer cake, E7’s curtain wall, QNC’s honeycomb glazing. Later ones are matched by eye to freely licensed photos, which are used as reference only and never&nbsp;shipped.

Everything is drawn in one soft toon style: warm light, cool shadows that are never black, thin outlines from the depth buffer, and three times of day (afternoon, golden hour, dusk, when the windows light up). Phones get a lighter path with no post-processing, fewer trees and shorter draw distances, and the same&nbsp;look.

<figure class="wide"><img src="/img/campus-explorer/pac-gym.jpg" alt="Inside the PAC gym: a painted basketball court, bleachers and a scoreboard, with the player standing on the court." width="1280" height="720" loading="lazy"><figcaption>The PAC gym, one of the five walk-in&nbsp;lobbies.</figcaption></figure>

## Multiplayer

Multiplayer runs on Cloudflare Workers and Durable Objects. Each room holds up to 50 players and spills into the next one when it’s full. The room checks mission times against its own copy of your position, so a leaderboard time is one the server saw happen. If your connection drops mid-run, the room holds the run for 30 seconds with the clock still running, and puts you back where it last saw&nbsp;you.

Chat is fixed phrases and emotes only: wave, dance, cheer, sit, point, and a goose&nbsp;honk.

<figure class="wide"><img src="/img/campus-explorer/dana-porter-dusk.jpg" alt="Dana Porter library at dusk from across the lawn, windows lit warm, with a player and their name tag on the path." width="1280" height="720" loading="lazy"><figcaption>Dana Porter at&nbsp;dusk.</figcaption></figure>

## Small things I like

- The geese. Walk up and honk, and most of the flock scatters. The brave ones stand their ground and hiss. Every honk is synthesized in&nbsp;WebAudio.
- The plaques are made up, signed by “The Campus Goose Society (unofficial)”. One marks a spot where a goose held up foot traffic for 47&nbsp;minutes.
- On a phone, the mission card folds into a one-line chip, about 3% of the&nbsp;screen.
- There are no university logos, crests or official colours anywhere in the game, and the signs inside the buildings are&nbsp;generic.
