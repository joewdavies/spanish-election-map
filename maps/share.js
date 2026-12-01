// Sharing the map on screen: a menu of links to each network's own "new post" page, the phone's share sheet where
// there is one, and copying the link. No script or tracker of any network is loaded.

// the marks of the networks (Simple Icons, CC0), in their own colours
const BRANDS = {
    "WhatsApp": ["#25D366", "M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z"],
    "Facebook": ["#1877F2", "M9.101 23.691v-7.98H6.627v-3.667h2.474v-1.58c0-4.085 1.848-5.978 5.858-5.978.401 0 .955.042 1.468.103a8.68 8.68 0 0 1 1.141.195v3.325a8.623 8.623 0 0 0-.653-.036 26.805 26.805 0 0 0-.733-.009c-.707 0-1.259.096-1.675.309a1.686 1.686 0 0 0-.679.622c-.258.42-.374.995-.374 1.752v1.297h3.919l-.386 2.103-.287 1.564h-3.246v8.245C19.396 23.238 24 18.179 24 12.044c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.628 3.874 10.35 9.101 11.647Z"],
    "X (Twitter)": ["#000000", "M18.901 1.153h3.68l-8.04 9.19L24 22.846h-7.406l-5.8-7.584-6.638 7.584H.474l8.6-9.83L0 1.154h7.594l5.243 6.932ZM17.61 20.644h2.039L6.486 3.24H4.298Z"],
    "Bluesky": ["#1185FE", "M12 10.8c-1.087-2.114-4.046-6.053-6.798-7.995C2.566.944 1.561 1.266.902 1.565.139 1.908 0 3.08 0 3.768c0 .69.378 5.65.624 6.479.815 2.736 3.713 3.66 6.383 3.364.136-.02.275-.039.415-.056-.138.022-.276.04-.415.056-3.912.58-7.387 2.005-2.83 7.078 5.013 5.19 6.87-1.113 7.823-4.308.953 3.195 2.05 9.271 7.733 4.308 4.267-4.308 1.172-6.498-2.74-7.078a8.741 8.741 0 0 1-.415-.056c.14.017.279.036.415.056 2.67.297 5.568-.628 6.383-3.364.246-.828.624-5.79.624-6.478 0-.69-.139-1.861-.902-2.206-.659-.298-1.664-.62-4.3 1.24C16.046 4.748 13.087 8.687 12 10.8Z"],
    "LinkedIn": ["#0A66C2", "M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433c-1.144 0-2.063-.926-2.063-2.065 0-1.138.92-2.063 2.063-2.063 1.14 0 2.064.925 2.064 2.063 0 1.139-.925 2.065-2.064 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z"],
}
// the other two, drawn as outlines
const OUTLINES = {
    link: "M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71",
    more: "M5 12h.01M12 12h.01M19 12h.01",
}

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
    const SVG = 'http://www.w3.org/2000/svg'
    /** A symbol: a network's mark in its colours, or an outline. */
    const icon = (name) => {
        const svg = document.createElementNS(SVG, 'svg')
        svg.setAttribute('viewBox', '0 0 24 24')
        svg.setAttribute('width', '18')
        svg.setAttribute('height', '18')
        svg.setAttribute('aria-hidden', 'true')
        const path = document.createElementNS(SVG, 'path')
        if (BRANDS[name]) {
            path.setAttribute('d', BRANDS[name][1])
            path.setAttribute('fill', BRANDS[name][0])
        } else {
            path.setAttribute('d', OUTLINES[name])
            for (const [key, value] of Object.entries({ fill: 'none', stroke: 'currentColor', 'stroke-width': '2', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' })) path.setAttribute(key, value)
        }
        svg.appendChild(path)
        return svg
    }
    const item = (label, action, href, symbol) => {
        const element = document.createElement(href ? 'a' : 'button')
        const text = document.createElement('span')
        text.textContent = label
        element.append(icon(symbol), text)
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
        const items = NETWORKS.map(([name, address]) => item(name, close, address(url, text), name))
        items.push(
            item(t('Copy link', 'Copiar enlace'), async (event) => {
                const copy = event.currentTarget.querySelector('span')
                try {
                    await navigator.clipboard.writeText(url)
                    copy.textContent = t('Link copied', 'Enlace copiado')
                } catch {
                    prompt(t('Copy this link', 'Copie este enlace'), url)
                }
            }, undefined, 'link')
        )
        if (navigator.share) {
            items.push(
                item(t('More…', 'Más…'), () => {
                    close()
                    navigator.share({ title: document.title, text, url }).catch(() => {})
                }, undefined, 'more')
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
