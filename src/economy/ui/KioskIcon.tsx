import kiosk from './kiosk/kiosk.svg'

/** الكشك's mark: a striped awning with the Fakka coin in the window. Always beside its name, so it is decorative. */
export function KioskIcon({ size = 44, className }: { size?: number; className?: string }) {
  return <img src={kiosk} width={size} height={size} className={'shrink-0 ' + (className ?? '')} alt="" aria-hidden="true" />
}
