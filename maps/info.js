// What the site is, in a window opened from the bar at the top. Its words are in the page itself (for search engines
// too); the links to the maps are given the sketches of the column of maps.

function setupInfo() {
    const dialog = document.getElementById('info')
    const button = document.getElementById('info-button')
    if (button.dataset.esTitle && LANG === 'es') button.title = button.dataset.esTitle
    for (const link of dialog.querySelectorAll('li a')) {
        const sketch = SKETCHES[new URL(link.href).searchParams.get('map')]
        if (!sketch) continue
        // a sketch used a second time on the page needs names of its own for its clipping paths
        const own = sketch.replace(/id="([^"]+)"/g, 'id="info-$1"').replace(/url\(#([^)]+)\)/g, 'url(#info-$1)')
        link.insertAdjacentHTML('afterbegin', `<svg viewBox="0 0 40 30" width="40" height="30" aria-hidden="true">${own}</svg>`)
    }
    button.onclick = () => {
        dialog.showModal()
        dialog.scrollTop = 0
    }
    dialog.querySelector('.close').onclick = () => dialog.close()
    // a click beside the window, on the darkened page, closes it too
    dialog.addEventListener('click', (event) => event.target === dialog && dialog.close())
}

setupInfo()
