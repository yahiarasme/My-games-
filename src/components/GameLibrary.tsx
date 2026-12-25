import { useEffect, useState, type ReactNode } from 'react'
import { ChevronLeft, CircleHelp, Play, Search } from 'lucide-react'
import { gameMeta } from '@/games/registry'
import { errorMessage } from '@/lib/errors'
import type { GameCard, LibraryGame, LibraryPage } from '@/lib/types'
import { Button } from './ui/button'
import { Input } from './ui/input'

export function GameInfo({ game, detail = false }: { game: GameCard; detail?: boolean }) {
  const meta = gameMeta(game.game_type)
  return (
    <div className="flex flex-col gap-3 text-start">
      <div className="flex items-center gap-3">
        {!game.cover && game.game_type === 'who_am_i' ? (
          <div aria-hidden className="grid size-20 shrink-0 place-items-center overflow-hidden rounded-3xl bg-[#92daff]">
            <span className="relative grid h-14 w-11 -rotate-12 place-items-center rounded-xl border-2 border-ink bg-ink text-4xl font-black text-reward shadow-[6px_4px_0_#ff512d,-6px_-3px_0_white]">؟</span>
          </div>
        ) : game.cover ? (
          <img src={game.cover} alt={detail ? 'غلاف اللعبة' : ''} className="size-20 shrink-0 rounded-3xl object-cover" />
        ) : (
          <span
            aria-hidden
            className="grid size-20 shrink-0 place-items-center rounded-3xl text-4xl"
            style={{ background: 'color-mix(in oklab, ' + meta.accent + ' 28%, white)' }}
          >
            {meta.emoji}
          </span>
        )}
        <div className="min-w-0 flex-1">
          <h2 className="text-lg leading-snug font-bold break-words">
            {game.name}
            {game.is_testing && (
              <span className="ms-2 inline-block rounded-full bg-reward px-2 py-0.5 align-middle text-xs font-bold">{game.game_type === 'who_am_i' ? 'للأدمن بس' : 'تجريبية'}</span>
            )}
          </h2>
          <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs font-medium">
            <span className="flex items-center gap-1">
              <Play size={14} aria-hidden />
              مرات اللعب {game.plays.toLocaleString('en-US')}
            </span>
            <span className="flex items-center gap-1">
              <CircleHelp size={14} aria-hidden />
              الأسئلة {game.questions}
            </span>
          </div>
        </div>
        {!detail && <ChevronLeft className="shrink-0 text-ink-soft" size={18} aria-hidden />}
      </div>
      <p
        className={'text-sm leading-relaxed break-words text-ink-soft ' + (detail ? 'whitespace-pre-line' : 'line-clamp-2')}
      >
        {game.description}
      </p>
      {detail && (
        <p className="text-xs text-ink-soft">
          طريقة اللعب · {meta.name}　 آخر تحديث · {new Date(game.updated_at).toLocaleDateString('ar-EG')}
        </p>
      )}
    </div>
  )
}

type Props = {
  load: (query: string, offset: number) => Promise<LibraryPage>
  render: (game: LibraryGame) => ReactNode
  admin?: boolean
}

export function GameLibrary({ load, render, admin }: Props) {
  const [query, setQuery] = useState('')
  const [offset, setOffset] = useState(0)
  const [retry, setRetry] = useState(0)
  const [page, setPage] = useState<LibraryPage | null>(null)
  const [error, setError] = useState('')
  useEffect(() => {
    let active = true
    const timer = setTimeout(
      () => {
        load(query, offset)
          .then((data) => {
            if (active) setPage(data)
          })
          .catch((e) => {
            if (active) setError(admin ? e.message : errorMessage(e))
          })
      },
      query ? 250 : 0,
    )
    return () => {
      active = false
      clearTimeout(timer)
    }
  }, [load, query, offset, retry, admin])
  function browse(start: number) {
    setPage(null)
    setError('')
    setOffset(start)
  }
  return (
    <>
      <label className="relative">
        <Search className="absolute top-1/2 start-4 -translate-y-1/2 text-ink-soft" size={19} aria-hidden />
        <Input
          type="search"
          className="bg-surface ps-11 text-base"
          aria-label="بحث في الألعاب"
          placeholder="دوّر باسم اللعبة أو اللي عملها"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value)
            browse(0)
          }}
        />
      </label>
      {error ? (
        <div role="alert">
          {error}{' '}
          <Button
            variant="ghost"
            onClick={() => {
              browse(offset)
              setRetry((v) => v + 1)
            }}
          >
            جرّب تاني
          </Button>
        </div>
      ) : !page ? (
        <p role="status">بنجهّز الألعاب…</p>
      ) : !page.total ? (
        <p role="status">{query ? 'ملقيناش حاجة بالاسم ده. جرّب اسم تاني.' : 'مفيش ألعاب دلوقتي. جرّب كمان شوية.'}</p>
      ) : (
        <>
          <p className="text-sm text-ink-soft">عدد الألعاب · {page.total}</p>
          <div className={admin ? 'grid gap-4 md:grid-cols-2' : 'grid gap-4'}>{page.rows.map(render)}</div>
          {page.total > 12 && (
            <div className="flex items-center justify-between">
              <Button
                size="sm"
                variant="secondary"
                disabled={!offset}
                onClick={() => {
                  browse(offset - 12)
                  window.scrollTo(0, 0)
                }}
              >
                السابق
              </Button>
              <span>
                {offset / 12 + 1} من {Math.ceil(page.total / 12)}
              </span>
              <Button
                size="sm"
                variant="secondary"
                disabled={offset + 12 >= page.total}
                onClick={() => {
                  browse(offset + 12)
                  window.scrollTo(0, 0)
                }}
              >
                التالي
              </Button>
            </div>
          )}
        </>
      )}
    </>
  )
}
