
import type { ReactNode } from "react";

type DataTableProps = {
  headers: string[];
  children: ReactNode;
  empty?: boolean;
  emptyMessage?: string;
};

export default function DataTable({
  headers,
  children,
  empty = false,
  emptyMessage = "No data found",
}: DataTableProps) {
  return (
    <div className="overflow-x-auto rounded-xl border border-zinc-800">
      <table className="w-full text-left text-sm">
        <thead className="bg-zinc-900 text-zinc-400">
          <tr>
            {headers.map((header) => (
              <th key={header} className="px-5 py-4 font-medium">
                {header}
              </th>
            ))}
          </tr>
        </thead>

        <tbody className="divide-y divide-zinc-800">
          {empty ? (
            <tr>
              <td
                colSpan={headers.length}
                className="py-10 text-center text-zinc-500"
              >
                {emptyMessage}
              </td>
            </tr>
          ) : (
            children
          )}
        </tbody>
      </table>
    </div>
  );
}
