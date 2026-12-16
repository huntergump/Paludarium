// A fresh draw on every navigation. Avoid an encore within the same tab.
{
  const art = document.querySelector('#arrival .illustration')
  const cast = [...art.querySelectorAll('[data-line]')]
  let last
  try { last = sessionStorage.getItem('paldarium.greeter') } catch {}
  const choices = cast.filter(scene => scene.dataset.pal !== last)
  const pal = choices[Math.floor(Math.random() * choices.length)]
  try { sessionStorage.setItem('paldarium.greeter', pal.dataset.pal) } catch {}
  art.setAttribute('aria-label', pal.dataset.line)
  for (const layer of art.querySelectorAll('[data-pal]')) {
    if (layer.dataset.pal !== pal.dataset.pal) layer.remove()
  }
  art.style.visibility = 'visible'
}
