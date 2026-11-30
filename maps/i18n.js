// English, Spanish, German and French. ?lang= chooses; else the language last chosen on this device; else the first
// language of the browser which the site speaks. English and Spanish are written where the texts are used; German
// and French are in translations.js.

const LANGUAGES = { es: 'Español', en: 'English', de: 'Deutsch', fr: 'Français' }
const LOCALES = { es: 'es-ES', en: 'en-GB', de: 'de-DE', fr: 'fr-FR' }

function chosenBefore() {
    try {
        return localStorage.getItem('lang')
    } catch {
        return null
    }
}

const requested = [new URLSearchParams(location.search).get('lang'), chosenBefore(), ...(navigator.languages || [navigator.language])]
const LANG = requested.map((l) => String(l || '').slice(0, 2).toLowerCase()).find((l) => LANGUAGES[l]) || 'en'
const LOCALE = LOCALES[LANG]

/** The text in the page's language. */
const t = (english, spanish) => (LANG === 'es' ? spanish : LANG === 'en' ? english : translated(english, LANG))

/** The font of the page, for measuring words on a canvas. It has to be loaded before anything is measured. */
const FONT = '"Source Sans 3", Arial, Helvetica, sans-serif'

const formatNumber = (value, decimals) =>
    // Spanish usually leaves four-digit numbers ungrouped; in tables of votes, group them like the rest
    value.toLocaleString(LOCALE, {
        useGrouping: 'always',
        ...(decimals === undefined ? {} : { minimumFractionDigits: decimals, maximumFractionDigits: decimals }),
    })

// the texts of the page itself are written in English, with their Spanish version in a data-es attribute
document.documentElement.lang = LANG
if (LANG !== 'en') {
    for (const element of document.querySelectorAll('[data-es]')) element.textContent = t(element.textContent.trim().replace(/\s+/g, ' '), element.dataset.es)
}

// the button opens a list of the languages, each by its own name
const languageButton = document.getElementById('language')
if (languageButton) {
    const menu = document.getElementById('language-menu')
    const label = t('Language', 'Idioma')
    languageButton.title = label
    languageButton.ariaLabel = `${label}: ${LANGUAGES[LANG]}`
    const show = (open) => {
        menu.hidden = !open
        languageButton.setAttribute('aria-expanded', String(open))
    }
    for (const [code, name] of Object.entries(LANGUAGES)) {
        const item = document.createElement('button')
        item.type = 'button'
        item.lang = code
        item.textContent = name
        if (code === LANG) item.setAttribute('aria-current', 'true')
        item.onclick = () => {
            show(false)
            if (code === LANG) return
            try {
                localStorage.setItem('lang', code)
            } catch {}
            const params = new URLSearchParams(location.search)
            params.set('lang', code)
            location.search = params
        }
        const li = document.createElement('li')
        li.appendChild(item)
        menu.appendChild(li)
    }
    languageButton.onclick = () => show(menu.hidden)
    document.addEventListener('pointerdown', (event) => !event.target.closest('.language') && show(false))
    document.addEventListener('keydown', (event) => event.key === 'Escape' && show(false))
}
