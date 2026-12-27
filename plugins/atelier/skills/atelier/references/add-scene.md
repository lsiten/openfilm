# Adding an atelier scene

Use the [scene contract](../SKILL.md#the-one-contract) when building an atelier component.

The scenes in this kit are the whole point only if a new one comes out that the catalog, the
validator and the next agent all find and trust. When you add one — a map, a quote, a table, a
countdown, a scene you have not — do these five, in order:

1. **One function is enough.** Write the scene as a page: a `window.film` with a `frame(t)` and the
   preview-fallback loop, the picture a function of `t` alone. Colors from the CSS variables. A chart
   into a real `<svg>`.
2. **Load the theme.** Put `<link rel="stylesheet" href="theme.css">` in the `<head>` and read the
   colors from it, so the new scene shares the film's look.
3. **Name it in the catalog.** Add an entry to `catalog.json`: its name, file, kind, what it draws,
   the colors it reads, and what you edit. A scene not in the catalog is a scene the next agent will
   not find.
4. **Look at it.** Copy it into the project, put it on a track, `openfilm film look` it, and see the frame
   for yourself — not the text a command prints.
5. **Validate it.** Run `scripts/validate.mjs` on the film. A failure is a stop; a warning you keep
   is a choice you make on purpose.

A scene that misses any of the five is not in the kit.
