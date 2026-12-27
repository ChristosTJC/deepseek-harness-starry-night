(() => {
  // 用浏览器的文字高亮标注原生占位符，不改编辑器的结构和字符。
  const cardSelector = '[data-slot="main.conversation"] [data-composer-card]'
  function markKeys(label) {
    if (!label) {
      CSS.highlights.delete('vellum-keys')
      return
    }
    const keys = new Highlight()
    const walker = document.createTreeWalker(label, NodeFilter.SHOW_TEXT)
    while (walker.nextNode()) {
      const node = walker.currentNode
      for (const match of node.data.matchAll(/[/@]/g)) {
        const range = new Range()
        range.setStart(node, match.index)
        range.setEnd(node, match.index + 1)
        keys.add(range)
      }
    }
    CSS.highlights.set('vellum-keys', keys)
  }

  if (CSS.highlights && window.Highlight) {
    // 会话流式更新时不遍历消息。只在输入区挂载、提示出现或消失时检查。
    let card
    let label
    function syncHint() {
      const next = card?.querySelector('[data-composer-placeholder]')
      if (label === next) return
      label = next
      markKeys(label)
    }
    const hint = new MutationObserver(syncHint)
    function findCard() {
      if (card?.isConnected) return
      card = document.querySelector(cardSelector)
      hint.disconnect()
      if (card) hint.observe(card, { childList: true, subtree: true })
      syncHint()
    }
    findCard()
    new MutationObserver(findCard).observe(document.querySelector('#root'), { childList: true, subtree: true })
  }

  // 只取插入点的横坐标，光点留在玻璃上缘，避开候选词和文字选择区。
  const motion = matchMedia('(prefers-reduced-motion: no-preference)')
  let frame
  function placeLight() {
    frame = null
    const editor = document.activeElement
    if (!editor?.matches('[data-composer-input]')) return
    const card = editor.closest(cardSelector)
    if (!card) return
    const selection = document.getSelection()
    if (!selection.rangeCount || !editor.contains(selection.focusNode)) return
    const caret = document.createRange()
    caret.setStart(selection.focusNode, selection.focusOffset)
    caret.collapse(true)
    const box = card.getBoundingClientRect()
    const point = caret.getBoundingClientRect()
    const x = point.height ? Math.round(point.x - box.x) : 24
    card.style.setProperty('--vellum-glint', Math.min(box.width - 24, Math.max(24, x)) + 'px')
  }
  function queueLight() {
    if (motion.matches && !frame && document.activeElement?.matches('[data-composer-input]')) {
      frame = requestAnimationFrame(placeLight)
    }
  }
  document.addEventListener('selectionchange', queueLight)
  const size = new ResizeObserver(queueLight)
  function watchEditor() {
    size.disconnect()
    const editor = document.activeElement
    if (!editor?.matches('[data-composer-input]')) return
    size.observe(editor)
    queueLight()
  }
  document.addEventListener('focusin', watchEditor)
  document.addEventListener('focusout', () => size.disconnect())
  motion.addEventListener('change', queueLight)
  watchEditor()
})()
