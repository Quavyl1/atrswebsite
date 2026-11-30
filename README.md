# ATRS Engineering website

Full project export for atrseng.co.ke.

- `atrs-astro/` Astro 4 + Keystatic production site. Run `npm ci && npm run build` inside it. See its README for details.
- `site/` Static preview build (`index.html`) that shows the site as approved, plus the capability statement PDF.
- `supabase/` Edge function that emails new leads. Needs the `RESEND_API_KEY` secret set in Supabase.
- `images/` Optimised source images with alt text in `image-manifest.md`.
- `uploads/` Original client files and wireframe references.
- `atrs-wireframe-v2.html`, `portfolio.txt`, `atrs-capability-statement.pdf`, `og-image.jpg` Supporting material.
- `serve_dist.py` Local static server for a built `dist` folder.
