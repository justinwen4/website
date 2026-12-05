# justin.wen

My personal website. It's plain HTML, CSS, and JavaScript with no build step.

```
index.html       content and structure
styles.css       design tokens (light/dark), layout, components
main.js          theme toggle, scroll reveals, link hover decorations
assets/          favicon
```

## Run locally

```bash
python3 -m http.server 8000
# open http://localhost:8000
```

## Content

- Text comes from my [GitHub profile README](https://github.com/justinwen4/justinwen4) and repo READMEs, and is written directly into `index.html`.
- **Link hovers:** give a link `data-hover="<id>"` and `main.js` shows the element with that id just under it while it's hovered or keyboard-focused. Two kinds live at the bottom of `index.html`: `.hover-card` (a monogram, a name and a domain; put an `<img>` in `.hc-mark` to use a real logo instead) and `.hover-domino` (the Palaestra falling dominoes).

## Deploy

Any static host works:

- **GitHub Pages:** Settings → Pages → Deploy from branch → `main` / root.
- **Vercel / Netlify:** import the repo with no framework and no build command.
