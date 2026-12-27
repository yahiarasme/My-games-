// Local coordinates match stage.svg. Cache nodes once, never re-render React per frame.
const sin = Math.sin,
  cl = (x: number) => Math.min(1, Math.max(0, x)),
  out = (x: number) => 1 - (1 - x) ** 3,
  smooth = (x: number) => x * x * (3 - 2 * x),
  pop = (x: number) => 1 + (x - 1) ** 2 * (2.6 * x - 1)
const rnd = (i: number) => Math.abs(sin(123.51 * i + 21.23) * 41972) % 1
export function animateRide(root: HTMLElement) {
  const nodes = new Map<string, HTMLElement>()
  root.querySelectorAll<HTMLElement>('[id]').forEach((node) => nodes.set(node.id, node))
  const $ = (key: string) => nodes.get(key)!
  const tr = (key: string, value: string) => $(key).setAttribute('transform', value)
  const op = (key: string, value: number) => ($(key).style.opacity = String(value))
  return (t: number, dx: number, dy: number) => {
    const u = (a: number, d: number) => cl((t - a) / d),
      wave = (x: number) => sin(Math.PI * x),
      ease = (a: number, d: number) => smooth(u(a, d)),
      mix = (a: number, b: number, k: number) => a + (b - a) * k

    // Diagonal reveal and street parallax.
    const enter = out(u(0.27, 0.48)),
      close = ease(3.68, 0.54),
      open = enter * (1 - close),
      go = u(0.49, 0.96),
      stop = u(1.29, 0.65),
      run = u(3.36, 0.73),
      jump = u(3.51, 0.99),
      power = ease(1.98, 0.24) * (1 - ease(3.17, 0.26))
    const shake = (a: number, d: number) => sin(91 * t) * wave(u(a, d))
    const sx = shake(1.25, 0.33) * 4 + shake(1.89, 0.3) * 3 + shake(4.49, 0.2) * 2,
      sy = shake(1.35, 0.25) * 6 + shake(1.84, 0.42) * 4 + shake(2.24, 0.26) * 3
    $('movie').style.transform = `translate(${sx}px,${sy}px)`
    $('shade').style.opacity = String(0.52 * open)
    $('windowCut').setAttribute(
      'd',
      `M-20 ${430 - 232 * open}L410 ${360 - 238 * open}V${360 + 249 * open}L-20 ${430 + 251 * open}Z`,
    )
    for (let i = 0; i < 2; i++) {
      $(i ? 'rim2' : 'rim').setAttribute(
        'd',
        `M-20 ${430 - (232 + 10 * i) * open}L410 ${360 - (238 + 10 * i) * open}M-20 ${430 + (251 + 10 * i) * open}L410 ${360 + (249 + 10 * i) * open}`,
      )
    }
    op('scene', cl(open * 8))
    const road = 610 * out(go) + 450 * run * run
    tr('sun', `translate(196 405) rotate(${15 * t})`)
    tr('skyline', `translate(${road * 0.35 - 550} 0)`)
    tr('street', `translate(${road * 0.69 - 790} 0)`)
    tr('stripes', `translate(${road * 1.45 - 1600} 0)`)
    const speed = cl(1 - u(1.13, 0.52) + run * 2)
    for (let i = 0; i < 33; i++)
      tr(
        'p' + i,
        `translate(${((rnd(i) * 720 + road * 2.2 + t * 28) % 720) - 270} ${130 + rnd(i + 4) * 515}) scale(${speed + 0.01} ${0.32 + speed})`,
      )
    op('speed', 0.85 * speed)

    // Pivot about the tire in contact with the road.
    const x = 485 - 288 * go - 2 * ease(1.43, 0.58) + 14 * wave(u(3.17, 0.44)) - 478 * run * run,
      y = 431 + 42 * go - 29 * ease(1.45, 0.57) + 18 * run + 1.6 * sin(32 * t)
    const z = 0.36 + 0.81 * ease(0.54, 0.9) - 0.11 * ease(1.42, 0.56) + 0.056 * power + 0.3 * run
    const tilt = 6 * wave(go) - 16 * wave(stop) + 4 * wave(u(1.91, 0.3)) + 16 * wave(run)
    const squash = wave(u(1.87, 0.22)),
      pitch = wave(u(1.2, 0.3)) * 8 + 12 * squash + 7 * wave(u(3.15, 0.32))
    tr('vehicle', `translate(${x} ${y}) scale(${z})`)
    tr(
      'chassis',
      `rotate(${tilt} ${tilt < 0 ? -67 : 91} ${tilt < 0 ? 92 : 78}) skewX(${-11 * wave(go) + 7 * wave(stop)})`,
    )
    tr(
      'body',
      `translate(0 ${pitch + sin(t * 32) * 1.6}) rotate(${-5 * wave(stop) + 4 * wave(run)} 0 55) scale(1 ${1 - pitch * 0.005})`,
    )
    tr('flag', `rotate(${13 * sin(25 * t) + speed * 33} 99 -102)`)
    tr('eyes', `translate(0 -23) scale(1 ${1 - 0.9 * wave(u(1.87, 0.18))}) translate(0 23)`)
    for (let i = 0; i < 2; i++) tr('w' + i, 'rotate(' + (x * 2.35 + 180 * go + 80 * stop - 500 * run) + ')')

    // Suspension impact, dust and sparks.
    const bang = u(1.83, 0.39)
    tr('impact', `translate(220 480) scale(${0.001 + wave(bang) * 1.4} ${0.001 + wave(bang)})`)
    op('impact', 1 - bang)
    for (let i = 0; i < 23; i++) {
      const p = t < 3 ? u(1.15 + i * 0.025, 0.7) : u(3.46 + i * 0.019, 0.64)
      tr(
        'b' + i,
        `translate(${(t < 3 ? 211 : 166) + rnd(i) * 135 + 80 * p} ${533 - 92 * p * rnd(i + 1)}) scale(${wave(p) * 1.21 + 0.001})`,
      )
      op('b' + i, 1 - p * p)
    }
    for (let i = 0; i < 28; i++) {
      const p = t < 3 ? u(1.36 + i * 0.021, 0.54) : u(3.55 + i * 0.017, 0.6),
        xx = (t < 3 ? 93 : 42) + i * 7 + 97 * p
      tr('d' + i, `translate(${xx} ${554 - 44 * p * rnd(i)}) scale(${wave(p) * 1.32 + 0.001})`)
      op('d' + i, 1 - p)
    }
    for (let i = 0; i < 11; i++) {
      const k = u(1.29 + 0.019 * i, 0.42)
      tr(
        'k' + i,
        `translate(${85 + 240 * k} ${565 - 100 * k * rnd(i)}) rotate(${-22 * rnd(i)}) scale(${0.001 + wave(k)})`,
      )
    }
    for (let i = 0; i < 16; i++) {
      const p = u(2.06 + (i % 4) * 0.045, 0.48),
        rad = (152 + (i % 3) * 22) * out(p),
        h = i * 2.4
      tr(
        's' + i,
        `translate(${192 + Math.cos(h) * rad} ${389 + sin(h) * rad * 1.1 + sin(t * 6 + i) * 6}) rotate(${h * 16 + t * 23}) scale(${0.001 + (0.52 + (i % 3) * 0.15) * pop(p) * (1 - u(3.28 + (i % 4) * 0.04, 0.29))})`,
      )
    }
    for (let i = 0; i < 48; i++) {
      const j = t >= 4.46,
        p = j ? u(4.48 + rnd(i) * 0.05, 0.55) : u(2.01 + rnd(i) * 0.32, 1.66),
        theta = i * 2.4,
        mag = rnd(i + 78)
      const px = j
        ? dx + Math.cos(theta) * (55 + 75 * mag) * out(p)
        : 194 + Math.cos(theta) * (120 + 160 * mag) * out(p)
      const py = j ? dy + sin(theta) * 90 * out(p) + 60 * p * p : 393 - (240 + mag * 560) * p + 850 * p * p
      tr(
        'c' + i,
        `translate(${px} ${py}) rotate(${p * 690 + i * 70}) scale(${0.01 + wave(p) * (0.42 + mag) * Math.abs(sin(11 * p + i))} ${0.01 + wave(p) * 0.95})`,
      )
      op('c' + i, j ? 1 - p : 1 - u(3.55, 0.32))
    }

    // Name reveal, passenger jump and landing.
    const pp = u(2.01, 0.37),
      duck = wave(u(3.29, 0.32))
    $('msg').style.transform = `rotate(${-7 + 1.5 * sin(6 * t)}deg) translateY(${-140 * ease(3.31, 0.36)}px)`
    op('msg', 1 - u(3.33, 0.23))
    const title = root.querySelector<HTMLElement>('.ride-title')
    if (title) title.style.opacity = String(ease(2.18, 0.24) * (1 - ease(3.25, 0.2)))
    for (let i = 0; i < 2; i++) {
      const v = u(2.01 + 0.14 * i, 0.33)
      $('word' + (i + 1)).style.transform =
        `translateY(${(1 - v) * 65}px) rotate(${(1 - v) * (i ? 22 : -19)}deg) scale(${pop(v)})`
    }
    let cx = x + 69 + 10 * pop(pp),
      cy = y - 20 - 39 * pop(pp) + sin(t * 9) * 4 + duck * 18,
      sc = pop(pp) * (1.12 + 0.04 * sin(t * 8) - duck * 0.18),
      rot = 11 + sin(t * 9) * 5
    if (jump > 0) {
      cx = mix(261, dx, jump) - 126 * wave(jump)
      cy = mix(396, dy, jump) - 211 * wave(jump)
      sc = mix(1.03, 0.32, jump) + 0.94 * wave(jump)
      rot = 10 * (1 - jump) - 21 * sin(2 * Math.PI * jump)
    }
    $('actor').style.transform = `translate(${cx}px,${cy}px) rotate(${rot}deg) scale(${sc})`
    op('actor', 1 - u(4.42, 0.1))
    const glass = pop(u(2.56, 0.22)) * (1 - u(4.12, 0.33))
    tr('spec', `translate(0 ${-103 * (1 - glass)})`)
    op('spec', cl(glass * 3))
    tr('shine', `translate(92 50) rotate(${t * 290}) scale(${0.001 + wave(u(2.77, 0.41))}) translate(-92 -50)`)
    for (let i = 0; i < 4; i++) {
      const p = i < 2 ? u(2.02 + i * 0.11, 0.52) : u(4.46 + (i - 2) * 0.075, 0.44)
      const el = $('a' + i)
      el.setAttribute('cx', String(i < 2 ? 268 : dx))
      el.setAttribute('cy', String(i < 2 ? 384 : dy))
      el.setAttribute('r', String(i < 2 ? 45 + 135 * out(p) : 15 + 52 * out(p)))
      op('a' + i, wave(p) * (1 - p))
    }
  }
}
