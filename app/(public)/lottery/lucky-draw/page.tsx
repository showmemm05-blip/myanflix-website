import { Suspense } from "react";
import { LuckyDraw } from "@/components/lottery/LuckyDraw";

export default function LuckyDrawPage() {
  return (
    <Suspense fallback={<div className="app-content-width app-hub"><div className="mq-skeleton h-48 rounded-[18px]" /></div>}>
      <LuckyDraw />
    </Suspense>
  );
}
