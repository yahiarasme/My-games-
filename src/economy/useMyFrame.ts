import { useEffect } from 'react'
import { loadCatalog, useCatalog } from './catalogStore'
import { useOwner } from './ownerSync'

/** The signed-in player's own equipped frame id (null = free default avatar). Never another account's. */
export function useMyFrame(enabled: boolean): string | null {
  const owner = useOwner()
  const { frame, status } = useCatalog()
  useEffect(() => {
    // Disabled shop or offline simply leaves the plain avatar. Signed out: wait for the next session.
    if (enabled && owner !== null && (status === 'loading' || status === 'error')) void loadCatalog()
  // eslint-disable-next-line react-hooks/exhaustive-deps -- one read per player, not one per status change
  }, [enabled, owner])
  return enabled ? frame : null
}
