import { PokeApiAdapter } from "../api/pokeApi.adapter";
import type { 
  PokemonList, 
  PokemonBasic, 
  PokemonDetail, 
  PokemonSpecies,
  FlavorTextEntry
} from "../interfaces/pokemon.interface";

export class PokemonService {
  private api: PokeApiAdapter

  constructor(api: PokeApiAdapter) {
    this.api = api
  }

  async getAll(): Promise<PokemonBasic[]> {
    const data = await this.api.get<PokemonList>(
      "https://pokeapi.co/api/v2/pokemon?limit=10000"
    );

    const { results } = data;
    return results;
  }

  async getDetailByName(nameOrId: string | number): Promise<PokemonDetail> {
    // Convertir a string y buscar solo por nombre
    const name = String(nameOrId).toLowerCase();
    
    // Variaciones de búsqueda directa
    const variations = [
      name.replace(/\s+/g, '-'),
      name.replace(/\s+/g, ''),
      name.split('-')[0] // primer parte si tiene formato "name-form"
    ];

    // Intentar búsqueda directa primero
    for (const variation of variations) {
      try {
        return await this.api.get<PokemonDetail>(
          `https://pokeapi.co/api/v2/pokemon/${variation}`
        );
      } catch {
        // Continuar con siguiente variación
      }
    }

    // Si no se encontró directamente, buscar por especies y variedades
    try {
      const baseName = name.split('-')[0]; // Obtener nombre base
      const speciesData = await this.api.get<any>(
        `https://pokeapi.co/api/v2/pokemon-species/${baseName}`
      );

      // Buscar en las variedades
      for (const variety of speciesData.varieties) {
        const varietyName = variety.pokemon.name;
        if (varietyName.toLowerCase().includes(name) || 
            name.includes(varietyName.toLowerCase())) {
          try {
            return await this.api.get<PokemonDetail>(variety.pokemon.url);
          } catch {
            continue;
          }
        }
      }
    } catch {
      // Si tampoco funciona la búsqueda por especies, continuar
    }

    // Si ninguna variación funciona, lanzar error
    throw new Error(`Pokémon "${nameOrId}" no encontrado`);
  }

  async getDetail(url: string): Promise<PokemonDetail> {
    return await this.api.get<PokemonDetail>(url);
  }

  // 👇 ESTE ES EL MÉTODO QUE ESTABA MAL UBICADO
  async getDescription(id: number): Promise<string> {
    try {
      const data = await this.api.get<PokemonSpecies>(
        `https://pokeapi.co/api/v2/pokemon-species/${id}`
      );

      const { flavor_text_entries } = data;

      if (!flavor_text_entries || flavor_text_entries.length === 0) {
        return 'Descripción no disponible.';
      }

      // Buscar descripción en español primero
      const spanishEntry = flavor_text_entries.find((e: FlavorTextEntry) => e.language.name === 'es');

      if (spanishEntry) {
        return spanishEntry.flavor_text.replace(/\n|\f/g, ' ').replace(/\s+/g, ' ').trim();
      }

      // Si no hay en español, usar inglés directamente
      const englishEntry = flavor_text_entries.find((e: FlavorTextEntry) => e.language.name === 'en');

      if (englishEntry) {
        return englishEntry.flavor_text.replace(/\n|\f/g, ' ').replace(/\s+/g, ' ').trim();
      }

      // Si no hay en los idiomas principales, usar cualquier entrada disponible
      const anyEntry = flavor_text_entries[0];
      if (anyEntry) {
        return anyEntry.flavor_text.replace(/\n|\f/g, ' ').replace(/\s+/g, ' ').trim();
      }

      return 'Descripción no disponible.';
    } catch (error) {
      // Si falla la carga de especies, devolver mensaje genérico
      console.warn(`Error obteniendo especies para Pokémon ID ${id}:`, error);
      return 'Descripción no disponible.';
    }
  }

  private async translateText(text: string, from: string, to: string): Promise<string> {
    try {
      // Usar API de LibreTranslate (gratuita y sin API key requerida)
      const response = await fetch('https://libretranslate.com/translate', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          q: text,
          source: from,
          target: to,
        }),
      });

      if (!response.ok) {
        throw new Error('Translation API error');
      }

      const data = await response.json();
      return data.translatedText;
    } catch (error) {
      // Si falla la traducción, devolver el texto original
      console.warn('Translation failed:', error);
      return text;
    }
  }

}