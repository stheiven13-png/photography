# Suthan Theiven

Photography and product site. Plain HTML pages, no framework.

## Pages

| Address | What it is |
| --- | --- |
| `/` | Home, split between photography and product |
| `/photography` | All trips, by place or by type |
| `/photography/angkor` | One trip |
| `/photography/type/landscape` | One type |
| `/product` | Product work, coaching and the contact form |

## Files

| Path | What it is |
| --- | --- |
| `tools/templates/` | **The words and layout of each page.** Edit these |
| `tools/collections.json` | **Trips, regions, types,** and which photos go where |
| `tools/build.py` | Makes previews and writes every page |
| `tools/pages.py` | Used by `build.py`: page titles, search descriptions, sitemap |
| `tools/add_photos.py` | Copies new photos into `images/` at web size, without GPS |
| `style.css`, `script.js`, `fonts/` | Look, small behaviours and fonts |
| `api/contact.js` | Emails the contact form |
| `images/photo (N).jpg` | Full-size photos |
| `index.html`, `photography/`, `product/`, `sitemap.xml`, `robots.txt`, `images/sm`, `images/md` | **Generated.** Don't edit by hand, `build.py` overwrites them |

After any edit, run `python3 tools/build.py` (first time: `pip install Pillow`) and commit everything it changed.

## Adding photos

1. Run `python3 tools/add_photos.py "path/to/IMG_1234.JPG" ...`. It shrinks each photo to 2400px, removes the GPS location, saves it into `images/` as the next free `photo (N).jpg`, and prints the numbers it used.
2. Add each one to a trip in `tools/collections.json`:
   `{ "n": 108, "type": "landscape", "caption": "Half Dome at dawn" }`
   Types: `landscape`, `coast-sea`, `architecture`, `city-night`.
3. Run `python3 tools/build.py`. It tells you about any photo that isn't in a trip yet.

A new trip is a new entry in `collections` with an `id`, `title`, `region`, `subtitle`, `years`, `cover` (a photo number) and `photos`. Its page is made for you.

## Contact form

The form sends email through [Resend](https://resend.com). In Vercel, set the environment variable `RESEND_API_KEY`, then redeploy. Until then the form opens the visitor's own email app with their message filled in.

Without a verified domain, Resend only delivers to the address the Resend account was opened with. To send elsewhere, verify a domain and set `CONTACT_TO` and `CONTACT_FROM`.

## Testing locally

`python3 -m http.server` in this folder, then open http://localhost:8000. The contact form falls back to email there.
