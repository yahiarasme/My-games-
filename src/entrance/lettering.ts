/** Holds a scene until its lettering has arrived, but never for long: the show matters more than the font. */
export async function withFont<T>(scene: Promise<T>, font: string): Promise<T> {
  const loaded = await scene
  const lettering = document.fonts?.load(font, 'قشطة').catch(() => {})
  await Promise.race([lettering, new Promise((done) => setTimeout(done, 1200))])
  return loaded
}
