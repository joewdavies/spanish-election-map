// English and Spanish. ?lang=es or ?lang=en chooses; else the language last chosen with the button on this device;
// else Spanish when the browser asks for it first.

function chosenBefore() {
    try {
        return localStorage.getItem('lang')
    } catch {
        return null
    }
}

const requested = new URLSearchParams(location.search).get('lang') || chosenBefore() || navigator.languages?.[0] || navigator.language || 'en'
const LANG = requested.toLowerCase().startsWith('es') ? 'es' : 'en'
const LOCALE = LANG === 'es' ? 'es-ES' : 'en-GB'

/** The text in the page's language. Both are written where they are used. */
const t = (english, spanish) => (LANG === 'es' ? spanish : english)

/** The font of the page, for measuring words on a canvas. It has to be loaded before anything is measured. */
const FONT = '"Source Sans 3", Arial, Helvetica, sans-serif'

const formatNumber = (value, decimals) =>
    // Spanish usually leaves four-digit numbers ungrouped; in tables of votes, group them like the rest
    value.toLocaleString(LOCALE, {
        useGrouping: 'always',
        ...(decimals === undefined ? {} : { minimumFractionDigits: decimals, maximumFractionDigits: decimals }),
    })

// the texts of the page itself carry their Spanish version in a data-es attribute
document.documentElement.lang = LANG
if (LANG === 'es') {
    for (const element of document.querySelectorAll('[data-es]')) element.textContent = element.dataset.es
}

// the button offers the other language
const languageButton = document.getElementById('language')
if (languageButton) {
    const other = LANG === 'es' ? 'en' : 'es'
    // the other language by its own name, in that language
    const name = other === 'es' ? 'Español' : 'English'
    languageButton.querySelector('span').textContent = name
    languageButton.lang = other
    languageButton.title = other === 'es' ? 'Ver en español' : 'View in English'
    // what is read out starts with what is written on the button
    languageButton.ariaLabel = `${name}: ${languageButton.title}`
    languageButton.onclick = () => {
        try {
            localStorage.setItem('lang', other)
        } catch {}
        const params = new URLSearchParams(location.search)
        params.set('lang', other)
        location.search = params
    }
}
