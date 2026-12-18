import { notFound } from "next/navigation";
import { SeriesActorDetails } from "@/components/browse/SeriesActorDetails";

export default async function SeriesActorPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)) notFound();
  return <SeriesActorDetails id={id} />;
}
