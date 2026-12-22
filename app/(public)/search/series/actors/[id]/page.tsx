import { notFound } from "next/navigation";
import { SearchPersonDetails } from "@/components/browse/SearchPersonDetails";

export default async function SearchPersonPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)) notFound();
  return <SearchPersonDetails kind="series" id={id} />;
}
