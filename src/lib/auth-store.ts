import { connect } from "@/src/dbConfig/dbConfig";

type CreateUserData = {
  username: string;
  email: string;
  password: string;
  name?: string;
  age?: number;
  location?: string;
  image?: string;
  bio?: string;
};

function normalizeEmail(email: string) {
  return String(email || "").trim().toLowerCase();
}

async function getUserModel() {
  const { default: UserModel } = await import("@models/userModel");
  return UserModel;
}

export async function findUserByEmail(email: string) {
  const normalizedEmail = normalizeEmail(email);
  await connect();

  const UserModel = await getUserModel();
  return UserModel.findOne({ email: normalizedEmail });
}

export async function findUserByUsername(username: string) {
  await connect();

  const UserModel = await getUserModel();
  return UserModel.findOne({ username: String(username || "").trim() });
}

export async function findUserById(id: string) {
  await connect();

  const UserModel = await getUserModel();
  return UserModel.findById(id);
}

export async function createUser(userData: CreateUserData) {
  const normalizedEmail = normalizeEmail(userData.email);
  await connect();

  const UserModel = await getUserModel();
  const existingUser = await UserModel.findOne({ email: normalizedEmail });
  if (existingUser) {
    throw new Error("User already exists");
  }

  const newUser = new UserModel({
    username: userData.username,
    email: normalizedEmail,
    password: userData.password,
    name: userData.name || "",
    age: userData.age || 0,
    location: userData.location || "",
    image: userData.image || "",
    bio: userData.bio || "",
  });

  return newUser.save();
}

export async function saveUser(user: { save: () => Promise<any> }) {
  await connect();
  return user.save();
}
