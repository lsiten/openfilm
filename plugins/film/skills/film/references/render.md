# Render checks and recovery

Use `openfilm film look --full` to check a rendered film for white flashes, jumping frames, static pictures
and black. Use `openfilm film look --loudness=-14` to check delivery loudness. Open the emitted PNGs to
inspect their pictures and play the result to verify sound.

A render that stopped on its own (a crash or the computer asleep) is resumed by running it again with the same options: it draws only what it had not finished. Cancelling on purpose clears its chunks.

For local verification, add `--json` to `openfilm film look` or `openfilm film render`. This keeps Studio
closed and records project-relative sources, sampled times or exported frames, diagnostics and the SHA-256
digests of inputs and outputs. Check the receipt's diagnostics as well as the exit status. Recheck the
result after editing or replacing any input. A receipt cannot establish picture or sound quality.
