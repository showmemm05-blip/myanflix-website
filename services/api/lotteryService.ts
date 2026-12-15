import { apiClient } from "./apiClient";

export type ThaiDrawStatus = "scheduled" | "open" | "paused" | "closed" | "published";

export interface ThaiLotteryDraw {
  drawNo: number;
  thaiDrawDate: string;
  drawAt: string;
  salesCloseAt: string;
  status: ThaiDrawStatus;
  ticketPrice: number;
  maxPerNumber: number;
  pictureUrl: string | null;
  frameUrl: string | null;
}

export interface ThaiCurrentDraw {
  draw: ThaiLotteryDraw | null;
  serverNow: string;
}

export interface ThaiAvailability {
  number: string;
  offSale: boolean;
  held: number;
  left: number;
}

export interface ThaiPurchaseLine {
  number: string;
  quantity: number;
}

export interface ThaiPurchaseInput {
  drawNo: number;
  idempotencyKey: string;
  lines: (ThaiPurchaseLine & { expectedHeld?: number })[];
}

export interface ThaiPurchase {
  ref: string;
  drawNo: number;
  lines: ThaiPurchaseLine[];
  tickets: { ticketNo: string; number: string }[];
  total: number;
  unitPrice: number;
  status: "paid";
  createdAt: string;
}

interface ThaiPurchasePage {
  items: ThaiPurchase[];
  total: number;
  page: number;
  pageSize: number;
}

export interface LuckyCampaign {
  id: string;
  name: string;
  description: string;
  pictureUrl: string;
  startsAt: string;
  endsAt: string;
  first: number;
  last: number;
  price: number;
  sold: number;
  status: "active" | "scheduled" | "ended" | "announced";
  owned?: number[];
  winningNumber: number | null;
  drawnAt: string | null;
}

interface LuckyDetail extends LuckyCampaign {
  numbers: number[];
  serverTime: string;
  poolHash: string | null;
  chainHash: string;
  beaconRound: number | null;
  randomness: string | null;
}

interface LuckyPage {
  items: LuckyCampaign[];
  more: boolean;
  serverTime: string;
}

export type LuckyScope = "active" | "mine" | "results";

const luckyPath = "/lottery/lucky-draws";

export const lotteryService = {
  getCurrentDraw(signal: AbortSignal) {
    return apiClient.get<ThaiCurrentDraw>("/lottery/draws/current", { signal });
  },
  getThaiDraw(drawNo: number, signal: AbortSignal) {
    return apiClient.get<ThaiLotteryDraw>(`/lottery/draws/${drawNo}`, { signal });
  },
  getThaiAvailability(drawNo: number, numbers: string[], signal: AbortSignal) {
    return apiClient.post<{ items: ThaiAvailability[] }>(
      `/lottery/draws/${drawNo}/availability`, { numbers }, { signal, timeout: 12_000 },
    );
  },
  buyThaiTickets(input: ThaiPurchaseInput) {
    return apiClient.post<ThaiPurchase & { balanceAfter: number }>("/lottery/purchases", input, { timeout: 25_000 });
  },
  getThaiPurchases(page: number, signal: AbortSignal) {
    return apiClient.get<ThaiPurchasePage>("/lottery/purchases", { params: { page, pageSize: 20 }, signal });
  },
  getThaiPurchase(ref: string, signal: AbortSignal) {
    return apiClient.get<ThaiPurchase>(`/lottery/purchases/${encodeURIComponent(ref)}`, { signal });
  },
  getLuckyDraws(scope: LuckyScope, page: number, signal: AbortSignal) {
    const path = scope === "active" ? luckyPath : `${luckyPath}/${scope}`;
    return apiClient.get<LuckyPage>(`${path}?page=${page}`, { signal });
  },
  getLuckyDraw(id: string, signal: AbortSignal) {
    return apiClient.get<LuckyDetail>(`${luckyPath}/${encodeURIComponent(id)}`, { signal });
  },
  buyLuckyTickets(id: string, numbers: number[], requestKey: string) {
    return apiClient.post<{ purchaseId: string; numbers: number[] }>(
      `${luckyPath}/${encodeURIComponent(id)}/purchases`,
      { requestKey, numbers },
    );
  },
};
