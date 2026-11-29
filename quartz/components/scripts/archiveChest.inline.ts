// Opens and closes the archive chest on the Articles page.
//
// The slips are ordinary list items laid out by CSS. To make them look like they come out of
// the chest, each one is animated FROM the chest's mouth TO the place CSS already gave it
// (the FLIP technique: measure the final spot, then play the move toward it). Closing plays
// the same arc backwards before the list is hidden and the lid shuts.

const LID_DELAY = 220 // let the lid start swinging before the first slip leaves
const STAGGER = 55
const RISE = 70 // how high a slip arcs above the straight line on its way out

document.addEventListener("nav", () => {
  const button = document.querySelector<HTMLButtonElement>("[data-archive-chest]")
  const list = document.querySelector<HTMLOListElement>("[data-archive-list]")
  const chest = button?.querySelector<HTMLElement>("[data-chest]")
  if (!button || !list || !chest) return

  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)")
  const items = () => Array.from(list.children) as HTMLElement[]
  let running: Animation[] = []
  let thudTimer = 0

  const stopRunning = () => {
    running.forEach((animation) => animation.cancel())
    running = []
  }

  // The point just above the open chest that every slip leaves from and returns to.
  const mouth = () => {
    const box = chest.getBoundingClientRect()
    return { x: box.left + box.width / 2, y: box.top - 6 }
  }

  const path = (item: HTMLElement, index: number) => {
    const from = mouth()
    const box = item.getBoundingClientRect()
    const dx = from.x - (box.left + box.width / 2)
    const dy = from.y - (box.top + box.height / 2)
    const spin = index % 2 ? 14 : -14
    return {
      chest: `translate(${dx}px, ${dy}px) scale(0.12) rotate(${spin}deg)`,
      arc: `translate(${dx * 0.45}px, ${dy * 0.45 - RISE}px) scale(0.72) rotate(${-spin / 2}deg)`,
    }
  }

  const open = () => {
    stopRunning()
    window.clearTimeout(thudTimer)
    chest.removeAttribute("data-thud")
    button.setAttribute("aria-expanded", "true")
    list.hidden = false
    if (reduceMotion.matches) return

    running = items().map((item, i) => {
      const { chest: start, arc } = path(item, i)
      return item.animate(
        [
          { transform: start, opacity: 0 },
          { opacity: 0, offset: 0.12 },
          { opacity: 1, offset: 0.3 },
          { transform: arc, offset: 0.55 },
          { transform: "none", opacity: 1 },
        ],
        {
          duration: 720,
          delay: LID_DELAY + i * STAGGER,
          easing: "cubic-bezier(.22,.85,.3,1)",
          fill: "backwards",
        },
      )
    })
  }

  const shut = () => {
    button.setAttribute("aria-expanded", "false")
    list.hidden = true
    if (reduceMotion.matches) return
    // Settle the chest once the lid lands.
    thudTimer = window.setTimeout(() => {
      chest.setAttribute("data-thud", "")
    }, 520)
  }

  const close = () => {
    stopRunning()
    if (reduceMotion.matches) return shut()

    const slips = items()
    running = slips.map((item, i) => {
      const { chest: end, arc } = path(item, i)
      // The last slip out goes back in first.
      const order = slips.length - 1 - i
      return item.animate(
        [
          { transform: "none", opacity: 1 },
          { transform: arc, offset: 0.45 },
          { opacity: 1, offset: 0.85 },
          { transform: end, opacity: 0 },
        ],
        {
          duration: 460,
          delay: order * 28,
          easing: "cubic-bezier(.5,0,.6,1)",
          fill: "forwards",
        },
      )
    })
    const batch = running
    Promise.all(batch.map((animation) => animation.finished))
      .then(() => {
        if (running !== batch) return
        shut()
        stopRunning()
      })
      .catch(() => {
        // Cancelled by another click; that click has already taken over.
      })
  }

  const toggle = () => {
    if (button.getAttribute("aria-expanded") === "true") close()
    else open()
  }

  const onAnimationEnd = (event: AnimationEvent) => {
    if (event.target === chest) chest.removeAttribute("data-thud")
  }

  // A slight lean toward the mouse, so the chest feels like an object on the desk.
  const onPointerMove = (event: PointerEvent) => {
    if (event.pointerType !== "mouse" || reduceMotion.matches) return
    const stage = chest.parentElement!.getBoundingClientRect()
    const px = (event.clientX - stage.left) / stage.width - 0.5
    const py = (event.clientY - stage.top) / stage.height - 0.5
    chest.style.setProperty("--chest-ry", `${(-32 + px * 14).toFixed(2)}deg`)
    chest.style.setProperty("--chest-rx", `${(-22 - py * 8).toFixed(2)}deg`)
  }
  const onPointerLeave = () => {
    chest.style.removeProperty("--chest-ry")
    chest.style.removeProperty("--chest-rx")
  }

  button.addEventListener("click", toggle)
  button.addEventListener("pointermove", onPointerMove)
  button.addEventListener("pointerleave", onPointerLeave)
  chest.addEventListener("animationend", onAnimationEnd)

  window.addCleanup(() => {
    stopRunning()
    window.clearTimeout(thudTimer)
    button.removeEventListener("click", toggle)
    button.removeEventListener("pointermove", onPointerMove)
    button.removeEventListener("pointerleave", onPointerLeave)
    chest.removeEventListener("animationend", onAnimationEnd)
  })
})
