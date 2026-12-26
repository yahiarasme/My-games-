# Avatar frame assets

Frames are artwork layers drawn around an avatar. Everything about them lives in one catalog, [`src/economy/frames.ts`](../../src/economy/frames.ts). The prototype in `design/fakka/` (`?page=shop`) uses temporary CSS rings; the final artwork is a catalog edit.

## Layers

`<AvatarFrame frameId>` (src/components/AvatarFrame.tsx) wraps any avatar: the avatar renders first, untouched (its animations keep running), and the frame is a separate `aria-hidden`, pointer-less layer above it. `frameId` of null renders the plain avatar, which is the free default.

## Asset spec

| Item | Value |
|---|---|
| Format | Transparent SVG or WebP (animated WebP/SVG allowed). Served from `public/frames/` |
| Canvas | Square, 512 × 512 px. It renders at 1.3 × the avatar diameter (`FRAME_SCALE`), centered |
| Transparent center | Circle of diameter 394 px (512 / 1.3), centered. Nothing opaque inside, the avatar shows through |
| Ring band | Draw in the outer ~59 px. Keep 8 px of margin to the canvas edge so nothing clips |
| Safe area | Faces and important detail of the avatar stay inside the center circle; frames must not cover them |
| Motion | Moving frames loop seamlessly, ≤ 3 s per loop where possible. Provide a `still` image for reduced motion |
| Size | Aim for ≤ 60 KB per frame |

## Replacing a placeholder

1. Drop the file in `public/frames/` (for example `frame-tea.webp`).
2. In `src/economy/frames.ts` change that item's `art` to `{ type: 'image', src: '/frames/frame-tea.webp', still: '/frames/frame-tea-still.webp' }`.
3. Nothing else changes: ids, prices, screens and purchase logic read only the catalog. Remove the matching `.frame-ring--*` rule in `src/components/avatarFrame.css` when no frame uses it.

Do not change an item `id` once sold, ids are what ownership will point to. Prices are the approved values (static 75, moving 200).

## Prototype state

`src/economy/shopState.ts` holds the pure rules (purchase, equip, unequip, missing amount) and is unit tested. `design/fakka/shopStore.tsx` keeps local fixture state shared by الكشك, the item sheet and مقتنياتي. It makes no network calls; the production purchase and equip RPCs are #102 and #103.
