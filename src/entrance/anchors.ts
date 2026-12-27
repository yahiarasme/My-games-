import { isEgyptianAvatar, type AvatarId } from '@/lib/identity'

/** Where a face is in the 100 × 100 artwork: middle of the eyes, distance between them, tilt, and the crown. */
export interface Face { x: number; y: number; gap: number; tilt: number; hat: [x: number, y: number, tilt: number, width: number] }

const face = (x: number, y: number, gap: number, tilt: number, ...hat: Face['hat']): Face => ({ x, y, gap, tilt, hat })

const FACES: Record<AvatarId, Face> = {
  bean: face(63.5, 53, 22, -3, 50, 13, -6, 46),
  bird: face(51, 34, 18, -24, 40, 12, -14, 36),
  bread: face(60, 45, 25, -6, 51, 13, 4, 46),
  camel: face(49, 40, 17, -3, 32, 31, 1, 40),
  cat: face(57.5, 53.5, 38, -2, 60, 20, 5, 40),
  cream: face(55, 35, 27, -5, 47, 9, -4, 46),
  donkey: face(52, 47, 17, -4, 50, 25, 5, 30),
  falafel: face(55.5, 46, 29, -13, 49, 13, -4, 46),
  fan: face(49.5, 58, 12, 0, 46, 13, 0, 34),
  fish: face(69, 38, 22, -14, 57, 22, 8, 36),
  gas: face(52.5, 53, 16, 0, 50, 10, 0, 40),
  eggplant: face(51, 28.5, 12, 3, 55, 14, 6, 26),
  jug: face(50.5, 42.5, 19, 0, 50, 8, 0, 34),
  koshari: face(50, 61.5, 18, 0, 50, 10, 3, 38),
  mango: face(53, 40, 19, -18, 55, 14, 8, 36),
  microbus: face(69, 42, 14, -2, 52, 18, 2, 40),
  pyramid: face(45, 49, 22, 0, 52, 20, 2, 30),
  slipper: face(52, 55, 13, 0, 50, 8, 0, 34),
  tea: face(52, 47, 16, 0, 50, 10, 4, 42),
  tuktuk: face(41, 40, 23, -14, 55, 11, 2, 44),
}

/** Older profiles can still carry an emoji. */
const EMOJI = face(50, 46, 26, 0, 50, 16, 0, 40)

export const faceOf = (avatar: string) => (isEgyptianAvatar(avatar) ? FACES[avatar] : EMOJI)
