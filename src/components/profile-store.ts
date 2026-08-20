import { create } from "zustand";

type ProfileData = {
  _id?: string;
  username: string;
  email: string;
  name: string;
  age: number;
  location: string;
  image: string;
  bio: string;
  followers?: SocialUser[];
  following?: SocialUser[];
  adoptedDogs?: SocialUser[];
};

type SocialUser = { _id: string; username: string; name: string; image: string };

const emptyProfile: ProfileData = {
  username: "",
  email: "",
  name: "",
  age: 0,
  location: "",
  image: "",
  bio: "",
  followers: [],
  following: [],
  adoptedDogs: [],
};

type ProfileStore = {
  profile: ProfileData;
  setProfile: (profile: ProfileData) => void;
  clearProfile: () => void;
};

export const useProfileStore = create<ProfileStore>((set) => ({
  profile: emptyProfile,
  setProfile: (profile) => set({ profile }),
  clearProfile: () => set({ profile: emptyProfile }),
}));
