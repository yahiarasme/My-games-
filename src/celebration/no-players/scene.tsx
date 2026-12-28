import type { Scene } from '../types'
import '../celebration.css'
import { Chair, Front as Page, Glass, INK, PAPER, Table } from './props'
import { Body } from './Reader'
import { animate } from './timeline'

function Back() {
  return (
    <>
      <g data-k="chair"><Chair /></g>
      <g data-k="table"><Table /><g transform="translate(6 -154) scale(1.25)"><Glass k="tg" /></g></g>
      {[0, 1].map((i) => <path key={i} data-k={'steam' + i} fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" />)}
      <g data-k="body"><Body /></g>
    </>
  )
}

function Front() {
  return (
    <>
      <g data-k="news">
        <path d="M-60 0Q-30 4 0 0Q30 -4 60 0L59 96Q30 92 0 96Q-30 100 -59 96Z" fill={PAPER} stroke={INK} strokeWidth="4.5" strokeLinejoin="round" />
        <g transform="scale(1.1)"><Page /></g>
        <circle data-k="grip0" cx="-58" cy="58" r="9" fill="#e8b27a" stroke={INK} strokeWidth="4" />
        <circle data-k="grip1" cx="58" cy="58" r="9" fill="#e8b27a" stroke={INK} strokeWidth="4" />
      </g>
      <text className="cel-word" data-k="w0" opacity="0" fill="#ffe04a" stroke={INK} strokeWidth="9">مفيش</text>
      <text className="cel-word" data-k="w1" opacity="0" fill="#ff7a3c" stroke={INK} strokeWidth="9">لعيبة</text>
    </>
  )
}

export const scene: Scene = { Back, Front, animate }
