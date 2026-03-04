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
    
    // Variaciones de búsqueda
    const variations = [
      name.replace(/\s+/g, '-'),
      name.replace(/\s+/g, ''),
      name.split('-')[0] // primer parte si tiene formato "name-form"
    ];

    for (const variation of variations) {
      try {
        return await this.api.get<PokemonDetail>(
          `https://pokeapi.co/api/v2/pokemon/${variation}`
        );
      } catch {
        // Continuar con siguiente variación
      }
    }

    // Si ninguna variación funciona, lanzar error
    throw new Error(`Pokémon "${nameOrId}" no encontrado`);
  }

  async getDetail(url: string): Promise<PokemonDetail> {
    return await this.api.get<PokemonDetail>(url);
  }

  // 👇 ESTE ES EL MÉTODO QUE ESTABA MAL UBICADO
  async getDescription(id: number): Promise<string> {

    const data = await this.api.get<PokemonSpecies>(
      `https://pokeapi.co/api/v2/pokemon-species/${id}`
    );

    const { flavor_text_entries } = data;

    // Preferir español, si no existe usar inglés, si no cualquier otra entrada
    const entry = flavor_text_entries.find((e: FlavorTextEntry) => e.language.name === 'es')
      || flavor_text_entries.find((e: FlavorTextEntry) => e.language.name === 'en')
      || flavor_text_entries[0];

    return entry?.flavor_text ?? 'Descripción no disponible';
  }

}