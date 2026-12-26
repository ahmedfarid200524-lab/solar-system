# Solar system explorer

An interactive 3D solar system built with Three.js, with hand-gesture control through MediaPipe Hands.

## Features
- The Sun, eight planets, 20 moons, rings and an asteroid belt
- Close-up and far views for each planet, plus a whole-system view
- Hand control: point to choose, pinch to move, open hand to rotate, two hands to zoom

## Run locally
```bash
python -m http.server 8000
```
Open http://localhost:8000 in Chrome, Edge or Safari. The camera only works on localhost or https.

## Project layout
- `index.html`, `hand.js`: the website
- `textures/`: textures generated with code
- `vendor/`: MediaPipe Hands (Apache-2.0)
- `blender/`: the Blender source scene (Blender 4.5+)

Planet sizes are in proportion to each other. Distances, speeds and the Sun's size are adjusted to fit, and rings are drawn level.
