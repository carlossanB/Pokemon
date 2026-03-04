import type { PokemonBasic, PokemonDetail, PokemonSpecies } from '../interfaces/pokemon.interface'

export interface PokemonView {
  id: number
  name: string
  image?: string
  description?: string
}

export function extractIdFromUrl(url: string): number {
  const parts = url.split('/').filter(Boolean)
  return Number(parts[parts.length - 1])
}

export function toViewFromBasic(basic: PokemonBasic): PokemonView {
  const { name, url } = basic
  const id = extractIdFromUrl(url)
  return { id, name }
}

export function toViewFromDetail(basic: PokemonBasic, detail: PokemonDetail, species?: PokemonSpecies): PokemonView {
  const { name } = basic
  const id = extractIdFromUrl(basic.url)
  const image = detail.sprites?.front_default ?? ''
  const description = species?.flavor_text_entries
    ?.find(e => e.language.name === 'en')
    ?.flavor_text.replace(/\n|\f/g, ' ').replace(/\s+/g, ' ').trim()

  return {
    id,
    name,
    image,
    description
  }
}
