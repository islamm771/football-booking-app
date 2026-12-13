
import Link from "next/link";
import { ReactNode } from "react";
import { Button } from "../ui/button";

type AdminFiltersProps = {
  action: string;
  search?: string;
  searchPlaceholder?: string;
  children?: ReactNode;
};

export default function AdminFilters({
  action,
  search = "",
  searchPlaceholder = "Search...",
  children,
}: AdminFiltersProps) {
  return (
    <form
      action={action}
      method="GET"
      className="mb-6 flex flex-col gap-3 sm:flex-row"
    >
      <input
        type="text"
        name="search"
        defaultValue={search}
        placeholder={searchPlaceholder}
        className="flex-1 rounded-lg border border-zinc-800 bg-zinc-900 px-4 py-3 text-sm outline-none focus:border-zinc-600"
      />

      {children}

      <Button variant="search" type="submit">
        Search
      </Button>

      <Button variant="secondary" type="submit">
        <Link href={action}>
          Reset
        </Link>
      </Button>


    </form>
  );
}
