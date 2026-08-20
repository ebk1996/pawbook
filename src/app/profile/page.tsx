"use client";
import axios from "axios";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "react-hot-toast";
import { DogSocialShell } from "../../components/dog-social-shell";
import { useProfileStore } from "../../components/profile-store";
import Link from "next/link";

type ProfileData = {
  username: string;
  email: string;
  name: string;
  age: number;
  location: string;
  image: string;
  bio: string;
};
type Notification = { id: string; type: "like" | "comment" | "follow" | "adoption_request" | "message"; adoptionStatus: "pending" | "approved" | "declined"; commentBody: string; createdAt: string; actor: { id: string; username: string; name: string }; postBody: string };
type Conversation = { user: { id: string; username: string; name: string; image: string }; lastBody: string; lastCreatedAt: string; unreadCount: number };
type PrivateMessage = { id: string; senderId: string; body: string; createdAt: string };

const emptyProfile = {
  username: "",
  email: "",
  name: "",
  age: 0,
  location: "",
  image: "",
  bio: "",
};

export default function ProfilePage() {
  const router = useRouter();
  const { profile, setProfile, clearProfile } = useProfileStore();
  const [editing, setEditing] = useState(false);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [selectedConversation, setSelectedConversation] = useState<Conversation | null>(null);
  const [privateMessages, setPrivateMessages] = useState<PrivateMessage[]>([]);
  const [messageDraft, setMessageDraft] = useState("");
  const [sendingMessage, setSendingMessage] = useState(false);

  const loadNotifications = async () => {
    try { const response = await axios.get("/api/notifications"); setNotifications(response.data.notifications); } catch { /* Profile loading handles unauthenticated users. */ }
  };
  const loadInbox = async () => {
    try { const response = await axios.get("/api/messages/inbox"); setConversations(response.data.conversations || []); } catch { /* Profile loading handles unauthenticated users. */ }
  };

  const loadProfile = async () => {
    try {
      setLoading(true);
      const response = await axios.get("/api/users/profile");
      const nextProfile = {
        username: response.data.user?.username || "",
        email: response.data.user?.email || "",
        name: response.data.user?.name || "",
        age: response.data.user?.age || 0,
        location: response.data.user?.location || "",
        image: response.data.user?.image || "",
        bio: response.data.user?.bio || "",
        _id: response.data.user?._id || "",
        followers: response.data.user?.followers || [],
        following: response.data.user?.following || [],
        adoptedDogs: response.data.user?.adoptedDogs || [],
      };
      setProfile(nextProfile);
    } catch (error: unknown) {
      if (axios.isAxiosError(error) && (error.response?.status === 401 || error.response?.status === 403)) {
        clearProfile();
        router.push("/login");
        return;
      }

      const message = error instanceof Error ? error.message : "Unable to load profile";
      toast.error(message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadProfile();
    loadNotifications();
    loadInbox();
  }, []);

  const saveProfile = async () => {
    try {
      await axios.put("/api/users/profile", profile);
      toast.success("Profile updated");
      setEditing(false);
      await loadProfile();
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : "Unable to save profile";
      toast.error(message);
    }
  };

  const openConversation = async (conversation: Conversation) => {
    try {
      const response = await axios.get(`/api/messages?userId=${conversation.user.id}`);
      setPrivateMessages(response.data.messages || []);
      setSelectedConversation(conversation);
      await loadInbox();
    } catch { toast.error("Unable to load this conversation"); }
  };

  const sendPrivateMessage = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!selectedConversation || !messageDraft.trim()) return;
    try {
      setSendingMessage(true);
      const response = await axios.post("/api/messages", { recipientId: selectedConversation.user.id, body: messageDraft });
      setPrivateMessages((current) => [...current, response.data.message]);
      setMessageDraft("");
      await loadInbox();
    } catch (error: unknown) {
      toast.error(axios.isAxiosError(error) ? error.response?.data?.message || "Unable to send message" : "Unable to send message");
    } finally { setSendingMessage(false); }
  };

  const respondToAdoption = async (notificationId: string, decision: "approved" | "declined") => {
    try {
      await axios.patch("/api/users/adopt", { notificationId, decision });
      toast.success(decision === "approved" ? "Adoption approved" : "Adoption declined");
      await Promise.all([loadNotifications(), loadProfile()]);
    } catch (error: unknown) {
      toast.error(axios.isAxiosError(error) ? error.response?.data?.message || "Unable to respond" : "Unable to respond");
    }
  };

  const uploadImage = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    try {
      setUploading(true);
      const formData = new FormData();
      formData.append("image", file);

      const response = await axios.post("/api/users/upload-image", formData, {
        headers: { "Content-Type": "multipart/form-data" },
      });

      const imageUrl = response.data.url;
      setProfile({ ...profile, image: imageUrl });
      toast.success("Image uploaded");
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : "Image upload failed";
      toast.error(message);
    } finally {
      setUploading(false);
    }
  };

  const logout = async () => {
    try {
      await axios.get("/api/users/logout");
      clearProfile();
      toast.success("Logout successful");
      router.push("/login");
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : "Logout failed";
      toast.error(message);
    }
  };

  return (
    <DogSocialShell active="profile">
      <div className="grid gap-6 lg:grid-cols-[1.05fr_0.95fr]">
        <section className="rounded-[2rem] border border-orange-200 bg-white/90 p-6 shadow-sm">
          <div className="flex flex-col gap-6 sm:flex-row sm:items-start sm:justify-between">
            <div className="flex items-center gap-4">
              <div className="flex h-20 w-20 items-center justify-center overflow-hidden rounded-full bg-orange-100 text-4xl">
                {profile.image ? (
                  <img src={profile.image} alt={profile.name || profile.username} className="h-full w-full object-cover" />
                ) : (
                  "🐶"
                )}
              </div>
              <div>
                <p className="text-sm font-semibold uppercase tracking-[0.24em] text-orange-500">Paw profile</p>
                <h1 className="text-3xl font-bold text-slate-900">{profile.name || profile.username || "Your pup"}</h1>
                <p className="mt-2 text-sm text-slate-600">
                  {profile.location ? `${profile.location} • ` : ""}
                  {profile.age ? `${profile.age} years old` : "Age not set"}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setEditing((value) => !value)}
                className="rounded-full bg-orange-500 px-4 py-2 text-sm font-semibold text-white transition hover:bg-orange-600"
              >
                {editing ? "Cancel" : "Edit profile"}
              </button>
            </div>
          </div>

          {editing ? (
            <div className="mt-6 space-y-3 rounded-3xl border border-orange-200 bg-orange-50/70 p-5">
              <input
                className="w-full rounded-2xl border border-orange-200 bg-white p-3 text-sm text-slate-800"
                placeholder="Name"
                value={profile.name}
                onChange={(event) => setProfile({ ...profile, name: event.target.value })}
              />
              <input
                className="w-full rounded-2xl border border-orange-200 bg-white p-3 text-sm text-slate-800"
                placeholder="Age"
                type="number"
                value={profile.age || 0}
                onChange={(event) => setProfile({ ...profile, age: Number(event.target.value) })}
              />
              <input
                className="w-full rounded-2xl border border-orange-200 bg-white p-3 text-sm text-slate-800"
                placeholder="Location"
                value={profile.location}
                onChange={(event) => setProfile({ ...profile, location: event.target.value })}
              />
              <label className="flex flex-col gap-2 text-sm text-slate-700">
                <span className="font-medium">Upload image</span>
                <input type="file" accept="image/*" onChange={uploadImage} className="rounded-2xl border border-orange-200 bg-white p-3" />
                {uploading ? <span className="text-sm text-orange-600">Uploading...</span> : null}
              </label>
              <input
                className="w-full rounded-2xl border border-orange-200 bg-white p-3 text-sm text-slate-800"
                placeholder="Image URL"
                value={profile.image}
                onChange={(event) => setProfile({ ...profile, image: event.target.value })}
              />
              <textarea
                className="w-full rounded-2xl border border-orange-200 bg-white p-3 text-sm text-slate-800"
                placeholder="Tell the pack about your pup"
                value={profile.bio}
                onChange={(event) => setProfile({ ...profile, bio: event.target.value })}
              />
              <button
                type="button"
                onClick={saveProfile}
                className="rounded-full bg-slate-900 px-4 py-2 text-sm font-semibold text-white"
              >
                Save profile
              </button>
            </div>
          ) : (
            <div className="mt-6 rounded-3xl border border-orange-200 bg-slate-900 p-5 text-white">
              <p className="text-sm font-semibold uppercase tracking-[0.24em] text-orange-300">About this pup</p>
              <p className="mt-3 text-sm leading-7 text-slate-300">
                {profile.bio || `${profile.name || profile.username || "This pup"} is ready for new adventures and tail-wagging friendships.`}
              </p>
            </div>
          )}
        </section>

        <aside className="space-y-4">
          <div className="rounded-[2rem] border border-orange-200 bg-white/90 p-6 shadow-sm">
            <h2 className="text-xl font-semibold text-slate-900">Notifications</h2>
            <div className="mt-4 space-y-3">
              {notifications.length ? notifications.map((notification) => <div key={notification.id} className="rounded-2xl border border-orange-200 bg-orange-50/70 p-3 text-sm text-slate-700"><span className="font-semibold">{notification.actor.name || notification.actor.username}</span> {notification.type === "message" ? "sent you a private message." : notification.type === "adoption_request" ? "requested to adopt you." : notification.type === "follow" ? "started following you." : notification.type === "like" ? "liked your post." : "commented on your post."}{(notification.type === "comment" || notification.type === "message") && notification.commentBody ? <p className="mt-2 rounded-xl bg-white/80 p-2 text-slate-700">“{notification.commentBody}”</p> : null}{notification.type === "adoption_request" && notification.adoptionStatus === "pending" ? <div className="mt-3 flex gap-2"><button onClick={() => respondToAdoption(notification.id, "approved")} className="rounded-full bg-emerald-600 px-3 py-1 text-sm font-semibold text-white">Approve</button><button onClick={() => respondToAdoption(notification.id, "declined")} className="rounded-full bg-slate-700 px-3 py-1 text-sm font-semibold text-white">Decline</button></div> : notification.type === "adoption_request" ? <p className="mt-2 text-sm font-medium text-slate-500">Request {notification.adoptionStatus}.</p> : null}{notification.postBody ? <p className="mt-1 truncate text-slate-500">Post: {notification.postBody}</p> : null}</div>) : <p className="text-sm text-slate-500">Messages, follows, adoption requests, likes, and comments will appear here.</p>}
            </div>
          </div>
          <div className="rounded-[2rem] border border-orange-200 bg-white/90 p-6 shadow-sm">
            <h2 className="text-xl font-semibold text-slate-900">Private messages</h2>
            <div className="mt-4 grid gap-3">{conversations.length ? conversations.map((conversation) => <button key={conversation.user.id} type="button" onClick={() => openConversation(conversation)} className={`flex items-center justify-between rounded-2xl border p-3 text-left ${selectedConversation?.user.id === conversation.user.id ? "border-orange-500 bg-orange-50" : "border-orange-200 bg-white"}`}><span><span className="block font-semibold text-slate-900">{conversation.user.name || conversation.user.username}</span><span className="block max-w-48 truncate text-sm text-slate-500">{conversation.lastBody}</span></span>{conversation.unreadCount ? <span className="rounded-full bg-orange-500 px-2 py-1 text-xs font-semibold text-white">{conversation.unreadCount}</span> : null}</button>) : <p className="text-sm text-slate-500">No private conversations yet.</p>}</div>
            {selectedConversation ? <div className="mt-4 rounded-2xl bg-orange-50/70 p-3"><p className="mb-3 font-semibold text-slate-900">Conversation with {selectedConversation.user.name || selectedConversation.user.username}</p><div className="max-h-56 space-y-2 overflow-y-auto">{privateMessages.map((message) => <div key={message.id} className={`max-w-[85%] rounded-2xl px-3 py-2 text-sm ${message.senderId === profile._id ? "ml-auto bg-orange-500 text-white" : "bg-white text-slate-700"}`}>{message.body}</div>)}</div><form onSubmit={sendPrivateMessage} className="mt-3 flex gap-2"><input value={messageDraft} onChange={(event) => setMessageDraft(event.target.value)} placeholder="Reply privately" className="min-w-0 flex-1 rounded-full border border-orange-200 px-4 py-2 text-sm" /><button disabled={sendingMessage || !messageDraft.trim()} className="rounded-full bg-slate-900 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">{sendingMessage ? "Sending..." : "Reply"}</button></form></div> : null}
          </div>
          <div className="rounded-[2rem] border border-orange-200 bg-white/90 p-6 shadow-sm">
            <h2 className="text-xl font-semibold text-slate-900">Your pack</h2>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <div><h3 className="font-semibold text-slate-800">Followers ({profile.followers?.length || 0})</h3><div className="mt-2 space-y-2">{profile.followers?.length ? profile.followers.map((person) => <Link key={person._id} href={`/profile/${person._id}`} className="flex items-center gap-2 rounded-xl bg-orange-50 p-2 text-sm hover:bg-orange-100">{person.image ? <img src={person.image} alt="" className="h-7 w-7 rounded-full object-cover" /> : "🐶"}<span>{person.name || person.username}</span></Link>) : <p className="text-sm text-slate-500">No followers yet.</p>}</div></div>
              <div><h3 className="font-semibold text-slate-800">Following ({profile.following?.length || 0})</h3><div className="mt-2 space-y-2">{profile.following?.length ? profile.following.map((person) => <Link key={person._id} href={`/profile/${person._id}`} className="flex items-center gap-2 rounded-xl bg-orange-50 p-2 text-sm hover:bg-orange-100">{person.image ? <img src={person.image} alt="" className="h-7 w-7 rounded-full object-cover" /> : "🐶"}<span>{person.name || person.username}</span></Link>) : <p className="text-sm text-slate-500">Not following anyone yet.</p>}</div></div>
            </div>
          </div>
          <div className="rounded-[2rem] border border-orange-200 bg-white/90 p-6 shadow-sm">
            <h2 className="text-xl font-semibold text-slate-900">Adopted dogs ({profile.adoptedDogs?.length || 0})</h2>
            <p className="mt-1 text-sm text-slate-500">Dogs you have welcomed into your pack.</p>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              {profile.adoptedDogs?.length ? profile.adoptedDogs.map((dog) => <Link key={dog._id} href={`/profile/${dog._id}`} className="flex items-center gap-3 rounded-2xl border border-orange-200 bg-orange-50/70 p-3 transition hover:bg-orange-100"><div className="flex h-10 w-10 items-center justify-center overflow-hidden rounded-full bg-white text-xl">{dog.image ? <img src={dog.image} alt="" className="h-full w-full object-cover" /> : "🐶"}</div><div><p className="font-semibold text-slate-900">{dog.name || dog.username}</p><p className="text-sm text-slate-500">@{dog.username}</p></div></Link>) : <p className="text-sm text-slate-500">You have not adopted any dogs yet.</p>}
            </div>
          </div>
          <div className="rounded-[2rem] border border-orange-200 bg-white/90 p-6 shadow-sm">
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-semibold text-slate-900">Profile details</h2>
              <span className="rounded-full bg-orange-100 px-3 py-1 text-sm font-medium text-orange-700">Live</span>
            </div>
            <div className="mt-4 space-y-3 text-sm text-slate-600">
              <div className="rounded-2xl border border-orange-200 bg-orange-50/70 p-3">Username: {profile.username}</div>
              <div className="rounded-2xl border border-orange-200 bg-orange-50/70 p-3">Email: {profile.email}</div>
              <div className="rounded-2xl border border-orange-200 bg-orange-50/70 p-3">Location: {profile.location || "Not set"}</div>
              <div className="rounded-2xl border border-orange-200 bg-orange-50/70 p-3">Age: {profile.age ? `${profile.age} years` : "Not set"}</div>
            </div>
          </div>

          <div className="rounded-[2rem] border border-orange-200 bg-slate-900 p-6 text-white shadow-sm">
            <h2 className="text-xl font-semibold">Next steps</h2>
            <p className="mt-3 text-sm leading-7 text-slate-300">
              Fill in your pup’s details, add a photo, and save. Each account now keeps its own profile data in Mongo.
            </p>
            <button
              type="button"
              onClick={logout}
              className="mt-6 w-full rounded-full bg-orange-500 px-4 py-3 text-sm font-semibold text-white transition hover:bg-orange-600"
            >
              Logout
            </button>
          </div>
        </aside>
      </div>
    </DogSocialShell>
  );
}
