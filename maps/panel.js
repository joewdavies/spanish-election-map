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
