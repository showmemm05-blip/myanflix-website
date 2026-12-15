import { ThaiTickets } from "@/components/lottery/ThaiTickets";

export default async function ThaiReceiptPage({ params }: { params: Promise<{ ref: string }> }) {
  const { ref } = await params;
  return <ThaiTickets receiptRef={ref} />;
}
