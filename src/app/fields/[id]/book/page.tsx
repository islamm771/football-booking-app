
import BookingPageContent from "@/components/booking/booking-page-content";
import { getBookingPageData } from "@/lib/bookings/get-booking-page-data";

type BookPageProps = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ date?: string }>;
};

export default async function BookPage({
  params,
  searchParams,
}: BookPageProps) {
  const [{ id }, { date }] = await Promise.all([
    params,
    searchParams,
  ]);

  const data = await getBookingPageData(id, date);

  return <BookingPageContent data={data} />;
}
