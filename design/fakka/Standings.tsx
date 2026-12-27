import { Leaderboard } from '@/components/Leaderboard'
import { FRAMES } from '@/economy/frames'
import { getTitle } from '@/economy/titles'
import { useShop } from '@/economy/ui/shopStore'

const worn = (id?: string | null) => { const t = getTitle(id); return t ? { sku: t.id, name: t.name } : null }

export function Standings() {
  const { shop } = useShop()
  const players = ['يحيى','سارة','عمرو','ندى','كريم','هنا'].map((display_name,i)=>({
    id:String(i), display_name, score: 48 - i * 5, role:'player' as const,
    avatar:['falafel','tea','eggplant','cream','cat','mango'][i],
    title: worn(i ? [undefined, 'title-mahadesh', 'title-prince', undefined, 'title-ghaltan', 'title-aksab'][i] : shop.title),
  }))
  const others = FRAMES.filter(f=>f.id!==shop.equipped)
  const frames = Object.fromEntries(players.map(({id},i)=>[id,i ? others[i-1].id : shop.equipped]))
  return <section className="flex flex-col gap-4">
    <h2 className="text-lg font-bold">ترتيب اللاعبين</h2>
    <Leaderboard players={players} meId="0" frames={frames} />
  </section>
}
