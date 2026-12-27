# Qeshta · audio

### Optional game audio

Sound starts enabled for the host and muted for guests. Save overrides per device and role. The speaker on the timer toggles sound during questions. Keep state local to the browser. Audio is presentation only and must never delay a game action. Wait for user activation, skip unavailable clips and stop on mute, hidden page or room exit. Use the server-adjusted question deadline, with no ticking during difficulty voting or stake selection. While waiting for the others after submitting, and during review, play a short distinct sound for a new reaction on devices with sound enabled. Each of the six premium stickers uses its own mono MP3 under public/sounds, keyed by reaction kind. Sticker loops and removals are silent.

### Reaction sounds

`ReactionListener` in `src/lib/sounds.ts` compares each snapshot with the previous one of the same round and names at most one sound, the player's own choice first. The baseline belongs to the round, so ANSWERING to REVEAL repeats nothing. The first snapshot after opening, refreshing, submitting, unmuting, reconnecting or returning to the page is only a baseline: reactions sent in the meantime are never played late. Players who have not submitted have no board to listen to. The sound uses the room's single channel, but it is dropped while the countdown, heartbeat or time-up sound plays. A reaction still sounding at the reveal finishes; the scores stop it.

### Sticker previews

The shop cards, item details and profile inventory play a single sample on explicit tap, independent of room mute. A second tap stops playback. Starting another sample, leaving the view or hiding the page stops the previous clip.

### Personal standings audio

Only the local player's change in competition rank selects rank-up or rank-down. A stable rank is silent even with a points change. Play once at the shared standings swap (immediately with reduced motion), respecting mute and visibility. This replaces the shared scores clip.
