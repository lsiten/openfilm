# Film and page examples

## Editable timeline

```html
<!doctype html>
<html>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=1920, height=1080">
<style>
  .card { object-fit: cover; border-radius: 24px; }
</style>
</head>
<body>
<section>
  <iframe src="title.html"></iframe>
  <img src="assets/logo.png#t=0,3" at="6" style="left: 1640px; top: 60px; width: 200px">
</section>
<section>
  <video src="assets/a.mp4#t=2,8" at="2" class="card" style="left: 160px; top: 90px; width: 1600px; height: 700px"></video>
</section>
<section>
  <audio src="assets/bed.mp3" volume="0.6"></audio>
</section>
</body>
</html>
```

## A page drawn at time t

```html
<script type="module">
window.film = {
  frame(t) { /* draw the whole picture at t seconds */ },
  duration: 6,                  // optional: the page's own length, in seconds
  ready: loadEverything(),      // optional: a Promise; drawing starts once it settles
  width: 480, height: 320,      // optional: a page that is only a part of the picture
};
</script>
```

## Clip animation and transitions

The CSS animation starts at the clip's `at`. Animate `translate`, `scale` or `rotate` around its box center.
Use `--clip-length` to time the exit. A slow push and a .5s exit from the left can share one clip.

`<style>@keyframes push { from { scale: 1 } to { scale: 1.1 } } @keyframes out { to { translate: -100vw 0 } }</style>` … `style="animation: push var(--clip-length) linear both, out .5s ease-in calc(var(--clip-length) - .5s) both"`. Shots that follow one another go end to end on one track. A transition at a cut is one of the library's (`openfilm get transition`, see media), put over the cut as its `--take` says; one of your own is each shot's way in and out on that same track. Only two clips that must show at once, one fading over the other, overlap on two tracks.

Shots that follow one another go end to end on the same track. Use a library transition (`openfilm get transition`,
see media) with the placement returned by `--take`, or give each shot its own CSS entrance and exit.
Use two tracks when both clips must be visible during an overlap, as with one shot fading over the other.
