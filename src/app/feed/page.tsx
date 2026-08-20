"use client";

import axios from "axios";
import { FormEvent, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "react-hot-toast";
import { DogSocialShell } from "../../components/dog-social-shell";

type Person = { id: string; username: string; name: string; image?: string };
type Comment = { id: string; body: string; createdAt: string; author: Person };
type Post = { id: string; body: string; attachment: string; createdAt: string; author: Person; likes: Person[]; comments: Comment[]; likedByMe: boolean };

const displayName = (person: Person) => person.name || person.username;

export default function FeedPage() {
  const router = useRouter();
  const [posts, setPosts] = useState<Post[]>([]);
  const [currentUserId, setCurrentUserId] = useState("");
  const [draft, setDraft] = useState("");
  const [attachment, setAttachment] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [commentDrafts, setCommentDrafts] = useState<Record<string, string>>({});
  const [openLikes, setOpenLikes] = useState<string | null>(null);

  const loadFeed = async () => {
    try { const response = await axios.get("/api/feed"); setPosts(response.data.posts); setCurrentUserId(response.data.currentUserId); }
    catch (error) { if (axios.isAxiosError(error) && error.response?.status === 401) router.push("/login"); else toast.error("Unable to load the feed"); }
  };
  useEffect(() => { loadFeed(); }, []);

  const createPost = async (event: FormEvent) => {
    event.preventDefault();
    if (!draft.trim()) return;
    try {
      setSubmitting(true);
      let attachmentUrl = "";
      if (attachment) { const data = new FormData(); data.append("attachment", attachment); attachmentUrl = (await axios.post("/api/feed/upload", data)).data.url; }
      const response = await axios.post("/api/feed", { body: draft, attachment: attachmentUrl });
      setPosts((current) => [response.data.post, ...current]); setDraft(""); setAttachment(null); toast.success("Posted to the pack!");
    } catch (error) { toast.error(axios.isAxiosError(error) ? error.response?.data?.message || "Could not publish post" : "Could not publish post"); }
    finally { setSubmitting(false); }
  };
  const likePost = async (post: Post) => { if (post.likedByMe) return; try { await axios.post(`/api/feed/${post.id}/like`); await loadFeed(); } catch (error) { toast.error(axios.isAxiosError(error) ? error.response?.data?.message || "Could not like post" : "Could not like post"); } };
  const addComment = async (postId: string) => { const body = commentDrafts[postId]?.trim(); if (!body) return; try { await axios.post(`/api/feed/${postId}/comments`, { body }); setCommentDrafts((current) => ({ ...current, [postId]: "" })); await loadFeed(); } catch { toast.error("Could not add comment"); } };
  const deletePost = async (postId: string) => { if (!window.confirm("Delete this post?")) return; try { await axios.delete(`/api/feed/${postId}`); setPosts((current) => current.filter((post) => post.id !== postId)); toast.success("Post deleted"); } catch { toast.error("Could not delete post"); } };

  return <DogSocialShell active="feed"><div className="grid gap-6 lg:grid-cols-[1.2fr_0.8fr]"><section className="space-y-4">
    <div className="rounded-3xl border border-orange-200 bg-white/90 p-6 shadow-sm"><p className="text-sm font-semibold uppercase tracking-[0.24em] text-orange-500">Live feed</p><h1 className="mt-1 text-3xl font-bold text-slate-900">The tail-wagging timeline</h1></div>
    <form onSubmit={createPost} className="rounded-3xl border border-orange-200 bg-white/90 p-5 shadow-sm"><textarea value={draft} onChange={(e) => setDraft(e.target.value)} maxLength={2000} placeholder="What is your dog feeling today?" className="min-h-28 w-full rounded-2xl border border-orange-200 bg-orange-50/70 p-3 text-sm outline-none" /><div className="mt-3 flex flex-wrap items-center justify-between gap-3"><label className="cursor-pointer text-sm font-medium text-orange-700">📎 Add image<input type="file" accept="image/*" className="sr-only" onChange={(e) => setAttachment(e.target.files?.[0] || null)} /></label><span className="text-sm text-slate-500">{attachment?.name || "Images up to 5 MB"}</span><button disabled={submitting || !draft.trim()} className="rounded-full bg-orange-500 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">{submitting ? "Publishing..." : "Publish"}</button></div></form>
    {posts.map((post) => <article key={post.id} className="rounded-3xl border border-orange-200 bg-white/90 p-5 shadow-sm"><div className="flex items-start justify-between gap-3"><div className="flex items-center gap-3"><div className="flex h-12 w-12 items-center justify-center overflow-hidden rounded-full bg-orange-100 text-2xl">{post.author.image ? <img src={post.author.image} alt="" className="h-full w-full object-cover" /> : "🐶"}</div><div><p className="font-semibold text-slate-900">{displayName(post.author)}</p><p className="text-sm text-slate-500">@{post.author.username} · {new Date(post.createdAt).toLocaleString()}</p></div></div>{post.author.id === currentUserId && <button onClick={() => deletePost(post.id)} className="text-sm font-medium text-red-600 hover:underline">Delete</button>}</div><p className="mt-4 whitespace-pre-wrap text-[15px] leading-7 text-slate-700">{post.body}</p>{post.attachment ? <img src={post.attachment} alt="Post attachment" className="mt-4 max-h-96 w-full rounded-2xl object-cover" /> : null}<div className="mt-4 flex flex-wrap gap-2 text-sm"><button disabled={post.likedByMe} onClick={() => likePost(post)} className={`rounded-full px-3 py-1 disabled:cursor-default ${post.likedByMe ? "bg-orange-500 text-white" : "bg-orange-50 text-orange-700"}`}>🐾 {post.likedByMe ? "Liked" : "Like"} ({post.likes.length})</button><button onClick={() => setOpenLikes(openLikes === post.id ? null : post.id)} className="rounded-full bg-orange-50 px-3 py-1 text-orange-700">See who liked</button><span className="rounded-full bg-orange-50 px-3 py-1 text-orange-700">💬 {post.comments.length} comments</span></div>{openLikes === post.id && <div className="mt-3 rounded-2xl bg-orange-50 p-3 text-sm text-slate-700">{post.likes.length ? post.likes.map((person) => <span key={person.id} className="mr-3 inline-block">🐾 {displayName(person)} (@{person.username})</span>) : "No likes yet."}</div>}<div className="mt-4 space-y-2">{post.comments.map((comment) => <div key={comment.id} className="rounded-2xl bg-orange-50/70 p-3 text-sm"><span className="font-semibold text-slate-900">{displayName(comment.author)} </span><span className="text-slate-600">@{comment.author.username} · {comment.body}</span></div>)}<div className="flex gap-2"><input value={commentDrafts[post.id] || ""} onChange={(e) => setCommentDrafts((current) => ({ ...current, [post.id]: e.target.value }))} placeholder="Write a comment" className="min-w-0 flex-1 rounded-full border border-orange-200 px-4 py-2 text-sm" /><button onClick={() => addComment(post.id)} className="rounded-full bg-slate-900 px-4 py-2 text-sm font-semibold text-white">Comment</button></div></div></article>)}
    {!posts.length && <p className="rounded-3xl border border-dashed border-orange-300 p-8 text-center text-slate-500">No posts yet. Be the first to share with the pack.</p>}
  </section><aside className="space-y-4"><div className="rounded-3xl border border-orange-200 bg-slate-900 p-6 text-white shadow-sm"><p className="text-sm font-semibold uppercase tracking-[0.24em] text-orange-300">Your pack</p><h2 className="mt-2 text-2xl font-semibold">Every post comes from a registered Pawbook account.</h2><p className="mt-3 text-sm leading-7 text-slate-300">Likes, comments, ownership, and notifications are saved securely to the community feed.</p></div></aside></div></DogSocialShell>;
}
