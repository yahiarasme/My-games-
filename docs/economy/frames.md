# Avatar frame assets

Frames are artwork layers drawn around an avatar. Everything about them lives in one catalog, [`src/economy/frames.ts`](../../src/economy/frames.ts). The prototype in `design/fakka/` (`?page=shop`) uses illustrated WebP layers with independent motion accents.

## Layers

`<AvatarFrame frameId>` (src/components/AvatarFrame.tsx) wraps any avatar: the avatar renders first, untouched (its animations keep running), and the frame is a separate `aria-hidden`, pointer-less layer above it. `frameId` of null renders the plain avatar, which is the free default.

## Asset spec

| Item | Value |
|---|---|
| Format | Transparent SVG or WebP (animated WebP/SVG allowed). Served from `public/frames/` |
| Canvas | Square, 512 × 512 px. It renders at 1.3 × the avatar diameter (`FRAME_SCALE`), centered |
| Transparent center | Centered avatar diameter 394 px. Illustrated motifs may overlap the perimeter in the #101 try-on treatment |
| Ring band | Keep 8 px of margin to the canvas edge so nothing clips |
| Safe area | Faces and important detail of the avatar stay inside the center circle; frames must not cover them |
| Motion | Moving frames loop seamlessly: one short scene every 4 to 7 s, with small life around it. Only the 200 tier leaves the circle. Provide a `still` image for reduced motion |
| Size | Aim for ≤ 60 KB for the drawing, and about the same again for its moving pieces |

## Motion

Each frame's own objects move: the boat rides, the lanterns swing, the wings beat. `scripts/frames/cut.py` cuts those objects out of the drawing and writes two things: `public/frames/<id>-parts.webp` (the frame without them, with the pieces packed below) and `src/components/frameParts.ts` (where each piece goes and what it turns around). `FrameMotion.tsx` puts them back in place and `frameMotion.css` moves them, using transforms and opacity only.

The plain drawing shows until the sheet has loaded, when the tab is hidden, for frames with no pieces, and with reduced motion, which never downloads the sheet. `scripts/frames/clear_face.py` redraws the bunting and bulbs of `frame-lantern` and `frame-spark` away from the face, from the first drawings in `scripts/frames/art`; run it before `cut.py`. After changing a drawing, adjust its outlines in `cut.py` and run it again; otherwise the pieces will not match.

The sheet is fetched when the frame first reaches the screen (80 px margin) and its scene pauses off screen (`.is-offscreen`). Reduced motion, Save-Data and devices reporting 2 GB of memory or less (`isLightDevice`) keep the still drawing and never download the sheet.

## Updating artwork

1. Drop the file in `public/frames/` (for example `frame-tea.webp`).
2. In `src/economy/frames.ts` change that item's `art` to `{ type: 'image', src: '/frames/frame-tea.webp', still: '/frames/frame-tea-still.webp' }`.
3. Run `scripts/frames/cut.py` again (see Motion). Ids, prices, screens and purchase logic read only the catalog.

Do not change an item `id` once sold, ids are what ownership will point to. Prices are the approved values (standard 75, premium 200, both animated).

## Prototype state

`src/economy/shopState.ts` holds the pure rules (purchase, equip, unequip, missing amount) and is unit tested. `design/fakka/shopStore.tsx` keeps local fixture state shared by الكشك, the item sheet and مقتنياتي. It makes no network calls; the production purchase and equip RPCs are #102 and #103.

## Where things live after integration

`src/economy/frames.ts` (art, names, ids, fixture prices), `src/economy/ui/*` (approved screens), `src/economy/RpcShopProvider.tsx` (server-backed state), `src/screens/ShopPage.tsx` (routes `/shop`, `/shop/inventory`). The server catalog (`catalog_items`) owns prices and versions; the client never trusts its own prices for a purchase.
