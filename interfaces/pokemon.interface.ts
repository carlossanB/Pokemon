export interface PokemonBasic {
  name: string;
  url: string;
}

export interface PokemonList {
  count: number;
  next?: string | null;
  previous?: string | null;
  results: PokemonBasic[];
}

export interface PokemonDetail {
  id: number;
  name: string;
  sprites?: {
    front_default?: string | null;
  };
}

export interface PokemonSpecies {
  flavor_text_entries: FlavorTextEntry[];
}

export interface FlavorTextEntry {
  flavor_text: string;
  language: {
    name: string;
  };
}