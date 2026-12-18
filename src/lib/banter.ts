import { rankPlayers, roundRanking } from './ranking'
import type { PlayerView, RoundView } from './types'

const lines = {
  first: ['إيه السرعة دي!', 'لحقت تقرأ السؤال؟', 'يا سابق الكل!'],
  waiting: ['مستنيين الباقي…', 'نشوف الشلة هتقول إيه…', 'الباقي لسه بيفكّر…'],
  last: ['فاضل واحد بس 👀', 'ناقصنا إجابة كمان…', 'هانت، فاضل واحد!'],
  same: ['هو إنتوا بتنقلوا من بعض؟', 'إنتوا كلكم على موجة واحدة!', 'مين لقّن الشلة؟'],
  miss: ['إنتوا متفقين؟', 'السؤال ده كسب الشلة كلها!', 'ولا واحد؟ طب إزاي؟'],
  solo: ['الوحيد اللي مذاكر 👏', 'واحد بس اللي فكّها!', 'واحد بس خطف النقط!'],
  lost: ['يا خسارة العشرين!', 'العشرين طاروا!', 'العشرين راحوا فين؟'],
  climb: ['إيه النقلة دي!', 'صاروخ وطلع لفوق 🚀', 'حد شاف التجاوز ده؟'],
  lead: ['الكرسي اتسحب!', 'الأول بقى التاني!', 'الصدارة غيّرت صاحبها!'],
  tie: ['هنقسم الكاس؟', 'تعادل على الأول!', 'الكاس مش مكفّيكم!'],
  streak: ['حد يوقّف الحريف ده!', 'كسب تاني؟ هو إيه الحكاية!', 'تلاتة على التوالي؟ يا حريف!'],
  win: ['ألف مبروك يا بطل! 🎉', 'الكاس راح لصاحبه 🏆', 'تسقيفة للحريف 👏'],
  practice: ['تسخينة حلوة! نلمّ الشلة؟', 'جاهز تلعب مع صحابك؟'],
}

// Room IDs are random. Rotate the wording together across devices and reconnects.
function line(event: keyof typeof lines, room: string, turn: number) {
  let seed = 0
  for (const ch of room + event) seed = (Math.imul(seed, 31) + ch.charCodeAt(0)) >>> 0
  const options = lines[event]
  return options[(seed + turn) % options.length]
}

type Progress = Pick<RoundView, 'eligible_count' | 'submitted_count' | 'live_answers' | 'round_number'>
export function waitingLine(round: Progress, players: PlayerView[], room: string) {
  const { eligible_count: count, submitted_count: sent, live_answers: live, round_number: turn } = round
  if (sent >= count) return 'قشطة، وصلت!'
  if (sent === 1) return line('first', room, turn)
  if (count - sent !== 1) return line('waiting', room, turn)
  // Never infer a name from the room roster when a spectator could be present.
  if (live?.length === sent && players.length === count) {
    const last = players.filter(p => !live.some(a => a.player_id === p.id))
    if (last.length === 1) return 'مستنيينك يا \u2068' + last[0].display_name + '\u2069 👀'
  }
  return line('last', room, turn)
}

export function scoreLine(round: Pick<RoundView, 'reveal' | 'is_final' | 'round_number'>,
  players: PlayerView[], me: string, room: string) {
  const rows = round.reveal?.results ?? []
  if (rows.length < 2 || rows.some(r => r.status === 'unknown')) return null
  const pick = (event: keyof typeof lines) => line(event, room, round.round_number)
  if (rows.some(r => r.player_id === me && r.points === -20)) return pick('lost')
  const { before, after, moves } = roundRanking(players, Object.fromEntries(rows.map(r => [r.player_id, r.points])))
  if ([...moves.values()].some(n => n >= 5)) return pick('climb')
  if (before[1]?.rank === 2 && after[1]?.rank === 2 && before[0].id === after[1].id) return pick('lead')
  const answered = rows.filter(r => r.answer !== null)
  if (answered.length !== rows.length) return null
  const answers = new Set(rows.map(r => r.value ?? r.matched ?? r.normalized ?? r.answer))
  if (answers.size === 1) return pick('same')
  // A zero stake can be correct. Never infer a verdict from a final payout.
  if (round.is_final) return null
  const winners = rows.filter(r => r.points > 0)
  if (!winners.length) return pick('miss')
  if (rows.length >= 3 && winners.length === 1 && round.round_number % 2) return pick('solo')
  return null
}

export function finalLine(players: PlayerView[], room: string, session: number, previous: string[]) {
  const ranked = rankPlayers(players)
  const winner = ranked.length > 1 && ranked[1].rank !== 1 ? ranked[0].id : ''
  const third = winner && previous.length === 2 && previous.every(id => id === winner)
  const event = ranked.length < 2 ? 'practice' : !winner ? 'tie' : third ? 'streak' : 'win'
  return { winner, text: line(event, room, session) }
}
