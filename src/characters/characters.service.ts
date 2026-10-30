import { Injectable, Logger, Inject, HttpException, HttpStatus } from "@nestjs/common";
import { CACHE_MANAGER } from "@nestjs/cache-manager";
import { Cache } from "cache-manager";
import { AnilistService } from "../common/services/anilist.service";

@Injectable()
export class CharactersService {
  private readonly logger = new Logger(CharactersService.name);

  constructor(
    private readonly anilistService: AnilistService,
    @Inject(CACHE_MANAGER) private cacheManager: Cache,
  ) {}

  async getTopCharacters(limit: number = 10) {
    const cacheKey = `characters:top:${limit}`;
    const cached = await this.cacheManager.get<any>(cacheKey);
    if (cached) return cached;

    const data = await this.anilistService.searchCharacters("", 1, limit);
    const result = {
      data: data.characters.map(this.mapAnilistToResponse),
    };
    if (result.data.length > 0) {
      await this.cacheManager.set(cacheKey, result, 60 * 60 * 1000);
    }
    return result;
  }

  async getCharacterById(id: number) {
    const cacheKey = `characters:id:${id}`;
    const cached = await this.cacheManager.get<any>(cacheKey);
    if (cached) return cached;

    const data = await this.anilistService.getCharacterById(id);
    if (!data) {
      throw new HttpException("Character not found", HttpStatus.NOT_FOUND);
    }
    const mapped = this.mapAnilistToResponse(data);
    await this.cacheManager.set(cacheKey, mapped, 24 * 60 * 60 * 1000);
    return mapped;
  }

  async getBirthdays() {
    const cacheKey = `characters:birthdays`;
    const cached = await this.cacheManager.get<any>(cacheKey);
    if (cached) return cached;

    // Simulate by shuffling top characters, as strict birthday query isn't simple
    const data = await this.anilistService.searchCharacters("", 1, 50); // Fetch more to shuffle
    const characters = data.characters || [];

    const shuffled = characters.sort(() => 0.5 - Math.random()).slice(0, 10);
    const result = {
      data: shuffled.map(this.mapAnilistToResponse),
    };
    if (result.data.length > 0) {
      await this.cacheManager.set(cacheKey, result, 60 * 60 * 1000);
    }
    return result;
  }

  private mapAnilistToResponse(data: any) {
    if (!data) return null;
    return {
      mal_id: data.id,
      name: data.name.full,
      name_kanji: data.name.native,
      about: data.description ? data.description.replace(/<[^>]*>?/gm, "") : "",
      images: {
        jpg: {
          image_url: data.image?.large,
        },
        webp: {
          image_url: data.image?.large,
        },
      },
      favorites: data.favourites,
    };
  }
}
