"use client";

import { useEffect, useState } from "react";
import type { TopicCredit } from "@/lib/topicPictures";

/** Small square picture beside a topic's name in a list. Hides itself if the topic has none. */
export function TopicThumb({ topicId }: { topicId: string }) {
  return (
    <span className="h-14 w-14 flex-shrink-0 overflow-hidden rounded-xl bg-line">
      {/* eslint-disable-next-line @next/next/no-img-element -- already the right size, and hidden when missing */}
      <img
        src={`/topics/${topicId}-s.webp`}
        alt=""
        width={56}
        height={56}
        loading="lazy"
        className="h-full w-full object-cover"
        onError={(e) => {
          e.currentTarget.hidden = true;
        }}
      />
    </span>
  );
}

/** The topic's picture with its credit, for the top of the topic page. */
export function TopicPicture({ topicId }: { topicId: string }) {
  const [credit, setCredit] = useState<{ id: string; value?: TopicCredit } | null>(null);

  useEffect(() => {
    let active = true;
    // The credits are only needed here, so they load apart from the rest of the app.
    import("@/lib/topicPictures")
      .then((m) => active && setCredit({ id: topicId, value: m.TOPIC_PICTURES[topicId] }))
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [topicId]);

  const found = credit?.id === topicId ? credit.value : undefined;
  if (!found) return null;

  return (
    <figure>
      {/* eslint-disable-next-line @next/next/no-img-element -- small ready-made file, no resizing needed */}
      <img src={`/topics/${topicId}.webp`} alt={found.alt} className="h-52 w-full rounded-2xl border border-line bg-white object-contain sm:h-64" />
      <figcaption className="mt-1.5 text-xs text-muted">
        Picture:{" "}
        <a href={found.page} target="_blank" rel="noopener noreferrer" className="underline hover:text-fg">
          {found.author}
        </a>
        , {found.licence}
      </figcaption>
    </figure>
  );
}
