import type { Incident, IncidentKind } from './types'

const LABEL: Record<IncidentKind, string> = { left: 'خروج من الصفحة', paste: 'لصق إجابة' }

export function incidentText(kind: IncidentKind, count: number) {
  return count > 1 ? `${LABEL[kind]} ×${count}` : LABEL[kind]
}

export function incidentsByPlayer(list: Incident[] | undefined) {
  const map = new Map<string, Incident[]>()
  for (const i of list ?? []) map.set(i.player_id, [...(map.get(i.player_id) ?? []), i])
  return map
}
