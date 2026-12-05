# Suthan Theiven Photography

Static site. No framework, and nothing to install to view it.

## Files

| Path | What it is |
| --- | --- |
| `index.html`, `style.css`, `script.js` | The site |
| `photos.json` | List of every photo, its trip, type and caption. **Generated.** Don't edit by hand |
| `tools/collections.json` | **The file you edit:** trips, regions, types, and which photos go where |
| `tools/build.py` | Makes previews and `photos.json` |
| `tools/add_photos.py` | Copies new photos into `images/` at web size, without GPS |
| `images/photo (N).jpg` | Your full-size originals (unchanged) |
| `images/sm/N.webp`, `images/md/N.webp` | Previews, 480px and 1200px on the long edge. **Generated** |

## Adding photos

1. Run `python3 tools/add_photos.py "path/to/IMG_1234.JPG" ...` with the photos you want. It shrinks each one to 2400px, removes the GPS location, saves it into `images/` as the next free `photo (N).jpg`, and prints the numbers it used.
   (Or copy a photo into `images/` as `photo (N).jpg` yourself. Gaps in the numbers are fine.)
2. Add it to a trip in `tools/collections.json`:
   `{ "n": 108, "type": "landscape", "caption": "Half Dome at dawn" }`
   Types: `landscape`, `coast-sea`, `architecture`, `city-night`.
3. Run `python3 tools/build.py` (first time: `pip install Pillow`).
   It only makes previews for new or changed photos and tells you about any photo file that isn't in a trip yet.
4. Commit the new photo, its previews, and `photos.json`.

Set `countries` under `site` for the number shown on the home page. A new trip is a new entry in `collections` with an `id`, `title`, `region`, `subtitle`, `years`, `cover` (a photo number) and `photos`.

## Links

- Home: `/`
- A trip: `/#/c/angkor`
- A type: `/#/type/landscape`

## Testing locally

`python3 -m http.server` in this folder, then open http://localhost:8000. Opening `index.html` straight from disk won't work, because the browser blocks loading `photos.json` from a file.
