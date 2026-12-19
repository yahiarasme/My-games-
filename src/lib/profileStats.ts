import { formatNumber } from './numbers'

/** Aggregates returned by get_my_profile_stats. No match list, room id or opponent is ever included. */
export interface ProfileStats {
  matches: number
  wins: number
  podiums: number
  best_score: number
  total_score: number
  biggest_room: number
  best_win_streak: number
  last_played_at: string | null
  by_game: GameStats[]
}

/** Per-game aggregates. Scores only compare within one game, so best/average live here. */
export interface GameStats {
  game_type: string
  matches: number
  wins: number
  /** Older servers sent only matches and wins; treat missing numbers as 0. */
  podiums?: number
  best_score?: number
  avg_score?: number
}

/** Public stats of another room member: the same aggregates minus activity timing. */
export type PublicStats = Omit<ProfileStats, 'last_played_at'>

/** get_room_player_profile: what a room-mate may see. No auth id, room id or match list. */
export interface RoomPlayerProfile {
  player_id: string
  display_name: string
  avatar: string
  is_me: boolean
  stats: PublicStats
}

export type TrackId = 'matches' | 'wins' | 'podiums' | 'streak' | 'crowd'
export type Tier = 0 | 1 | 2 | 3 | 4
export const TIER_NAMES = ['', 'برونز', 'فضة', 'دهب', 'ألماظ'] as const
export const MAX_TIER = 4

const n = (v: number) => formatNumber(v)
/** Egyptian counting for matches: ماتش واحد، ماتشين، 3 ماتشات، 11 ماتش. */
export const matchCount = (v: number) => v === 1 ? 'ماتش واحد' : v === 2 ? 'ماتشين' : v <= 10 ? `${n(v)} ماتشات` : `${n(v)} ماتش`
const timesCount = (v: number) => v === 1 ? 'مرة واحدة' : v === 2 ? 'مرتين' : v <= 10 ? `${n(v)} مرات` : `${n(v)} مرة`
const playersCount = (v: number) => v <= 10 ? `${n(v)} لاعبين` : `${n(v)} لاعب`

interface TrackDef {
  id: TrackId
  title: string
  /** Cumulative tracks only grow, so "how many left" makes sense; records (streak, crowd) do not. */
  cumulative: boolean
  thresholds: readonly [number, number, number, number]
  value: (s: PublicStats) => number
  goal: (target: number) => string
  left?: (remaining: number) => string
}

export const TRACKS: readonly TrackDef[] = [
  { id: 'matches', title: 'ابن القعدة', cumulative: true, thresholds: [1, 10, 25, 50], value: s => s.matches,
    goal: t => `خلّص ${matchCount(t)} للآخر`, left: r => `فاضلك ${matchCount(r)}` },
  { id: 'wins', title: 'الكسّيب', cumulative: true, thresholds: [1, 5, 15, 40], value: s => s.wins,
    goal: t => `اكسب ${matchCount(t)} فيها لاعب تاني على الأقل`, left: r => `فاضلك تكسب ${matchCount(r)}` },
  { id: 'podiums', title: 'صاحب منصة', cumulative: true, thresholds: [3, 10, 25, 50], value: s => s.podiums,
    goal: t => `اطلع ضمن أول 3 ${timesCount(t)}`, left: r => `فاضلك تطلع المنصة ${timesCount(r)}` },
  { id: 'streak', title: 'نار مولّعة', cumulative: false, thresholds: [2, 3, 5, 8], value: s => s.best_win_streak,
    goal: t => `اكسب ${matchCount(t)} ورا بعض` },
  { id: 'crowd', title: 'سيد اللمّة', cumulative: false, thresholds: [4, 6, 10, 15], value: s => s.biggest_room,
    goal: t => `العب في قعدة فيها ${playersCount(t)} أو أكتر` },
]

export interface TrackState {
  id: TrackId
  title: string
  tier: Tier
  value: number
  thresholds: readonly number[]
  /** Next threshold, or null once the diamond tier is earned. */
  target: number | null
  /** 0..1 toward the next tier (1 when maxed). */
  ratio: number
  /** Short encouragement toward the next tier. */
  nudge: string | null
  goals: string[]
}

export function evaluateTracks(stats: PublicStats): TrackState[] {
  return TRACKS.map(t => {
    const value = Math.max(0, t.value(stats))
    const tier = t.thresholds.filter(x => value >= x).length as Tier
    const target: number | null = tier < MAX_TIER ? (t.thresholds as readonly number[])[tier] : null
    const nudge = target === null ? null
      : t.cumulative && t.left && value > 0 ? t.left(target - value) : t.goal(target)
    return {
      id: t.id, title: t.title, tier, value, thresholds: t.thresholds, target,
      ratio: target === null ? 1 : Math.min(value / target, 1), nudge,
      goals: t.thresholds.map(t.goal),
    }
  })
}

/** Badge ids look like "wins:3"; each earned tier is its own badge (20 in total). */
export const badgeId = (track: TrackId, tier: number) => `${track}:${tier}`
export const TOTAL_BADGES = TRACKS.length * MAX_TIER

export function earnedBadges(tracks: TrackState[]): string[] {
  return tracks.flatMap(t => Array.from({ length: t.tier }, (_, i) => badgeId(t.id, i + 1)))
}

/** The unfinished tier the player is closest to: the best thing to nudge toward. */
export function nextUp(tracks: TrackState[]): TrackState | null {
  return tracks.filter(t => t.target !== null)
    .reduce<TrackState | null>((best, t) => !best || t.ratio > best.ratio ? t : best, null)
}

/** Player title from the highest tier reached; earlier tracks win ties. */
export function playerTitle(tracks: TrackState[]): string {
  const top = tracks.reduce<TrackState | null>((best, t) => t.tier > (best?.tier ?? 0) ? t : best, null)
  return top ? `${top.title} · ${TIER_NAMES[top.tier]}` : 'لسه بادئ'
}

/** Badges earned since the last visit on this device, highest tier first. */
export function newlyEarned(seen: readonly string[], earned: readonly string[]): string[] {
  const old = new Set(seen)
  return earned.filter(id => !old.has(id))
    .sort((a, b) => Number(b.split(':')[1]) - Number(a.split(':')[1]))
}

const seenKey = (profileId: string) => `qeshta-badges:${profileId}`

/** Device-local "already celebrated" list. Display only; never used for authorization or scoring. */
export function takeNewBadges(profileId: string, earned: string[]): string[] {
  let seen: string[] = []
  try { seen = JSON.parse(localStorage.getItem(seenKey(profileId)) ?? '[]') as string[] } catch { /* ignore */ }
  const fresh = newlyEarned(Array.isArray(seen) ? seen : [], earned)
  try { localStorage.setItem(seenKey(profileId), JSON.stringify(earned)) } catch { /* optional */ }
  return fresh
}

/** Share of matches won, as a whole percent. Zero matches is 0, never NaN. */
export function winRate(stats: PublicStats): number {
  return stats.matches > 0 ? Math.round((stats.wins / stats.matches) * 100) : 0
}

export interface GameRow {
  id: string
  stats: Required<GameStats> | null
  /** Most played, only when 2+ games were played and it leads outright. */
  favorite: boolean
}

/** Played games first (most played first), then available games not played yet. */
export function gameBreakdown(stats: PublicStats, games: readonly { id: string; available: boolean }[]): GameRow[] {
  const played = [...stats.by_game].sort((a, b) => b.matches - a.matches)
    .map(g => ({ game_type: g.game_type, matches: g.matches, wins: g.wins, podiums: g.podiums ?? 0,
                 best_score: g.best_score ?? 0, avg_score: g.avg_score ?? 0 }))
  const fav = favoriteGame(stats)
  const rows: GameRow[] = played.map(g => ({ id: g.game_type, stats: g, favorite: g.game_type === fav }))
  for (const g of games) if (g.available && !rows.some(r => r.id === g.id)) rows.push({ id: g.id, stats: null, favorite: false })
  return rows
}

export function favoriteGame(stats: PublicStats): string | null {
  const played = stats.by_game.filter(g => g.matches > 0)
  if (played.length < 2) return null
  const [first, second] = [...played].sort((a, b) => b.matches - a.matches)
  return first.matches > second.matches ? first.game_type : null
}

export function gameWinRate(g: { matches: number; wins: number }): number {
  return g.matches > 0 ? Math.round((g.wins / g.matches) * 100) : 0
}
