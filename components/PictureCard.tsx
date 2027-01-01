import Image from "next/image";
import Link from "next/link";

/** A tall photo card on black, used for subjects and for the parts of a subject. */
export default function PictureCard({
  href,
  title,
  note,
  picture,
  eager = false,
  tour,
}: {
  href: string;
  title: string;
  note?: string;
  picture?: string;
  eager?: boolean;
  tour?: string;
}) {
  return (
    <Link
      href={href}
      data-tour={tour}
      className="group relative block aspect-[3/4] overflow-hidden rounded-2xl bg-black focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
    >
      {picture && (
        <Image
          src={picture}
          alt=""
          fill
          sizes="(min-width: 768px) 240px, 50vw"
          loading={eager ? "eager" : "lazy"}
          className="object-cover transition duration-300 group-hover:scale-105"
        />
      )}
      <span className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/10 to-transparent" />
      <span className="absolute inset-x-0 bottom-0 p-3.5 text-white sm:p-4">
        <span className="block text-base font-semibold leading-tight sm:text-lg">{title}</span>
        {note && <span className="mt-1 block text-xs text-white/80">{note}</span>}
      </span>
    </Link>
  );
}

export const PICTURE_GRID = "grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-4";
