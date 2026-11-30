// A compact key above the map on phones, where the map's own legend is far below it.

/**
 * @param {object} [key] { items: [{ color, label }] } for categories, { colors, bounds, title } for classes (with
 * optional ends: words for the two ends) or { gradient, bounds } for a continuous scale, with an optional note
 */
function drawKey(key) {
    const element = document.getElementById('key')
    element.hidden = !key
    if (!key) return
    const swatch = (color) => `<i style="background:${color}"></i>`
    const spans = (texts) => texts.map((b) => `<span>${escapeHtml(b)}</span>`).join('')
    const body = key.items
        ? `<ul>${key.items.map((i) => `<li>${swatch(i.color)}${escapeHtml(i.label)}</li>`).join('')}</ul>`
        : key.gradient
          ? `<div class="gradient" style="background:linear-gradient(to right, ${key.gradient.join(',')})"></div>
             <div class="ticks">${spans(key.bounds)}</div>`
          : `<div class="classes">${key.colors.map(swatch).join('')}</div>
             <div class="bounds" style="--n:${key.colors.length}">${spans(key.bounds)}</div>
             ${key.ends ? `<div class="ticks">${spans(key.ends)}</div>` : ''}`
    element.innerHTML = `${key.title ? `<p>${escapeHtml(key.title)}</p>` : ''}${body}${key.note ? `<p>${escapeHtml(key.note)}</p>` : ''}`
}

/** On phones the tooltip is a panel at the foot of the screen (see index.html): this gives it a way to be closed. */
function setupPanelClose(map, attempts = 25) {
    const tooltip = map._tooltip && document.querySelector('.em-tooltip')
    const button = document.getElementById('panel-close')
    // the library makes the tooltip a moment after the map is built
    if (!tooltip) return attempts && setTimeout(setupPanelClose, 200, map, attempts - 1)
    const follow = () => {
        // shown with no opacity of its own at times, so what is on screen is asked
        const open = !!tooltip.textContent.trim() && +getComputedStyle(tooltip).opacity > 0.05
        button.hidden = !open
        const height = open ? tooltip.getBoundingClientRect().height : 0
        if (open) button.style.bottom = `${height - 40}px`
        // other things at the foot of the screen move up out of the panel's way
        document.documentElement.style.setProperty('--panel', `${height}px`)
    }
    new MutationObserver(follow).observe(tooltip, { attributes: true, childList: true, subtree: true })
    button.onclick = () => {
        map._tooltip.mouseout()
        button.hidden = true
        document.documentElement.style.setProperty('--panel', '0px')
    }
}

/** Zoom buttons at the foot of the screen on phones, shown while the map is in view. */
function setupZoomButtons(map) {
    const controls = document.getElementById('zoom-controls')
    // acting on the touch itself, not on the click a phone may (or after some gestures, may not) send after it
    const press = (button, action) => {
        button.addEventListener('touchend', (event) => {
            event.preventDefault()
            action()
        })
        button.onclick = action
    }
    press(controls.querySelector('.in'), () => map.zoomBy(2))
    press(controls.querySelector('.out'), () => map.zoomBy(0.5))
    const reset = controls.querySelector('.reset')
    reset.ariaLabel = reset.title = t('Show whole map', 'Ver todo el mapa')
    press(reset, () => map.resetView())
    const svg = document.getElementById('map')
    // they float over the page only while the map is on screen
    new IntersectionObserver(
        ([entry]) => {
            controls.hidden = !entry.isIntersecting
        },
        { rootMargin: '-120px 0px -140px 0px' }
    ).observe(svg)
}
