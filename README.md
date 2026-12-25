# A Little Christmas

A little snow-globe world with seven hidden trinkets. Find each one in the snow, read the wish tied to it, hang it on the tree, and stay for the letter at the end.

No external images or audio: everything is drawn in code (Three.js and inline SVG) and every sound is generated live in the browser. Fonts are bundled locally at build time.

## Run it

```sh
pnpm install
pnpm dev
```

```sh
pnpm build
pnpm preview
```

`pnpm build` outputs a static site to `dist/`. `vite.config.js` sets `base: './'`, so the build works from any folder or GitHub Pages project subpath.

## Make it yours

All words and wishes live in `src/gift.js`:

- `brand`, `headline`, `intro`, `enter`, `guide` and the letter fields (`letterKicker`, `letterTitleTop`, `letterTitleEm`, `letter`, `promise`, `signoff`) control the page copy.
- `postcard` is the text printed on the saved postcard.
- `items` holds the seven wishes in order. Each item needs a unique `id` from `star`, `flame`, `heart`, `key`, `bell`, `snowflake`, `gift`, plus its `title`, `titleCap`, `hint`, `color` and `wish`.

The no-JavaScript fallback in `index.html` repeats the wishes and letter by hand, so update `noscript` there if you change the copy in `src/gift.js`.

Music lives in `src/music.js`: `BARS` is the ambient waltz, and each entry in `WISH_MUSIC` is the phrase played when that wish opens (its own tuning reference, tempo, chord pads, bass and melody). `seal` is the single note used when a wish is hung, and the set of seals forms the finale flourish.

## Put it on GitHub Pages

```sh
cd path/to/this/folder
git init -b main
git add -A
git commit -m "a little christmas"
gh repo create saizoxo/merry --public --source . --push
```

Then open the repository on GitHub: **Settings → Pages → Build and deployment → Source: GitHub Actions**. The workflow in `.github/workflows/deploy.yml` builds and deploys on every push to `main`. The site will be at `https://saizoxo.github.io/merry/`.

With the GitHub CLI you can switch Pages to Actions in one command:

```sh
gh api -X POST repos/saizoxo/merry/pages -f build_type=workflow
```

If you use a different repository name, replace `merry` in the commands above; the build already works under any subpath.

## How it behaves

- Progress (which wishes are on the tree) is saved in `localStorage` under `a-little-christmas:v1`.
- Audio is off until you enter the world or press the sound button; it can be turned off again at any time.
- On touch screens, tap a trinket in the bottom garland to see its hint, then tap it again or tap the object in the world to open the wish.
- The letter is a `<dialog>` and closes with Escape, its close button, or the button that returns to the world.
- If WebGL is unavailable, a static SVG snow globe is shown and the wishes, hanging and letter still work.
- `prefers-reduced-motion` is respected for both the DOM animations and the 3D scene.
