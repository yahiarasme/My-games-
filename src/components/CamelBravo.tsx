const sprite = import.meta.env.BASE_URL + 'reactions/camel-bravo.webp'

export function CamelBravo() {
  return (
    <svg width="23" height="23" viewBox="0 0 1254 1254" aria-hidden="true">
      <image width="1254" height="1254" href={sprite} className="bravo-head" />
      <image width="1254" height="1254" href={sprite} className="bravo-hand" />
    </svg>
  )
}
