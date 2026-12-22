(function () {
  function shown(node) {
    if (!(node instanceof HTMLElement)) return false
    var style = getComputedStyle(node)
    if (style.display === 'none' || style.visibility === 'hidden') return false
    return node.getClientRects().length > 0
  }

  function target() {
    var main = document.getElementById('main')
    if (shown(main)) return main
    var home = document.querySelector('.pre-home')
    if (shown(home)) return home
    var nodes = document.querySelectorAll('main, .home-main')
    for (var i = 0; i < nodes.length; i++) {
      if (shown(nodes[i])) return nodes[i]
    }
    return null
  }

  document.addEventListener('click', function (event) {
    var node = event.target
    if (!(node instanceof Element) || !node.closest('#skip-to-content')) return
    var dest = target()
    if (!(dest instanceof HTMLElement)) return
    if (!dest.hasAttribute('tabindex')) dest.tabIndex = -1
    dest.focus()
    dest.scrollIntoView()
  })
})()
