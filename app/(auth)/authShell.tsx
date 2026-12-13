import Link from "next/link";
import { Heading } from "@/components/ui/typography";
import { cardClass } from "@/components/ui/panel";
import { getDict } from "@/lib/i18n/server";
import { twMerge } from "tailwind-merge";

interface AuthShellProps {
  title: string;
  /** The guard's lines, on the gate picture */
  story: React.ReactNode;
  /** The way to the other auth page */
  switchText: string;
  switchLabel: string;
  switchHref: string;
  children: React.ReactNode;
}

/**
 * One card in the middle of the screen, in two halves: the city gate with
 * the guard's lines on a dark fade, and the title, the form and the way to
 * the other auth page. On phones the gate is a short banner above the form.
 */
const AuthShell = async ({ title, story, switchText, switchLabel, switchHref, children }: AuthShellProps) => {
  const t = (await getDict()).account;
  return (
    <div className="flex min-h-[calc(100dvh-8rem)] items-center justify-center py-6">
      <div className={twMerge(cardClass, "grid w-full max-w-4xl overflow-hidden md:grid-cols-2")}>
        <div className="relative min-h-48 md:min-h-[32rem]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/img/auth/gate.webp" alt={t.gateAlt} className="absolute inset-0 size-full object-cover" />
          <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 via-black/60 to-transparent px-6 pt-20 pb-6">
            {story}
          </div>
        </div>
        <div className="flex flex-col justify-center gap-6 p-6 sm:p-10">
          <Heading level={1} className="mb-0">
            {title}
          </Heading>
          <div className="[&_form]:max-w-none">{children}</div>
          <p className="text-center text-sm text-zinc-400">
            {switchText}{" "}
            <Link href={switchHref} className="font-medium text-zinc-100 underline-offset-4 hover:underline">
              {switchLabel}
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
};

/** The guard's lines, one paragraph each: the DM's voice, in the book's italic serif */
export const GuardStory: React.FC<{ lines: string[] }> = ({ lines }) => (
  <div className="libre space-y-2 text-sm italic leading-relaxed text-zinc-100">
    {lines.map((line) => (
      <p key={line}>{line}</p>
    ))}
  </div>
);

export default AuthShell;
