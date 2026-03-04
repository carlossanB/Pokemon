import './style.css'
import { PokeApiAdapter } from '../api/pokeApi.adapter'
import { PokemonService } from '../services/pokemon.service'
import { extractIdFromUrl } from './processor'
import type { PokemonView } from './processor'

const api = new PokeApiAdapter()
const service = new PokemonService(api)

const STORAGE_KEY = 'poke_discovered_v1'

const app = document.getElementById('app')!

app.innerHTML = `
	<h1>  PokeAPI  </h1>
	<div class="search-row">
		<input id="query" placeholder="Buscar por nombre " />
		<button id="btn-search">Descubrir</button>
		<div id="msg" style="min-width:200px;text-align:left;color:#ffd;align-self:center"></div>
	</div>
	<h2>Encontrados</h2>
	<div id="found" class="grid"></div>
	<h2>No encontrados</h2>
	<div id="not-found" class="grid"></div>
	<div id="detail" class="detail"></div>
	<button id="btn-reset" style="margin-top:1rem;">Reiniciar descubridos</button>
`

const foundEl = document.getElementById('found')!
const notFoundEl = document.getElementById('not-found')!
const detailEl = document.getElementById('detail')!
const msgEl = document.getElementById('msg')!

function loadDiscovered(): Set<number> {
	const raw = localStorage.getItem(STORAGE_KEY)
	if (!raw) return new Set()
	try {
		const arr: number[] = JSON.parse(raw)
		return new Set(arr)
	} catch {
		return new Set()
	}
}

function saveDiscovered(set: Set<number>) {
	localStorage.setItem(STORAGE_KEY, JSON.stringify(Array.from(set)))
}

function renderCard(basic: any, discovered: boolean, view?: PokemonView) {
	const id = extractIdFromUrl(basic.url)
	const div = document.createElement('div')
	div.className = `card-poke ${discovered ? '' : 'locked'}`
	div.dataset.id = String(id)

	const title = document.createElement('div')
	title.textContent = basic.name

	const img = document.createElement('img')
	img.alt = basic.name
	img.src = view?.image ?? ''

	const p = document.createElement('p')
	p.textContent = view?.description ?? (discovered ? 'Cargando descripción...' : 'No descubierto')

	div.appendChild(img)
	div.appendChild(title)
	div.appendChild(p)

	// Cargar descripción de forma asíncrona para Pokémon descubiertos
	if (discovered && !view?.description) {
		loadDescriptionForCard(div, basic, id)
	}

	div.addEventListener('click', async () => {
		if (!discovered) return
		detailEl.innerHTML = 'Cargando detalle...'
		try {
			const detail = await service.getDetail(basic.url)
			const desc = await service.getDescription(detail.id)
			const clean = desc.replace(/\n|\f/g, ' ').replace(/\s+/g, ' ').trim()
			detailEl.innerHTML = `<h2>${basic.name}</h2>${detail.sprites?.front_default ? `<img src="${detail.sprites.front_default}"/>` : ''}<p>${clean}</p>`
		} catch (err) {
			detailEl.textContent = 'Error al cargar detalle'
		}
	})

	return div
}

async function loadDescriptionForCard(cardElement: HTMLElement, basic: any, id: number) {
	// Verificar que la tarjeta aún existe en el DOM
	if (!cardElement.isConnected) return

	const p = cardElement.querySelector('p')
	if (!p) return

	// Mostrar indicador de carga
	p.textContent = 'Cargando...'

	try {
		// Timeout más corto para respuestas más rápidas
		const timeoutPromise = new Promise((_, reject) =>
			setTimeout(() => reject(new Error('Timeout')), 5000)
		)

		const descPromise = service.getDescription(id)
		const desc = await Promise.race([descPromise, timeoutPromise]) as string

		// Verificar nuevamente que la tarjeta aún existe
		if (!cardElement.isConnected) return

		// Limpiar y mostrar la descripción
		const cleanDesc = desc.replace(/\n|\f/g, ' ').replace(/\s+/g, ' ').trim()
		p.textContent = cleanDesc || 'Sin descripción'

	} catch (error) {
		// Verificar que la tarjeta aún existe antes de actualizar
		if (!cardElement.isConnected) return

		// Mostrar mensaje de error más amigable
		p.textContent = 'Descripción no disponible'
		console.warn(`Error cargando descripción para ${basic.name} (ID: ${id}):`, error)
	}
}

async function load() {
	foundEl.innerHTML = 'Cargando...'
	notFoundEl.innerHTML = ''
	const discovered = loadDiscovered()
	try {
		const pokes = await service.getAll()
		foundEl.innerHTML = ''
		notFoundEl.innerHTML = ''

		const processedIds = new Set<number>()

		// Render basic cards into found / not-found sections
		for (const p of pokes) {
			const id = extractIdFromUrl(p.url)
			
			// Filtrar Pokémon con formas especiales (nombres con guiones)
			if (p.name.includes('-')) continue
			
			// Evitar duplicados
			if (processedIds.has(id)) continue
			processedIds.add(id)

			const isDiscovered = discovered.has(id)
			try {
				const detail = await service.getDetail(p.url)
				
				// Filtrar pokémon sin datos válidos
				if (!detail.id || !detail.name || !detail.sprites?.front_default) {
					continue
				}

				const image = detail.sprites.front_default
				
				if (isDiscovered) {
					// No esperar a la descripción, renderizar inmediatamente
					const view: PokemonView = { id, name: p.name, image }
					const card = renderCard(p, true, view)
					foundEl.appendChild(card)
				} else {
					const view: PokemonView = { id, name: p.name, image }
					const card = renderCard(p, false, view)
					notFoundEl.appendChild(card)
				}
			} catch {
				// Saltar pokémon que causen error (no existen)
				continue
			}
		}
	} catch (err) {
		notFoundEl.innerHTML = 'Error al cargar lista'
		console.error(err)
	}
}

document.getElementById('btn-search')!.addEventListener('click', async () => {
	const q = (document.getElementById('query') as HTMLInputElement).value.trim().toLowerCase()
	if (!q) return
	try {
		msgEl.textContent = 'Buscando...'
		// buscar detalle por nombre
		const detail = await service.getDetailByName(q)
		const id = detail.id
		const desc = await service.getDescription(id)
		const discovered = loadDiscovered()
		discovered.add(id)
		saveDiscovered(discovered)

		// Mover tarjeta del contenedor de no encontrados a encontrados
		const card = notFoundEl.querySelector(`[data-id="${id}"]`) as HTMLElement | null
		if (card) {
			card.classList.remove('locked')
			// actualizar contenido
			const img = card.querySelector('img') as HTMLImageElement
			const p = card.querySelector('p') as HTMLParagraphElement
			if (img) img.src = detail.sprites?.front_default ?? ''
			if (p) p.textContent = desc.replace(/\n|\f/g, ' ').replace(/\s+/g, ' ').trim()
			// mover
			foundEl.appendChild(card)
		} else {
			// no existía en la lista visible (p. ej. paginación futura), crear y añadir
			const newCard = renderCard({ name: detail.name, url: `https://pokeapi.co/api/v2/pokemon/${id}/` }, true, { id, name: detail.name, image: detail.sprites?.front_default ?? '', description: desc })
			foundEl.appendChild(newCard)
		}

		detailEl.innerHTML = `<h2>${detail.name}</h2>${detail.sprites?.front_default ? `<img src="${detail.sprites.front_default}"/>` : ''}<p>${desc.replace(/\n|\f/g, ' ').replace(/\s+/g, ' ').trim()}</p>`
		msgEl.textContent = '✓ ¡Encontrado!'
		setTimeout(()=> msgEl.textContent = '', 3000)
	} catch (err) {
		msgEl.textContent = '✗ No encontrado (intenta: nombre base o forma específica)'
		setTimeout(()=> msgEl.textContent = '', 5000)
	}
})

// reset guardados
const resetBtn = document.getElementById('btn-reset')
if (resetBtn) {
	resetBtn.addEventListener('click', () => {
		localStorage.removeItem(STORAGE_KEY)
		// recargar página para asegurar inicio limpio y reestablecer UI
		location.reload()
	})
}

// cargar inicialmente
load().then(() => {
	// Después de cargar, intentar recargar descripciones que fallaron
	setTimeout(() => {
		const discoveredCards = foundEl.querySelectorAll('.card-poke:not(.locked)')
		discoveredCards.forEach(card => {
			const p = card.querySelector('p')
			if (p && (p.textContent === 'Descripción no disponible' || p.textContent === 'Cargando...')) {
				const id = parseInt(card.getAttribute('data-id') || '0')
				const name = card.querySelector('div')?.textContent || 'Unknown'
				if (id > 0) {
					loadDescriptionForCard(card as HTMLElement, { name }, id)
				}
			}
		})
	}, 2000) // Esperar 2 segundos después de la carga inicial
})
