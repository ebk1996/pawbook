"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import axios from "axios";
import { toast } from "react-hot-toast";
import { DogSocialShell } from "../../components/dog-social-shell";

type DogProfile = {
  _id: string;
  username: string;
  name: string;
  age: number;
  location: string;
  image: string;
  bio: string;
  followersCount: number;
  followingCount: number;
  isFollowing: boolean;
  isCurrentUser: boolean;
  adopted?: boolean;
};

type Spot = {
  _id: string;
  title: string;
  description: string;
  type: string;
  address: string;
  lat: number;
  lng: number;
};

export default function DiscoverPage() {
  const [dogs, setDogs] = useState<DogProfile[]>([]);
  const [visibleDogs, setVisibleDogs] = useState<DogProfile[]>([]);
  const [shownDogIds, setShownDogIds] = useState<string[]>([]);
  const [spots, setSpots] = useState<Spot[]>([]);
  const [stats, setStats] = useState({ followers: 0, following: 0 });
  const [form, setForm] = useState({ title: "", description: "", type: "Dog park", address: "", lat: "", lng: "" });

  const loadDogs = async () => {
    try {
      const response = await axios.get("/api/users/discover");
      const registeredUsers = response.data.users || [];
      setDogs(registeredUsers);
      const firstFour = registeredUsers.slice(0, 4);
      setVisibleDogs(firstFour);
      setShownDogIds(firstFour.map((dog: DogProfile) => dog._id));
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : "Unable to load dogs";
      toast.error(message);
    }
  };

  const loadStats = async () => {
    try {
      const response = await axios.get("/api/users/follow-stats");
      setStats(response.data);
    } catch {
      // no-op
    }
  };

  const loadSpots = async () => {
    try {
      const response = await axios.get("/api/users/spots");
      setSpots(response.data.spots || []);
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : "Unable to load spots";
      toast.error(message);
    }
  };

  const toggleFollow = async (dog: DogProfile) => {
    try {
      await axios.post("/api/users/discover", { targetId: dog._id, follow: !dog.isFollowing });
      await loadDogs();
      await loadStats();
      toast.success(dog.isFollowing ? "Unfollowed" : "Following");
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : "Unable to update follow";
      toast.error(message);
    }
  };

  const showMoreDogs = async () => {
    try {
      // Refresh first so accounts registered since this page was opened are
      // included in the next batch.
      const response = await axios.get("/api/users/discover");
      const registeredUsers: DogProfile[] = response.data.users || [];
      setDogs(registeredUsers);
      const unseenUsers = registeredUsers.filter((dog) => !shownDogIds.includes(dog._id));
      const nextFour = unseenUsers.slice(0, 4);
      if (!nextFour.length) {
        toast.success("You have seen every registered user. Check back for new members!");
        return;
      }
      setVisibleDogs(nextFour);
      setShownDogIds((current) => [...current, ...nextFour.map((dog) => dog._id)]);
    } catch {
      toast.error("Unable to load more users");
    }
  };

  const adoptDog = async (dog: DogProfile) => {
    try {
      const response = await axios.post("/api/users/adopt", { dogId: dog._id });
      if (response.data.success) {
        await loadDogs();
        toast.success("Adoption saved");
      }
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : "Unable to adopt dog";
      toast.error(message);
    }
  };

  const createSpot = async (event: React.FormEvent) => {
    event.preventDefault();

    try {
      await axios.post("/api/users/spots", {
        ...form,
        lat: Number(form.lat),
        lng: Number(form.lng),
      });
      toast.success("Spot added");
      setForm({ title: "", description: "", type: "Dog park", address: "", lat: "", lng: "" });
      await loadSpots();
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : "Unable to create spot";
      toast.error(message);
    }
  };

  useEffect(() => {
    loadDogs();
    loadStats();
    loadSpots();
  }, []);

  return (
    <DogSocialShell active="discover">
      <div className="space-y-6">
        <div className="rounded-3xl border border-orange-200 bg-white/90 p-6 shadow-sm">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-sm font-semibold uppercase tracking-[0.24em] text-orange-500">Discover</p>
              <h1 className="mt-1 text-3xl font-bold text-slate-900">Meet other dogs and favorite spots</h1>
            </div>
            <div className="flex gap-2">
              <span className="rounded-full bg-orange-100 px-3 py-1 text-sm font-medium text-orange-700">
                {stats.following} following
              </span>
              <span className="rounded-full bg-orange-100 px-3 py-1 text-sm font-medium text-orange-700">
                {stats.followers} followers
              </span>
            </div>
          </div>
        </div>

        <div className="rounded-3xl border border-orange-200 bg-white/90 p-6 shadow-sm">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-2xl font-semibold text-slate-900">Pawsome spots</h2>
              <p className="mt-1 text-sm text-slate-600">Add a local dog-friendly place and pin it on the map.</p>
            </div>
          </div>

          <form onSubmit={createSpot} className="mt-5 grid gap-3 md:grid-cols-2">
            <input className="rounded-2xl border border-orange-200 bg-orange-50/70 p-3 text-sm" placeholder="Spot title" value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} required />
            <input className="rounded-2xl border border-orange-200 bg-orange-50/70 p-3 text-sm" placeholder="Type" value={form.type} onChange={(event) => setForm({ ...form, type: event.target.value })} />
            <input className="rounded-2xl border border-orange-200 bg-orange-50/70 p-3 text-sm" placeholder="Address" value={form.address} onChange={(event) => setForm({ ...form, address: event.target.value })} />
            <input className="rounded-2xl border border-orange-200 bg-orange-50/70 p-3 text-sm" placeholder="Latitude" value={form.lat} onChange={(event) => setForm({ ...form, lat: event.target.value })} required />
            <input className="rounded-2xl border border-orange-200 bg-orange-50/70 p-3 text-sm" placeholder="Longitude" value={form.lng} onChange={(event) => setForm({ ...form, lng: event.target.value })} required />
            <textarea className="rounded-2xl border border-orange-200 bg-orange-50/70 p-3 text-sm md:col-span-2" placeholder="Tell the pack why this spot is special" value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} />
            <button type="submit" className="rounded-full bg-orange-500 px-4 py-2 text-sm font-semibold text-white md:col-span-2">Add spot with map pin</button>
          </form>

          <div className="mt-6 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {spots.map((spot) => (
              <article key={spot._id} className="rounded-2xl border border-orange-200 bg-orange-50/70 p-5">
                <p className="text-sm font-semibold uppercase tracking-[0.24em] text-orange-500">{spot.type}</p>
                <h3 className="mt-2 text-lg font-semibold text-slate-900">{spot.title}</h3>
                <p className="mt-3 text-sm leading-7 text-slate-700">{spot.description || "A favorite stop for dog-loving locals."}</p>
                <p className="mt-3 text-sm text-slate-600">📍 {spot.address || `${spot.lat}, ${spot.lng}`}</p>
                <a href={`https://www.google.com/maps?q=${spot.lat},${spot.lng}`} target="_blank" rel="noreferrer" className="mt-4 inline-flex text-sm font-semibold text-orange-700">
                  Open in Google Maps
                </a>
              </article>
            ))}
          </div>
        </div>

        <div className="rounded-3xl border border-orange-200 bg-white/90 p-6 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div><h2 className="text-2xl font-semibold text-slate-900">Meet Pawbook users</h2><p className="mt-1 text-sm text-slate-600">Showing up to 4 users at a time. Newest registrations appear first.</p></div>
            <button type="button" onClick={showMoreDogs} disabled={!dogs.length} className="rounded-full bg-orange-500 px-4 py-2 text-sm font-semibold text-white transition hover:bg-orange-600 disabled:cursor-not-allowed disabled:opacity-50">{shownDogIds.length >= dogs.length && dogs.length ? "Check for new users" : "More users"}</button>
          </div>
          <div className="mt-6 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {visibleDogs.map((dog) => (
              <article key={dog._id} className="rounded-2xl border border-orange-200 bg-orange-50/70 p-5">
                <Link href={`/profile/${dog._id}`} className="flex items-center gap-3">
                  <div className="flex h-14 w-14 items-center justify-center overflow-hidden rounded-full bg-white text-2xl">
                    {dog.image ? <img src={dog.image} alt={dog.name || dog.username} className="h-full w-full object-cover" /> : "🐶"}
                  </div>
                  <div>
                    <h2 className="text-lg font-semibold text-slate-900">{dog.name || dog.username}</h2>
                    <p className="text-sm text-slate-600">@{dog.username}</p>
                  </div>
                </Link>
                <p className="mt-4 text-sm leading-7 text-slate-700">{dog.bio || `${dog.name || dog.username} is ready to make new pawsome friends.`}</p>
                <div className="mt-4 flex flex-wrap gap-2 text-sm text-slate-600">
                  <span className="rounded-full bg-white px-3 py-1">{dog.followersCount} followers</span>
                  <span className="rounded-full bg-white px-3 py-1">{dog.followingCount} following</span>
                </div>
                <div className="mt-4 flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => toggleFollow(dog)}
                    disabled={dog.isCurrentUser}
                    className={`rounded-full px-4 py-2 text-sm font-medium text-white transition ${dog.isFollowing ? "bg-slate-900 hover:bg-slate-700" : "bg-orange-500 hover:bg-orange-600"}`}
                  >
                    {dog.isCurrentUser ? "Your profile" : dog.isFollowing ? "Unfollow" : "Follow"}
                  </button>
                  <button
                    type="button"
                    onClick={() => adoptDog(dog)}
                    disabled={dog.adopted || dog.isCurrentUser}
                    className={`rounded-full px-4 py-2 text-sm font-medium transition ${dog.adopted || dog.isCurrentUser ? "cursor-not-allowed bg-slate-400 text-white" : "bg-emerald-600 text-white hover:bg-emerald-700"}`}
                  >
                    {dog.adopted ? "Adopted" : dog.isCurrentUser ? "Your profile" : "Adopt"}
                  </button>
                  <Link href={`/profile/${dog._id}`} className="text-sm font-semibold text-orange-700">
                    View profile
                  </Link>
                </div>
              </article>
            ))}
          </div>
          {!visibleDogs.length ? <p className="mt-6 rounded-2xl border border-dashed border-orange-300 p-6 text-center text-sm text-slate-500">No other registered users are available yet.</p> : null}
        </div>
      </div>
    </DogSocialShell>
  );
}
