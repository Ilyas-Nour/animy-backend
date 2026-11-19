import { HttpException, HttpStatus } from "@nestjs/common";
import { AnilistService } from "./anilist.service";
import { AdminService } from "../../admin/admin.service";
import { MangaService } from "../../manga/manga.service";
import { StreamingProxyService } from "../../streaming/streaming.proxy.service";

describe("Animy Resilience & Proxy Suite", () => {
  describe("AnilistService", () => {
    it("deduplicates concurrent identical requests", async () => {
      const service = new AnilistService();
      const mockReq = jest.fn().mockResolvedValue({
        Media: { id: 114540, title: { romaji: "Test Manga" } },
      });
      (service as any).client.request = mockReq;

      const [a, b] = await Promise.all([
        service.getMangaById(114540),
        service.getMangaById(114540),
      ]);

      expect(a.id).toBe(114540);
      expect(b.id).toBe(114540);
      expect(mockReq).toHaveBeenCalledTimes(1);
    });

    it("propagates 429 TOO_MANY_REQUESTS (not 404) and enforces cooldown", async () => {
      const service = new AnilistService();
      const err429: any = new Error("Too Many Requests.");
      err429.response = {
        status: 429,
        headers: new Map([["retry-after", "10"]]),
      };
      const mockReq = jest.fn().mockRejectedValue(err429);
      (service as any).client.request = mockReq;

      await expect(service.getMangaById(100111)).rejects.toMatchObject({
        status: HttpStatus.TOO_MANY_REQUESTS,
      });

      // Second call during cooldown should fail fast without calling client.request again
      await expect(service.getMangaById(100112)).rejects.toMatchObject({
        status: HttpStatus.TOO_MANY_REQUESTS,
      });
      expect(mockReq).toHaveBeenCalledTimes(1);
    });
  });

  describe("AdminService", () => {
    it("caches missing system_settings table response to prevent DB error spam", async () => {
      const findMany = jest.fn().mockRejectedValue({
        code: "P2021",
        message: "The table `public.system_settings` does not exist",
      });
      const prismaMock: any = { systemSetting: { findMany } };
      const adminService = new AdminService(prismaMock);

      const first = await adminService.getSettings();
      const second = await adminService.getSettings();

      expect(first).toEqual({});
      expect(second).toEqual({});
      expect(findMany).toHaveBeenCalledTimes(1);
    });
  });

  describe("MangaService", () => {
    it("falls back to Jikan top manga when AniList searchManga is rate-limited on browse", async () => {
      const cacheMap = new Map<string, any>();
      const cacheMock: any = {
        get: jest.fn((k) => Promise.resolve(cacheMap.get(k))),
        set: jest.fn((k, v) => {
          cacheMap.set(k, v);
          return Promise.resolve();
        }),
      };
      const anilistMock: any = {
        searchManga: jest.fn().mockRejectedValue(
          new HttpException("Rate limited", HttpStatus.TOO_MANY_REQUESTS),
        ),
      };
      const jikanMock: any = {
        getTopManga: jest.fn().mockResolvedValue({
          data: [
            {
              mal_id: 2,
              title: "Berserk",
              images: { jpg: { image_url: "https://example.com/berserk.jpg" } },
            },
          ],
          pagination: { last_visible_page: 5, has_next_page: true, items: { total: 100 } },
        }),
      };
      const prismaMock: any = { manga: { findMany: jest.fn(), count: jest.fn() } };

      const service = new MangaService(
        prismaMock,
        anilistMock,
        jikanMock,
        {} as any,
        {} as any,
        cacheMock,
      );

      const res = await service.searchManga({ page: 1, limit: 24 });
      expect(res.data).toHaveLength(1);
      expect(res.data[0].title).toBe("Berserk");
      expect(jikanMock.getTopManga).toHaveBeenCalledTimes(1);
    });

    it("returns cached DB characters without hitting AniList", async () => {
      const prismaMock: any = {
        manga: {
          findUnique: jest.fn().mockResolvedValue({
            characters: [{ role: "MAIN", character: { mal_id: 1, name: "Guts" } }],
          }),
        },
      };
      const anilistMock: any = { getMangaById: jest.fn() };
      const service = new MangaService(
        prismaMock,
        anilistMock,
        {} as any,
        {} as any,
        {} as any,
        {} as any,
      );

      const chars = await service.getMangaCharacters(1);
      expect(chars).toHaveLength(1);
      expect(anilistMock.getMangaById).not.toHaveBeenCalled();
    });
  });

  describe("StreamingProxyService", () => {
    it("rewrites m3u8 segments and EXT-X-KEY URIs through proxy", () => {
      const proxy = new StreamingProxyService({ isReady: () => false } as any);
      const manifest = [
        "#EXTM3U",
        '#EXT-X-KEY:METHOD=AES-128,URI="https://cdn.example.com/key.bin"',
        "seg001.ts",
        "/abs/seg002.ts",
      ].join("\n");

      const rewritten = (proxy as any).rewriteManifest(
        manifest,
        "https://cdn.example.com/hls/master.m3u8",
        "https://hianime.to/",
        "https://api.animy.xyz/api/v1/streaming/proxy",
      );

      expect(rewritten).toContain(
        'URI="https://api.animy.xyz/api/v1/streaming/proxy?referer=https%3A%2F%2Fhianime.to%2F&url=https%3A%2F%2Fcdn.example.com%2Fkey.bin"',
      );
      expect(rewritten).toContain(
        "https://api.animy.xyz/api/v1/streaming/proxy?referer=https%3A%2F%2Fhianime.to%2F&url=https%3A%2F%2Fcdn.example.com%2Fhls%2Fseg001.ts",
      );
      expect(rewritten).toContain(
        "https://api.animy.xyz/api/v1/streaming/proxy?referer=https%3A%2F%2Fhianime.to%2F&url=https%3A%2F%2Fcdn.example.com%2Fabs%2Fseg002.ts",
      );
    });
  });
});
