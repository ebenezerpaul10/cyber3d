# Ebenezer Paul G — Cybersecurity Portfolio

Interactive 3D cybersecurity analyst portfolio combining:
- **Scroll-Driven 3D Hacker / SOC Desk Island** (Three.js / `@react-three/fiber` + GSAP `ScrollTrigger`), inspired by `maximeguillon.com`
- **Dual Swiss-Grid Light & Cyber-Dark Themes**, day-of-week dynamic neon accents, `ZoopText` rolling character hovers, custom lerped cursor, live IST/UTC telemetry bar, and slide-up interactive hacker terminal drawer, inspired by `pierre.io`
- **Web Audio API Engine** for pleasant click/hover SFX and low-volume procedural lo-fi ambient jazz (zero external audio dependencies)

## Quick Start

```bash
npm install
npm run dev
```

## Build & Verify

```bash
npm run build
npm run preview
```

## Customizing Content

All profile details, security focus areas, hands-on labs, tools arsenal, and Core Dump playbooks live in:
- `src/data/portfolioData.ts`

## Free Static Deployment Options

1. **AweShell (`aweshell.ai`)**:
   - Run `npm run build`, then upload `dist/` via `npx @aweray/aweshell-cli deploy` or drag-and-drop at `https://aweshell.ai`.
   - Claim the generated link in a free AweRay account to keep it online long-term.
2. **GitHub Pages (`ebenezerpaul10.github.io`)**:
   - Push `dist/` contents to `ebenezerpaul10.github.io` for 100% free hosting with no monthly traffic cap.
