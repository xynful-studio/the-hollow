# The Hollow

Build me an iPhone and Android app for (prompt follows): Build "The Hollow", a cozy solitaire companion-gacha app. Stack: TanStack Start + TypeScript + Drizzle + Tailwind/shadcn on managed Supabase, same conventions as a standard Lovable project. Email auth with display name + fixed avatar set. Implement the database schema, RLS, and atomic server functions exactly as specified in DESIGN.md sections 2–6 (I will add DESIGN.md to the repo; follow it, do not invent or modify any economy numbers, rarity weights, or boon values). Seed the 7 Season 1 cards from DESIGN.md section 3 with placeholder art. Static NPC flavor: Baru's portrait and one greeting line on the Play page, Lati's portrait on the Descent page (no mechanics). Pages: Play (empty shell), Descent (empty shell), Collection (grid of owned cards). Profile shows Glimmer and Lanterns. Pure game logic will be hand-added by me later in src/lib — create the folder and leave it empty. Do not implement solitaire rules.

This project was built with [Lovable](https://lovable.dev).

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/a4e416c3-962d-411b-a7e0-bb3bc680c8a2).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
