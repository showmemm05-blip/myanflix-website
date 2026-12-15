import { useQuery } from "@tanstack/react-query";
import { lotteryService } from "@/services/api/lotteryService";

export function useThaiCurrentDraw() {
  return useQuery({
    queryKey: ["lottery", "current-draw"],
    queryFn: ({ signal }) => lotteryService.getCurrentDraw(signal),
    staleTime: 30_000,
    refetchInterval: 60_000,
  });
}
