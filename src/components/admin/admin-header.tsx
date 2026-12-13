import SignOutButton from "../SignOutButton";

type Props = {
  user: {
    name?: string | null;
    email?: string | null;
  };
};

export default function AdminHeader({ user }: Props) {
  return (
    <header className="flex items-center justify-between border-b border-zinc-800 px-6 py-5">
      <div>
        <h1 className="font-semibold">Dashboard</h1>
        <p className="text-sm text-zinc-500">
          Welcome, {user.name}
        </p>
      </div>

      <SignOutButton dir="ltr" />
    </header>
  );
}