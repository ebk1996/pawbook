"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import axios from "axios";
import { toast } from "react-hot-toast";
import { DogSocialShell } from "../../../components/dog-social-shell";

type ProfileData = {
  _id: string;
  username: string;
  name: string;
  age: number;
  location: string;
  image: string;
  bio: string;
  followersCount: number;
  followingCount: number;
  isFollowing?: boolean;
  adopted: boolean;
  followers: SocialUser[];
  following: SocialUser[];
};
type SocialUser = { _id: string; username: string; name: string; image: string };

export default function UserProfile({ params }: { params: Promise<{ id: string }> }) {
  const [profile, setProfile] = useState<ProfileData | null>(null);
  const [id, setId] = useState<string>("");
  const [messages, setMessages] = useState<Array<{ id: string; senderId: string; body: string; createdAt: string }>>([]);
  const [currentUserId, setCurrentUserId] = useState("");
  const [messageDraft, setMessageDraft] = useState("");
  const [sendingMessage, setSendingMessage] = useState(false);
  const [adoptionRequested, setAdoptionRequested] = useState(false);

  useEffect(() => {
    const load = async () => {
      const resolved = await params;
      setId(resolved.id);

      try {
        const response = await axios.get(`/api/users/profile/${resolved.id}`);
        setProfile(response.data.user);
      } catch (error: unknown) {
        const message = error instanceof Error ? error.message : "Unable to load profile";
        toast.error(message);
      }
    };

    load();
  }, [params]);

  const toggleFollow = async () => {
    if (!profile) return;

    try {
      await axios.post("/api/users/discover", { targetId: profile._id, follow: !profile.isFollowing });
      setProfile({ ...profile, isFollowing: !profile.isFollowing, followersCount: profile.isFollowing ? profile.followersCount - 1 : profile.followersCount + 1 });
      toast.success(profile.isFollowing ? "Unfollowed" : "Following");
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : "Unable to update follow";
      toast.error(message);
    }
  };

  const adoptProfile = async () => {
    if (!profile || profile.adopted) return;
    try {
      const response = await axios.post("/api/users/adopt", { dogId: profile._id });
      setAdoptionRequested(true);
      toast.success(response.data.message || "Adoption request sent");
    } catch (error: unknown) {
      toast.error(axios.isAxiosError(error) ? error.response?.data?.message || "Unable to adopt" : "Unable to adopt");
    }
  };

  const loadMessages = async () => {
    if (!id) return;
    try {
      const response = await axios.get(`/api/messages?userId=${id}`);
      setMessages(response.data.messages || []);
      setCurrentUserId(response.data.currentUserId || "");
    } catch (error: unknown) {
      if (axios.isAxiosError(error) && error.response?.status === 401) return;
      toast.error("Unable to load messages");
    }
  };

  useEffect(() => { loadMessages(); }, [id]);

  const sendMessage = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!messageDraft.trim() || !profile) return;
    try {
      setSendingMessage(true);
      const response = await axios.post("/api/messages", { recipientId: profile._id, body: messageDraft });
      setMessages((current) => [...current, response.data.message]);
      setMessageDraft("");
    } catch (error: unknown) {
      toast.error(axios.isAxiosError(error) ? error.response?.data?.message || "Unable to send message" : "Unable to send message");
    } finally { setSendingMessage(false); }
  };

  if (!profile) {
    return (
      <DogSocialShell active="profile">
        <div className="rounded-[2rem] border border-orange-200 bg-white/90 p-8 shadow-sm">Loading profile...</div>
      </DogSocialShell>
    );
  }

  return (
    <DogSocialShell active="profile">
      <div className="grid gap-6 lg:grid-cols-[1.05fr_0.95fr]">
        <section className="rounded-[2rem] border border-orange-200 bg-white/90 p-8 shadow-sm">
          <div className="flex items-center gap-4">
            <div className="flex h-20 w-20 items-center justify-center overflow-hidden rounded-full bg-orange-100 text-4xl">
              {profile.image ? <img src={profile.image} alt={profile.name || profile.username} className="h-full w-full object-cover" /> : "🐶"}
            </div>
            <div>
              <p className="text-sm font-semibold uppercase tracking-[0.24em] text-orange-500">Profile view</p>
              <h1 className="mt-2 text-3xl font-bold text-slate-900">{profile.name || profile.username}</h1>
              <p className="mt-2 text-sm text-slate-600">@{profile.username} • {profile.location || "Location not set"}</p>
            </div>
          </div>

          <div className="mt-6 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={toggleFollow}
              className={`rounded-full px-4 py-2 text-sm font-semibold text-white transition ${profile.isFollowing ? "bg-slate-900 hover:bg-slate-700" : "bg-orange-500 hover:bg-orange-600"}`}
            >
              {profile.isFollowing ? "Unfollow" : "Follow"}
            </button>
            <button type="button" onClick={adoptProfile} disabled={profile.adopted || adoptionRequested} className={`rounded-full px-4 py-2 text-sm font-semibold text-white transition ${profile.adopted || adoptionRequested ? "cursor-not-allowed bg-slate-400" : "bg-emerald-600 hover:bg-emerald-700"}`}>
              {profile.adopted ? "Adopted" : adoptionRequested ? "Request pending" : "Request adoption"}
            </button>
            <Link href="/discover" className="rounded-full border border-orange-200 px-4 py-2 text-sm font-semibold text-slate-700 transition hover:bg-orange-50">
              Back to discover
            </Link>
          </div>

          <div className="mt-6 grid gap-3 sm:grid-cols-3">
            <div className="rounded-2xl bg-orange-50/70 p-4">
              <p className="text-2xl font-semibold text-slate-900">{profile.followersCount}</p>
              <p className="mt-1 text-sm text-slate-600">Followers</p>
            </div>
            <div className="rounded-2xl bg-orange-50/70 p-4">
              <p className="text-2xl font-semibold text-slate-900">{profile.followingCount}</p>
              <p className="mt-1 text-sm text-slate-600">Following</p>
            </div>
            <div className="rounded-2xl bg-orange-50/70 p-4">
              <p className="text-2xl font-semibold text-slate-900">{profile.age || 0}</p>
              <p className="mt-1 text-sm text-slate-600">Age</p>
            </div>
          </div>

          <div className="mt-6 rounded-3xl border border-orange-200 bg-slate-900 p-5 text-white">
            <p className="text-sm font-semibold uppercase tracking-[0.24em] text-orange-300">About this pup</p>
            <p className="mt-3 text-sm leading-7 text-slate-300">{profile.bio || `${profile.name || profile.username} is ready for new adventures.`}</p>
          </div>
          <div className="mt-6 grid gap-4 sm:grid-cols-2">
            <div className="rounded-3xl border border-orange-200 bg-white p-5"><h2 className="font-semibold text-slate-900">Followers ({profile.followers.length})</h2><div className="mt-3 space-y-2">{profile.followers.length ? profile.followers.map((person) => <Link key={person._id} href={`/profile/${person._id}`} className="flex items-center gap-2 rounded-xl bg-orange-50 p-2 text-sm text-slate-700 hover:bg-orange-100">{person.image ? <img src={person.image} alt="" className="h-7 w-7 rounded-full object-cover" /> : "🐶"}{person.name || person.username}</Link>) : <p className="text-sm text-slate-500">No followers yet.</p>}</div></div>
            <div className="rounded-3xl border border-orange-200 bg-white p-5"><h2 className="font-semibold text-slate-900">Following ({profile.following.length})</h2><div className="mt-3 space-y-2">{profile.following.length ? profile.following.map((person) => <Link key={person._id} href={`/profile/${person._id}`} className="flex items-center gap-2 rounded-xl bg-orange-50 p-2 text-sm text-slate-700 hover:bg-orange-100">{person.image ? <img src={person.image} alt="" className="h-7 w-7 rounded-full object-cover" /> : "🐶"}{person.name || person.username}</Link>) : <p className="text-sm text-slate-500">Not following anyone yet.</p>}</div></div>
          </div>
          <section className="mt-6 rounded-3xl border border-orange-200 bg-white p-5">
            <div className="flex items-center justify-between"><div><h2 className="text-xl font-semibold text-slate-900">Direct messages</h2><p className="text-sm text-slate-500">Private conversation with {profile.name || profile.username}</p></div><button type="button" onClick={loadMessages} className="text-sm font-semibold text-orange-700">Refresh</button></div>
            <div className="mt-4 max-h-72 space-y-2 overflow-y-auto rounded-2xl bg-orange-50/70 p-3">{messages.length ? messages.map((message) => <div key={message.id} className={`max-w-[85%] rounded-2xl px-3 py-2 text-sm ${message.senderId === currentUserId ? "ml-auto bg-orange-500 text-white" : "bg-white text-slate-700"}`}>{message.body}</div>) : <p className="py-5 text-center text-sm text-slate-500">No messages yet. Say hello!</p>}</div>
            <form onSubmit={sendMessage} className="mt-3 flex gap-2"><input value={messageDraft} onChange={(event) => setMessageDraft(event.target.value)} maxLength={2000} placeholder="Write a private message" className="min-w-0 flex-1 rounded-full border border-orange-200 px-4 py-2 text-sm" /><button disabled={sendingMessage || !messageDraft.trim()} className="rounded-full bg-slate-900 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">{sendingMessage ? "Sending..." : "Send"}</button></form>
          </section>
        </section>

        <aside className="rounded-[2rem] border border-orange-200 bg-white/90 p-8 shadow-sm">
          <h2 className="text-xl font-semibold text-slate-900">Profile details</h2>
          <div className="mt-4 space-y-3 text-sm text-slate-600">
            <div className="rounded-2xl border border-orange-200 bg-orange-50/70 p-3">Username: {profile.username}</div>
            <div className="rounded-2xl border border-orange-200 bg-orange-50/70 p-3">Email: hidden</div>
            <div className="rounded-2xl border border-orange-200 bg-orange-50/70 p-3">Location: {profile.location || "Not set"}</div>
            <div className="rounded-2xl border border-orange-200 bg-orange-50/70 p-3">Age: {profile.age ? `${profile.age} years` : "Not set"}</div>
          </div>
        </aside>
      </div>
    </DogSocialShell>
  );
}
