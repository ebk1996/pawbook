"use client";

import { useMemo, useState } from "react";
import { useProfileStore } from "./profile-store";

type Post = {
  id: number;
  author: string;
  handle: string;
  body: string;
  vibe: string;
};

const seedPosts: Post[] = [
  {
    id: 1,
    author: "Mochi",
    handle: "@mochi.the.poodle",
    body: "Sunset stroll, squeaky toy, and zero regrets.",
    vibe: "Sunny vibes",
  },
  {
    id: 2,
    author: "Biscuit",
    handle: "@biscuit.barks",
    body: "The park was packed, but I still made time for a dramatic zoomie lap.",
    vibe: "Trail champion",
  },
];

export function DogFeed() {
  const { profile } = useProfileStore();
  const [posts, setPosts] = useState<Post[]>(seedPosts);
  const [draft, setDraft] = useState("");

  const stats = useMemo(
    () => ({
      totalPosts: posts.length,
      pawPoints: posts.length * 120 + 340,
    }),
    [posts]
  );

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!draft.trim()) return;

    setPosts((current) => [
      {
        id: Date.now(),
        author: profile.name || profile.username || "You",
        handle: profile.username ? `@${profile.username}` : "@you.the.goodboy",
        body: draft.trim(),
        vibe: "Fresh bark",
      },
      ...current,
    ]);
    setDraft("");
  };

  return (
    <div className="grid gap-6 lg:grid-cols-[1.05fr_0.95fr]">
      <section className="space-y-4">
        <form onSubmit={handleSubmit} className="rounded-3xl border border-orange-200 bg-white/90 p-5 shadow-sm">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-full bg-orange-100 text-xl">📝</div>
            <div>
              <p className="font-semibold text-slate-900">Share a new tail wag</p>
              <p className="text-sm text-slate-500">Let the pack know what your pup is up to.</p>
            </div>
          </div>
          <textarea
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            placeholder="What is your dog feeling today?"
            className="mt-4 min-h-28 w-full rounded-2xl border border-orange-200 bg-orange-50/70 p-3 text-sm outline-none ring-0"
          />
          <div className="mt-3 flex items-center justify-between">
            <p className="text-sm text-slate-500">Posts are local to this demo experience.</p>
            <button className="rounded-full bg-orange-500 px-4 py-2 text-sm font-semibold text-white transition hover:bg-orange-600">
              Publish
            </button>
          </div>
        </form>

        {posts.map((post) => (
          <article key={post.id} className="rounded-3xl border border-orange-200 bg-white/90 p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="flex h-12 w-12 items-center justify-center rounded-full bg-orange-100 text-2xl">🐶</div>
                <div>
                  <p className="font-semibold text-slate-900">{post.author}</p>
                  <p className="text-sm text-slate-500">{post.handle}</p>
                </div>
              </div>
              <span className="rounded-full bg-amber-100 px-3 py-1 text-sm font-medium text-amber-700">
                {post.vibe}
              </span>
            </div>
            <p className="mt-4 text-[15px] leading-7 text-slate-700">{post.body}</p>
          </article>
        ))}
      </section>

      <aside className="space-y-4">
        <div className="rounded-3xl border border-orange-200 bg-slate-900 p-6 text-white shadow-sm">
          <p className="text-sm font-semibold uppercase tracking-[0.24em] text-orange-300">Pack pulse</p>
          <h2 className="mt-2 text-2xl font-semibold">The community is barking with excitement</h2>
          <div className="mt-5 grid gap-3">
            <div className="rounded-2xl bg-white/10 p-3">
              <p className="text-sm text-slate-300">Active posts</p>
              <p className="text-2xl font-semibold">{stats.totalPosts}</p>
            </div>
            <div className="rounded-2xl bg-white/10 p-3">
              <p className="text-sm text-slate-300">Paw points earned</p>
              <p className="text-2xl font-semibold">{stats.pawPoints}</p>
            </div>
          </div>
        </div>

        <div className="rounded-3xl border border-orange-200 bg-white/90 p-6 shadow-sm">
          <h3 className="text-lg font-semibold text-slate-900">Trending topics</h3>
          <div className="mt-4 flex flex-wrap gap-2">
            {[
              "#PupParty",
              "#FetchFriday",
              "#TreatTime",
              "#DogParkDiaries",
            ].map((tag) => (
              <span key={tag} className="rounded-full bg-orange-50 px-3 py-1 text-sm text-orange-700">
                {tag}
              </span>
            ))}
          </div>
        </div>
      </aside>
    </div>
  );
}
