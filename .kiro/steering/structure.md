index.html: the shell. Both entry links carry a version query for cache busting; bump both on every release.

script.js: the scene data, the beat engine, the tell() token system, the sound chain, the touch decorations.

style.css: scene art and layout.

Working rules: story text changes never touch the beat engine. Sounds go only through the existing audio chain. Every change is walked in the browser before it counts.
