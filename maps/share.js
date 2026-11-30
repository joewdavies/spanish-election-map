// Sharing the map on screen: a menu of links to each network's own "new post" page, the phone's share sheet where
// there is one, and copying the link. No script or tracker of any network is loaded.

const NETWORKS = [
    ['WhatsApp', (url, text) => `https://wa.me/?text=${encodeURIComponent(`${text} ${url}`)}`],
    ['Facebook', (url) => `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`],
    ['X (Twitter)', (url, text) => `https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}&url=${encodeURIComponent(url)}`],
    ['Bluesky', (url, text) => `https://bsky.app/intent/compose?text=${encodeURIComponent(`${text} ${url}`)}`],
    ['LinkedIn', (url) => `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(url)}`],
]

/** The address of the view on screen, in the same language for whoever opens it. */
function shareAddress() {
    const url = new URL(location.href)
    url.searchParams.set('lang', LANG)
    return url.href
}

function closeShare() {
    document.getElementById('share-menu').hidden = true
    document.getElementById('share').setAttribute('aria-expanded', 'false')
}

/** @param {string} text what to say with the link */
function setupShare(text) {
    const button = document.getElementById('share')
    const menu = document.getElementById('share-menu')
    const close = () => {
        menu.hidden = true
        button.setAttribute('aria-expanded', 'false')
    }
    const item = (label, action, href) => {
        const element = document.createElement(href ? 'a' : 'button')
        element.textContent = label
        if (href) Object.assign(element, { href, target: '_blank', rel: 'noopener' })
        else element.type = 'button'
        element.addEventListener('click', action)
        const li = document.createElement('li')
        li.appendChild(element)
        return li
    }
    // a phone or tablet has its own sheet for sharing, with the apps its owner uses
    const ownSheet = navigator.share && matchMedia('(pointer: coarse)').matches
    if (ownSheet) button.removeAttribute('aria-haspopup')
    button.onclick = () => {
        if (ownSheet) {
            navigator.share({ title: document.title, text, url: shareAddress() }).catch(() => {})
            return
        }
        if (!menu.hidden) return close()
        // the view may have changed since the last time (names, shading, language)
        const url = shareAddress()
        const items = NETWORKS.map(([name, address]) => item(name, close, address(url, text)))
        items.push(
            item(t('Copy link', 'Copiar enlace'), async (event) => {
                const copy = event.currentTarget
                try {
                    await navigator.clipboard.writeText(url)
                    copy.textContent = t('Link copied', 'Enlace copiado')
                } catch {
                    prompt(t('Copy this link', 'Copie este enlace'), url)
                }
            })
        )
        if (navigator.share) {
            items.push(
                item(t('More…', 'Más…'), () => {
                    close()
                    navigator.share({ title: document.title, text, url }).catch(() => {})
                })
            )
        }
        menu.replaceChildren(...items)
        menu.hidden = false
        button.setAttribute('aria-expanded', 'true')
    }
    // once, however many maps are drawn
    if (!button.dataset.listening) {
        button.dataset.listening = '1'
        document.addEventListener('pointerdown', (event) => {
            if (!event.target.closest('.share')) closeShare()
        })
        document.addEventListener('keydown', (event) => event.key === 'Escape' && closeShare())
    }
    close()
    button.disabled = false
}
