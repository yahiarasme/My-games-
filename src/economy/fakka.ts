/**
 * Client-side rollout switch. Everything Fakka shows (balance chip, wallet, الكشك, receipts) stays hidden
 * unless the build sets VITE_FAKKA=on. The server has its own switches (shop_rollout, match_rollout).
 */
export const FAKKA_ON = import.meta.env.VITE_FAKKA === 'on'
