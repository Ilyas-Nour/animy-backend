import { Injectable, Logger } from "@nestjs/common";
import axios from "axios";

@Injectable()
export class JikanService {
  private readonly logger = new Logger(JikanService.name);
  private readonly baseUrl =
    process.env.JIKAN_API_URL || "https://api.jikan.moe/v4";

  async getTopAnime(filter?: string) {
    try {
      const params: any = { sfw: true };
      if (filter) params.filter = filter;
      const res = await axios.get(`${this.baseUrl}/top/anime`, {
        params,
        timeout: 10000,
      });
      return res.data?.data || [];
    } catch (e) {
      this.logger.error("Jikan Top Anime failed", e.message);
      return [];
    }
  }

  async getTopManga(page = 1, limit = 25, filter?: string) {
    try {
      const params: any = { page, limit, sfw: true };
      if (filter) params.filter = filter;
      const res = await axios.get(`${this.baseUrl}/top/manga`, {
        params,
        timeout: 10000,
      });
      return {
        data: res.data?.data || [],
        pagination: res.data?.pagination || null,
      };
    } catch (e) {
      this.logger.error("Jikan Top Manga failed", e.message);
      return { data: [], pagination: null };
    }
  }

  async getUpcoming() {
    try {
      const res = await axios.get(`${this.baseUrl}/seasons/upcoming`, {
        params: { sfw: true },
        timeout: 10000,
      });
      return res.data?.data || [];
    } catch (e) {
      this.logger.error("Jikan Upcoming failed", e.message);
      return [];
    }
  }

  async getSeason(year: number, season: string) {
    try {
      const res = await axios.get(
        `${this.baseUrl}/seasons/${year}/${season.toLowerCase()}`,
        { params: { sfw: true }, timeout: 10000 },
      );
      return res.data?.data || [];
    } catch (e) {
      this.logger.error(`Jikan Season ${year} ${season} failed`, e.message);
      return [];
    }
  }

  async searchAnime(query: string, page = 1, limit = 25, type?: string) {
    try {
      const params: any = { q: query, page, limit, sfw: true };
      if (type) params.type = type.toLowerCase();

      const res = await axios.get(`${this.baseUrl}/anime`, {
        params,
        timeout: 10000,
      });
      return res.data?.data || [];
    } catch (e) {
      this.logger.error(`Jikan Search failed for "${query}"`, e.message);
      return [];
    }
  }

  async searchManga(query: string, page = 1, limit = 25) {
    try {
      const params: any = { q: query, page, limit, sfw: true };
      const res = await axios.get(`${this.baseUrl}/manga`, {
        params,
        timeout: 10000,
      });
      return res.data?.data || [];
    } catch (e) {
      this.logger.error(`Jikan Search Manga failed for "${query}"`, e.message);
      return [];
    }
  }

  async getAnimeById(id: number) {
    try {
      const res = await axios.get(`${this.baseUrl}/anime/${id}/full`, {
        timeout: 10000,
      });
      return res.data?.data || null;
    } catch (e) {
      this.logger.error(`Jikan GetById failed for ${id}`, e.message);
      return null;
    }
  }

  async getMangaById(id: number) {
    try {
      const res = await axios.get(`${this.baseUrl}/manga/${id}/full`, {
        timeout: 10000,
      });
      return res.data?.data || null;
    } catch (e) {
      this.logger.error(`Jikan GetMangaById failed for ${id}`, e.message);
      return null;
    }
  }

  async getMangaCharacters(id: number) {
    try {
      const res = await axios.get(`${this.baseUrl}/manga/${id}/characters`, {
        timeout: 10000,
      });
      return res.data?.data || [];
    } catch (e) {
      this.logger.error(`Jikan GetMangaCharacters failed for ${id}`, e.message);
      return [];
    }
  }

  async getMangaRecommendations(id: number) {
    try {
      const res = await axios.get(
        `${this.baseUrl}/manga/${id}/recommendations`,
        { timeout: 10000 },
      );
      return res.data?.data || [];
    } catch (e) {
      this.logger.error(
        `Jikan GetMangaRecommendations failed for ${id}`,
        e.message,
      );
      return [];
    }
  }

  async getAnimeCharacters(id: number) {
    try {
      const res = await axios.get(`${this.baseUrl}/anime/${id}/characters`, {
        timeout: 10000,
      });
      return res.data?.data || [];
    } catch (e) {
      this.logger.error(`Jikan GetCharacters failed for ${id}`, e.message);
      return [];
    }
  }

  async getAnimeRecommendations(id: number) {
    try {
      const res = await axios.get(
        `${this.baseUrl}/anime/${id}/recommendations`,
        { timeout: 10000 },
      );
      return res.data?.data || [];
    } catch (e) {
      this.logger.error(`Jikan GetRecommendations failed for ${id}`, e.message);
      return [];
    }
  }
}
