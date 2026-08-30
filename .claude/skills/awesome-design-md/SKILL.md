---
name: awesome-design-md
description: Reference library of DESIGN.md files (Stitch format) reverse-engineered from real developer-facing products — Linear, Vercel, Supabase, Stripe, Notion, Raycast, Cursor, and 70+ others. Use when the user wants a UI to "look like <brand>", asks for a specific design language/aesthetic, or needs a concrete token set (color roles, type scale, component states, spacing, elevation, do's & don'ts) to keep a page visually consistent while designing or restyling.
metadata:
  source: https://github.com/VoltAgent/awesome-design-md
  version: "1.0.0"
---

# Awesome DESIGN.md

A `DESIGN.md` is a plain-markdown design-system document an agent reads to generate consistent UI. Each file captures: visual theme & atmosphere, color palette & roles (semantic name + hex + function), typography hierarchy, component stylings with states, layout & spacing scale, depth & elevation, do's/don'ts, responsive behaviour, and a quick agent prompt guide.

## When to use

- The user names a product as a visual target ("make it feel like Linear", "Stripe-style", "Supabase dark").
- The user asks for a coherent token set before building or restyling a page/section.
- A restyle needs guardrails so sections don't drift apart visually.

## How to use

1. **Pick the closest reference.** Three are bundled locally in `references/` because they match this project's stack and aesthetic:
   - `references/linear.DESIGN.md` — ultra-minimal, precise, purple accent, engineered product UI
   - `references/vercel.DESIGN.md` — black/white precision, Geist, high-contrast
   - `references/supabase.DESIGN.md` — dark emerald, code-first dashboard
2. **Fetch any other brand on demand** with WebFetch:
   ```
   https://raw.githubusercontent.com/VoltAgent/awesome-design-md/main/design-md/<slug>/DESIGN.md
   ```
   Slugs are lowercase brand names; some carry a TLD (`linear.app`, `mistral.ai`, `x.ai`, `together.ai`, `opencode.ai`). If a bare slug 404s, try the `.app`/`.ai`/`.com` variant. Catalog: `https://github.com/VoltAgent/awesome-design-md`.
3. **Extract, then adapt — do not copy blindly.** Lift the token *roles* and *rules* (accent discipline, radius scale, elevation model, spacing rhythm, do's/don'ts) and map them onto this project's existing shadcn/ui + Tailwind + CSS-variable setup. Keep one accent, one radius scale, one type scale per surface.
4. **State the design read** in one line before generating: "Reading this as: `<page kind>` for `<audience>`, borrowing `<brand>`'s `<facet>` (accent / density / type / elevation)."

## Notes

- These files describe publicly visible CSS values of third-party sites; they are inspiration and token references, not licensed brand assets. Never reproduce a brand's logo, wordmark, or proprietary typeface — swap in this project's own brand and a font with a real fallback stack.
- Available brand slugs include: linear.app, vercel, supabase, stripe, notion, raycast, cursor, warp, resend, clerk, planetscale, framer, figma, webflow, airbnb, cal, mintlify, posthog, sentry, clickhouse, mongodb, hashicorp, superhuman, intercom, zapier, apple, spotify, uber, nike, tesla, and more (see catalog).
