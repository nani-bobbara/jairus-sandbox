# jairus-sandbox

Where the Jairus platform is seen and tried, apart from the code that builds it.

## Repository structure

```
jairus-sandbox/
├── README.md                 this page
├── showcase/                 its own pnpm workspace; links @hey-jairus/ui from the sibling jairus-packages
│   ├── README.md             how the pages are built and tested
│   ├── build.ts              renders the one page, index.html: Portal, Admin and Components views
│   ├── src/                  the review toolbar, the Components view, the portal and admin mocks, Next.js shims
│   └── tests/                browser checks at phone, tablet and desktop size (Playwright)
├── spikes/
│   └── neon-auth/            two Next.js apps on one Neon project: Managed Better Auth end to end
└── <product>/                products created by jairus-plugin to prove core upgrades (none yet)
```

| Folder | What |
|---|---|
| [`showcase/`](showcase/README.md) | The design system and every portal and admin screen as clickable mocks, built from the real `@hey-jairus/ui`. They are the specification the apps' pages are built against. |
| [`spikes/`](spikes/) | Isolated experiments. `spikes/neon-auth` exercises Neon Managed Better Auth with two apps on one Neon project. |
| `<product>/` | Products created by `jairus-plugin` from `jairus-starter`, each upgraded to new core versions to prove an upgrade leaves product features intact. None exists yet. |

## Rules

- **Nothing here is imported elsewhere.** The other repositories never depend on the sandbox.
- **Each folder stands alone:** its own `package.json`, lockfile and workspace; no shared root
  workspace, and no folder imports another's code.
- **The showcase links the core's source** (`link:` to the sibling `jairus-packages`) so a change
  to `@hey-jairus/ui` shows on the next build. Products install `@hey-jairus/*` from the registry, like any
  real product.
- **Products are never edited by hand to make an upgrade pass.** A failing upgrade is a starter or
  plugin bug, fixed there.
- **No secrets in git:** `.env*` files stay local.

## Quick start

```bash
cd showcase
pnpm install
pnpm build        # writes index.html: open it in a browser
pnpm test:ui      # rebuilds it, then the browser checks (Playwright)
```
