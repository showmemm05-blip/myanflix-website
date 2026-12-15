import { LuckyNumbers } from "@/components/lottery/LuckyNumbers";

export default async function LuckyNumbersPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <LuckyNumbers key={id} id={id} />;
}
