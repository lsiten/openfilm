# Render checks and recovery

Use `openfilm look --full` to check a rendered film for white flashes, jumping frames, static pictures
and black. Use `openfilm look --loudness=-14` to check delivery loudness. Open the emitted PNGs to
inspect their pictures and play the result to verify sound.

A render that stopped on its own (a crash or the computer asleep) is resumed by running it again with the same options: it draws only what it had not finished. Cancelling on purpose clears its chunks.
